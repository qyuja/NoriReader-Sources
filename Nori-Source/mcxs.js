// 梦书中文; provenance: so-novel/bundle/rules/main.json.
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
  id: 'mcxs',
  name: '梦书中文',
  baseURL: 'http://www.mcxs.la/',
  intervalMs: 1000,
  searchIntervalMs: 5000,
  searchDisabled: false,
  notes:
    '2026-11-27 原生首页、真实分类、详情、1165 项目录和首/中/最新正文样本通过；关键词搜索重复超时，curl 返回 502，未标为可用。末尾通知页“阳了！”返回源站占位内容而非正文。原请求 POST /search.html 的 name 字段保持与 Java 一致；没有账号登录要求。',
  bookPattern: /^\/\d+_\d+\/$/
};
const detailSelectors = {};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'POST',
      url: 'http://www.mcxs.la/search.html',
      form: { name: input.query }
    },
    {
      rows: '.novelslist2 > ul > li',
      title: 'span.s2.wid > a',
      author: 'span.s4.wid > a',
      updatedAt: 'span.s6.wid6',
      latest: 'span.s3.wid3 > a'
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
    title: '.bookname > h1',
    remove: ['script', 'style', 'div', 'p', 'script'],
    filter: new RegExp(
      '天才一秒记住本站地址：[.+] .+最快更新！无广告！|(.+)，高速全文字在线阅读！|一秒记住【.+】，精彩无弹窗免费阅读！|《.+》.+全文字更新，牢记网址：([a-zA-Z0-9-]+(\\.[a-zA-Z0-9-]+)*\\.[a-zA-Z]{2,})|\\(本章完\\)',
      'g'
    )
  });
}
