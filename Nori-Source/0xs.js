import {
  catalog as listCatalog,
  filters as listFilters,
  loadChapters,
  loadContent,
  loadDetail,
  required,
  searchBooks,
  urlSearch
} from './common.js';

export const site = {
  id: '0xs',
  name: '零点小说',
  baseURL: 'https://www.0xs.net/',
  bookPattern: /^\/txt_1\/(\d+)\.html$/,
  intervalMs: 1500,
  maxConcurrency: 1,
  hosts: [],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  notes:
    '2026-11-27 完整 Chrome UA、中文 Accept-Language 下，www/裸域首页及原 GET /search.html?kw=斗罗 均为 HTTP 502 Bad Gateway；浏览器同样返回502，NoriSourceTool 真实 catalog/search 报 network。没有账号登录依据，也不能据此禁用原搜索。保留 /la_1/<书号>.html 目录、#next 同章续页和单并发；保持正常 TLS 校验。上游所述“访问太频繁了…请30秒过后刷新重试”仍由公共层识别为限流；真实分类、详情、目录与正文未验证。'
};

const searchSelectors = {
  rows: '.result_list > ul > li > .book',
  title: '.name > a',
  author: '.author',
  status: '.serial',
  wordCount: '.count',
  category: '.type',
  cover: 'img',
  next: '.page a'
};

function catalogURL(url, nori) {
  const id = required(
    nori.url.parse(url).path.match(site.bookPattern)?.[1],
    nori,
    '/book/id'
  );
  return nori.url.resolve('/la_1/' + id + '.html', url);
}

export async function search(input, nori) {
  if (/^https?:\/\//i.test((input.query || '').trim()))
    return urlSearch(input, nori, site, {}, catalogURL);
  return searchBooks(
    input,
    nori,
    site,
    { path: '/search.html', query: { kw: input.query } },
    searchSelectors
  );
}
export async function catalog(input, nori) {
  return listCatalog(input, nori, site);
}
export async function filters(input, nori) {
  return listFilters(input, nori, site);
}
export async function detail(input, nori) {
  return loadDetail(input, nori, site, {}, catalogURL);
}
export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: '.catalog > div > ul > li > a'
  });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '.content',
    title: '.title > h1',
    next: '#next',
    filter:
      /【[^】]+】小说免费阅读，请收藏[^【】]*【[^】]+】|本章未完，点击\[下一页]继续阅读--|\(本章完\)/g
  });
}
