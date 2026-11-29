// 笔趣阁365; provenance: so-novel/bundle/rules/main.json.
import {
  searchBooks,
  urlSearch,
  loadDetail,
  loadChapters,
  loadContent,
  catalog as browse,
  filters as categories
} from './common.js';

export const site = {
  id: 'biquge365',
  name: '笔趣阁365',
  baseURL: 'https://www.biquge365.net/',
  intervalMs: 500,
  searchIntervalMs: 15000,
  searchDisabled: false,
  notes:
    '2026-11-27 原生有/无结果搜索、首页、真实分类连续两页、详情、4227 项目录和首/中/末正文样本通过。搜索保持15秒间隔，不需要登录；App 界面未验证。',
  bookPattern: /^\/(?:newbook|book)\/(\d+)\/$/
};
const detailSelectors = {
  updatedAt:
    'body > div.menu > div.right > div:nth-child(1) > div > div.xinxi > span:nth-child(7)'
};
function catalogURL(url, nori) {
  const match = nori.url.parse(url).path.match(site.bookPattern);
  return nori.url.resolve('/newbook/$1/'.replace('$1', match[1]), site.baseURL);
}

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'POST',
      url: 'https://www.biquge365.net/s.php',
      form: { type: 'articlename', s: input.query }
    },
    {
      rows: 'body > div.menu > div > ul > li',
      title: 'span.name > a',
      author: 'span.zuo > a',
      category: 'span.lei > a',
      updatedAt: 'span.time',
      latest: 'span.jie > a'
    }
  );
}
export async function catalog(input, nori) {
  return browse(input, nori, site);
}
export async function filters(input, nori) {
  return categories(input, nori, site);
}
export async function detail(input, nori) {
  return loadDetail(input, nori, site, detailSelectors, catalogURL);
}
export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: 'body > div.menu > div.border > ul > li > a'
  });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#txt',
    title: '#neirong > h1',
    remove: ['script', 'style', 'p']
  });
}
