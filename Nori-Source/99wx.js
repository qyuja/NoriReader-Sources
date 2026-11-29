// 鸟书网; provenance: so-novel/bundle/rules/main.json.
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
  id: '99wx',
  name: '鸟书网',
  baseURL: 'http://www.99wx.info/',
  intervalMs: 1000,
  searchIntervalMs: 5000,
  searchDisabled: false,
  notes:
    '2026-11-27 原生有/无结果搜索、首页、真实分类、详情、906 项目录和首/中/末正文样本通过。兼容当前 /tag/分组_书号/；保留搜索限流间隔，不需要账号。App 界面未验证。',
  bookPattern: /^\/(?:tag|book)\/(\d+(?:_\d+)?)\/$/
};
const detailSelectors = {};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'POST',
      url: 'http://www.99wx.info/read/search/',
      form: { searchkey: input.query }
    },
    {
      rows: 'div.wrap > div > div > div',
      title: 'div.bookinfo > h4 > a',
      author: 'div.bookinfo > div.author',
      latest: 'div.bookinfo > div.update > a'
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
      '请记住本书首发域名：.+。鸟书网手机版阅读网址：.+|7017k|\\(本章完\\)',
      'g'
    )
  });
}
