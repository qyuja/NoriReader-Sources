// 笔尖中文; provenance: so-novel/bundle/rules/main.json.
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
  id: 'xbiquwk',
  name: '笔尖中文',
  baseURL: 'http://www.xbiquwk.com/',
  intervalMs: 500,
  searchIntervalMs: 0,
  searchDisabled: false,
  notes:
    '2026-11-27 原生有/无结果搜索、首页、详情、1582 项目录、首/中/最新实际章通过。修复分页栏首页被当作下一页，真实分类连续两页各65本通过；末尾新书通知是占位页面，未当正文成功。不需要账号，App 界面未验证。',
  bookPattern: /^\/\d+(?:_\d+)?\/$/
};
const detailSelectors = {};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'POST',
      url: 'http://www.xbiquwk.com/modules/article/search.php',
      form: { searchkey: input.query }
    },
    {
      rows: '#wrapper > table > tbody > tr',
      title: 'td:nth-child(1) > a',
      author: 'td:nth-child(3)',
      updatedAt: 'td:nth-child(5)',
      latest: 'td:nth-child(2)'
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
    remove: ['script', 'style'],
    filter: new RegExp('<!--.*?-->|喜欢.+请大家收藏：.+|\\(本章完\\)', 'g')
  });
}
