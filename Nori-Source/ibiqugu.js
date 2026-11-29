// 香书小说; provenance: so-novel/bundle/rules/main.json.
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
  id: 'ibiqugu',
  name: '香书小说',
  baseURL: 'http://www.ibiqugu.net/',
  intervalMs: 500,
  searchIntervalMs: 0,
  searchDisabled: false,
  notes:
    '2026-11-27 已对照 SearchParser、CrawlUtils 与 main.json 复测原生有/无结果搜索、首页、真实分类两页、详情、1768 项目录及首/中/末章；通过。公开访问，不需要账号；App 界面未验证。',
  bookPattern: /^\/\d+\/\d+\/$/
};
const detailSelectors = {
  updatedAt: '#info > p:nth-child(4)',
  latest: '#info > p:nth-child(5) > a'
};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'POST',
      url: 'http://www.ibiqugu.net/modules/article/waps.php',
      form: { searchkey: input.query }
    },
    {
      rows: '#checkform > table > tbody > tr',
      title: 'td.even > a',
      author: 'td:nth-of-type(3)',
      updatedAt: 'td:nth-of-type(4)',
      latest: 'td.odd > a'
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
  return loadChapters(input, nori, site, { selector: '#list > dl > dd > a' });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#content',
    title: '.bookname > h1',
    remove: ['script', 'style', 'div', 'p', 'script'],
    filter: new RegExp(
      '一秒记住【文学巴士&nbsp;】，精彩无弹窗免费阅读！|(www.xbiquge.la 新笔趣阁)，高速全文字在线阅读！|天才一秒记住本站地址：.+。手机版阅读网址：m.|手机用户请浏览阅读，更优质的阅读体验。|天才壹秒記住.+，為您提供精彩小說閱讀。|\\(本章完\\)',
      'g'
    )
  });
}
