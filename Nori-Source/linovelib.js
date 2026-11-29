import {
  bookList,
  searchBooks,
  loadDetail,
  loadChapters,
  loadContent,
  fetchHTML,
  parseHTML,
  required,
  link,
  sameChapterPage
} from './common.js';

export const site = {
  id: 'linovelib',
  name: '哔哩轻小说',
  baseURL: 'https://www.linovelib.com/',
  bookPattern: /^\/novel\/(\d+)\.html$/,
  intervalMs: 400,
  hosts: ['img3.readpai.com'],
  coverHosts: ['img3.readpai.com'],
  searchDisabled: false,
  requires: [],
  notes:
    '2026-11-27原生首页72本保留作者/封面等元数据，18个导航选项、详情及212个去重章节通过；首/中/最新公开正文与独立curl逐字一致。真实电击文库分类curl为CF403，原生access_denied；POST /S6/图片验证码明确返回verification_required，公开验证不是账号登录。插图data-src恢复20张真实图片并核对原生顺序，首/中/尾3张curl下载及ImageIO解码绘制通过；App原生资源下载、界面和设备未验证。仅合并同章_N续页，不把下一章并入。'
};

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    { path: '/S6/', method: 'POST', form: { searchkey: input.query } },
    {
      rows: 'div.search-result-list',
      title: 'h2.tit > a',
      author: '.bookinfo a',
      cover: 'img'
    },
    (body, sdk) => {
      return parseHTML(body, sdk, (root) => {
        if (
          sdk.dom.select(root, 'form input[name="search_challenge"]') &&
          sdk.dom.select(root, 'form input[name="search_code"]')
        ) {
          sdk.fail(
            'verification_required',
            '哔哩轻小说搜索返回图片验证码；这是公开搜索验证，不是账号登录。当前源无法提交验证码。',
            '/search/verification'
          );
        }
        return body;
      });
    }
  );
}

export async function catalog(input, nori) {
  const url =
    typeof input.cursor === 'string'
      ? input.cursor
      : (input.filters && input.filters.category) || site.baseURL;
  const response = await fetchHTML({ url }, nori, site);
  const page = bookList(response, nori, site, {
    rows: '.index_tpic_info, .mind-book, .lists li, ul.main_con > li, .link p, .livelybox p, .itemInfo',
    title: 'a.title, a.name, .bookname a, a.bookname, a[href^="/novel/"]',
    author: '.author a, a.author, a.author2, .author-text',
    summary: 'p.info, .intr-text',
    category: '.cate a, a.cate, .cate-text a, .kind a, .bookclass',
    latest: '.chapter a, .chap a',
    updatedAt: '.time',
    wordCount: '.count, .cate-text span',
    cover: 'img'
  });
  // The homepage's banner images live outside their corresponding text rows.
  return parseHTML(response, nori, (root) => {
    const covers = new Map();
    for (const anchor of nori.dom.selectAll(root, 'a[href]')) {
      const href = nori.dom.attr(anchor, 'href');
      const image = nori.dom.select(anchor, 'img');
      if (!href || !image || /^(?:javascript:|#)/i.test(href)) continue;
      const address = nori.url.resolve(href, response.url);
      if (!site.bookPattern.test(nori.url.parse(address).path)) continue;
      const src =
        nori.dom.attr(image, 'data-original') || nori.dom.attr(image, 'src');
      if (src) covers.set(address, nori.url.resolve(src, response.url));
    }
    for (const book of page.items) {
      const url = covers.get(book.locator.url);
      if (!url || book.cover) continue;
      const host = nori.url.parse(url).host;
      if (
        ![nori.url.parse(site.baseURL).host, ...site.coverHosts].includes(host)
      )
        continue;
      book.cover = {
        id: 'cover:' + book.id,
        role: 'cover',
        mediaType: 'image/jpeg',
        source: { url, endpoint: 'images' }
      };
    }
    return page;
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
        !/^\/wenku\/(?:[a-z]+\/1\.html)?$/.test(parsed.path) ||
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
              title: '文库',
              control: 'select',
              defaultValue: site.baseURL,
              options
            }
          ]
        : []
  };
}

export async function detail(input, nori) {
  return loadDetail(input, nori, site, {}, (url, sdk) => {
    const match = sdk.url.parse(url).path.match(site.bookPattern);
    if (!match)
      sdk.fail(
        'value_invalid',
        '哔哩轻小说详情网址不是有效作品页。',
        '/book/locator/url'
      );
    return sdk.url.resolve('/novel/' + match[1] + '/catalog', url);
  });
}

export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: 'ul.chapter-list > li > a'
  });
}

export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#mlfy_main_text',
    title: '#mlfy_main_text h1',
    remove: ['script', 'style', 'h1', '#show-more-images'],
    decodeHTML(root, response, sdk) {
      const body = sdk.dom.select(
        root,
        '#mlfy_main_text #TextContent, #mlfy_main_text'
      );
      if (!body)
        sdk.fail('value_invalid', '哔哩轻小说没有找到正文。', '/content');
      if (/內容加載失敗|内容加载失败/.test(sdk.dom.text(body))) {
        sdk.fail(
          'source_error',
          '哔哩轻小说正文或插图加载失败，未返回不完整章节。',
          '/content'
        );
      }
      // Lazy images otherwise become twenty copies of /images/sloading.svg.
      return required(sdk.dom.html(body), sdk, '/content/html').replace(
        /<img\b[^>]*>/gi,
        (tag) => {
          const lazy = tag.match(/\bdata-src\s*=\s*(["'])(.*?)\1/i);
          if (!lazy) return tag;
          return tag
            .replace(/\s+src\s*=\s*(["'])(.*?)\1/i, '')
            .replace(/\s+data-src\s*=/i, ' src=');
        }
      );
    },
    nextURL(root, response, sdk) {
      // The observed navigation says “下一页” even when it changes chapter ID.
      const next = link(root, '.mlfy_page a:last-child', response.url, sdk);
      return next && sameChapterPage(response.url, next, sdk) ? next : null;
    },
    filter: /请勿开启浏览器阅读模式|[（(]本章完[）)]|哔哩轻小说|和图书/g
  });
}
