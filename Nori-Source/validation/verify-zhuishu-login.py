#!/usr/bin/env python3
"""Verify Zhuishu login rules in NoriSourceTool without reading user accounts.

Offline fixtures use the real QuickJS, DOM and result validators. --live also
checks anonymous public reading. No SMS, purchases or real cookies are used.
"""

import argparse
import copy
import json
from pathlib import Path
import subprocess
import tempfile


PROJECT = Path(__file__).resolve().parents[1]
PROBE = r"""
import { checkSession } from './zhuishushenqi-auth.js';
import * as source from './zhuishushenqi.js';
function assert(value,nori,name) {
  if(!value) nori.fail('value_invalid','Zhuishu fixture failed','/probe/'+name);
}
function field(name,index=0) {
  return {id:'case'+index,title:name,control:'select',defaultValue:'passed',options:[{value:'passed',title:'通过'}]};
}
export async function anonymous(input,nori) {
  const status=await checkSession(input,nori);
  assert(status.authenticated===false,nori,'anonymous-must-not-authenticate');
  return {fields:[field('anonymous-account-rejected')]};
}
export async function fixtures(input,nori) {
  const results=[];
  const response=(data,status=200)=>({status,url:'https://api.zhuishushenqi.com/user/info',
    headers:{},body:JSON.stringify(data),json:()=>data});
  function context(request) {
    return {...nori,http:{request},dom:{...nori.dom,parse(value) {
      return nori.dom.parse(typeof value==='string'?value:value.body);
    }}};
  }
  function account(data) {
    return context(async request=>{
      assert(request.endpoint==='web' && request.session==='member' && request.method==='GET',nori,'account-session');
      assert(request.url==='https://api.zhuishushenqi.com/user/info',nori,'account-api');
      const binding=request.credentialBindings?.[0];
      assert(binding?.session==='member' && binding.key==='token' && binding.target==='query'
        && binding.cookie.url==='https://www.zhuishushenqi.com/' && binding.cookie.name==='_account'
        && binding.cookie.jsonField==='token' && !request.query,nori,'native-cookie-binding');
      return response(data);
    });
  }
  async function rejection(name,code,operation) {
    let failure;
    try { await operation(); } catch(error) { failure=error; }
    assert(failure?.code===code,nori,name);results.push(name);
  }
  const valid=await checkSession(input,account({ok:true,user:{_id:'fixture-user',nickname:'合成账号'}}));
  assert(valid.authenticated===true && valid.displayName==='合成账号',nori,'valid-server-identity');
  results.push('valid-server-identity');
  const invalid=await checkSession(input,account({ok:false,code:'TOKEN_INVALID'}));
  assert(invalid.authenticated===false,nori,'invalid-server-identity');results.push('invalid-server-identity');
  const missing=await checkSession(input,context(async()=>{throw {code:'auth_required'};}));
  assert(missing.authenticated===false,nori,'missing-native-cookie');results.push('missing-native-cookie');
  await rejection('http200-missing-identity','value_invalid',()=>checkSession(input,account({ok:true,user:{nickname:'合成账号'}})));
  await rejection('http200-empty-identity','value_invalid',()=>checkSession(input,account({ok:true,user:{_id:'  '}})));
  await rejection('rate-limit-preserved','rate_limited',()=>checkSession(input,context(async()=>{throw {code:'rate_limited'};})));
  await rejection('network-error-preserved','network',()=>checkSession(input,context(async()=>{throw {code:'network'};})));
  await rejection('verification-page-rejected','verification_required',()=>checkSession(input,context(async()=>({status:200,body:'<html>verify</html>'}))));
  const book={id:'book',kind:'novel',title:'合成作品'};
  const directory=[{id:'chapter',title:'第一章',order:1,isVip:false}];
  const html='<input type="hidden" id="J_link" value="https://m.zhuishushenqi.com/book/book/1">'
    +'<input type="hidden" id="J_chapterList" value="'+JSON.stringify(directory).replace(/"/g,'&quot;')+'">';
  for(const authenticated of [false,true]) {
    const status={member:{authenticated}};
    const expectedSession=authenticated?'member':undefined;
    const books=await source.search({query:'合成作品',sessionStatus:status},context(async request=>{
      assert(request.endpoint==='web' && request.session===expectedSession,nori,'search-session');
      return {status:200,url:'https://www.zhuishushenqi.com/search',headers:{},body:
        '<div class="page-search"><div class="content"><div class="books-list"></div><div class="no_data">无结果</div></div></div>'};
    }));
    assert(books.items.length===0 && books.next===null,nori,'search-result');
    results.push(authenticated?'authenticated-web-search':'anonymous-web-search');
    const chapters=await source.chapters({book,sessionStatus:status},context(async request=>{
      assert(request.endpoint==='web' && request.session===expectedSession && request.headers.Range==='bytes=0-524287',nori,'directory-session');
      return {status:200,url:'https://www.zhuishushenqi.com/book/book/1.html',headers:{},bytes:()=>nori.codec.encode(html)};
    }));
    assert(chapters.items.length===1 && chapters.items[0].id==='chapter' && chapters.next===null,nori,'directory-result');
    results.push(authenticated?'authenticated-web-directory':'anonymous-web-directory');
  }
  await rejection('login-does-not-unlock-paid-chapters','access_denied',()=>source.content({book,
    chapter:{id:'chapter',kind:'chapter',title:'付费章',access:{state:'locked'}},sessionStatus:{member:{authenticated:true}}},
    context(()=>{assert(false,nori,'paid-request-sent');})));
  return {fields:results.map(field)};
}
"""


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")


