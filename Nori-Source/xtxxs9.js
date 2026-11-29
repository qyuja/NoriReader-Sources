import {
  catalog as listCatalog,
  filters as listFilters,
  loadChapters,
  loadContent,
  loadDetail,
  required,
  urlSearch
} from './common.js';

export const site = {
  id: 'xtxxs9',
  name: '新天禧小说',
  baseURL: 'https://www.xtxxs9.com/',
  bookPattern: /^\/book\/(\d+)\/$/,
  intervalMs: 1000,
  maxConcurrency: 1,
  hosts: [],
  coverHosts: [],
  searchDisabled: true,
  requires: ['http-insecure-v1'],
  notes:
    '2026-11-27 本轮完整 Chrome UA 请求：www/裸域首页、历史实站导航的 /fenlei/1/1/ 和书号94641799详情均转身份验证页；目录与首章随后出现 HTTP/2/TLS 失败。NoriSourceTool 真实 catalog 报 verification_required，detail 报 source_error（NSURLError）；未证明账号登录。关键词入口本轮无法读取，保留网址查书；此前 sososhu 验证页仅作历史证据。列表改用已抓取结构 #hotcontent .item 保留作者、简介、字数、更新时间和封面；旧分类/目录/正文抓取只用于离线回归，不算本轮原生通过。'
};

const detailSelectors = {
  title: '#info h1',
  author: '#info > p > a',
  summary: '#intro',
  cover: '#fmimg img'
};

const catalogSelectors = {
  rows: '#hotcontent .item',
  title: 'dl > dt > a',
  author: '.btm > a',
  summary: 'dl > dd',
  wordCount: '.btm > em.orange',
  updatedAt: '.btm > em.blue',
  cover: '.image img',
  next: '#pagelink a'
};

function catalogURL(url, nori) {
  const id = required(
    nori.url.parse(url).path.match(site.bookPattern)?.[1],
    nori,
    '/book/id'
  );
  return nori.url.resolve('/xiaoshuo/' + id + '/', url);
}

export async function search(input, nori) {
  return urlSearch(input, nori, site, detailSelectors, catalogURL);
}
export async function catalog(input, nori) {
  return listCatalog(input, nori, site, catalogSelectors);
}
export async function filters(input, nori) {
  return listFilters(input, nori, site);
}
export async function detail(input, nori) {
  return loadDetail(input, nori, site, detailSelectors, catalogURL);
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: '#content_1 > a',
    // The site repeats the select at the bottom. Scope to the first one so its last
    // option cannot accidentally continue to the duplicate select's first option.
    next: '#list > dl > dt:first-child #indexselect > option'
  });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#booktxt',
    title: '#wrapper > article > h1',
    next: '#wrapper > article > div.bottem1 > a:nth-child(3)',
    filter:
      /首发网址[^\r\n。]*。|\(本章完\)|一秒记住【新天禧小说\s*】手机用户输入地址：www\s*\.xtxxs\s*\.com|支持（新天禧小说\s*）把本站分享那些需要的小伙伴！找不到书请留言！|搜[^\r\n]*免费看精品文学/g
  });
}
