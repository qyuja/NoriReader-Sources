import {createPrograms} from './programs.js';
const rules = {"search": {"author": "ruleSearch_author", "bookList": "ruleSearch_bookList", "bookUrl": "ruleSearch_bookUrl", "coverUrl": "ruleSearch_coverUrl", "intro": "ruleSearch_intro", "kind": "ruleSearch_kind", "lastChapter": "ruleSearch_lastChapter", "name": "ruleSearch_name", "wordCount": "ruleSearch_wordCount"}, "catalog": {"author": "ruleExplore_author", "bookList": "ruleExplore_bookList", "bookUrl": "ruleExplore_bookUrl", "coverUrl": "ruleExplore_coverUrl", "intro": "ruleExplore_intro", "kind": "ruleExplore_kind", "lastChapter": "ruleExplore_lastChapter", "name": "ruleExplore_name", "wordCount": "ruleExplore_wordCount"}, "detail": {"author": "ruleBookInfo_author", "coverUrl": "ruleBookInfo_coverUrl", "intro": "ruleBookInfo_intro", "lastChapter": "ruleBookInfo_lastChapter", "name": "ruleBookInfo_name", "tocUrl": "ruleBookInfo_tocUrl", "wordCount": "ruleBookInfo_wordCount"}, "chapters": {"chapterList": "ruleToc_chapterList", "chapterName": "ruleToc_chapterName", "chapterUrl": "ruleToc_chapterUrl"}, "content": {"content": "ruleContent_content", "imageStyle": "ruleContent_imageStyle"}, "searchRequest": "searchUrl", "discovery": "exploreUrl", "catalogHomepage": true};

