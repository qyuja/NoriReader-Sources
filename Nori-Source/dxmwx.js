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
  id: 'dxmwx',
  name: '大熊猫文学',
  baseURL: 'https://www.dxmwx.org/',
  bookPattern: /^\/book\/(\d+)\.html$/,
  intervalMs: 1000,
  hosts: [],
  coverHosts: [],
  searchDisabled: false,
  requires: [],
  notes:
    '2026-11-27 使用完整 Chrome UA、中文 Accept-Language 重新请求：www/裸域首页及原 GET /list/topall_斗罗.html 在 TLS 阶段失败；浏览器报 ERR_CONNECTION_CLOSED，NoriSourceTool 真实 catalog/search 均报 source_error（NSURLError）。保留上游明确支持的 /list/topall_<关键词>.html 和 ListContents 选择器，不把连接失败当搜索关闭。目录仍为 /chapter/<书号>.html、正文 #Lab_Contents；真实分类链接、搜索结果、详情、目录与正文未验证。'
};

const searchSelectors = {
  rows: '#ListContents > div',
  title: '.margin0h5 > a.fonttext',
  author: '.margin0h5 > a:nth-child(2)',
  latest: '.right_wid > div:nth-child(4) > a',
  updatedAt: '.right_wid > div:nth-child(4) > span',
  next: '.onlypc div a'
};

function catalogURL(url, nori) {
  const id = required(
    nori.url.parse(url).path.match(site.bookPattern)?.[1],
    nori,
    '/book/id'
  );
  return nori.url.resolve('/chapter/' + id + '.html', url);
}

export async function search(input, nori) {
  if (/^https?:\/\//i.test((input.query || '').trim()))
    return urlSearch(input, nori, site, {}, catalogURL);
  const page = await searchBooks(
    input,
    nori,
    site,
    {
      path: '/list/topall_{keyword}.html',
      parameters: { keyword: input.query }
    },
    searchSelectors
  );
  for (const book of page.items) {
    if (book.metadata?.attributes) {
      book.metadata.attributes = book.metadata.attributes.map((item) =>
        item.name === '最新章节'
          ? { ...item, value: item.value.replace(/最新章节/g, '').trim() }
          : item
      );
    }
  }
  return page;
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
  return loadChapters(input, nori, site, {
    selector: 'div:nth-child(2n+5) > span > a'
  });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#Lab_Contents',
    title: '#ChapterTitle',
    filter: /\(本章完\)/g
  });
}
