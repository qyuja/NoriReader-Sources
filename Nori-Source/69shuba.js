import {
  catalog as listCatalog,
  filters as listFilters,
  loadChapters,
  loadContent,
  loadDetail,
  required,
  searchBooks,
  urlSearch
} from './common.js';

export const site = {
  id: '69shuba',
  name: '69书吧',
  baseURL: 'https://www.69shuba.com/',
  bookPattern: /^\/book\/(\d+)\.htm$/,
  intervalMs: 1000,
  hosts: ['69shuba.com'],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  notes:
    '2026-11-27 使用完整 Chrome UA、中文 Accept-Language 重新请求：www 与裸域首页及原 POST /modules/article/search.php（submit=Search、searchKey=斗罗）均为 HTTP 403，响应为 page not found；NoriSourceTool 真实 catalog/search 均报 access_denied。这里只证明这些公开请求被拒绝，没有账号登录证据，已移除伪会话。保留上游搜索参数和倒序目录整体反转规则；真实分类链接、详情、目录次序与正文尚未验证。'
};

const searchSelectors = {
  rows: 'body > div.container > div.mybox > ul > li > div > div > ul > li',
  title: 'div.newnav > h3 > a:nth-child(2)',
  author: 'div.newnav > div.labelbox > label:nth-child(1)',
  category: 'div.newnav > div.labelbox > label:nth-child(2)',
  status: 'div.newnav > div.labelbox > label:nth-child(3)',
  latest: 'div.newnav > div.zxzj > p',
  updatedAt: 'div.newnav > div.zxzj > span',
  cover: 'img',
  next: '#pagelink a, .pagination a'
};

function catalogURL(url, nori) {
  const id = required(
    nori.url.parse(url).path.match(site.bookPattern)?.[1],
    nori,
    '/book/id'
  );
  return nori.url.resolve('/book/' + id + '/', url);
}

export async function search(input, nori) {
  if (/^https?:\/\//i.test((input.query || '').trim()))
    return urlSearch(input, nori, site, {}, catalogURL);
  return searchBooks(
    input,
    nori,
    site,
    {
      url: 'https://69shuba.com/modules/article/search.php',
      method: 'POST',
      form: { submit: 'Search', searchKey: input.query }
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
  return loadDetail(input, nori, site, {}, catalogURL);
}

export async function chapters(input, nori) {
  const items = [];
  const chapterIDs = new Set();
  const pages = new Set();
  const limit = nori.runtime.limits.maxRequests || 12;
  let pageInput = input;
  while (pages.size < limit) {
    const url = required(
      typeof pageInput.cursor === 'string'
        ? pageInput.cursor
        : pageInput.edition.locator?.catalogURL,
      nori,
      '/edition/locator/catalogURL'
    );
    if (pages.has(url))
      nori.fail(
        'value_invalid',
        '69书吧目录分页循环，未返回次序不完整的目录。',
        '/chapters/pagination'
      );
    pages.add(url);
    const page = await loadChapters(pageInput, nori, site, {
      selector: '#catalog > ul > li > a',
      next: '#catalog a[rel=next], #pagelink a, .pagination a'
    });
    for (const chapter of page.items) {
      if (!chapterIDs.has(chapter.id)) {
        chapterIDs.add(chapter.id);
        items.push(chapter);
      }
    }
    // Reversing each descending page separately would put the page groups out of order.
    if (!page.next) return { items: items.reverse(), next: null };
    pageInput = { ...input, cursor: page.next.url };
  }
  nori.fail(
    'source_error',
    '69书吧目录超过单次请求预算，未返回不完整的倒序目录。',
    '/chapters/pagination'
  );
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '.txtnav',
    title: '.txtnav > h1',
    remove: ['h1', 'div'],
    filter:
      /无一错一首一发一内一容一在一6一9一书一吧一看！|\(本章完\)|最⊥新⊥小⊥说⊥在⊥六⊥9⊥⊥书⊥⊥吧⊥⊥首⊥发！/g
  });
}
