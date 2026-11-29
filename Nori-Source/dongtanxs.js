// 东滩小说; provenance: so-novel/bundle/rules/cloudflare.json.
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
  id: 'dongtanxs',
  name: '东滩小说',
  baseURL: 'http://www.dongtanxs.com/',
  intervalMs: 1000,
  searchIntervalMs: 0,
  searchDisabled: false,
  notes:
    '2026-11-27 原生有/无结果搜索、首页、真实分类、详情、1634 项目录和首/中/末正文通过。已兼容实站详情 /dong{书号}/ 与旧 /dongtan{书号}/，两者书号身份一致，不再误过滤整个列表。不需要账号，App 界面未验证。',
  bookPattern: /^\/dong(?:tan)?(\d+)\/$/
};
const detailSelectors = {};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'GET',
      url: 'http://www.dongtanxs.com/s.php?ie=utf-8&q=%s'.replace(
        '%s',
        encodeURIComponent(input.query)
      )
    },
    {
      rows: '.bookinfo',
      title: 'h4 > a',
      author: 'div.author',
      category: 'div.cat',
      latest: 'div.update > a'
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
    selector: 'dl > dt:nth-of-type(2) ~ dd > a'
  });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#content',
    title: '.content > h1',
    remove: ['script', 'style'],
    filter: new RegExp(
      'http://www\\.dongtanxs\\.com/dongtan\\d+/\\d+\\.html\\s*|请记住本书首发域名：www\\.dongtanxs\\.com。东滩小说手机版阅读网址：m\\.dongtanxs\\.com',
      'g'
    )
  });
}
