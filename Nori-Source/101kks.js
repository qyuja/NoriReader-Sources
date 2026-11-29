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
  id: '101kks',
  name: '101看书',
  baseURL: 'https://101kks.com/',
  bookPattern: /^\/book\/(\d+)\.html$/,
  intervalMs: 1000,
  hosts: ['www.101kks.com'],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  notes:
    '2026-11-27 完整 Chrome UA、中文 Accept-Language 下，裸域/www 首页及原 GET /search/斗罗/1.html 均返回 HTTP 403、标题 521 · Cloudflare；浏览器同样显示该错误页，NoriSourceTool 真实 catalog/search 报 access_denied。没有账号登录证据，已移除伪会话；该响应不能证明所有地址不可用。保留繁体站点身份、搜索请求及独立 AJAX 目录 /ajax_novels/chapterlist/<书号>.html；真实分类、详情、AJAX 目录和正文未验证。'
};

const searchSelectors = {
  rows: '#article_list_content > li > div.newnav',
  title: 'h3 > a:nth-child(2)',
  author: 'div.labelbox > label:nth-child(1)',
  category: 'div.labelbox > label:nth-child(2)',
  status: 'div.labelbox > label:nth-child(3)',
  latest: 'div.zxzj > p > a',
  next: '#pagelink > a:not(.pgroup):not(.ngroup)',
  cover: 'img'
};

function catalogURL(url, nori) {
  const id = required(
    nori.url.parse(url).path.match(site.bookPattern)?.[1],
    nori,
    '/book/id'
  );
  return nori.url.resolve('/ajax_novels/chapterlist/' + id + '.html', url);
}

export async function search(input, nori) {
  if (/^https?:\/\//i.test((input.query || '').trim()))
    return urlSearch(input, nori, site, {}, catalogURL);
  return searchBooks(
    input,
    nori,
    site,
    {
      path: '/search/{keyword}/1.html',
      parameters: { keyword: input.query }
    },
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
  return loadChapters(input, nori, site, { selector: 'body > ul > li > a' });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#txtcontent',
    title: '.txtnav > h1',
    remove: ['div'],
    filter: /\(本章完\)/g
  });
}
