#!/usr/bin/env python3
"""Run Fanqie probes in NoriSourceTool using an isolated temporary library.

Default: offline HTTP fixtures with the actual QuickJS/crypto/model validators.
--live: also read one public book as anonymous and with synthetic login status.
No browser cookies, account database, published package or App files are read.
"""

import argparse
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import time


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BOOK = "6883748331202284558"
PROBE = r"""
import * as source from './fanqie.js';

export function login(input, nori) {
  if (nori.credentials.username !== 'synthetic-fanqie-fixture')
    nori.fail('value_invalid', 'Synthetic credentials required', '/probe/login');
}
export function check() { return { authenticated: true }; }

function assert(condition, nori, path) {
  if (!condition) nori.fail('value_invalid', 'Fanqie probe assertion failed', '/probe/' + path);
}

function liveContext(input, nori) {
  assert(input.sessionStatus.member.authenticated === input.values.authenticated, nori, 'sessionStatus');
  if (input.values.reuseInstallation)
    assert(!!nori.state.get('fanqie-anonymous-installation-v1'), nori, 'missingSavedInstallation');
  return { ...nori, http: { request(options) {
    // A website login must not become an App API credential.
    assert(options.session === undefined, nori, 'unexpectedWebSession');
    assert(!input.values.reuseInstallation || options.endpoint !== 'register', nori, 'unexpectedRegistration');
    return nori.http.request(options);
  } } };
}
export async function detail(input, nori) { return source.detail(input, liveContext(input, nori)); }
export async function chapters(input, nori) { return source.chapters(input, liveContext(input, nori)); }
export async function content(input, nori) {
  const context = liveContext(input, nori);
  let expectedWords;
  const request = context.http.request;
  context.http.request = async options => {
    const response = await request(options);
    if (options.path === '/api/novel/book/directory/detail/v1/') {
      const row = response.json().data?.find(row => row.item_id === input.chapter.id);
      expectedWords = Number(row?.chapter_word_number);
    }
    return response;
  };
  const document = await source.content(input, context);
  const words = document.blocks.filter(block => block.kind === 'paragraph')
    .reduce((count, block) => count + Array.from(block.text).length, 0);
  assert(Number.isSafeInteger(expectedWords) && expectedWords > 0 && words === expectedWords,
    nori, 'officialWordCount');
  return document;
}

export async function fixtures(input, nori) {
  const book = { id: '1', kind: 'novel', title: '合成作品' };
  const chapter = { id: '2', kind: 'chapter', title: '合成章节', locator: { bookID: '1' } };
  const requestInput = { book, chapter, edition: { id: 'online', kind: 'chapters', title: '阅读' } };
  const device = { device_id: '1', install_id: '1', device_type: 'Pixel 6', device_brand: 'google' };
  const results = [];
  const response = data => ({ status: 200, url: 'https://example.invalid/fixture', headers: {},
    body: JSON.stringify(data), json: () => data, bytes: () => nori.codec.encode(JSON.stringify(data)) });
  function context(request) {
    return { ...nori, state: { get: () => device, set() { assert(false, nori, 'unexpectedRegistration'); } },
      http: { request } };
  }
  async function rejection(name, code, run) {
    let failure;
    try { await run(); } catch (error) { failure = error; }
    assert(failure?.code === code, nori, name);
    results.push(name);
  }
  for (const authenticated of [false, true]) {
    const result = await source.detail({ book, sessionStatus: { member: { authenticated } } },
      context(async options => {
        assert(options.endpoint === 'app' && options.session === undefined, nori, 'metadataEndpoint');
        return response({ code: 0, data: { book_id: '1', book_name: '合成作品', serial_count: '1' } });
      }));
    assert(result.book.id === '1' && result.book.kind === 'novel' && result.editions[0].id === 'online',
      nori, 'detailIdentity');
    results.push(authenticated ? 'detail-synthetic-authenticated' : 'detail-anonymous');
  }
  const rows = [
    { item_id: '2', title: '第一章', volume_name: '第一卷' },
    { item_id: '3', title: '第二章', volume_name: '第一卷' }
  ];
  const catalog = rows.map(row => ({ item_id: row.item_id, catalog_title: row.title }));
  const directory = { book_info: { book_id: '1', serial_count: '2' }, item_data_list: rows };
  function readDirectory(data, authenticated = false) {
    return source.chapters({ ...requestInput, sessionStatus: { member: { authenticated } } },
      context(async options => {
        assert(options.endpoint === 'app' && options.session === undefined, nori, 'directoryEndpoint');
        return response({ code: 0, data });
      }));
  }
  for (const authenticated of [false, true]) {
    const result = await readDirectory({ ...directory, catalog_data: null }, authenticated);
    const chapters = result.items.filter(row => row.kind === 'chapter');
    assert(chapters.length === 2 && chapters[0].id === '2' && chapters[1].id === '3'
      && result.items[0].kind === 'section' && result.next === null, nori, 'directoryWithoutIndex');
    results.push(authenticated ? 'directory-null-index-authenticated' : 'directory-null-index-anonymous');
  }
  for (const [name, data] of [
    ['directory-missing-index', directory],
    ['directory-matching-index', { ...directory, catalog_data: catalog }]
  ]) {
    const result = await readDirectory(data);
    assert(result.items.filter(row => row.kind === 'chapter').length === 2, nori, name);
    results.push(name);
  }
  for (const [name, data] of [
    ['directory-incomplete-count', { ...directory, book_info: { book_id: '1', serial_count: '3' } }],
    ['directory-duplicate-chapter', { ...directory, item_data_list: [rows[0], rows[0]] }],
    ['directory-wrong-book', { ...directory, book_info: { book_id: '9', serial_count: '2' } }],
    ['directory-index-mismatch', { ...directory, catalog_data: [catalog[1], catalog[0]] }],
    ['directory-index-incomplete', { ...directory, catalog_data: catalog.slice(0, 1) }],
    ['directory-index-invalid-type', { ...directory, catalog_data: {} }]
  ]) {
    await rejection(name, 'value_invalid', () => readDirectory(data));
  }
  await rejection('known-paid-before-network', 'access_denied', () => source.content({ ...requestInput,
    chapter: { ...chapter, locator: { bookID: '1', requiresPayment: true } } },
    context(() => { assert(false, nori, 'unexpectedNetwork'); })));
  await rejection('server-paid', 'access_denied', () => source.content(requestInput,
    context(async () => response({ code: 0, data: [{ item_id: '2', book_id: '1', need_pay: '1' }] }))));
  await rejection('cross-book-chapter', 'value_invalid', () => source.content(requestInput,
    context(async () => response({ code: 0, data: [{ item_id: '2', book_id: '9', need_pay: '0' }] }))));
  await rejection('empty-response', 'verification_required', () => source.content(requestInput,
    context(async () => ({ body: '' }))));
  await rejection('anonymous-401', 'access_denied', () => source.content(requestInput,
    context(async () => { throw { code: 'auth_required' }; })));
  await rejection('rate-limit-preserved', 'rate_limited', () => source.content(requestInput,
    context(async () => { throw { code: 'rate_limited' }; })));
  return { fields: results.map((name, index) => ({ id: 'test' + index, title: name,
    control: 'select', defaultValue: 'passed', options: [{ value: 'passed', title: '通过' }] })) };
}
"""


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")


