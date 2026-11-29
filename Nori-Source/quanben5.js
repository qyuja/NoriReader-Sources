import {
  catalog as browse,
  searchBooks,
  urlSearch,
  loadDetail,
  loadChapters,
  loadContent,
  fetchHTML,
  parseHTML
} from './common.js';

export const site = {
  id: 'quanben5',
  name: '全本小说网',
  baseURL: 'https://quanben5.com/',
  bookPattern: /^\/n\/([^/]+)\/$/,
  intervalMs: 600,
  hosts: ['www.quanben5.com'],
  coverHosts: ['img.c0m.io'],
  searchDisabled: false,
  requires: [],
  notes:
    '2026-11-27实时/search.html仍使用原b位移算法；按当前页面附时间戳和Referer，JSONP仅JSON.parse。原生莽荒纪阳性搜索5本、无结果搜索0本、首页58本、真实/category/1.html两页各18本、详情及444章目录通过；首/中/目录末章原生正文与独立curl逐字一致。网站仅列444章且无续页，不代表原小说完整。分类保留作者、封面和简介。搜索有限流，App界面及设备未验证。'
};

const detailSelectors = {
  title: '.pic_txt_list h3 > span',
  author: '.pic_txt_list .author',
  summary: '.description',
  cover: '.pic_txt_list .pic img',
  category: '.pic_txt_list p.info:nth-of-type(2) > span',
  status: '.pic_txt_list p.info:nth-of-type(3) > span'
};

function tocURL(url, nori) {
  return nori.url.resolve('xiaoshuo.html', url);
}

// This is the site's public search obfuscation, not Base64 or credential encryption.
export function searchParameter(query) {
  const alphabet =
    'PXhw7UT1B0a9kQDKZsjIASmOezxYG4CHo5Jyfg2b8FLpEvRr3WtVnlqMidu6cN';
  let encoded = '';
  for (const character of encodeURI(query)) {
    const index = alphabet.indexOf(character);
    const shifted = index < 0 ? character : alphabet[(index + 3) % 62];
    encoded +=
      alphabet[Math.floor(Math.random() * 62)] +
      shifted +
      alphabet[Math.floor(Math.random() * 62)];
  }
  return encoded;
}

export function searchHTML(body, nori) {
  const match = body.match(/^\s*search\s*\(([\s\S]*)\)\s*;?\s*$/);
  if (!match)
    nori.fail(
      'value_invalid',
      '全本小说网搜索没有返回预期的JSONP。',
      '/search/response'
    );
  let result;
  try {
    result = JSON.parse(match[1]);
  } catch (error) {
    nori.fail(
      'value_invalid',
      '全本小说网搜索JSONP内容不是有效JSON。',
      '/search/response'
    );
  }
  if (!result || typeof result.content !== 'string') {
    nori.fail(
      'value_invalid',
      '全本小说网搜索响应缺少HTML列表。',
      '/search/response/content'
    );
  }
  return result.content;
}

export async function search(input, nori) {
  const query = (input.query || '').trim();
  if (/^https?:\/\//i.test(query))
    return urlSearch(input, nori, site, detailSelectors, tocURL);
  return searchBooks(
    input,
    nori,
    site,
    {
      path: '/',
      query: {
        c: 'book',
        a: 'search.json',
        callback: 'search',
        t: Date.now(),
        keywords: query,
        b: searchParameter(query)
      },
      headers: { Referer: nori.url.resolve('/search.html', site.baseURL) }
    },
    {
      rows: '.pic_txt_list',
      title: 'h3 > a',
      author: 'p.info > span',
      cover: '.pic img',
      summary: '.description'
    },
    searchHTML
  );
}

export async function catalog(input, nori) {
  return browse(input, nori, site, {
    rows: '.pic_txt_list, ul.list2 > li, ul.list > li',
    title: 'h3 > a, a[href]',
    author: 'p.info > span',
    cover: '.pic img',
    summary: '.description'
  });
}

export async function filters(input, nori) {
  if (input.scope === 'search') return { fields: [] };
  const response = await fetchHTML({ url: site.baseURL }, nori, site);
  const options = parseHTML(response, nori, (root) => {
    const result = [{ value: site.baseURL, title: '首页' }];
    const seen = new Set([site.baseURL]);
    for (const node of nori.dom.selectAll(root, 'a[href]')) {
      const href = nori.dom.attr(node, 'href');
      if (!href || /^(?:javascript:|#)/i.test(href)) continue;
      const url = nori.url.resolve(href, response.url);
      const parsed = nori.url.parse(url);
      const title = nori.dom.text(node).trim();
      if (
        parsed.host !== nori.url.parse(site.baseURL).host ||
        !/^\/category\/\d+\.html$/.test(parsed.path) ||
        !title ||
        seen.has(url)
      )
        continue;
      seen.add(url);
      result.push({ value: url, title });
    }
    return result;
  });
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
}

export async function detail(input, nori) {
  return loadDetail(input, nori, site, detailSelectors, tocURL);
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, { selector: 'ul.list > li > a' });
}

export async function content(input, nori) {
  // This site's “下一页” points at the next chapter, not another page of this one.
  return loadContent(input, nori, site, {
    selector: '#content',
    title: '.content > h1',
    filter: /[（(]本章完[）)]/g
  });
}
