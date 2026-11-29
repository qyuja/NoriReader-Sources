// 阅读库; provenance: so-novel/bundle/rules/main.json.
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
  id: 'yeudusk',
  name: '阅读库',
  baseURL: 'http://www.yeudusk.com/',
  intervalMs: 500,
  searchIntervalMs: 0,
  searchDisabled: false,
  notes:
    '2026-11-27 原生有/无结果搜索、首页、实际书库两页各50本、详情、3710 项目录和首/中/末正文通过。/book/{id}/ 与 /html/分组/{id}/ 维持同一书号身份。首页登录框不影响公开列表与阅读；App 界面未验证。',
  bookPattern: /^\/(?:book|html\/\d+)\/(\d+)\/$/
};
const detailSelectors = {
  summary:
    '#content > div.divbox.cf > div:nth-child(2) > div:nth-child(3) > div.tabcontent > div:nth-child(1) > div',
  updatedAt:
    '#content > div.divbox.cf > div:nth-child(2) > div:nth-child(3) > div.tabcontent > div:nth-child(2) > table > tbody > tr:nth-child(1) > td:nth-child(3)',
  latest: '#content > div:nth-child(4) > h3'
};
function catalogURL(url, nori) {
  const match = nori.url.parse(url).path.match(site.bookPattern);
  return nori.url.resolve('/html/0/$1/'.replace('$1', match[1]), site.baseURL);
}

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'GET',
      url: 'http://www.yeudusk.com/modules/article/search.php?q=%s'.replace(
        '%s',
        encodeURIComponent(input.query)
      )
    },
    {
      rows: '#jieqi_page_contents > div > div:nth-child(2)',
      title: 'div:nth-child(1) > span > a',
      author: 'div:nth-child(2) > span:nth-child(2)',
      category: 'div:nth-child(2) > span:nth-child(4)',
      status: 'span:nth-child(8)',
      updatedAt: 'div:nth-child(4) > span:nth-child(4)',
      latest: 'div:nth-child(4) > span:nth-child(2) > a'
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
  return loadDetail(input, nori, site, detailSelectors, catalogURL);
}
export async function chapters(input, nori) {
  return loadChapters(input, nori, site, { selector: 'ul > li > a' });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#clickeye_content',
    title: '#cont > h1',
    remove: ['script', 'style'],
    filter: new RegExp(
      '\\(阅读库\\s?www\\.yeudusk\\.com\\)|阅读库 www.yeudusk.comyeudusk www.yeudusk.com|《.+》阅读库全文字更新,牢记网址:www\\.yeudusk\\.com',
      'g'
    )
  });
}