def saved_installation(directory):
    files = list((directory / ".source-state/v2").glob("*.runtime.json"))
    assert len(files) == 1, "Expected one isolated native state file"
    return json.loads(files[0].read_text())["state"]["fanqie-anonymous-installation-v1"]


def invoke(command, output):
    process = subprocess.run(command, capture_output=True, text=True, timeout=45)
    output.write_text(process.stdout, encoding="utf-8")
    if process.returncode:
        try:
            diagnostic = json.loads(process.stdout).get("diagnostic", {})
        except (ValueError, AttributeError):
            diagnostic = {"code": "tool_process_failed"}
        raise RuntimeError(f"{output.stem}: exit={process.returncode}, diagnostic={diagnostic}")
    return json.loads(process.stdout)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tool", type=Path, required=True, help="An already built, runnable NoriSourceTool")
    parser.add_argument("--output", type=Path, help="New evidence directory; existing directories are refused")
    parser.add_argument("--live", action="store_true", help="Allow a bounded public detail/directory/chapter replay")
    parser.add_argument("--book-id", default=DEFAULT_BOOK)
    parser.add_argument("--chapter-id", help="Default: the first chapter in the returned directory")
    args = parser.parse_args()
    if not args.book_id.isdecimal() or args.chapter_id is not None and not args.chapter_id.isdecimal():
        parser.error("book and chapter IDs must be decimal strings")
    work = args.output.resolve() if args.output else Path(tempfile.mkdtemp(prefix="nori-fanqie-verify-"))
    if args.output:
        work.mkdir(parents=True, exist_ok=False)
    tool = str(args.tool.resolve())
    invoke([tool, "capabilities"], work / "host.json")
    packed = work / "fanqie.nori.json"
    report = invoke(["uv", "run", "--with-requirements", str(ROOT.parent / "scripts/source_protocol/requirements.txt"),
                     str(ROOT.parent / "scripts/pack_source.py"), "pack", str(ROOT / "fanqie.yaml"),
                     "-o", str(packed)], work / "pack.json")
    assert report["status"] == "valid", "Static pack failed"
    package = json.loads(packed.read_text())
    summary = {"pack": "passed", "sourceHashes": {name: hashlib.sha256(code.encode()).hexdigest()
               for name, code in package["modules"].items()}, "live": "not-run"}
    probe = copy.deepcopy(package)
    probe["modules"]["fanqie-probe.js"] = PROBE
    site = probe["sites"][0]
    site["operations"]["filters"] = {"script": {"module": "fanqie-probe.js", "export": "fixtures"}}
    probe_path = work / "fixtures.nori.json"
    write_json(probe_path, probe)
    result = invoke([tool, "run", str(probe_path), "--site", "fanqie", "--operation", "filters"], work / "fixtures.json")
    summary["offlineNativeFixtures"] = [field["title"] for field in result["value"]["fields"]]
    if args.live:
        documents = []
        summary["live"] = []
        for authenticated in [False, True]:
            mode = "synthetic-authenticated" if authenticated else "anonymous"
            variant = copy.deepcopy(probe)
            target = variant["sites"][0]
            for operation in ["detail", "chapters", "content"]:
                target["operations"][operation] = {"script": {"module": "fanqie-probe.js", "export": operation}}
            authentication = []
            if authenticated:
                target["requires"].append("auth-script-v1")
                target["sessions"]["member"] = {"kind": "script", "endpoint": "web",
                    "fields": [{"id": "username", "title": "合成凭据", "type": "text"}],
                    "login": {"module": "fanqie-probe.js", "export": "login"},
                    "check": {"script": {"module": "fanqie-probe.js", "export": "check"}}}
                credential_file = work / "synthetic-credentials.json"
                write_json(credential_file, {"username": "synthetic-fanqie-fixture"})
                authentication = ["--authenticate", "member", "--credentials", str(credential_file)]
            variant_path = work / f"{mode}.nori.json"
            write_json(variant_path, variant)

            def run(operation, value, label=None):
                value["values"] = {"authenticated": authenticated, "reuseInstallation": operation != "detail"}
                label = label or operation
                input_path = work / f"{mode}-{label}-input.json"
                write_json(input_path, value)
                result = invoke([tool, "run", str(variant_path), "--site", "fanqie", "--operation", operation,
                    "--input", str(input_path), "--state", str(work / f"state-{mode}"), "--allow-network",
                    *authentication], work / f"{mode}-{label}.json")
                time.sleep(0.8)
                return result["value"]

            detail = run("detail", {"book": {"id": args.book_id, "kind": "novel", "title": args.book_id}})
            assert detail["book"]["id"] == args.book_id, "Detail changed book identity"
            installation = saved_installation(work / f"state-{mode}")
            context = {"book": detail["book"], "edition": detail["editions"][0]}
            toc = run("chapters", dict(context))
            chapters = [item for item in toc["items"] if item["kind"] == "chapter"]
            assert chapters and toc["next"] is None, "Directory is empty or incomplete"
            chapter = next(item for item in chapters if item["id"] == args.chapter_id) if args.chapter_id else chapters[0]
            document = run("content", {**context, "chapter": chapter})
            assert document["chapterID"] == chapter["id"], "Content changed chapter identity"
            paragraphs = [block["text"] for block in document["blocks"] if block["kind"] == "paragraph"]
            assert paragraphs, "Empty content"
            reopened = run("content", {**context, "chapter": chapter}, label="reopen")
            assert document == reopened, "Reopening changed chapter content"
            assert installation == saved_installation(work / f"state-{mode}"), "Anonymous installation changed"
            documents.append(paragraphs)
            summary["live"].append({"mode": mode, "status": "passed", "bookID": args.book_id,
                "chapters": len(chapters), "chapterID": chapter["id"], "paragraphs": len(paragraphs),
                "characters": sum(map(len, paragraphs)), "officialWordCountMatched": True,
                "installationReusedAcrossProcesses": True, "reopenDocumentEqual": True})
        assert documents[0] == documents[1], "Synthetic login changed public chapter text"
        summary["anonymousAndSyntheticTextEqual"] = True
    write_json(work / "summary.json", summary)
    print(json.dumps({"status": "passed", "offlineNativeFixtures": len(summary["offlineNativeFixtures"]),
                      "live": summary["live"], "evidence": str(work)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
