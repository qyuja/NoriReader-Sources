// Generated modules use the public Nori SDK. This module never evaluates source text.
export function createClient(input, nori, endpoints, pageFunctions = {}) {
  const secrets = /^@nori-secret:([a-zA-Z0-9_-]+):(plain|base64)@$/;
  function secret(session, encoding = 'plain') { return `@nori-secret:${session}:${encoding}@`; }
  function marker(value) { return typeof value === 'string' ? secrets.exec(value) : null; }
  function endpointFor(url) {
    const host = nori.url.parse(url).host;
    const names = Object.keys(endpoints);
    // Host metadata chooses endpoint defaults; it does not restrict reachable hosts.
    const target = names.find(name => (endpoints[name].allowedHosts || []).includes(host))
      || names.find(name => endpoints[name].baseURL && nori.url.parse(endpoints[name].baseURL).host === host)
      || (endpoints.api ? 'api' : names[0]);
    if (!target) nori.fail('access_denied', '源未声明可用网络端点', '/network/endpoints');
    return target;
  }
  function bind(value, target, key, bindings) {
    const match = marker(value);
    if (!match) {
      if (typeof value === 'string' && value.includes('@nori-secret:')) nori.fail('unsupported_feature', '凭据参与了无法映射的字符串运算', '/credentialBindings');
      return value;
    }
    bindings.push({session:match[1],encoding:match[2],target,key});
    return undefined;
  }
  function encodeFormComponent(value, charset) {
    const bytes=nori.codec.encode(String(value),charset),safe=byte=>(byte>=0x41&&byte<=0x5a)||(byte>=0x61&&byte<=0x7a)||(byte>=0x30&&byte<=0x39)||[0x2a,0x2d,0x2e,0x5f].includes(byte);
    let result='';
    for(const byte of bytes)result+=byte===0x20?'+':safe(byte)?String.fromCharCode(byte):'%'+byte.toString(16).toUpperCase().padStart(2,'0');
    return result;
  }
  function parseLegacyLiteral(source) {
    let index=0;
    const fail=()=>{throw new Error('invalid legacy request options')};
    const whitespace=()=>{while(/\s/.test(source[index] || ''))index++;};
    function string() {
      const quote=source[index++];let value='';
      while(index<source.length) {
        const character=source[index++];
        if(character===quote)return value;
        if(character!=='\\'){value+=character;continue;}
        if(index>=source.length)fail();
        const escaped=source[index++];
        if(escaped==='n')value+='\n';else if(escaped==='r')value+='\r';else if(escaped==='t')value+='\t';
        else if(escaped==='b')value+='\b';else if(escaped==='f')value+='\f';else if(escaped==='v')value+='\v';
        else if(escaped==='\n')continue;
        else if(escaped==='x'||escaped==='u') {
          const count=escaped==='x'?2:4,hex=source.slice(index,index+count);
          if(!new RegExp('^[0-9a-fA-F]{'+count+'}$').test(hex))fail();
          value+=String.fromCharCode(parseInt(hex,16));index+=count;
        } else value+=escaped;
      }
      return fail();
    }
    function value() {
      whitespace();const character=source[index];
      if(character==='"'||character==="'")return string();
      if(character==='{') {
        index++;whitespace();const result={};
        if(source[index]==='}'){index++;return result;}
        while(index<source.length) {
          whitespace();const key=source[index]==='"'||source[index]==="'"?string():(source.slice(index).match(/^[A-Za-z_$][A-Za-z0-9_$]*/)||[])[0];
          if(!key||['__proto__','prototype','constructor'].includes(key))fail();
          if(source[index]!==':'||Object.hasOwn(result,key))fail();index++;
          result[key]=value();whitespace();
          if(source[index]==='}'){index++;return result;}
          if(source[index]!==',')fail();index++;whitespace();
          if(source[index]==='}'){index++;return result;}
        }
        return fail();
      }
      if(character==='[') {
        index++;whitespace();const result=[];
        if(source[index]===']'){index++;return result;}
        while(index<source.length) {
          result.push(value());whitespace();
          if(source[index]===']'){index++;return result;}
          if(source[index]!==',')fail();index++;whitespace();
          if(source[index]===']'){index++;return result;}
        }
        return fail();
      }
      const token=source.slice(index).match(/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
      if(!token)fail();index+=token[0].length;
      return token[0]==='true'?true:token[0]==='false'?false:token[0]==='null'?null:Number(token[0]);
    }
    whitespace();const result=value();whitespace();
    if(index!==source.length||!result||typeof result!=='object'||Array.isArray(result))fail();
    return result;
  }
  function requestOptions(address, options = {}) {
    if (typeof address !== 'string') nori.fail('value_invalid', '请求地址不是字符串', '/request/url');
    address=address.replace(/@nori-page:([a-f0-9]+)@/g,(_,id)=>{if(!pageFunctions[id])nori.fail('value_invalid','','/pagination/template');return String(pageFunctions[id](input.cursor?.page || input.page));});
    const separator = /,\s*\{/.exec(address);
    if (separator) {
      let embedded;
      const literal=address.slice(separator.index+1).trim();
      try { embedded = JSON.parse(literal); }
      catch { try { embedded = parseLegacyLiteral(literal); } catch { nori.fail('value_invalid', '请求参数不是合法 JSON', '/request'); } }
      options = {...embedded,...options}; address=address.slice(0,separator.index);
    }
    if(!/^https?:\/\//i.test(address))address=nori.url.resolve(address,(input.settings.host || endpoints.api.baseURL).replace(/\/?$/,'/'));
    const parsed = nori.url.parse(address), endpoint = endpointFor(address);
    const bindings=[], query=[];
    for (const [key,value] of nori.url.parse(address).query) {
      const bound=bind(value,'query',key,bindings); if(bound!==undefined)query.push([key,bound]);
    }
    const hash=address.indexOf('#'); if(hash>=0)address=address.slice(0,hash);
    address=address.split('?')[0];
    // Some GBK-labeled sites emit valid four-byte GB18030 characters; decoding stays strict.
    const charset=options.charset?.toLowerCase()==='gbk'?'gb18030':options.charset;
    const request={endpoint,method:(options.method || 'GET').toUpperCase(),url:address,query,headers:{},...(charset?{charset}:{}),...(options.responseType?{responseType:options.responseType}:{})};
    if (endpoint==='api' && Object.hasOwn(input.sessionStatus,'member')) request.session='member';
    for (const [key,value] of Object.entries(options.headers || {})) {
      if (marker(value)) { if(key.toLowerCase()!=='x-api-key')nori.fail('unsupported_feature','凭据请求头没有声明原生槽','/request/headers');continue; }
      if (['cookie','authorization','host','x-api-key'].includes(key.toLowerCase())) {
        if (value) nori.fail('unsupported_feature','请求头必须使用原生会话','/request/headers');
        continue;
      }
      request.headers[key]=String(value);
    }
    if (options.body !== undefined && options.body !== null) {
      let body=options.body;
      const type=Object.entries(request.headers).find(([key])=>key.toLowerCase()==='content-type')?.[1] || '';
      if(typeof body==='string' && /json/i.test(type)) { try {body=JSON.parse(body);}catch{nori.fail('value_invalid','','/request/json');} }
      if(body && typeof body==='object') {
        request.json={};
        for(const [key,value] of Object.entries(body)) {const bound=bind(value,'json',key,bindings);if(bound!==undefined)request.json[key]=bound;}
      } else if(typeof body==='string' && (/^[^=]+=[\s\S]*/.test(body)) && !/^\s*[\[{]/.test(body)) {
        const legacyCharset=charset && !/^(?:utf-?8|auto)$/i.test(charset);
        const form=[];
        for(const pair of body.split('&')) {
          const index=pair.indexOf('='); const key=decodeURIComponent((index<0?pair:pair.slice(0,index)).replace(/\+/g,' '));
          const value=decodeURIComponent((index<0?'':pair.slice(index+1)).replace(/\+/g,' '));
          const bound=bind(value,'form',key,bindings);if(bound!==undefined)form.push([key,bound]);
          else if(legacyCharset)nori.fail('unsupported_feature','非 UTF-8 字符集的凭据表单需要原生字段绑定','/request/form');
        }
        if(legacyCharset) {
          const encoded=form.map(([key,value])=>encodeFormComponent(key,charset)+'='+encodeFormComponent(value,charset)).join('&');
          request.text=encoded;
          request.headers['Content-Type']='application/x-www-form-urlencoded; charset='+charset;
        } else request.form=form;
      } else request.text=String(body);
    }
    if (bindings.length) request.credentialBindings=bindings;
    return request;
  }
  async function requestDocument(address, options) {const response=await nori.http.request(requestOptions(address,options));return {value:response.body,url:response.url};}
  async function requestText(address, options) { return (await nori.http.request(requestOptions(address,options))).body; }
  async function requestResponse(method,address,body,headers) {
    let options={};
    if(method==='post')options={method:'POST',body,headers};
    else if(method==='head')options={method:'HEAD',headers:body};
    else options={headers:body};
    const response=await nori.http.request(requestOptions(address,options));
    return {body:()=>response.body,code:()=>response.status,url:()=>response.url,headers:()=>response.headers};
  }
  async function requestAll(addresses) {
    const results=[];
    for(const address of addresses) {nori.signal.throwIfAborted();results.push(await requestResponse('get',address));}
    return results;
  }
  function decodeTextHex(value) { return nori.codec.decode(nori.codec.fromHex(String(value))); }
  function encodeTextHex(value) { return nori.codec.toHex(nori.codec.encode(String(value))); }
  function encodeTextBase64(value) {
    const match=marker(value);
    if(match) {if(match[2]!=='plain')nori.fail('unsupported_feature','不支持重复编码凭据','/codec');return secret(match[1],'base64');}
    return nori.codec.base64Encode(String(value));
  }
  function decodeTextBase64(value) {
    const match=marker(value);
    if(match) {if(match[2]!=='base64')nori.fail('unsupported_feature','凭据不是 Base64 槽','/codec');return secret(match[1],'plain');}
    return nori.codec.base64Decode(String(value));
  }
  function symmetric(transformation,key,iv) {
    const algorithm={'AES/CBC/PKCS5PADDING':'AES-CBC','DES/CBC/PKCS5PADDING':'DES-CBC','DES/ECB/PKCS5PADDING':'DES-ECB'}[String(transformation).toUpperCase()];
    if(!algorithm)nori.fail('unsupported_feature','加密算法未映射','/crypto/algorithm');
    const cipher={algorithm,key:nori.codec.encode(String(key)),iv:nori.codec.encode(String(iv))};
    const bytes=value=>typeof value==='string'?nori.codec.fromBase64(value):value;
    const plaintext=value=>{const result=String(value);if(result.includes('@nori-secret:'))nori.fail('unsupported_feature','凭据签名需要单独的原生签名槽','/crypto/credential');return nori.codec.encode(result);};
    return {
      async encryptBase64(value){return nori.codec.toBase64(await nori.crypto.encrypt({...cipher,data:plaintext(value)}));},
      async encryptHex(value){return nori.codec.toHex(await nori.crypto.encrypt({...cipher,data:plaintext(value)}));},
      async encrypt(value){return nori.crypto.encrypt({...cipher,data:plaintext(value)});},
      async decryptStr(value){return nori.codec.decode(await nori.crypto.decrypt({...cipher,data:bytes(value)}));},
      async decrypt(value){return nori.crypto.decrypt({...cipher,data:bytes(value)});}
    };
  }
  async function desEncodeToBase64String(value,key,transformation,iv='') {
    return symmetric(transformation,key,iv).encryptBase64(String(value));
  }
  function clientID() {
    let id=nori.state.get('client-id');
    if(typeof id!=='string'){id=nori.codec.toHex(nori.crypto.randomBytes(16));nori.state.set('client-id',id);}
    return id;
  }
  function formatTime(timestamp) {
    const date=new Date(Number(timestamp));
    const pad=n=>String(n).padStart(2,'0');
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }
  async function md5Encode(value) {return nori.codec.toHex(await nori.crypto.digest('MD5',nori.codec.encode(String(value))));}
  async function md5Encode16(value) {return (await md5Encode(value)).slice(8,24);}
  function randomUUID() {
    const bytes=nori.crypto.randomBytes(16);bytes[6]=(bytes[6]&0x0f)|0x40;bytes[8]=(bytes[8]&0x3f)|0x80;
    const hex=nori.codec.toHex(bytes);return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  }
  async function hmacHex(value,algorithm,key) {
    const normalized=String(algorithm).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const data=nori.codec.encode(String(value)),secretBytes=nori.codec.encode(String(key));
    let digest;
    if(normalized==='HMACMD5') {
      let keyBytes=secretBytes;if(keyBytes.length>64)keyBytes=await nori.crypto.digest('MD5',keyBytes);
      const inner=new Uint8Array(64+data.length),outer=new Uint8Array(64+16);
      for(let index=0;index<64;index++) {const byte=keyBytes[index]||0;inner[index]=byte^0x36;outer[index]=byte^0x5c;}
      inner.set(data,64);outer.set(await nori.crypto.digest('MD5',inner),64);
      digest=await nori.crypto.digest('MD5',outer);
    } else {
      const algorithms={HMACSHA1:'SHA-1',HMACSHA256:'SHA-256',HMACSHA512:'SHA-512'},mapped=algorithms[normalized];
      if(!mapped)nori.fail('unsupported_feature','HMAC 算法未映射','/crypto/algorithm');
      digest=await nori.crypto.hmac(mapped,secretBytes,data);
    }
    return nori.codec.toHex(digest);
  }
  function formatTimeUTC(timestamp,format='yyyy-MM-dd HH:mm:ss',offset=0) {
    let milliseconds=Number(timestamp);if(!Number.isFinite(milliseconds))return '';
    if(Math.abs(milliseconds)<100000000000)milliseconds*=1000;
    const date=new Date(milliseconds+Number(offset||0)*3600000),pad=(value,size=2)=>String(value).padStart(size,'0');
    const fields={yyyy:String(date.getUTCFullYear()),MM:pad(date.getUTCMonth()+1),dd:pad(date.getUTCDate()),HH:pad(date.getUTCHours()),mm:pad(date.getUTCMinutes()),ss:pad(date.getUTCSeconds()),SSS:pad(date.getUTCMilliseconds(),3)};
    return String(format).replace(/yyyy|SSS|MM|dd|HH|mm|ss/g,token=>fields[token]);
  }
  function toNumChapter(value) {
    const digits={'零':0,'〇':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
    const units={'十':10,'百':100,'千':1000,'万':10000};let total=0,section=0,number=0,found=false;
    for(const character of String(value)) {
      if(Object.hasOwn(digits,character)){number=digits[character];found=true;continue;}
      const unit=units[character];if(!unit)continue;found=true;
      if(unit===10000){section+=number;total+=(section||1)*unit;section=0;number=0;}
      else {section+=(number||1)*unit;number=0;}
    }
    return found?String(total+section+number):String(value);
  }
  async function mapAsync(array,fn) {const values=[];for(let i=0;i<array.length;i++){nori.signal.throwIfAborted();values.push(await fn(array[i],i,array));}return values;}
  async function eachAsync(array,fn) {await mapAsync(array,fn);}
  async function filterAsync(array,fn) {const flags=await mapAsync(array,fn);return array.filter((_,i)=>flags[i]);}
  function firstValue(selectors) {for(const select of selectors){const value=select();if(value!==null && value!==undefined && value!=='' && (!Array.isArray(value)||value.length))return value;}return null;}
  function concatValues(selectors) {const values=selectors.map(fn=>fn()).filter(x=>x!==null&&x!==undefined);return values.some(Array.isArray)?values.flat():values.map(String).join('\n');}
  function interleaveValues(selectors) {const arrays=selectors.map(fn=>{const value=fn();return Array.isArray(value)?value:value===null?[]:[value];});const result=[];for(let i=0;i<Math.max(0,...arrays.map(a=>a.length));i++)for(const a of arrays)if(i<a.length)result.push(a[i]);return result;}
  function queryJSON(value,path,all=false) {
    if(typeof value==='string'){try{value=JSON.parse(value);}catch{nori.fail('value_invalid','响应不是 JSON','/response/json');}}
    const result=nori.json.query(value,path,{all});
    return all && result.length===1 && Array.isArray(result[0])?result[0]:result;
  }
  const nodeHandles=new WeakSet(), documents=new Map();
  function queryValue(value,key,all=false) {
    const handle=value && typeof value==='object'?(nodeHandles.has(value)?value:legacyWrappers.get(value)):null;
    if(handle) {
      const mode=key==='text'||key==='textNodes'?'text':key==='ownText'?'ownText':key==='html'?'html':key;
      const result=mode==='text'?nori.dom.text(handle):mode==='ownText'?nori.dom.ownText(handle):mode==='html'?nori.dom.html(handle):nori.dom.attr(handle,mode);
      return all?[result]:result;
    }
    return queryJSON(value,'$.'+key,all);
  }
  function createLegacyJsoup(currentBase=()=> '') {
    const wrappers=new WeakMap();
    const wrapperNodes=new WeakMap();
    function sameNode(left,right) {
      const a=wrapperNodes.get(left)||left,b=wrapperNodes.get(right)||right;
      return a===b||a?.handle!==undefined&&a?.handle===b?.handle;
    }
    function elements(nodes) {
      const values=nodes.map(node=>wrapNode(node));
      Object.defineProperties(values,{
        size:{value:()=>values.length},
        get:{value:index=>values[index] || null},
        first:{value:()=>values[0] || null},
        last:{value:()=>values[values.length-1] || null},
        select:{value:selector=>elements(values.flatMap(value=>value.select(selector)))},
        toArray:{value:()=>values.slice()},
        indexOf:{value:node=>values.findIndex(value=>sameNode(value,node))},
        contains:{value:node=>values.some(value=>sameNode(value,node))},
        eachText:{value:()=>{const texts=values.map(value=>value.text());Object.defineProperties(texts,{size:{value:()=>texts.length},get:{value:index=>texts[index]??null},first:{value:()=>texts[0]??null},last:{value:()=>texts[texts.length-1]??null}});return texts;}},
        text:{value:()=>values.map(value=>value.text()).filter(Boolean).join(' ')},
        attr:{value:name=>values[0]?.attr(name) || ''},
        html:{value:()=>values.map(value=>value.html()).join('')},
        remove:{value:()=>values},
        toString:{value:()=>values.map(String).join('')}
      });
      return values;
    }
    function wrapNode(node,base='') {
      if(!node)return null;
      let wrapped=wrappers.get(node);if(wrapped)return wrapped;
      const activeBase=base || currentBase() || '';
      wrapped={
        select:selector=>elements(nori.dom.selectAll(node,String(selector))),
        getAllElements:()=>elements([...new Set([node,...nori.dom.selectAll(node,'*')])]),
        parent:()=>{const selected=queryDOM(node,'..','node',false,'xpath');return selected?wrapNode(selected,activeBase):null;},
        parents:()=>elements(queryDOM(node,'ancestor::*','node',true,'xpath')),
        children:()=>elements(queryDOM(node,'./*','node',true,'xpath')),
        elementSiblingIndex:()=>Number(nori.dom.xpath(node,'count(preceding-sibling::*)',{read:'text'}))||0,
        tagName:()=>String(nori.dom.xpath(node,'name()',{read:'text'})||''),
        text:()=>nori.dom.text(node),
        html:()=>nori.dom.html(node),
        attr:name=>{
          name=String(name);
          if(name.startsWith('abs:')) {
            const relative=nori.dom.attr(node,name.slice(4));
            if(relative && activeBase) {try{return nori.url.resolve(relative,activeBase);}catch{}}
            return relative || '';
          }
          return nori.dom.attr(node,name) || '';
        },
        remove(){return this;},
        toString:()=>nori.dom.html(node)
      };
      wrappers.set(node,wrapped);wrapperNodes.set(wrapped,node);return wrapped;
    }
    function adapt(value,base='') {
      if(value&&typeof value==='object'&&wrapperNodes.has(value))return wrapNode(wrapperNodes.get(value),base);
      if(value&&typeof value==='object'&&nodeHandles.has(value))return wrapNode(value,base);
      if(Array.isArray(value)&&value.every(node=>node&&typeof node==='object'&&(nodeHandles.has(node)||wrapperNodes.has(node))))return elements(value.map(node=>wrapperNodes.get(node)||node));
      return value;
    }
    return {parse:(html,base)=>wrapNode(nori.dom.parse(String(html)),base),fromNodes:nodes=>elements(nodes),adapt,unwrap:value=>wrapperNodes.get(value)||value,isNode:value=>!!value&&typeof value==='object'&&(wrapperNodes.has(value)||nodeHandles.has(value))};
  }
  const legacyWrappers=new WeakMap();
  function legacyInput(value,base='') {
    const adapter=createLegacyJsoup(()=>base),existing=value&&typeof value==='object'?legacyWrappers.get(value):null;
    const adapted=adapter.adapt(existing||value);
    if(Array.isArray(adapted)&&adapted.length&&adapted.every(value=>adapter.isNode(value))) {
      legacyWrappers.set(adapted,adapted.map(value=>adapter.unwrap(value)));
    } else if(adapter.isNode(adapted)) {
      legacyWrappers.set(adapted,adapter.unwrap(adapted));
    }
    return adapted;
  }
  function document(value) {
    if(value&&typeof value==='object'&&legacyWrappers.has(value))value=legacyWrappers.get(value);
    if(value && typeof value==='object' && nodeHandles.has(value))return value;
    const text=String(value);if(!documents.has(text)){const root=nori.dom.parse(text);documents.set(text,root);nodeHandles.add(root);}return documents.get(text);
  }
  function queryDOM(value,selector,mode,all=false,kind='css') {
    if(value&&typeof value==='object'&&legacyWrappers.has(value)) {
      const underlying=legacyWrappers.get(value);
      if(Array.isArray(underlying)) {
        const selected=underlying.flatMap(node=>queryDOM(node,selector,mode,true,kind));
        return all?selected:selected.length?selected[0]:null;
      }
      value=underlying;
    }
    const root=document(value);
    if(kind==='xpath') {
      const result=nori.dom.xpath(root,selector,{all,...(mode==='node'?{read:'node'}:mode==='text'||mode==='html'?{read:mode}:{attr:mode})});
      if(mode==='node')for(const node of Array.isArray(result)?result:result?[result]:[])if(node&&typeof node==='object')nodeHandles.add(node);
      return result;
    }
    let nodes;
    const stages=selector.split('\u001f');
    if(stages.length>1||/:nori-(?:index|exclude)\(/.test(selector)) {
      nodes=[root];
      for(const stage of stages) {
        const match=/^(.*):nori-(index|exclude)\((-?\d+(?::-?\d+)*)\)$/.exec(stage.trim());
        const css=match?match[1]:stage;
        const indexes=match?match[3].split(':').map(Number):[];
        const selected=[];
        for(const parent of nodes) {
          const values=nori.dom.selectAll(parent,css);
          if(!match) selected.push(...values);
          else {
            const positions=indexes.map(index=>index<0?values.length+index:index);
            if(match[2]==='exclude') {
              const excluded=new Set(positions);
              selected.push(...values.filter((_,index)=>!excluded.has(index)));
            } else {
              for(const index of positions)if(values[index]!==undefined)selected.push(values[index]);
            }
          }
        }
        nodes=selected;
      }
    } else nodes=nori.dom.selectAll(root,selector);
    for(const node of nodes)nodeHandles.add(node);
    const read=node=>mode==='node'?node:mode==='text'?nori.dom.text(node):mode==='html'?nori.dom.html(node):nori.dom.attr(node,mode);
    return all?nodes.map(read):nodes.length?read(nodes[0]):null;
  }
  function legacyGetElements(value,selector,base='') {
    if(value&&typeof value==='object'&&legacyWrappers.has(value))value=legacyWrappers.get(value);
    selector=String(selector || '').trim();
    if(selector.startsWith('$')) {
      const selected=queryJSON(value,selector,true);
      return Array.isArray(selected)?selected:selected===null||selected===undefined?[]:[selected];
    }
    if(selector.startsWith('@xpath:'))return queryDOM(value,selector.slice(7),'node',true,'xpath');
    if(selector.startsWith('@@'))selector=selector.slice(2);
    else if(/^@css:/i.test(selector))selector=selector.slice(5);
    const stages=selector.split('@').filter(Boolean).map(stage=>{
      const suffix=/^(.*?)(?:\.(-?\d+(?::-?\d+)*)|!(-?\d+(?::-?\d+)*))$/.exec(stage.trim());
      let current=stage.trim(),index='';
      if(suffix){current=suffix[1].trim();index=`:nori-${suffix[3]?'exclude':'index'}(${suffix[2]||suffix[3]})`;}
      if(current.startsWith('class.'))current='.'+current.slice(6).trim().split(/\s+/).join('.');
      else if(current.startsWith('id.'))current='#'+current.slice(3).trim();
      else if(current.startsWith('tag.'))current=current.slice(4).trim();
      else if(current.startsWith('text.'))current=':contains('+current.slice(5)+')';
      return current+index;
    }).join('\u001f');
    const nodes=queryDOM(value,stages,'node',true);
    return createLegacyJsoup(()=>base).fromNodes(nodes);
  }
  function resource(address) {
    const options=requestOptions(address);
    const parsed=nori.url.parse(options.url);const pairs=options.query || [];
    const url=options.url+(pairs.length?'?'+pairs.map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v??'')).join('&'):'');
    return {url,endpoint:options.endpoint,...(options.session?{session:options.session}:{}),...(options.credentialBindings?.length?{credentialBindings:options.credentialBindings}:{})};
  }
  return {requestDocument,requestText,requestResponse,requestAll,requestOptions,resource,secret,decodeTextHex,encodeTextHex,decodeTextBase64,encodeTextBase64,symmetric,desEncodeToBase64String,clientID,randomUUID,formatTime,md5Encode,md5Encode16,hmacHex,formatTimeUTC,toNumChapter,mapAsync,eachAsync,filterAsync,firstValue,concatValues,interleaveValues,queryJSON,queryValue,queryDOM,createLegacyJsoup,legacyGetElements,legacyInput,
    browserAgent:()=> 'Mozilla/5.0 AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'};
}