const replacement = "";
function kind(input) {return input.book?.kind || input.contentKind || input.settings.mode || 'novel';}
function rows(value,nori) {
  if(typeof value==='string'){try{value=JSON.parse(value);}catch{nori.fail('value_invalid','条目规则未返回 JSON','/items');}}
  if(Array.isArray(value))return value;
  if(value && typeof value==='object')return [value];
  if(value===null || value===undefined)return [];
  nori.fail('value_invalid','条目规则必须返回数组或对象','/items');
}
function text(value) {return value===null || value===undefined?'':Array.isArray(value)?value.join(','):typeof value==='object'?JSON.stringify(value):String(value);}
function required(value,nori,path) {const result=text(value).trim();if(!result)nori.fail('missing_required','缺少来源标识或标题',path);return result;}
function dataURL(name,value,nori) {
  if(typeof value==='string')return `data:;base64,${nori.codec.base64Encode(value)}`;
  return `data:${name};base64,${nori.codec.base64Encode(JSON.stringify(value))},{"type":"susan"}`;
}
function decodeLocator(address,nori) {
  if(!address.startsWith('data:'))return {url:address};
  const match=/^data:([^;]*);base64,([^,]+)/.exec(address);
  if(!match)nori.fail('value_invalid','内部定位格式无效','/locator');
  let decoded;
  try{decoded=nori.codec.base64Decode(match[2]);}catch{nori.fail('value_invalid','内部定位数据不是 Base64','/locator');}
  if(!match[1])return decoded;
  try{return JSON.parse(decoded);}catch{nori.fail('value_invalid','内部定位数据不是 JSON','/locator');}
}
async function load(programs,address,nori) {
  if(address.startsWith('data:')) {
    const decoded=decodeLocator(address,nori),value=typeof decoded==='string'?decoded:JSON.stringify(decoded);
    return {value:nori.codec.toHex(nori.codec.encode(value)),url:address};
  }
  return programs.requestDocument(address);
}
async function apply(programs,name,value,context={}) {return name?await programs[name](value,context):null;}
async function fields(programs,map,value,context={}) {
  const result={},entries=Object.entries(map).sort(([a],[b])=>Number(!['name','chapterName'].includes(a))-Number(!['name','chapterName'].includes(b)));
  for(const [name,fn] of entries){if(['bookList','chapterList','init','tocUrl','downloadUrls'].includes(name))continue;result[name]=await apply(programs,fn,value,{...context,data:value});}return result;
}
function rowValue(programs,row,keys,selector,mode) {
  if(!row || typeof row!=='object')return null;
  for(const key of keys) {
    const value=programs.queryValue(row,key,false);
    if(value!==null && value!==undefined && text(value).trim())return value;
  }
  if(Object.hasOwn(row,'handle')) {
    const value=programs.queryDOM(row,selector,mode,false);
    if(value!==null && value!==undefined && text(value).trim())return value;
    const ownText=programs.queryValue(row,'text',false);
    if(mode==='text' && ownText!==null && ownText!==undefined && text(ownText).trim())return ownText;
  }
  return null;
}
function summary(value,nori) {
  const plain=text(value);if(!/[<>]|&(?:nbsp|amp|lt|gt);/.test(plain))return plain;
  const doc=nori.dom.parse(plain);try{return nori.dom.text(doc);}finally{nori.dom.free(doc);}
}
function asset(programs,url,id,role,nori,optional=false) {
  if(!url)return undefined;
  if(optional && /^data:/i.test(text(url)))return undefined;
  let source;
  try{source=programs.resource(text(url));}catch(error){if(optional && (error.code==='access_denied' || error.code==='value_invalid' && error.path==='/url'))return undefined;throw error;}
  return {id,role,mediaType:'application/octet-stream',source};
}
async function toBook(programs,map,row,input,nori) {
  if(['audio','video'].includes(row?.tab))nori.fail('unsupported_feature','源返回了未转换的媒体类型','/book/kind');
  const values=await fields(programs,map,row);
  const address=required(values.bookUrl || rowValue(programs,row,['bookUrl','book_url','detailUrl','url','href','link'],'a','href'),nori,'/book/locator');
  const decoded=decodeLocator(address,nori);
  const locator=address.startsWith('data:')?{parameters:decoded}:{url:nori.url.resolve(address,programs.baseURL)};
  if(['audio','video'].includes(decoded.tab))nori.fail('unsupported_feature','','/book/kind');
  const provider=decoded.source || row?.source || '';
  const identity=required(decoded.url || decoded.book_url || address,nori,'/book/locator/url');
  const id=await nori.codec.digest('SHA-256',provider+'\0'+identity);
  const title=values.name || rowValue(programs,row,['title','name','bookName','book_name','label'],'a','text');
  const book={id,title:required(title,nori,'/book/title'),kind:row?.tab==='comic'?'comic':kind(input),locator};
  if(values.author)book.authors=[text(values.author)];
  if(values.intro)book.summary=summary(values.intro,nori);
  const cover=asset(programs,values.coverUrl,id+':cover','cover',nori,true);if(cover)book.cover=cover;
  const tags=Array.isArray(values.kind)?values.kind.filter(x=>typeof x==='string'):text(values.kind).split(',').map(x=>x.trim()).filter(Boolean);
  const attributes=[];
  if(values.wordCount)attributes.push({name:'字数',value:text(values.wordCount)});
  if(values.lastChapter)attributes.push({name:'最新章节',value:text(values.lastChapter)});
  if(tags.length || attributes.length)book.metadata={...(tags.length?{tags}:{}),...(attributes.length?{attributes}:{})};
  return book;
}
async function page(items,input,nori,programs,url,rowCount) {
  if(!url || !url.includes('@nori-page:'))return {items,next:null};
  const options=programs.requestOptions(url);
  const limit=Number(options.query.find(([key])=>key==='limit' || key==='page_count')?.[1]);
  if(!Number.isSafeInteger(limit) || limit<1 || rowCount<limit)return {items,next:null};
  const hash=await nori.codec.digest('SHA-256',JSON.stringify(items.map(x=>x.id)));
  if(items.length && input.cursor?.hash===hash)nori.fail('value_invalid','服务返回了重复页，已停止继续加载','/pagination/repeated-page');
  return {items,next:items.length?{kind:'token',value:{page:(input.cursor?.page || input.page)+1,hash}}:null};
}
function addBook(items,book) {if(!items.some(item=>item.id===book.id))items.push(book);}
async function operation_search(input,nori) {
  const programs=createPrograms(input,nori);
  const address=input.cursor?.url || required(await apply(programs,rules.searchRequest,'',{}),nori,'/request/url');
  const response=await load(programs,address,nori);
  const selected=rows(await apply(programs,rules.search.bookList,response.value,{url:response.url}),nori);
  const items=[];for(const row of selected)addBook(items,await toBook(programs,rules.search,row,input,nori));
  const next=explicitListNext(response.value,response.url,nori);
  return {items,next:next?{kind:'token',value:{url:next}}:null};
}
async function directories(input,nori,programs) {
  const key='directories:'+JSON.stringify([input.settings,input.contentKind,input.sessionStatus]);
  const cached=nori.cache.get(key);if(Array.isArray(cached))return cached;
  const entries=rows(await apply(programs,rules.discovery,'',{}),nori),choices=[];
  for(const entry of entries) {
    if(!entry || entry.type || typeof entry.url!=='string' || !entry.url.trim() || !entry.title || entry.url.includes('jj_signin'))continue;
    const id=await nori.codec.digest('SHA-256',entry.title+'\0'+entry.url);
    if(!choices.some(x=>x.id===id))choices.push({id,title:String(entry.title),url:entry.url});
  }
  nori.cache.set(key,choices,{ttlMs:300000});return choices;
}
async function operation_filters(input,nori) {
  if(input.scope==='search')return {fields:[]};
  const programs=createPrograms(input,nori),choices=await directories(input,nori,programs);
  return {fields:choices.length?[{id:'directory',title:'分类',control:'select',defaultValue:choices[0].id,options:choices.map(x=>({value:x.id,title:x.title}))}]:[]};
}
async function operation_catalog(input,nori) {
  const programs=createPrograms(input,nori),choices=await directories(input,nori,programs);
  if(!choices.length) {
    if(!rules.catalogHomepage)return {items:[],next:null};
    const address=input.settings.host || programs.baseURL,response=await load(programs,address,nori);
    const selectedRows=rows(await apply(programs,rules.catalog.bookList,response.value,{url:response.url}),nori);
    const items=[];for(const row of selectedRows)addBook(items,await toBook(programs,rules.catalog,row,input,nori));
    return page(items,input,nori,programs,address,selectedRows.length);
  }
  const selected=input.filters.directory?choices.find(x=>x.id===input.filters.directory):choices[0];
  if(!selected)nori.fail('value_invalid','分类已改变','/filters/directory');
  const address=input.cursor?.url || selected.url;
  const response=await load(programs,address,nori);
  const selectedRows=rows(await apply(programs,rules.catalog.bookList,response.value,{url:response.url}),nori);
  const items=[];for(const row of selectedRows)addBook(items,await toBook(programs,rules.catalog,row,input,nori));
  const next=explicitListNext(response.value,response.url,nori);
  if(next)return {items,next:{kind:'token',value:{url:next}}};
  return page(items,input,nori,programs,address,selectedRows.length);
}
async function operation_detail(input,nori) {
  const programs=createPrograms(input,nori);
  const address=input.book.locator.parameters?dataURL('detailsUrl',input.book.locator.parameters,nori):input.book.locator.url;
  const response=await load(programs,address,nori);
  const data=rules.detail.init?await apply(programs,rules.detail.init,response.value,{url:address}):response.value;
  const values=await fields(programs,rules.detail,data,{url:address});
  const book={...input.book,title:required(values.name || input.book.title,nori,'/book/title')};
  if(values.author)book.authors=[text(values.author)];if(values.intro)book.summary=summary(values.intro,nori);
  const cover=asset(programs,values.coverUrl,book.id+':cover','cover',nori,true);if(cover)book.cover=cover;
  const editions=[];
  if(programs.book.type===128 || data?.tab==='download') {
    if(!rules.detail.downloadUrls)nori.fail('unsupported_feature','文件版本没有下载规则','/editions');
    editions.push({id:'file',title:'电子书文件',kind:'file',resource:{id:book.id+':file',mediaType:'application/octet-stream',role:'publication',source:{locator:{download:data}}}});
  } else {
    let catalogAddress=rules.detail.tocUrl?await apply(programs,rules.detail.tocUrl,data,{url:address,data}):address;
    if(!text(catalogAddress).trim())catalogAddress=address;
    catalogAddress=required(catalogAddress,nori,'/edition/locator');
    const decoded=decodeLocator(catalogAddress,nori);
    const catalog=catalogAddress.startsWith('data:')?{parameters:decoded}:{url:nori.url.resolve(catalogAddress,address)};
    if(['audio','video'].includes(decoded.tab))nori.fail('unsupported_feature','此版本不是小说或漫画','/editions');
    editions.push({id:'online',title:'在线阅读',kind:'chapters',locator:{catalog}});
  }
  return {book,editions};
}
async function operation_chapters(input,nori) {
  const programs=createPrograms(input,nori),catalog=input.edition.locator?.catalog;
  if(!catalog)nori.fail('missing_required','','/edition/locator/catalog');
  const address=input.cursor?.url || (catalog.parameters?dataURL('catalogUrl',catalog.parameters,nori):catalog.url),response=await load(programs,address,nori);
  const selected=rows(await apply(programs,rules.chapters.chapterList,response.value,{url:address}),nori),items=[],seenIDs=new Set();
  for(const row of selected) {
    const chapterFields={...rules.chapters};delete chapterFields.nextTocUrl;
    const values=await fields(programs,chapterFields,row,{url:response.url});
    const chapterName=values.chapterName || rowValue(programs,row,['title','name','chapterName','chapter_name','text'],'a','text');
    const titleText=text(chapterName).trim();
    if(!titleText)continue;
    const title=required(titleText,nori,'/chapter/title');
    if([true,'true',1,'1'].includes(values.isVolume)){
      const id='section:'+await nori.codec.digest('SHA-256',title);
      if(!seenIDs.has(id)){seenIDs.add(id);items.push({kind:'section',id,title});}
      continue;
    }
    const chapterAddress=required(values.chapterUrl || rowValue(programs,row,['chapterUrl','url','href','link'],'a','href'),nori,'/chapter/locator');
    const parameters=decodeLocator(chapterAddress,nori);
    const locator=chapterAddress.startsWith('data:')?{parameters}:{url:nori.url.resolve(chapterAddress,address)};
    // Browser comment addresses can carry a third-party login token; they do not belong in locator data.
    delete parameters.commentUrl;
    const stable=parameters.cid || parameters.item_id || parameters.chapterid || parameters.chapterId || parameters.url;
    const id=await nori.codec.digest('SHA-256',input.book.id+'\0'+required(stable,nori,'/chapter/id'));
    if(seenIDs.has(id))continue;
    seenIDs.add(id);
    const vip=[true,'true',1,'1'].includes(values.isVip),paid=[true,'true',1,'1'].includes(values.isPay);
    items.push({kind:'chapter',id,title,locator,access:{state:vip&&!paid?'unknown':'available',...(vip?{reason:'VIP'}:{})}});
  }
  const chapters=items.filter(item=>item.kind==='chapter'),total=chapters.length;
  for(let i=0;i<total-1;i++){const next=chapters[i+1].locator?.url;if(next)chapters[i].locator.nextChapterURL=next;}
  for(let index=0;index<total;index++) {
    chapters[index].locator.legacyIndex=(input.cursor?.offset || 0)+index;
    chapters[index].locator.legacyTotalChapterNum=total;
  }
  const nextRule=rules.chapters.nextTocUrl?await apply(programs,rules.chapters.nextTocUrl,response.value,{url:response.url}):null;
  const next=resolvedPageLink(nextRule,response.url,nori);
  return {items,next:next?{kind:'token',value:{url:next,offset:(input.cursor?.offset || 0)+chapters.length}}:null};
}
async function operation_content(input,nori) {
  const programs=createPrograms(input,nori),parameters=input.chapter.locator?.parameters;
  if(!input.chapter.locator)nori.fail('missing_required','','/chapter/locator');
  let address=parameters?dataURL('chapterUrl',parameters,nori):input.chapter.locator.url;
  const seen=new Set(),blocks=[],assets={};
  while(address) {
    nori.signal.throwIfAborted();
    if(seen.has(address))nori.fail('value_invalid','章节续页发生循环','/content/next');
    seen.add(address);
    const response=await load(programs,address,nori);
    let body=await apply(programs,rules.content.content,response.value,{url:response.url});
    if(typeof body!=='string')nori.fail('value_invalid','正文规则没有返回文字','/content');
    if(replacement) {
      const pieces=replacement.startsWith('##')?replacement.slice(2).split('##'):replacement.split('##');
      body=body.replace(new RegExp(pieces[0],'g'),pieces[1] || '');
    }
    const extracted=nori.content.blocks(body,{format:/<[^>]+>/.test(body)?'html':'text',baseURL:response.url});
    if(!extracted.blocks.length)nori.fail('value_invalid','正文页为空','/content');
    // Each page's generated IDs are local. Rename references before merging pages.
    const prefix='part:'+seen.size+':';
    for(const [id,asset] of Object.entries(extracted.assets || {})) {assets[prefix+id]={...asset,id:prefix+id};}
    for(const block of extracted.blocks)blocks.push({...block,...(block.id?{id:prefix+block.id}:{}),...(block.asset?{asset:prefix+block.asset}:{})});
    const nextRule=rules.content.nextContentUrl?await apply(programs,rules.content.nextContentUrl,response.value,{url:response.url}):null;
    const next=resolvedPageLink(nextRule,response.url,nori);
    address=next && next!==input.chapter.locator.nextChapterURL ? next : null;
  }
  return {id:input.chapter.id,chapterID:input.chapter.id,kind:'novel',title:input.chapter.title,blocks,assets};
}
async function operation_resolveResource(input,nori) {
  if('url' in input.asset.source)return input.asset.source;
  const data=input.asset.source.locator.download;
  if(!data)nori.fail('unsupported_feature','','/asset/locator');
  const programs=createPrograms(input,nori);
  const url=required(await apply(programs,rules.detail.downloadUrls,data,{data}),nori,'/resource/url');
  return programs.resource(url);
}

