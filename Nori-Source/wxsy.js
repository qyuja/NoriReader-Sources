import {
  searchBooks,
  catalog as listCatalog,
  filters as listFilters,
  loadDetail,
  loadChapters,
  loadContent
} from './common.js';
import {
  searchSelectors,
  readingNotice,
  tocHTML,
  decodedBody,
  contentNext,
  sameChapter
} from './onclick.js';

export const site = {
  id: 'wxsy',
  name: '顶点小说',
  baseURL: 'https://www.wxsy.net/',
  bookPattern: /^\/novel\/(\d+)\/$/,
  notes:
    '2026-11-27 实测：www/裸域首页、原 POST 搜索、上游实页导航中的分类、详情、目录和首章 curl 请求均遇到 TLS/连接错误；NoriSourceTool 对应操作均为 NSURLError，尚未取得这些请求的网页内容，不推断需要账号或整站关闭。已移除伪会话。上游历史目录样本表明详情页为第 1–100 章，chapter_1.html 已是第 101–200 章，保留从详情页开始、隐藏目录剔除和逐段 Base64；历史样本不是本轮实读证明。App 界面未验。',
  intervalMs: 1500,
  hosts: [],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  extraModules: ['onclick.js']
};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    { path: '/search.html', method: 'POST', form: { s: input.query } },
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
  return loadDetail(input, nori, site, { cover: '.imgbox img' });
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: 'ul.section-list > li > a',
    next: 'select[data-nori-toc-pages] > option',
    transformHTML: (html, response, ctx) =>
      tocHTML(
        html,
        response,
        ctx,
        'section-list',
        ctx.url.resolve('./', response.url)
      )
  });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '.row-detail > div > div',
    title: '.row-detail h3',
    decodeHTML: (root, response, ctx) =>
      decodedBody(root, '.row-detail > div > div', ctx),
    remove: [
      'script',
      'style',
      'h3',
      '.read_btn',
      'p[style="font-size:12px;"]'
    ],
    filter: readingNotice,
    next: '.read_btn a:last-child',
    nextURL: (root, response, ctx) =>
      contentNext(root, response, ctx, '.read_btn a'),
    sameChapter
  });
}
