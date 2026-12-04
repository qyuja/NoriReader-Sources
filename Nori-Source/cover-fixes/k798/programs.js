import {createClient} from './client.js';
export function createPrograms(input,nori) {
const endpoints = {"api": {"allowedHosts": ["wap.k798.org"], "baseURL": "https://wap.k798.org/", "headers": {}}, "images": {"baseURL": "https://www.k798.org/", "allowedHosts": ["www.k798.org"], "headers": {"Referer": "https://wap.k798.org/"}}};
const pageFunctions = {};
const client=createClient(input,nori,endpoints,pageFunctions);
const {requestDocument,requestText,requestResponse,requestAll,requestOptions,resource,secret,decodeTextHex,encodeTextHex,decodeTextBase64,encodeTextBase64,symmetric,desEncodeToBase64String,clientID,randomUUID,formatTime,md5Encode,md5Encode16,hmacHex,formatTimeUTC,toNumChapter,mapAsync,eachAsync,filterAsync,firstValue,concatValues,interleaveValues,queryJSON,queryValue,queryDOM,createLegacyJsoup,legacyGetElements,legacyInput,browserAgent}=client;
const memory=new Map();
const rowValues=new WeakMap();
function setRowValue(row,key,value){if(!row||typeof row!=='object')nori.fail('value_invalid','','/rowValues');let saved=rowValues.get(row);if(!saved){saved=new Map();rowValues.set(row,saved);}saved.set(key,value);return value;}
function getRowValue(row,key){return row&&typeof row==='object'?(rowValues.get(row)?.get(key) ?? null):null;}
let $configuration = (nori.state.get("configuration") || {});
const $settings = {"自定义源站":input.settings["customSource"],"📐段评高度%":input.settings["commentHeight"],"📐段评圆角，填0-50之间":input.settings["commentRadius"],"自定义气泡SVG":input.settings["commentSvg"]};
let result, $data, baseUrl;
const key=input.query || '', page=input.cursor?.page || input.page;
const legacyChapterLocator=input.chapter?.locator || {};
const legacyChapterIndex=Number.isSafeInteger(legacyChapterLocator.legacyIndex) ? legacyChapterLocator.legacyIndex : 0;
const legacyChapterCount=Number.isSafeInteger(legacyChapterLocator.legacyTotalChapterNum) ? legacyChapterLocator.legacyTotalChapterNum : input.book?.metadata?.chapterCount;
const book={...input.book,bookUrl:input.book?.locator?.url || '',tocUrl:input.edition?.locator?.catalog?.url || input.book?.locator?.url || '',name:input.book?.title || '',type:input.book?.kind === 'comic' ? 2 : 0,...(Number.isSafeInteger(legacyChapterCount) ? {totalChapterNum:legacyChapterCount} : {})};
const chapter={...input.chapter,index:legacyChapterIndex};
function setConfiguration(value){const rows=JSON.parse(value);if(!Array.isArray(rows)||!rows[0])nori.fail('value_invalid','','/state/configuration');$configuration=rows[0];nori.state.set('configuration',$configuration);}


async function ruleSearch_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"a:nori-index(2)", "text", false);
return result;
}

async function ruleSearch_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".fk\u001fli", "node", true);
return result;
}

async function ruleSearch_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"a:nori-index(1)", "href", false);
return result;
}

async function ruleSearch_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,"a:nori-index(0)", "text", false) ?? "").replace(new RegExp("\\[|\\]", "g"), "");
return result;
}

async function ruleSearch_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"a:nori-index(1)", "text", false);
return result;
}

async function ruleBookInfo_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[name=\"og:novel:author\"]", "content", false);
return result;
}

async function ruleBookInfo_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[property=\"og:image\"]", "content", false);
return result;
}

async function ruleBookInfo_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[property=\"og:description\"]", "content", false);
return result;
}

async function ruleBookInfo_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = concatValues([()=>queryDOM(result,"[name=\"og:novel:category\"]", "content", false), ()=>queryDOM(result,"[name=\"og:novel:status\"]", "content", false), ()=>queryDOM(result,"[name=\"og:novel:update_time\"]", "content", false)]);
return result;
}

async function ruleBookInfo_lastChapter(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[name=\"og:novel:latest_chapter_name\"]", "content", false);
return result;
}

async function ruleBookInfo_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[name=\"og:novel:book_name\"]", "content", false);
return result;
}

async function ruleToc_chapterList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".zxjz.fk\u001ful\u001fli\u001fa", "node", true);
return result;
}

async function ruleToc_chapterName(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryValue(result,"text", false);
return result;
}

async function ruleToc_chapterUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryValue(result,"href", false);
return result;
}

async function ruleContent_content(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,"#nr", "text", false) ?? "").replace(new RegExp("本章未完，请翻下一页继续阅读.........|本章已完成！", "g"), "");
return result;
}

async function ruleContent_nextContentUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,":contains(下一页)", "href", false);
return result;
}

async function searchUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = ("https://wap.k798.org/s.php,{\n\t\"charset\":\"gbk\",\n\t\"method\":\"post\",\n\t\"body\":\"submit=&type=articlename&s=" + String((await (async()=>{return (key);
return result;})()) ?? "") + "\"\n\t}");
return result;
}

async function exploreUrl(value,context = {}) { return []; }
return {queryValue,queryDOM,ruleSearch_author, ruleSearch_bookList, ruleSearch_bookUrl, ruleSearch_kind, ruleSearch_name, ruleBookInfo_author, ruleBookInfo_coverUrl, ruleBookInfo_intro, ruleBookInfo_kind, ruleBookInfo_lastChapter, ruleBookInfo_name, ruleToc_chapterList, ruleToc_chapterName, ruleToc_chapterUrl, ruleContent_content, ruleContent_nextContentUrl, searchUrl, exploreUrl, requestDocument, requestText, requestOptions, resource, book, baseURL:endpoints.api.baseURL};
}