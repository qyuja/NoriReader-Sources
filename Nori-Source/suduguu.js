import {
  bookList,
  fetchHTML,
  filters as listFilters,
  loadChapters,
  loadContent,
  loadDetail,
  searchBooks,
  urlSearch
} from './common.js';

export const site = {
  id: 'suduguu',
  name: '速读谷',
  baseURL: 'https://www.suduguu.com/',
  bookPattern: /^\/(\d+)\/$/,
  intervalMs: 1000,
  maxConcurrency: 1,
  hosts: [],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  notes:
    '2026-11-27 本轮真实 curl 与 NoriSourceTool 已验证：首页23本、真实玄幻分类21本及实际下一页链接、分类筛选、捞尸人搜索1本与无结果0本、书号51详情和790项目录。原生复现续页标题“第一章(2)”触发 /content/title，现按同章URL合并并使用目录章名；原生首章224段7620字、中间第370章511段14109字、最新正文第七百三十一章282段7202字通过。补齐首页排行/完本行并优先保留详细行元数据。保留单并发；图片解码、App界面、设备和全书逐章未验证。'
};

const listSelectors = {
  rows: '.container > .item',
  title: '.itemtxt > h3 > a, .itemtxt > h1 > a',
  author: '.itemtxt > p:nth-of-type(2)',
  category: '.itemtxt > p:nth-of-type(1) > span:nth-child(2)',
  status: '.itemtxt > p:nth-of-type(1) > span:nth-child(1)',
  cover: 'img',
  latest: '.itemtxt > ul > li:nth-child(1) > a',
  updatedAt: '.itemtxt > ul > li:nth-child(1) > i',
  next: '.page a, #pages a, .pages a'
};
const detailSelectors = {
  title: '.item > div > h1 > a',
  author: '.item > div > p:nth-of-type(2) > a',
  summary: '.des.bb',
  cover: '.item > a > img',
  category: '.item > div > p:nth-of-type(1) > span:nth-child(2)',
  status: '.item > div > p:nth-of-type(1) > span:nth-child(1)',
  latest: '.item > div > ul > li:nth-child(1) > a',
  updatedAt: '.item > div > ul > li:nth-child(1) > i'
};

const recommendationSelectors = {
  rows: '.container > ul.list > li',
  title: 'p > a',
  cover: 'img',
  next: listSelectors.next
};

export async function search(input, nori) {
  if (/^https?:\/\//i.test((input.query || '').trim()))
    return urlSearch(input, nori, site, detailSelectors);
  return searchBooks(
    input,
    nori,
    site,
    { path: '/i/sor.aspx', query: { key: input.query } },
    listSelectors
  );
}
export async function catalog(input, nori) {
  const url =
    typeof input.cursor === 'string'
      ? input.cursor
      : input.filters?.category || site.baseURL;
  const response = await fetchHTML({ url }, nori, site);
  const page = bookList(response, nori, site, listSelectors);
  const recommendations = bookList(
    response,
    nori,
    site,
    recommendationSelectors
  );
  const seen = new Set(page.items.map((book) => book.id));
  for (const book of recommendations.items) {
    if (seen.has(book.id)) continue;
    seen.add(book.id);
    page.items.push(book);
  }
  return page;
}
export async function filters(input, nori) {
  return listFilters(input, nori, site);
}
export async function detail(input, nori) {
  return loadDetail(input, nori, site, detailSelectors);
}
export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: '#list > ul > li > a',
    next: '#pages > .gr'
  });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '.con',
    // Continuation headings append bare "(2)", "(3)". The shared URL-stem check
    // keeps these pages in the same chapter; the document uses the TOC title.
    next: '.prenext > span:nth-child(3) > a',
    filter: /\(本章完\)/g
  });
}
