import {createClient} from './client.js';
export function createPrograms(input,nori) {
const endpoints = {"api": {"allowedHosts": ["m.suixkan.com"], "baseURL": "http://m.suixkan.com/", "headers": {}}, "host-6facbc55bbdc": {"allowedHosts": ["sma.yueyouxs.com"], "baseURL": "https://sma.yueyouxs.com/"}, "images": {"baseURL": "https://cdn.p.yueyouxs.com/", "allowedHosts": ["cdn.p.yueyouxs.com", "p.yueyouxs.com"], "headers": {"Referer": "http://m.suixkan.com/"}}};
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
result = String(queryDOM(result,".v-author", "text", false) ?? "").replace(new RegExp("\\s", "g"), "");
return result;
}

async function ruleSearch_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".v-list-item", "node", true);
return result;
}

async function ruleSearch_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"", "onclick", false);
result = legacyInput(result, baseUrl);
result = await (async () => {
return (result.match(/\('(.*?)', '', ''\)/)[1]);
return result;
})();
return result;
}

async function ruleSearch_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"img", "src", false);
return result;
}

async function ruleSearch_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".v-intro", "text", false);
return result;
}

async function ruleSearch_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".base-label", "text", false);
return result;
}

async function ruleSearch_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".v-title", "text", false);
return result;
}

async function ruleSearch_wordCount(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".v-words", "text", false);
return result;
}

async function ruleExplore_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".v-author", "text", false) ?? "").replace(new RegExp("\\s", "g"), "");
return result;
}

async function ruleExplore_bookList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".v-list-item", "node", true);
return result;
}

async function ruleExplore_bookUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"", "onclick", false);
result = legacyInput(result, baseUrl);
result = await (async () => {
return (result.match(/\('(.*?)'\)/)[1]);
return result;
})();
return result;
}

async function ruleExplore_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"img", "src", false);
return result;
}

async function ruleExplore_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".v-intro", "text", false);
return result;
}

async function ruleExplore_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".v-title", "text", false);
return result;
}

async function ruleExplore_wordCount(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".v-words", "text", false);
return result;
}

async function ruleBookInfo_author(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".face-info span:nori-index(0)", "text", false) ?? "").replace(new RegExp(".*：", "g"), "");
return result;
}

async function ruleBookInfo_coverUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".face-cover img", "src", false);
return result;
}

async function ruleBookInfo_intro(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"#intro", "html", false);
return result;
}

async function ruleBookInfo_kind(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = concatValues([()=>queryDOM(result,".face-info span:nori-index(1:3)", "text", false), ()=>String(queryDOM(result,"#idNewIds\u001f#chapter-ps-id", "text", false) ?? "").replace(new RegExp(".*：", "g"), "")]);
return result;
}

async function ruleBookInfo_lastChapter(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,"#idNewIds\u001f.chapter-entrance", "text", false);
return result;
}

async function ruleBookInfo_name(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".face-info-title", "text", false);
return result;
}

async function ruleBookInfo_tocUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".sumchapter a", "href", false);
return result;
}

async function ruleBookInfo_wordCount(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = String(queryDOM(result,".face-info span:nori-index(2)", "text", false) ?? "").replace(new RegExp(".*：", "g"), "");
return result;
}

async function ruleToc_chapterList(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = queryDOM(result,".catalog_ls li a", "node", true);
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
result = queryDOM(result,".con", "html", false);
return result;
}

async function searchUrl(value, context = {}) {
result=value; $data=context.data === undefined ? value : context.data; baseUrl=context.url || "";
result = ("/s/1.html?keyword=" + String((await (async()=>{return (key);
return result;})()) ?? "") + "&page=" + "@nori-page:3660315a9af3@" + "");
return result;
}

async function exploreUrl(value,context = {}) { return [{title:"重磅推荐",url:("/l/s/28/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.4,"layout_flexGrow":1}},{title:"男生必读",url:("/l/s/29/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.4,"layout_flexGrow":1}},{title:"女生爱看",url:("/l/s/30/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.4,"layout_flexGrow":1}},{title:"小编推荐",url:("/l/s/31/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.4,"layout_flexGrow":1}},{title:"都市人生",url:("/l/f/1100/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"玄幻奇幻",url:("/l/f/1101/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"武侠仙侠",url:("/l/f/1102/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"军事历史",url:("/l/f/1103/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"科幻末世",url:("/l/f/1104/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"游戏体育",url:("/l/f/1105/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"热血青春",url:("/l/f/1106/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"悬疑灵异",url:("/l/f/1107/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"脑洞大开",url:("/l/f/1108/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"现代言情",url:("/l/f/2100/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"古代言情",url:("/l/f/2101/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"幻想言情",url:("/l/f/2102/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"",url:("/l/f/2103/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"穿越时空",url:("/l/f/2104/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"宫闱争斗",url:("/l/f/2105/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"豪门总裁",url:("/l/f/2106/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"婚恋爱情",url:("/l/f/2107/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"经商种田",url:("/l/f/2108/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"出版读物",url:("/l/f/3101/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"文学小说",url:("/l/f/3102/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}},{title:"古代典籍",url:("/l/f/3103/" + "@nori-page:3660315a9af3@" + ".html"),style:{"layout_flexBasisPercent":0.25,"layout_flexGrow":1}}]; }
return {queryValue,queryDOM,ruleSearch_author, ruleSearch_bookList, ruleSearch_bookUrl, ruleSearch_coverUrl, ruleSearch_intro, ruleSearch_kind, ruleSearch_name, ruleSearch_wordCount, ruleExplore_author, ruleExplore_bookList, ruleExplore_bookUrl, ruleExplore_coverUrl, ruleExplore_intro, ruleExplore_name, ruleExplore_wordCount, ruleBookInfo_author, ruleBookInfo_coverUrl, ruleBookInfo_intro, ruleBookInfo_kind, ruleBookInfo_lastChapter, ruleBookInfo_name, ruleBookInfo_tocUrl, ruleBookInfo_wordCount, ruleToc_chapterList, ruleToc_chapterName, ruleToc_chapterUrl, ruleContent_content, searchUrl, exploreUrl, requestDocument, requestText, requestOptions, resource, book, baseURL:endpoints.api.baseURL};
}