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
  id: 'xbiqugecc',
  name: '笔趣阁中文网',
  baseURL: 'https://www.xbiquge.cc/',
  bookPattern: /^\/book\/(\d+)\/$/,
  notes:
    '2026-11-27 实测：curl 首页和原规则 POST 搜索为 HTTP 200，但仅返回 39 字节的 /_guard/auto.js 验证壳；裸域及部分详情/目录请求出现 TLS 错误。NoriSourceTool 搜索、筛选、详情、目录明确返回 verification_required，首页另有 NSURLError；未取得当前真实分类导航和正文，不宣称整站不可用。网页公开验证不作为账号登录，已移除伪会话。保留 onclick、隐藏目录、逐段 Base64 和同章分页；App 界面未验。',
  intervalMs: 800,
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
    {
      path: '/search.html',
      method: 'POST',
      form: { submit: '搜索', s: input.query }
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
  return loadDetail(input, nori, site, { cover: '.imgbox img' }, (url, ctx) =>
    ctx.url.resolve('ml1.html', url)
  );
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: 'ul.yanqing_list > li > a',
    next: 'select[data-nori-toc-pages] > option',
    transformHTML: (html, response, ctx) =>
      tocHTML(
        html,
        response,
        ctx,
        'yanqing_list',
        ctx.url.resolve('./', response.url)
      )
  });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: 'div.info_dv1',
    title: 'h2.chapter-title',
    decodeHTML: (root, response, ctx) => decodedBody(root, 'div.info_dv1', ctx),
    remove: [
      'script',
      'style',
      '.chapter-title',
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
