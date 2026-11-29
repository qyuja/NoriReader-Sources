// 黄易天地; provenance: so-novel/bundle/rules/cloudflare.json.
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
  id: 'xhytd',
  name: '黄易天地',
  baseURL: 'http://www.xhytd.com/',
  intervalMs: 1000,
  searchIntervalMs: 0,
  searchDisabled: false,
  notes:
    '2026-11-27 对照上游 cloudflare.json 与 Java GET /search.html?name=，原生首页、筛选和关键词搜索请求均 network 失败；curl HTTP 空响应、HTTPS 握手失败。仅说明本次请求受阻，未推断网站停用或要求账号。其他操作未验证，保留原规则。',
  bookPattern: /^\/\d+_\d+\/$/
};
const detailSelectors = {};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    { path: '/search.html', query: { name: input.query } },
    {
      rows: '#main > div.novelslist2 > ul > li',
      title: 'span.s2.wid > a',
      author: 'span.s4.wid > a',
      latest: 'span.s3.wid3 > a',
      updatedAt: 'span.s6.wid6'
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
  return loadDetail(input, nori, site, detailSelectors);
}
export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: '#list > dl > dt:nth-of-type(2) ~ dd > a'
  });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#content',
    title: 'h1',
    remove: ['script', 'style', 'p', 'div']
  });
}
