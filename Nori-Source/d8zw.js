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
  id: 'd8zw',
  name: '第八中文网',
  baseURL: 'https://www.d8zw.com/',
  bookPattern: /^\/(\d+\/\d+)\/$/,
  intervalMs: 500,
  hosts: [],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  notes:
    '目录每页100章；正文“下一章”也用于同章_2、_3续页，按实际页码收齐。2026-11-27原生首页18本、11个导航选项、阳性搜索20本、真实/list1/分类两页各20本、详情及两页目录105章通过。curl同地址存在超时/502；首章及中间章原生网络失败，末章正文占位失败，未通过完整阅读。修正最新章节误取作者链接及推荐行元数据。App界面与设备未验证。'
};

const list = {
  rows: '.box.hot dl',
  title: 'dd > h3 > a',
  author: 'dd.book_other > span',
  cover: 'dt img',
  status: 'dd.book_other:nth-of-type(3)',
  updatedAt: 'dd.book_other:nth-of-type(4)',
  latest: 'dd.book_other:last-of-type a',
  cleanTitle: (value) => value.replace(/^\[[^\]]*\]\s*/, ''),
  // “»” jumps to a later page on this CMS; only the offered current+1 is safe.
  next: '.pagination li.page-item.active + li > a'
};

function nextBodyPage(root, response, nori) {
  const next = link(root, '#next1, #next', response.url, nori);
  const marker = text(root, 'article.font_max', nori).match(
    /第\s*[（(]\s*(\d+)\s*[/／]\s*(\d+)\s*[）)]\s*页/
  );
  if (marker && Number(marker[1]) < Number(marker[2])) {
    const number = next && nori.url.parse(next).path.match(/_(\d+)\.html$/);
    if (
      !next ||
      !sameChapterPage(response.url, next, nori) ||
      !number ||
      Number(number[1]) !== Number(marker[1]) + 1
    ) {
      nori.fail(
        'value_invalid',
        '第八中文网缺少当前章的下一页，未返回不完整正文。',
        '/content/pagination'
      );
    }
  }
  return next;
}

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    { path: '/search.php', query: { q: input.query } },
    list
  );
}

export async function catalog(input, nori) {
  return browse(input, nori, site, {
    ...list,
    rows: '.box dl, .recommend',
    title: 'h3 > a',
    cover: 'img',
    author: 'dd.book_other > span, .info .update:first-child',
    status: 'dd.book_other:nth-of-type(3), .info .update:nth-child(2)',
    updatedAt: 'dd.book_other:nth-of-type(4), .info .update:nth-child(3)',
    latest: 'dd.book_other:last-of-type a, .info .update:last-child a'
  });
}

export async function filters(input, nori) {
  return discoverFilters(input, nori, site);
}

export async function detail(input, nori) {
  return loadDetail(input, nori, site, { title: '.book_info h1' }, (url, sdk) =>
    sdk.url.resolve('index_1.html', url)
  );
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: '.book_list2 > ul > li > a',
    next: list.next
  });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: 'article.font_max',
    title: 'h1',
    next: '#next1, #next',
    nextURL: nextBodyPage,
    filter:
      /第\s*[（(]\s*\d+\s*[/／]\s*\d+\s*[）)]\s*页|^请记住本书首发域名[^\n]*|^天才一秒记住本站地址[^\n]*/gm
  });
}
