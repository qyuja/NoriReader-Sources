import {
  searchBooks,
  urlSearch,
  catalog as listCatalog,
  filters as listFilters,
  loadDetail,
  loadChapters,
  loadContent
} from './common.js';
import { decodedBody, contentNext, sameChapter } from './onclick.js';

export const site = {
  id: '96dushu',
  name: '96读书',
  baseURL: 'https://www.96dushu.com/',
  bookPattern: /^\/book\/(\d+)\/$/,
  notes:
    '2026-11-27 实测：curl 首页/搜索/详情返回 Cloudflare 403，但匿名 NoriSourceTool 首页、真实分类两页、筛选、详情、66 章目录及阅读样本成功。实页搜索为 GET searchkey，结果为 dl.nr，已修复旧 POST/#nr 空结果；关键词两页共 50 条、末页 next=null，无结果搜索为空。正文以作品页 Referer 请求成功，首页 Referer 对同一首章两次被拒绝；二婚首/中/末章为 73/97/120 段，与独立解析的原生 HTTP 捕获逐段相等。补回列表元数据并声明实际封面域 cdn.96dushu.com；保留逐段 Base64 和同章分页兼容。App 界面未验。',
  intervalMs: 1000,
  hosts: [],
  coverHosts: ['cdn.96dushu.com'],
  searchDisabled: false,
  requires: [],
  extraModules: ['onclick.js']
};

const searchSelectors = {
  rows: 'dl.nr',
  title: 'dd:nth-child(2) > h3 > a',
  author: 'dd:nth-child(3) > span:nth-child(1)',
  category: 'dt > span',
  summary: 'dd.book_des',
  cover: 'dt img',
  latest: 'dd:nth-child(5) > a',
  updatedAt: 'h3 > span.uptime',
  status: 'dd:nth-child(3) > span:nth-child(2)',
  next: '#pagelink > a'
};

const catalogSelectors = {
  rows: '.recombook dl, .recomclass dl, .recomclass > ul > li, #sitebox dl, .update_list > ul > li, .bookList > ul > li',
  title: 'dd > a, dd > h3 > a, span.r_spanone > a, li > a',
  author:
    'dd.tit, dd:nth-child(3) > span:first-child, span.r_spanfour, em, strong',
  category: 'dt > span, span.recnums_r, span.resort, li > span',
  summary: 'dd.name, dd.book_des',
  cover: 'dt img',
  latest: 'dd:nth-child(5) > a, span.r_spantwo > a',
  updatedAt: 'span.uptime, span.r_spanthree',
  status: 'dd:nth-child(3) > span:nth-child(2)',
  next: '#pagelink > a'
};

export async function search(input, nori) {
  if (/^https?:\/\//i.test((input.query || '').trim()))
    return urlSearch(input, nori, site);
  return searchBooks(
    input,
    nori,
    site,
    {
      path: '/modules/article/search.php',
      method: 'GET',
      query: { searchkey: input.query }
    },
    searchSelectors
  );
}
export async function catalog(input, nori) {
  return listCatalog(input, nori, site, catalogSelectors);
}
export async function filters(input, nori) {
  return listFilters(input, nori, site);
}
export async function detail(input, nori) {
  return loadDetail(input, nori, site);
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, { selector: '#chapterList > li > a' });
}

export async function content(input, nori) {
  // Public chapter requests reject the homepage Referer; use the book page
  // that actually links to this chapter, as the website's reader does.
  const readingSite = {
    ...site,
    headers: { Referer: nori.url.resolve('./', input.chapter.locator.url) }
  };
  return loadContent(input, nori, readingSite, {
    selector: '#content',
    title: '#mlfy_main_text > h1',
    decodeHTML: (root, response, ctx) => decodedBody(root, '#content', ctx),
    remove: ['script', 'style'],
    filter:
      /[（(](?:继续下一页|本章完)[）)]|最⊥新⊥小⊥说⊥在⊥六⊥9⊥⊥书⊥⊥吧⊥⊥首⊥发！/g,
    next: '#readbg > div.mlfy_page > a:nth-child(4)',
    nextURL: (root, response, ctx) => {
      const next = contentNext(
        root,
        response,
        ctx,
        '#readbg > div.mlfy_page > a',
        'nextpage'
      );
      if (
        !next &&
        /[（(]继续下一页[）)]/.test(decodedBody(root, '#content', ctx))
      ) {
        ctx.fail(
          'value_invalid',
          '源站声明本章还有续页，但没有同章续页地址。',
          '/content/pagination'
        );
      }
      return next;
    },
    sameChapter
  });
}