function resolvedPageLink(value, current, nori) {
  const candidates=Array.isArray(value)?value:[value];
  const result=[];
  for(const candidate of candidates) {
    const raw=text(candidate).trim();
    if(!raw || /^(?:javascript:|#|null$|undefined$)/i.test(raw))continue;
    const address=nori.url.resolve(raw,current);
    if(address!==current && !result.includes(address))result.push(address);
  }
  return result[0] || null;
}
function explicitListNext(body, address, nori) {
  if(typeof body!=='string' || !/<(?:html|body|a|div|ul)\b/i.test(body))return null;
  const doc=nori.dom.parse(body);
  try {
    const links=nori.dom.selectAll(doc,'a[href]');
    for(const link of links) {
      const label=nori.dom.text(link).trim(),rel=nori.dom.attr(link,'rel');
      if(rel==='next' || /^(?:下一页|下页|Next|Next Page)[\s»›>]*$/i.test(label)) {
        const next=resolvedPageLink(nori.dom.attr(link,'href'),address,nori);
        if(next)return next;
      }
    }
    return null;
  } finally {nori.dom.free(doc);}
}

export async function search(input,nori) {try {return await operation_search(input,nori);}catch(error){if(error?.code)throw error;nori.fail('source_error',String(error).split('\n')[0].replace(/https?:\/\/[^\s]+/g,'[address]').slice(0,220),'/operations/search');}}

export async function catalog(input,nori) {try {return await operation_catalog(input,nori);}catch(error){if(error?.code)throw error;nori.fail('source_error',String(error).split('\n')[0].replace(/https?:\/\/[^\s]+/g,'[address]').slice(0,220),'/operations/catalog');}}

export async function filters(input,nori) {try {return await operation_filters(input,nori);}catch(error){if(error?.code)throw error;nori.fail('source_error',String(error).split('\n')[0].replace(/https?:\/\/[^\s]+/g,'[address]').slice(0,220),'/operations/filters');}}

export async function detail(input,nori) {try {return await operation_detail(input,nori);}catch(error){if(error?.code)throw error;nori.fail('source_error',String(error).split('\n')[0].replace(/https?:\/\/[^\s]+/g,'[address]').slice(0,220),'/operations/detail');}}

export async function chapters(input,nori) {try {return await operation_chapters(input,nori);}catch(error){if(error?.code)throw error;nori.fail('source_error',String(error).split('\n')[0].replace(/https?:\/\/[^\s]+/g,'[address]').slice(0,220),'/operations/chapters');}}

export async function content(input,nori) {try {return await operation_content(input,nori);}catch(error){if(error?.code)throw error;nori.fail('source_error',String(error).split('\n')[0].replace(/https?:\/\/[^\s]+/g,'[address]').slice(0,220),'/operations/content');}}

export async function resolveResource(input,nori) {try {return await operation_resolveResource(input,nori);}catch(error){if(error?.code)throw error;nori.fail('source_error',String(error).split('\n')[0].replace(/https?:\/\/[^\s]+/g,'[address]').slice(0,220),'/operations/resolveResource');}}
