import {
  catalog as browse,
  filters as discoverFilters,
  searchBooks,
  loadDetail,
  loadChapters,
  loadContent
} from './common.js';

export const site = {
  id: 'hetushu',
  name: '和图书',
  baseURL: 'https://www.hetushu.com/',
  bookPattern: /^\/book\/(\d+)\/index\.html$/,
  intervalMs: 200,
  hosts: [],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  notes:
    '上游依赖站外HTML服务；此模块只直连真实HTTPS站点，不含代理地址或伪账号登录。2026-11-27完整浏览器UA的www/裸域首页及/search/?keyword=三体均为403 Cloudflare挑战；原生首页、筛选、搜索返回access_denied，不是auth_required。无法从该请求取得实际分类或作品链接，详情、目录、正文顺序和完整性未验证。dl#dir及正文混淆标签规则仅按上游保留，App未验证。'
};

const detailSelectors = {
  title: '.book_info > h2',
  author: '.book_info > div:nth-child(3) > a',
  summary: '.book_info .intro',
  cover: '.book_info > img',
  category: '.book_info > div:nth-of-type(2)'
};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    { path: '/search/', query: { keyword: input.query } },
    {
      rows: 'dl#body > dd',
      title: 'h4 > a',
      author: 'h4 > span',
      summary: '.intro p',
      cleanAuthor: (value) => value.replace(/[\/\s]/g, '')
    }
  );
}

export async function catalog(input, nori) {
  return browse(input, nori, site);
}

export async function filters(input, nori) {
  return discoverFilters(input, nori, site);
}

export async function detail(input, nori) {
  return loadDetail(input, nori, site, detailSelectors);
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, { selector: 'dl#dir > dd > a' });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#content',
    title: 'h2.h2',
    remove: [
      'var',
      'q',
      'dfn',
      'kbd',
      'cite',
      'tt',
      'acronym',
      'big',
      'code',
      'u',
      's',
      'samp',
      'bdo',
      'strike'
    ],
    filter: /和图书|hetushu\.com|[（(]本章完[）)]/gi
  });
}
