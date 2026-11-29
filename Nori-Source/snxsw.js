import {
  searchBooks,
  loadDetail,
  loadChapters,
  loadContent,
  parseHTML,
  metadata,
  fetchHTML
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
  id: 'snxsw',
  name: '少年小说网',
  baseURL: 'https://www.snxsw.com/',
  bookPattern: /^\/book\/(\d+)\/$/,
  notes:
    '2026-11-27 实测：NoriSourceTool 匿名首页、真实分类两页、筛选、POST s 关键词搜索及无结果搜索、详情、目录前两页和末页通过。修复首页漏推荐、列表元数据丢失及首页分页回到当前页；目录保持实页正序和 /read/分组/书号/章号.html。深海余烬首章、中间章、最新公开章分别合并 2/2/6 页、47/63/202 段，与本轮 curl 独立提取逐段相等。保留 20 秒搜索间隔和逐段 Base64 兼容；App 界面未验。',
  intervalMs: 400,
  searchIntervalMs: 20000,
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
      form: { s: input.query }
    },
    searchSelectors,
    (body, ctx) => {
      if (/搜索间隔|后再进行搜索/.test(body))
        ctx.fail(
          'rate_limited',
          '少年小说网要求两次搜索至少间隔 20 秒，请稍后再试。',
          '/search'
        );
      return body;
    }
  );
}

export async function catalog(input, nori) {
  return catalogBooks(input, nori, site);
}

export async function filters(input, nori) {
  if (input.scope === 'search') return { fields: [] };
  // /fl/ is the category landing linked by the observed mobile homepage.
  const response = await fetchHTML({ path: '/fl/' }, nori, site);
  return parseHTML(response, nori, (root) => {
    const options = [{ value: site.baseURL, title: '首页' }];
    const seen = new Set([site.baseURL]);
    for (const node of nori.dom.selectAll(root, '.nav a[href]')) {
      const url = nori.url.resolve(nori.dom.attr(node, 'href'), response.url);
      if (!/^\/fl\/\d+\/\d+\/$/.test(nori.url.parse(url).path) || seen.has(url))
        continue;
      seen.add(url);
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
  return loadDetail(input, nori, site, { cover: '.imgbox img' }, (url, ctx) => {
    const id = ctx.url.parse(url).path.match(site.bookPattern)[1];
    return ctx.url.resolve('/index/' + id + '/1/', url);
  });
}

function transformTOC(html, response, nori) {
  const chapterBase = parseHTML(html, nori, (root) => {
    const readURL = metadata(root, ['og:novel:read_url'], nori);
    if (readURL)
      return nori.url.resolve('./', nori.url.resolve(readURL, response.url));
    for (const node of nori.dom.selectAll(root, 'ul.section-list a[href]')) {
      const href = nori.dom.attr(node, 'href') || '';
      if (/\/read\/\d+\/\d+\/\d+\.html$/.test(href))
        return nori.url.resolve('./', nori.url.resolve(href, response.url));
    }
    return '';
  });
  return tocHTML(html, response, nori, 'section-list', chapterBase);
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: 'ul.section-list > li > a',
    next: 'select[data-nori-toc-pages] > option',
    transformHTML: transformTOC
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
    next: '.read_btn a:last-child',
    nextURL: (root, response, ctx) =>
      contentNext(root, response, ctx, '.read_btn a'),
    sameChapter
  });
}
