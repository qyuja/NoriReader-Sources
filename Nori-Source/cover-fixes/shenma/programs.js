import {createClient} from './client.js';
export function createPrograms(input,nori) {
const endpoints = {"api": {"allowedHosts": ["sma.yueyouxs.com"], "baseURL": "https://sma.yueyouxs.com/", "headers": {}}, "images": {"baseURL": "https://cdn.p.yueyouxs.com/", "allowedHosts": ["cdn.p.yueyouxs.com", "p.yueyouxs.com"], "headers": {"Referer": "https://sma.yueyouxs.com/"}}};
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
result = queryJSON(result,"$.authorName", false);
return result;
}

async function ruleSearch_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$..list[*]", true);
return result;
}

async function ruleSearch_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = ("http://sma.yueyouxs.com/b/" + String(queryJSON(result,"$.wapBookId", false) ?? "") + ".html");
return result;
}

async function ruleSearch_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.bookPic", false);
return result;
}

async function ruleSearch_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.intro", false);
return result;
}

async function ruleSearch_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = concatValues([()=>queryJSON(result,"$.classifySecondName", false), ()=>queryJSON(result,"$.updateTime", false), ()=>queryJSON(result,"$.classifyName", false)]);
return result;
}

async function ruleSearch_lastChapter(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.latestChapterName", false);
return result;
}

async function ruleSearch_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryJSON(result,"$.bookName", false) ?? "").replace(new RegExp("\\（.*|\\(.*|免费阅读|全文.*阅读|最新章节", "g"), "");
return result;
}

async function ruleSearch_wordCount(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.words", false);
return result;
}

async function ruleExplore_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.authorName", false);
return result;
}

async function ruleExplore_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$..list[*]", true);
return result;
}

async function ruleExplore_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = ("http://sma.yueyouxs.com/b/" + String(queryJSON(result,"$.wapBookId", false) ?? "") + ".html");
return result;
}

async function ruleExplore_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.bookPic", false);
return result;
}

async function ruleExplore_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.intro", false);
return result;
}

async function ruleExplore_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = concatValues([()=>queryJSON(result,"$.classifySecondName", false), ()=>queryJSON(result,"$.updateTime", false), ()=>queryJSON(result,"$.classifyName", false)]);
return result;
}

async function ruleExplore_lastChapter(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.latestChapterName", false);
return result;
}

async function ruleExplore_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.bookName", false);
return result;
}

async function ruleExplore_wordCount(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryJSON(result,"$.words", false);
return result;
}

async function ruleBookInfo_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".v-words.flex:nori-index(0)", "text", false) ?? "").replace(new RegExp("作者：", "g"), "");
return result;
}

async function ruleBookInfo_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".adMessage\u001fimg", "src", false);
return result;
}

async function ruleBookInfo_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"#intro", "text", false);
return result;
}

async function ruleBookInfo_lastChapter(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".chapter-entrance.flex-item", "text", false);
return result;
}

async function ruleBookInfo_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".face-info-title", "text", false) ?? "").replace(new RegExp("\\（.*|\\(.*|免费阅读|全文.*阅读|最新章节", "g"), "");
return result;
}

async function ruleBookInfo_tocUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".sumchapter\u001fspan\u001fa", "href", false);
return result;
}

async function ruleBookInfo_wordCount(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".v-words.flex:nori-index(2)", "text", false) ?? "").replace(new RegExp("字数：", "g"), "");
return result;
}

async function ruleToc_chapterList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".catalog_ls\u001fli", "node", true);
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
result = String(queryDOM(result,".con", "html", false) ?? "").replace(new RegExp("（本章完）|（本章未完，请翻页）|.*书友群.*|\\s", "g"), "");
return result;
}

async function ruleContent_imageStyle(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = nori.fail("unsupported_feature","未映射的选择器: 0","/expressions");
return result;
}

async function searchUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = ("http://sma.yueyouxs.com/api/book/search?keyword=" + String((await (async()=>{return (key);
return result;})()) ?? "") + "&page=" + "@nori-page:3660315a9af3@" + "");
return result;
}

async function exploreUrl(value,context = {}) { return [{title:"都市人生",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=1100&page=" + "@nori-page:3660315a9af3@" + "&"),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"玄幻奇幻",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=1101&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"仙侠武侠",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=1102&page=" + "@nori-page:3660315a9af3@" + "&"),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"军事历史",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=1103&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"科幻末世",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=1104&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"游戏体育",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=1105&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"现代言情",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=2100&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"古代言情",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=2101&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"幻想言情",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=2102&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"穿越时空",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=2104&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"宫闱争斗",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=2105&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"豪门总裁",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=2106&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"婚恋爱情",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=2107&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"经商种田",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=2108&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"悬疑灵异",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=3100&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0.25,"layout_flexBasisPercent":-1}},{title:"出版读物",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=3101&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0,"layout_flexBasisPercent":0.29}},{title:"文学小说",url:("http://sma.yueyouxs.com/api/book/classify?site_id=&classify_id=3102&page=" + "@nori-page:3660315a9af3@" + ""),style:{"layout_flexGrow":0,"layout_flexBasisPercent":0.29}}]; }
return {queryValue,queryDOM,ruleSearch_author, ruleSearch_bookList, ruleSearch_bookUrl, ruleSearch_coverUrl, ruleSearch_intro, ruleSearch_kind, ruleSearch_lastChapter, ruleSearch_name, ruleSearch_wordCount, ruleExplore_author, ruleExplore_bookList, ruleExplore_bookUrl, ruleExplore_coverUrl, ruleExplore_intro, ruleExplore_kind, ruleExplore_lastChapter, ruleExplore_name, ruleExplore_wordCount, ruleBookInfo_author, ruleBookInfo_coverUrl, ruleBookInfo_intro, ruleBookInfo_lastChapter, ruleBookInfo_name, ruleBookInfo_tocUrl, ruleBookInfo_wordCount, ruleToc_chapterList, ruleToc_chapterName, ruleToc_chapterUrl, ruleContent_content, ruleContent_imageStyle, searchUrl, exploreUrl, requestDocument, requestText, requestOptions, resource, book, baseURL:endpoints.api.baseURL};
}