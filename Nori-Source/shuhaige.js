// so-novel main.json; shelf filters additionally checked against the real /shuku/ page.
import {
  searchBooks,
  fetchHTML,
  parseHTML,
  bookList,
  loadDetail,
  loadChapters,
  loadContent
} from './common.js';

export const site = {
  id: 'shuhaige',
  name: '书海阁小说网',
  baseURL: 'https://www.shuhaige.net/',
  bookPattern: /^\/(\d+)\/$/,
  coverHosts: ['img.shuhaige.net'],
  intervalMs: 800,
  searchIntervalMs: 5000,
  notes:
    '2026-11-27 原生首页、书库三类筛选、分类连续两页、详情、目录与首/中/末正文样本通过。搜索需先 GET 首页再 POST searchkey/searchtype，依赖游客Cookie而非账号；已修复随阅 NoriV2Host 匿名临时Cookie支持后，“神秘复苏”20本、无结果0本通过。需要使用包含本次宿主修复的新 App，单独更新 JSON 不会升级宿主。'
};

const searchSelectors = {
  rows: '#sitembox > dl',
  title: 'dd > h3 > a',
  author: 'dd:nth-child(3) > span:nth-child(1)',
  category: 'dd:nth-child(3) > span:nth-child(3)',
  status: 'dd:nth-child(3) > span:nth-child(2)',
  wordCount: 'dd:nth-child(3) > span:nth-child(4)',
  latest: 'dd:nth-child(5) > a',
  updatedAt: 'dd:nth-child(5) > span',
  cover: 'dt img',
  next: '#pagelink a'
};

export async function search(input, nori) {
  if (!input.cursor && !/^https?:\/\//i.test(input.query)) {
    await fetchHTML({ url: site.baseURL }, nori, site);
  }
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'POST',
      path: '/search.html',
      form: { searchkey: input.query, searchtype: 'all' }
    },
    searchSelectors
  );
}

export async function filters(input, nori) {
  if (input.scope === 'search') return { fields: [] };
  const response = await fetchHTML({ path: '/shuku/' }, nori, site);
  return parseHTML(response, nori, (root) => {
    const category = [],
      order = [],
      status = [];
    for (const row of nori.dom.selectAll(root, '.filter li')) {
      const label = nori.dom.text(row);
      const target = /排序/.test(label)
        ? order
        : /状态/.test(label)
          ? status
          : category;
      const field = target === order ? 1 : target === status ? 3 : 2;
      for (const anchor of nori.dom.selectAll(row, 'a[href]')) {
        const href = nori.dom.attr(anchor, 'href');
        const match =
          href && href.match(/\/shuku\/([^_\/]+)_(\d+)_(\d+)_\d+\.html/);
        if (!match || target.some((option) => option.value === match[field]))
          continue;
        target.push({
          value: match[field],
          title: nori.dom.text(anchor).trim()
        });
      }
    }
    if (!category.length || !order.length || !status.length)
      nori.fail('value_invalid', '书库筛选结构已变化。', '/filters');
    return {
      fields: [
        {
          id: 'category',
          title: '分类',
          control: 'select',
          defaultValue: '0',
          options: category
        },
        {
          id: 'order',
          title: '排序',
          control: 'select',
          defaultValue: '0',
          options: order
        },
        {
          id: 'status',
          title: '状态',
          control: 'select',
          defaultValue: '0',
          options: status
        }
      ]
    };
  });
}

export async function catalog(input, nori) {
  const selection = input.filters || {};
  const order = selection.order || '0',
    category = selection.category || '0',
    status = selection.status || '0';
  if (
    !/^[a-z0-9]+$/.test(order) ||
    !/^\d+$/.test(category) ||
    !/^[012]$/.test(status)
  ) {
    nori.fail('value_invalid', '书库筛选值无效。', '/filters');
  }
  const url =
    typeof input.cursor === 'string'
      ? input.cursor
      : '/shuku/' + order + '_' + category + '_' + status + '_1.html';
  const response = await fetchHTML(
    { url: nori.url.resolve(url, site.baseURL) },
    nori,
    site
  );
  return bookList(response, nori, site, {
    rows: '.novelslist2 .sitebox dl',
    title: 'dd h3 a',
    author: 'dd.book_other span',
    summary: 'dd.book_des',
    cover: 'dt img',
    latest: 'dd.book_other a',
    updatedAt: '.uptime',
    next: '#pagelink a'
  });
}

export async function detail(input, nori) {
  return loadDetail(input, nori, site, { summary: '#intro > p:first-child' });
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: 'dl > dt:nth-of-type(2) ~ dd > a'
  });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#content',
    title: '.bookname h1',
    remove: ['.bottem2', 'hr', 'script', 'table'],
    next: '#pager_next',
    filter:
      /本小章还未完，请点击下一页继续阅读后面精彩内容！|小主，这个章节后面还有哦，请点击下一页继续阅读，后面更精彩！|这章没有结束，请点击下一页继续阅读！|喜欢(.+?)请大家收藏：[（(]([^)）]+)[)）]\1书海阁小说网更新速度全网最快。|\(本章完\)/g
  });
}