def invoke(command, output):
    result = subprocess.run(command, capture_output=True, text=True, timeout=100)
    output.write_text(result.stdout, encoding="utf-8")
    if result.returncode:
        try:
            diagnostic = json.loads(result.stdout).get("diagnostic", {})
        except ValueError:
            diagnostic = {"code": "tool-process-failed"}
        raise RuntimeError(f"{output.stem}: exit={result.returncode}, diagnostic={diagnostic}")
    return json.loads(result.stdout)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tool", type=Path, required=True)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--live", action="store_true")
    args = parser.parse_args()
    work = args.output.resolve() if args.output else Path(tempfile.mkdtemp(prefix="nori-zhuishu-login-"))
    if args.output:
        work.mkdir(parents=True, exist_ok=False)
    tool = str(args.tool.resolve())
    package_path = work / "zhuishu.nori.json"
    report = invoke(["uv", "run", "--with-requirements", str(PROJECT.parent / "scripts/source_protocol/requirements.txt"),
        str(PROJECT.parent / "scripts/pack_source.py"), "pack", str(PROJECT / "zhuishushenqi.yaml"), "-o", str(package_path)], work / "pack.json")
    assert report["status"] == "valid"
    package = json.loads(package_path.read_text())
    probe = copy.deepcopy(package)
    probe["modules"]["login-probe.js"] = PROBE
    target = probe["sites"][0]
    target["operations"]["filters"] = {"script": {"module": "login-probe.js", "export": "fixtures"}}
    probe_path = work / "fixtures.nori.json"
    write_json(probe_path, probe)
    result = invoke([tool, "run", str(probe_path), "--site", "zhuishushenqi", "--operation", "filters"], work / "fixtures.json")
    summary = {"offlineNativeFixtures": [field["title"] for field in result["value"]["fields"]]}
    target["operations"]["filters"]["script"]["export"] = "anonymous"
    write_json(probe_path, probe)
    invoke([tool, "run", str(probe_path), "--site", "zhuishushenqi", "--operation", "filters"], work / "anonymous-check.json")
    summary["anonymousAccountRejected"] = True
    if args.live:
        def run(operation, value):
            input_path = work / (operation + "-input.json")
            write_json(input_path, value)
            return invoke([tool, "run", str(package_path), "--site", "zhuishushenqi", "--operation", operation,
                "--input", str(input_path), "--state", str(work / "public-state"), "--allow-network"], work / (operation + ".json"))["value"]
        search = run("search", {"query": "我们的盗墓传奇"})
        book = next(book for book in search["items"] if book["id"] == "592eb7c8a727e8af33a2b244")
        detail = run("detail", {"book": book})
        context = {"book": detail["book"], "edition": detail["editions"][0]}
        chapters = run("chapters", context)
        assert chapters["next"] is None
        readable = [chapter for chapter in chapters["items"] if chapter["kind"] == "chapter" and chapter["access"]["state"] == "available"]
        chapter = next((chapter for chapter in readable if chapter["locator"]["order"] == "5"), readable[0])
        document = run("content", {**context, "chapter": chapter})
        assert document["chapterID"] == chapter["id"]
        paragraphs = [block["text"] for block in document["blocks"] if block["kind"] == "paragraph"]
        assert paragraphs
        summary["publicReading"] = {"bookID": book["id"], "searchItems": len(search["items"]),
            "chapters": len(chapters["items"]), "chapterID": chapter["id"],
            "paragraphs": len(paragraphs), "characters": sum(map(len, paragraphs))}
    write_json(work / "summary.json", summary)
    print(json.dumps({"status": "passed", **summary, "evidence": str(work)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
