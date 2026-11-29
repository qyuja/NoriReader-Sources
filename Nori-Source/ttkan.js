import {
  catalog as listCatalog,
  filters as listFilters,
  loadChapters,
  loadContent,
  loadDetail,
  urlSearch
} from './common.js';

export const site = {
  id: 'ttkan',
  name: '天天看小说',
  baseURL: 'https://cn.ttkan.co/',
  bookPattern: /^\/novel\/chapters\/([^/]+)\/?$/,
  intervalMs: 1000,
  hosts: [],
  coverHosts: ['static.ttkan.co'],
  searchDisabled: true,
  requires: [],
  notes:
    '2026-11-27 完整 Chrome UA 的 curl 首页返回403 challenge_required，NoriSourceTool 真实 catalog 报 access_denied；浏览器自动执行 gatekeeper 后可读首页、万相之王详情及首章正文，观察到1838章首组目录和 static.ttkan.co 封面。实际 GET /novel/search?q= 表单分别提交万相之王和不存在词，两次仍返回首页推荐，不能当作有效搜索，保留详情网址查书。首页按真实 hot_cell 列表保留作者等字段；目录只读第一组，避免第二组 www 链接重复。网页验证不是账号登录，已移除伪会话；原生 catalog 本次失败，原生详情/目录/正文和封面解码尚未执行。'
};

const detailSelectors = {
  title: 'meta[name="og:novel:book_name"], meta[property="og:novel:book_name"]',
  author: 'meta[name="og:novel:author"], meta[property="og:novel:author"]',
  summary: 'meta[name="og:description"], meta[property="og:description"]',
  category:
    'meta[name="og:novel:category"], meta[property="og:novel:category"]',
  status: 'meta[name="og:novel:status"], meta[property="og:novel:status"]',
  latest:
    'meta[name="og:novel:latest_chapter_name"], meta[property="og:novel:latest_chapter_name"]'
};

const catalogSelectors = {
  rows: '.hot_cell > ul > li',
  title: 'a:has(h3), a:has(h4)',
  author: '.hot_cell_info > p:first-of-type, div > span',
  summary: '.hot_cell_info > p:nth-of-type(2):not(:has(a))',
  latest: '.hot_cell_info > p > a',
  cover: 'amp-img, img'
};

function cleanSummary(book) {
  if (book.summary)
    book.summary = book.summary.replace(/^\s*天天看小说[：:]\s*/, '');
  return book;
}

export async function search(input, nori) {
  const page = await urlSearch(input, nori, site, detailSelectors);
  return { ...page, items: page.items.map(cleanSummary) };
}
export async function catalog(input, nori) {
  return listCatalog(input, nori, site, catalogSelectors);
}
export async function filters(input, nori) {
  return listFilters(input, nori, site);
}
export async function detail(input, nori) {
  const result = await loadDetail(input, nori, site, detailSelectors);
  return { ...result, book: cleanSummary(result.book) };
}
export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: '.full_chapters > div:nth-child(1) > a'
  });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: 'div.content',
    title: '.title > h1',
    remove: ['a', 'center', 'div'],
    filter: /\(本章完\)/g
  });
}
