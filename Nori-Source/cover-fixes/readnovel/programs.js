import {createClient} from './client.js';
export function createPrograms(input,nori) {
const endpoints = {"api": {"allowedHosts": ["www.readnovel.com"], "baseURL": "https://www.readnovel.com/", "headers": {}}, "images": {"baseURL": "https://bookcover.yuewen.com/", "allowedHosts": ["bookcover.yuewen.com"], "headers": {"Referer": "https://www.readnovel.com/"}}};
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
result = queryDOM(result,".book-mid-info\u001fp:nori-index(0)\u001f.name.default", "text", false);
return result;
}

async function ruleSearch_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".book-img-text\u001fli", "node", true);
return result;
}

async function ruleSearch_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".red-btn", "href", false);
return result;
}

async function ruleSearch_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".book-img-box\u001fimg", "src", false);
return result;
}

async function ruleSearch_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".intro", "text", false);
return result;
}

async function ruleSearch_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".author\u001fa:nori-index(1)", "text", false);
return result;
}

async function ruleSearch_lastChapter(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".update\u001fa:nori-index(0)", "text", false) ?? "").replace(new RegExp("最新更新 (.*)", "g"), "$1");
return result;
}

async function ruleSearch_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"h4", "text", false);
return result;
}

async function ruleExplore_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,"h4", "text", false), ()=>queryDOM(result,".book-mid-info\u001fp:nori-index(0)\u001f.name.default", "text", false)]);
return result;
}

async function ruleExplore_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,".right-book-list\u001fli", "node", true), ()=>queryDOM(result,".book-img-text\u001fli", "node", true)]);
return result;
}

async function ruleExplore_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,".book-img\u001fa:nori-index(0)", "href", false), ()=>queryDOM(result,".red-btn", "href", false)]);
return result;
}

async function ruleExplore_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,".book-img\u001fimg:nori-index(0)", "src", false), ()=>queryDOM(result,".book-img-box\u001fimg", "src", false)]);
return result;
}

async function ruleExplore_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,".intro", "text", false), ()=>queryDOM(result,".intro", "text", false)]);
return result;
}

async function ruleExplore_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,".org", "text", false), ()=>queryDOM(result,".author\u001fa:nori-index(1)", "text", false)]);
return result;
}

async function ruleExplore_lastChapter(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".update\u001fa:nori-index(0)", "text", false) ?? "").replace(new RegExp("最新更新 (.*)", "g"), "$1");
return result;
}

async function ruleExplore_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,"h3", "text", false), ()=>queryDOM(result,"h4", "text", false)]);
return result;
}

async function ruleBookInfo_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".book-title", "text", false);
return result;
}

async function ruleBookInfo_tocUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = legacyInput(result, baseUrl);
result = await (async () => {
return (baseUrl+'\#Catalog');
return result;
})();
return result;
}

async function ruleToc_chapterList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,".volume-wrap\u001f.volume\u001fli", "node", true), ()=>queryDOM(result,".volume-wrap\u001f.volume:nori-exclude(0)\u001fli", "node", true)]);
return result;
}

async function ruleToc_chapterName(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"a", "text", false);
return result;
}

async function ruleToc_chapterUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"a", "href", false);
return result;
}

async function ruleContent_content(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".ywskythunderfont", "html", false);
return result;
}

async function ruleContent_nextContentUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = firstValue([()=>queryDOM(result,":contains(下一页)", "href", false), ()=>queryDOM(result,":contains(下一章)", "href", false)]);
return result;
}

async function searchUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = ("https://www.readnovel.com/so/" + String((await (async()=>{return (key);
return result;})()) ?? "") + "");
return result;
}

async function exploreUrl(value,context = {}) { return [{title:"风云榜",url:("https://www.readnovel.com/rank/hxyuepiao?pageNum=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"阅文风云榜",url:("https://www.readnovel.com/rank/ywyuepiao?pageNum=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.3,"layout_flexGrow":1}},{title:"周推荐榜",url:("https://www.readnovel.com/rank/recom?pageNum=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"玄幻",url:("https://www.readnovel.com/category/20001_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"奇幻",url:("https://www.readnovel.com/category/20005_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"武侠",url:("https://www.readnovel.com/category/20010_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"仙侠",url:("https://www.readnovel.com/category/20014_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"都市",url:("https://www.readnovel.com/category/20019_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"现实",url:("https://www.readnovel.com/category/20065_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"军事",url:("https://www.readnovel.com/category/20032_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"历史",url:("https://www.readnovel.com/category/20028_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"游戏",url:("https://www.readnovel.com/category/20050_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"体育",url:("https://www.readnovel.com/category/20054_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"科幻",url:("https://www.readnovel.com/category/20042_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"悬疑",url:("https://www.readnovel.com/category/20037_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"轻小说",url:("https://www.readnovel.com/category/20059_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"短篇",url:("https://www.readnovel.com/category/20076_f1_f1_f1_f1_f1_0_" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.2,"layout_flexGrow":1}},{title:"热销榜",url:("https://www.readnovel.com/rank/hotsales?pageNum=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"完本榜",url:("https://www.readnovel.com/rank/finish?pageNum=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"点击榜",url:("https://www.readnovel.com/rank/click?pageNum=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"收藏榜",url:("https://www.readnovel.com/rank/collect?pageNum=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}}]; }
return {queryValue,queryDOM,ruleSearch_author, ruleSearch_bookList, ruleSearch_bookUrl, ruleSearch_coverUrl, ruleSearch_intro, ruleSearch_kind, ruleSearch_lastChapter, ruleSearch_name, ruleExplore_author, ruleExplore_bookList, ruleExplore_bookUrl, ruleExplore_coverUrl, ruleExplore_intro, ruleExplore_kind, ruleExplore_lastChapter, ruleExplore_name, ruleBookInfo_name, ruleBookInfo_tocUrl, ruleToc_chapterList, ruleToc_chapterName, ruleToc_chapterUrl, ruleContent_content, ruleContent_nextContentUrl, searchUrl, exploreUrl, requestDocument, requestText, requestOptions, resource, book, baseURL:endpoints.api.baseURL};
}