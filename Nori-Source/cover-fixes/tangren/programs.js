import {createClient} from './client.js';
export function createPrograms(input,nori) {
const endpoints = {"api": {"allowedHosts": ["www.trxsw.com"], "baseURL": "https://www.trxsw.com/", "headers": {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}}, "images": {"baseURL": "https://img.trxsw.com/", "allowedHosts": ["img.trxsw.com"], "headers": {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36", "Referer": "https://www.trxsw.com/"}}};
const pageFunctions = {"3660315a9af3":(page)=>(page)};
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
result = String(queryDOM(result,".title span", "text", false) ?? "").replace(new RegExp("作者：", "g"), "");
return result;
}

async function ruleSearch_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,"#main #alistbox", "node", true), ()=>queryDOM(result,"#alistbox", "node", true)]);
return result;
}

async function ruleSearch_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".title h2 a", "href", false);
return result;
}

async function ruleSearch_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".pic img", "src", false);
return result;
}

async function ruleSearch_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".intro", "text", false);
return result;
}

async function ruleSearch_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".title h2 a", "text", false);
return result;
}

async function ruleExplore_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".title span", "text", false) ?? "").replace(new RegExp("作者：", "g"), "");
return result;
}

async function ruleExplore_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,"#main #alistbox", "node", true), ()=>queryDOM(result,"#alistbox", "node", true)]);
return result;
}

async function ruleExplore_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".title h2 a", "href", false);
return result;
}

async function ruleExplore_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".pic img", "src", false);
return result;
}

async function ruleExplore_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".intro", "text", false);
return result;
}

async function ruleExplore_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".title h2 a", "text", false);
return result;
}

async function ruleBookInfo_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[property=\"og:novel:author\"]", "content", false);
return result;
}

async function ruleBookInfo_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[property=\"og:image\"]", "content", false);
return result;
}

async function ruleBookInfo_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,"[property=\"og:description\"]", "content", false) ?? "").replace(new RegExp("关于.*：", "g"), "");
return result;
}

async function ruleBookInfo_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[property=\"og:novel:category\"]", "content", false);
return result;
}

async function ruleBookInfo_lastChapter(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[property=\"og:novel:latest_chapter_name\"]", "content", false);
return result;
}

async function ruleBookInfo_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[property=\"og:novel:book_name\"]", "content", false);
return result;
}

async function ruleBookInfo_tocUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"[property=\"og:novel:read_url\"]", "content", false);
return result;
}

async function ruleToc_chapterList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"#list dd a", "node", true);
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
result = queryDOM(result,"#content", "html", false);
return result;
}

async function searchUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = ("/search.html,{\n  \"method\": \"POST\",\n  \"body\": \"s=articlename&searchkey=" + String((await (async()=>{return (key);
return result;})()) ?? "") + "&Submit=\"\n}");
return result;
}

async function exploreUrl(value,context = {}) { return [{title:"今日更新",url:("/lastupdate/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"上架新书",url:("/postdate/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"月点击榜",url:("/monthvisit/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"总收藏榜",url:("/goodnum/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"新书榜单",url:("/goodnew/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"玄幻小说",url:("/sort/1/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"奇幻小说",url:("/sort/2/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"武侠小说",url:("/sort/3/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"都市小说",url:("/sort/4/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"历史小说",url:("/sort/5/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"军事小说",url:("/sort/6/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"悬疑小说",url:("/sort/7/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"游戏小说",url:("/sort/8/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"科幻小说",url:("/sort/9/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"体育小说",url:("/sort/10/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"官场小说",url:("/sort/11/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"古言小说",url:("/sort/12/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"现言小说",url:("/sort/13/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"幻言小说",url:("/sort/14/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"仙侠小说",url:("/sort/15/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"青春小说",url:("/sort/16/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"穿越小说",url:("/sort/17/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"女生小说",url:("/sort/18/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"N次元小说",url:("/sort/19/" + "@nori-page:3660315a9af3@" + "/"),style:{"layout_flexBasisPercent":0.3,"layout_flexGrow":1}}]; }
return {queryValue,queryDOM,ruleSearch_author, ruleSearch_bookList, ruleSearch_bookUrl, ruleSearch_coverUrl, ruleSearch_intro, ruleSearch_name, ruleExplore_author, ruleExplore_bookList, ruleExplore_bookUrl, ruleExplore_coverUrl, ruleExplore_intro, ruleExplore_name, ruleBookInfo_author, ruleBookInfo_coverUrl, ruleBookInfo_intro, ruleBookInfo_kind, ruleBookInfo_lastChapter, ruleBookInfo_name, ruleBookInfo_tocUrl, ruleToc_chapterList, ruleToc_chapterName, ruleToc_chapterUrl, ruleContent_content, searchUrl, exploreUrl, requestDocument, requestText, requestOptions, resource, book, baseURL:endpoints.api.baseURL};
}