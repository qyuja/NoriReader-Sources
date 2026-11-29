import {
  catalog as listCatalog,
  chapterID,
  fetchHTML,
  filters as listFilters,
  loadContent,
  loadDetail,
  nextPageURL,
  parseHTML,
  required,
  urlSearch
} from './common.js';

export const site = {
  id: 'xszj',
  name: '小说之家',
  baseURL: 'https://xszj.org/',
  bookPattern: /^\/b\/(\d+)\/?$/,
  intervalMs: 1500,
  maxConcurrency: 1,
  hosts: [],
  coverHosts: [],
  searchDisabled: true,
  requires: [],
  notes:
    '2026-11-27 完整 Chrome UA、中文 Accept-Language 下，裸域/www HTTPS 首页均在 TLS 阶段失败，HTTP 请求为空响应；浏览器报 ERR_CONNECTION_CLOSED，NoriSourceTool 真实 catalog 报 source_error（NSURLError）。没有获取到真实搜索或账号表单，已移除无依据的网页登录会话，不把公开连接失败当作需要账号。保留网址查书、/b/<书号>/cs/1 和首个 indexselect 目录分页；上游1015限流仍直接报错。真实分类、详情、目录与正文未验证。'
};

function catalogURL(url, nori) {
  const id = required(
    nori.url.parse(url).path.match(site.bookPattern)?.[1],
    nori,
    '/book/id'
  );
  return nori.url.resolve('/b/' + id + '/cs/1', url);
}

export async function search(input, nori) {
  return urlSearch(input, nori, site, {}, catalogURL);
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
  const url =
    typeof input.cursor === 'string'
      ? input.cursor
      : input.edition.locator?.catalogURL;
  const response = await fetchHTML(
    { url: required(url, nori, '/edition/locator/catalogURL') },
    nori,
    site
  );
  return parseHTML(response, nori, (root) => {
    const items = [];
    const seen = new Set();
    for (const node of nori.dom.selectAll(root, '#content_1 > a')) {
      const href = nori.dom.attr(node, 'href');
      const title = nori.dom.text(node).trim();
      if (!href || /^(?:#|javascript:)/i.test(href) || !title) continue;
      const address = nori.url.resolve(href, response.url);
      const id = chapterID(address, nori);
      if (seen.has(id)) continue;
      seen.add(id);
      items.push({
        kind: 'chapter',
        id,
        title,
        locator: { url: address },
        access: { state: 'unknown' }
      });
    }
    if (!items.length)
      nori.fail(
        'value_invalid',
        '小说之家没有提取到章节，请检查目录结构或访问限制。',
        '/chapters'
      );
    const select = nori.dom.select(root, '#indexselect');
    const next = select
      ? nextPageURL(select, 'option', response.url, nori)
      : null;
    return { items, next: next ? { kind: 'url', url: next } : null };
  });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#booktxt',
    title: '#wrapper > article > h1',
    remove: ['script'],
    next: '#wrapper > article > div.bottem1 > a:nth-child(3)',
    filter:
      /\(本章完\)|小说之家为广大书友们提供好看的网络小说全文免费在线阅读，如果您喜欢本站，请分享给更多的书友们！|如果您觉得《[^》]+》小说很精彩的话，请粘贴以下网址分享给您的好友，谢谢支持！|（本书网址：[^）]*）/g
  });
}
