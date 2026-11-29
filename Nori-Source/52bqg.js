import {
  searchBooks,
  fetchHTML,
  parseHTML,
  loadDetail,
  loadChapters,
  loadContent
} from './common.js';
import {
  searchSelectors,
  catalogBooks,
  readingNotice,
  tocHTML,
  decodedBody,
  contentNext,
  sameChapter
} from './onclick.js';

export const site = {
  id: '52bqg',
  name: '笔趣阁52',
  baseURL: 'https://www.52bqg.com/',
  bookPattern: /^\/book_(\d+)\/$/,
  notes:
    '2026-11-27 实测：匿名 NoriSourceTool 首页、真实分类和筛选成功，列表保留作者、简介、封面及更新信息；公开正文样本成功返回 66 段。curl 裸域首页 200，分类/详情多次 502；原生搜索、详情和部分复查也遇到 network/NSURLError，不能据此判断整站不可用。index_1.html 实际从第 101 章开始，已改从作品页开始目录，首 100 章及完整目录仍待复验。保留隐藏项剔除、read_tz、逐段 Base64 和同章分页；App 界面未验。',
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
    { path: '/search.html', method: 'POST', form: { s: input.query } },
    searchSelectors
  );
}

export async function catalog(input, nori) {
  return catalogBooks(input, nori, site);
}
export async function filters(input, nori) {
  if (input.scope === 'search') return { fields: [] };
  const response = await fetchHTML({ url: site.baseURL }, nori, site);
  return parseHTML(response, nori, (root) => {
    const options = [{ value: site.baseURL, title: '首页' }];
    for (const node of nori.dom.selectAll(root, '.nav a[href]')) {
      const url = nori.url.resolve(nori.dom.attr(node, 'href'), response.url);
      if (!/^\/list\/\d+\/1\.html$/.test(nori.url.parse(url).path)) continue;
      options.push({ value: url, title: nori.dom.text(node).trim() });
    }
    return {
      fields:
        options.length > 1
          ? [
              {
                id: 'category',
                title: '分类',
                control: 'select',
                defaultValue: site.baseURL,
                options
              }
            ]
          : []
    };
  });
}

export async function detail(input, nori) {
  // The live index_1.html starts at chapter 101; begin at the book page.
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
    selector: 'div.word_read',
    title: 'div.word_read > h3',
    decodeHTML: (root, response, ctx) =>
      decodedBody(root, 'div.word_read', ctx),
    remove: [
      'script',
      'style',
      'h3',
      '.read_btn',
      'p[style="font-size:12px;"]'
    ],
    filter: readingNotice,
    next: 'a.kafekhf',
    nextURL: (root, response, ctx) =>
      contentNext(root, response, ctx, 'a.kafekhf, .read_btn a'),
    sameChapter
  });
}
