import {
  catalog as browse,
  filters as discoverFilters,
  searchBooks,
  loadDetail,
  loadChapters,
  loadContent,
  link,
  text,
  sameChapterPage
} from './common.js';

export const site = {
  id: 'bqginfo',
  name: '笔趣阁info',
  baseURL: 'https://www.bqg.info/',
  bookPattern: /^\/book\/(\d+)\/$/,
  intervalMs: 600,
  hosts: [],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  notes:
    '上游规则为GET /search/?searchkey=，搜索无作者；详情og:novel元数据及dl#newlist目录，正文#booktxt、同章_N.html续页。声明“本章未完”却缺少同章链接时拒绝返回半章。2026-11-27完整浏览器UA的HTTPS www/裸域首页及正确搜索请求均在15秒内无响应；原生首页、筛选及搜索为NSURLError。未取得实时作品样本，分类、详情、目录及正文未执行；这不证明全站停用或需要登录。App未验证。'
};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    { path: '/search/', query: { searchkey: input.query } },
    {
      rows: 'div.book-coverlist',
      title: 'h4 a',
      summary: 'div.caption p',
      cover: 'img'
    }
  );
}

export async function catalog(input, nori) {
  return browse(input, nori, site);
}

export async function filters(input, nori) {
  return discoverFilters(input, nori, site);
}

export async function detail(input, nori) {
  return loadDetail(input, nori, site, { summary: '#bookIntro' });
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, { selector: 'dl#newlist > dd > a' });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#booktxt',
    title: 'h1.readTitle',
    next: '#linkNext',
    nextURL(root, response, sdk) {
      const next = link(root, '#linkNext', response.url, sdk);
      if (
        /本章未完，请点击下一页继续阅读/.test(text(root, '#booktxt', sdk)) &&
        (!next || !sameChapterPage(response.url, next, sdk))
      ) {
        sdk.fail(
          'value_invalid',
          '笔趣阁info声明本章未完，但没有提供当前章的续页，未返回半章。',
          '/content/pagination'
        );
      }
      return next;
    },
    filter:
      /\[笔趣阁信息\].*?超级好记！|本章未完，请点击下一页继续阅读|[（(]本章完[）)]|𝙱Ⓠ🅖.𝙄nf🅞/g
  });
}
