// Native Nori helpers shared by independent author manifests in this directory.
// Site adapters supply actual selectors and request builders, never executable old rules.

export function required(value, nori, path) {
  if (typeof value !== 'string' || !value.trim()) {
    nori.fail('value_invalid', '源站缺少必要字段：' + path, path);
  }
  return value.trim();
}

export function text(root, selector, nori) {
  if (!selector) return '';
  const node = nori.dom.select(root, selector);
  return node ? nori.dom.text(node).trim() : '';
}

export function attribute(root, selector, name, nori) {
  const node = selector ? nori.dom.select(root, selector) : root;
  return node ? nori.dom.attr(node, name) || '' : '';
}

export function link(root, selector, baseURL, nori) {
  const href = attribute(root, selector, 'href', nori).trim();
  return isHTTPLink(href) ? nori.url.resolve(href, baseURL) : null;
}

export function metadata(root, names, nori) {
  for (const name of names) {
    const value = attribute(
      root,
      'meta[property="' + name + '"], meta[name="' + name + '"]',
      'content',
      nori
    );
    if (value.trim()) return value.trim();
  }
  return '';
}

export function parseHTML(response, nori, read) {
  const root = nori.dom.parse(
    typeof response === 'string' ? response : response.body
  );
  try {
    return read(root);
  } finally {
    nori.dom.free(root);
  }
}

export const browserHeaders = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  Accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8'
};

function checkResponse(body, nori, site) {
  const title = (
    body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ''
  ).trim();
  // A login widget or a chapter called “验证…” does not make a public page a gate.
  // The upstream hasCf checks page titles, not arbitrary words anywhere in the HTML.
  const gateTitle =
    /^(?:Just a moment(?:\.{3}|…)?|403 Forbidden|Attention Required!?(?:\s*\|\s*Cloudflare)?|Checking your browser before accessing.*|Verify Yourself|安全验证|安全驗證|人机验证|人機驗證|访问拦截)$/i.test(
      title
    );
  const gateShell =
    /id=["'](?:cf-challenge|challenge-form)["']|cf-browser-verification|window\._cf_chl_opt\s*=|\/_guard\/auto\.js|["']error["']\s*:\s*["']challenge_required["']|\/WAF\/VERIFY\/CAPTCHA/i.test(
      body
    );
  let publicLinks = false;
  if (gateTitle || gateShell) {
    const root = nori.dom.parse(body);
    try {
      publicLinks = nori.dom.selectAll(root, 'a[href]').some((node) => {
        const href = nori.dom.attr(node, 'href');
        return (
          isHTTPLink(href) &&
          isBookAddress(nori.url.resolve(href, site.baseURL), nori, site)
        );
      });
    } finally {
      nori.dom.free(root);
    }
  }
  if ((gateTitle || gateShell) && !publicLinks) {
    nori.fail(
      'verification_required',
      site.name + '返回了网站验证页；这不是账号登录。',
      '/response'
    );
  }
  if (
    /访问太频繁了|請求過於頻繁|请求过于频繁|error code:\s*1015|请30秒过后刷新重试/i.test(
      body
    )
  ) {
    nori.fail(
      'rate_limited',
      site.name + '正在限流，请至少等待 30 秒再试。',
      '/response'
    );
  }
}

export async function fetchHTML(options, nori, site, scope = 'read') {
  nori.signal.throwIfAborted();
  if (scope === 'search' && site.searchIntervalMs) {
    // Source operations are serialized by the host; state is isolated by site/account.
    const previous = nori.state.get('last-successful-search');
    if (typeof previous === 'number') {
      const delay = previous + site.searchIntervalMs - Date.now();
      if (delay > 0) await nori.task.sleep(delay);
    }
  }
  const request = {
    endpoint: 'web',
    method: 'GET',
    ...options,
    headers: {
      ...browserHeaders,
      Referer: site.baseURL,
      ...(site.headers || {}),
      ...(options.headers || {})
    }
  };
  if (site.charset && !request.charset) request.charset = site.charset;
  let response;
  try {
    response = await nori.http.request(request);
  } catch (error) {
    // Every adapter here reads the same public routes as so-novel. A public
    // endpoint's 401 must not open the App's unrelated account-login flow.
    if (error.code === 'auth_required') {
      nori.fail(
        'access_denied',
        site.name + '的公开请求被网站拒绝（HTTP 401），本站未使用账号登录。',
        error.path || '/response'
      );
    }
    throw error;
  }
  checkResponse(response.body, nori, site);
  if (scope === 'search') nori.state.set('last-successful-search', Date.now());
  return response;
}

function canonicalPath(url, nori) {
  const parsed = nori.url.parse(url);
  return parsed.path.replace(/\/$/, '') || '/';
}

export function bookID(url, nori, site) {
  const match = site && nori.url.parse(url).path.match(site.bookPattern);
  if (match && match[1]) return match[1];
  return canonicalPath(url, nori);
}

export function chapterID(url, nori) {
  return canonicalPath(url, nori);
}

function isBookAddress(url, nori, site) {
  const parsed = nori.url.parse(url);
  const host = parsed.host.replace(/^www\./, '');
  const hosts = [nori.url.parse(site.baseURL).host, ...(site.hosts || [])];
  return (
    hosts.some((value) => value.replace(/^www\./, '') === host) &&
    site.bookPattern.test(parsed.path)
  );
}

function offeredURL(node, baseURL, nori) {
  const target = (
    nori.dom.attr(node, 'href') ||
    nori.dom.attr(node, 'value') ||
    ''
  ).trim();
  return isHTTPLink(target) ? nori.url.resolve(target, baseURL) : null;
}

function isHTTPLink(value) {
  return (
    typeof value === 'string' &&
    value.trim() !== '' &&
    !/^#/i.test(value) &&
    (!/^[a-z][a-z0-9+.-]*:/i.test(value) || /^https?:/i.test(value))
  );
}

function inferredPage(url, nori) {
  const parsed = nori.url.parse(url);
  for (const [key, value] of parsed.query) {
    if (/^(?:page|p|pageno|pageindex)$/i.test(key) && /^\d+$/.test(value || ''))
      return Number(value);
  }
  const match =
    parsed.path.match(/(?:index|chapter|ml)[_-]?(\d+)\.html?$/i) ||
    parsed.path.match(/[_-](\d+)\.html?$/i) ||
    parsed.path.match(/\/(\d+)\.html?$/i) ||
    parsed.path.match(/\/(\d+)\/$/);
  return match ? Number(match[1]) : 1;
}

export function nextPageURL(root, selector, baseURL, nori) {
  const nodes = nori.dom.selectAll(
    root,
    selector ||
      'a[rel=next], .pagination a, #pagelink a, .pagelink a, .page a, .pages a'
  );
  const candidates = nodes.map((node) => ({
    url: offeredURL(node, baseURL, nori),
    title: nori.dom.text(node).trim(),
    selected: nori.dom.attr(node, 'selected') !== null,
    option:
      nori.dom.attr(node, 'value') !== null &&
      nori.dom.attr(node, 'href') === null,
    rel: nori.dom.attr(node, 'rel') || ''
  }));
  const selectedIndex = candidates.findIndex(
    (item) => item.selected || (item.option && item.url === baseURL)
  );
  if (
    selectedIndex >= 0 &&
    candidates[selectedIndex + 1] &&
    candidates[selectedIndex + 1].url &&
    candidates[selectedIndex + 1].url !== baseURL
  ) {
    return candidates[selectedIndex + 1].url;
  }
  const forward = candidates.find(
    (item) =>
      item.url &&
      item.url !== baseURL &&
      (/下一[页頁]|下[一页頁]|^next$|^›$|^»$|^>$|^>>$/i.test(item.title) ||
        item.rel === 'next')
  );
  if (forward) return forward.url;
  const active = text(
    root,
    '.pagination .active, .page-item.active, #pagelink strong, #pagelink .current, .pagelink strong, .page .current, .pages .current, .page .on',
    nori
  );
  const current = /^\d+$/.test(active)
    ? Number(active)
    : inferredPage(baseURL, nori);
  const numeric = candidates.find(
    (item) =>
      item.url && item.url !== baseURL && Number(item.title) === current + 1
  );
  if (numeric) return numeric.url;
  // A selector such as .active + li > a is already a site-specific next-page signal.
  if (
    selector &&
    candidates.length === 1 &&
    candidates[0].url !== baseURL &&
    !/上[一页頁]|首[页頁]|尾[页頁]|末[页頁]|previous|last/i.test(
      candidates[0].title
    )
  ) {
    return candidates[0].url;
  }
  return null;
}

function valueAt(root, selector, fallbackNames, nori) {
  if (selector) {
    const node = nori.dom.select(root, selector);
    if (node)
      return (nori.dom.attr(node, 'content') || nori.dom.text(node)).trim();
  }
  return fallbackNames ? metadata(root, fallbackNames, nori) : '';
}

function cleanAuthor(value) {
  return value.replace(/^\s*(?:作\s*者|作者名)\s*[:：]?\s*/, '').trim();
}

function attachMetadata(book, root, selectors, nori, fallback = false) {
  const author = valueAt(
    root,
    selectors.author,
    fallback ? ['og:novel:author'] : null,
    nori
  );
  const summary = valueAt(
    root,
    selectors.summary,
    fallback ? ['og:description', 'description'] : null,
    nori
  );
  const authorName = author
    ? (selectors.cleanAuthor || cleanAuthor)(author).trim()
    : '';
  if (authorName) book.authors = [authorName];
  if (summary) book.summary = summary.replace(/^简介\s*[:：]\s*/, '');
  const result = { ...(book.metadata || {}) };
  const category = valueAt(
    root,
    selectors.category,
    fallback ? ['og:novel:category'] : null,
    nori
  );
  const status = valueAt(
    root,
    selectors.status,
    fallback ? ['og:novel:status'] : null,
    nori
  );
  const updated = valueAt(
    root,
    selectors.updatedAt,
    fallback ? ['og:novel:update_time'] : null,
    nori
  );
  const latest = valueAt(
    root,
    selectors.latest,
    fallback ? ['og:novel:latest_chapter_name'] : null,
    nori
  );
  const count = valueAt(root, selectors.wordCount, null, nori);
  if (category) result.tags = [category.replace(/^分类\s*[:：]\s*/, '')];
  if (status)
    result.status = /完[结結本]|完成|全本|已完/i.test(status)
      ? 'completed'
      : /连载|連載|更新/i.test(status)
        ? 'ongoing'
        : 'unknown';
  if (updated) result.updatedAt = updated.replace(/^更新时间\s*[:：]\s*/, '');
  if (latest)
    result.attributes = [
      { name: '最新章节', value: latest.replace(/^最新章节\s*[:：]\s*/, '') }
    ];
  if (count) {
    const numeric = count.replace(/,/g, '').match(/([\d.]+)\s*(万|萬|亿|億)?/);
    if (numeric)
      result.wordCount = Math.round(
        Number(numeric[1]) *
          (/亿|億/.test(numeric[2] || '') ? 100000000 : numeric[2] ? 10000 : 1)
      );
  }
  if (Object.keys(result).length) book.metadata = result;
}

function coverAsset(root, selector, url, book, nori, site, fallback) {
  const node = selector ? nori.dom.select(root, selector) : null;
  const src = node
    ? nori.dom.attr(node, 'data-original') ||
      nori.dom.attr(node, 'data-src') ||
      nori.dom.attr(node, 'src') ||
      nori.dom.attr(node, 'content')
    : fallback
      ? metadata(root, ['og:image'], nori)
      : '';
  if (!src || /^(?:data:|javascript:)/i.test(src)) return;
  const address = nori.url.resolve(src, url);
  const host = nori.url.parse(address).host;
  const main = nori.url.parse(site.baseURL).host;
  const hosts = [
    main,
    main.replace(/^www\./, ''),
    'www.' + main.replace(/^www\./, ''),
    ...(site.hosts || []),
    ...(site.coverHosts || [])
  ];
  // A new CDN must be explicitly declared before the host can fetch it.
  if (!hosts.includes(host)) return;
  const type = /\.png(?:\?|$)/i.test(address)
    ? 'image/png'
    : /\.webp(?:\?|$)/i.test(address)
      ? 'image/webp'
      : /\.gif(?:\?|$)/i.test(address)
        ? 'image/gif'
        : 'image/jpeg';
  book.cover = {
    id: 'cover:' + book.id,
    role: 'cover',
    mediaType: type,
    source: {
      url: address,
      endpoint: 'images'
    }
  };
}

export function bookList(response, nori, site, selectors) {
  return parseHTML(response, nori, (root) => {
    const items = [];
    const seen = new Set();
    for (const row of nori.dom.selectAll(root, selectors.rows)) {
      const titleNode = nori.dom.select(row, selectors.title);
      if (!titleNode) continue;
      const url = offeredURL(titleNode, response.url, nori);
      if (!url || !isBookAddress(url, nori, site)) continue;
      const rawTitle = nori.dom.text(titleNode).trim();
      const title = selectors.cleanTitle
        ? selectors.cleanTitle(rawTitle)
        : rawTitle;
      const id = bookID(url, nori, site);
      if (!title || seen.has(id)) continue;
      seen.add(id);
      const book = { id, kind: 'novel', title, locator: { url } };
      attachMetadata(book, row, selectors, nori);
      coverAsset(row, selectors.cover, response.url, book, nori, site, false);
      items.push(book);
    }
    const next = nextPageURL(root, selectors.next, response.url, nori);
    return { items, next: next ? { kind: 'url', url: next } : null };
  });
}

export async function searchBooks(
  input,
  nori,
  site,
  request,
  selectors,
  transformBody
) {
  if (!input.query || !input.query.trim()) return { items: [], next: null };
  if (/^https?:\/\//i.test(input.query.trim()))
    return urlSearch(input, nori, site);
  const options =
    typeof input.cursor === 'string'
      ? { method: 'GET', url: input.cursor }
      : request;
  let response = await fetchHTML(options, nori, site, 'search');
  if (transformBody)
    response = { ...response, body: transformBody(response.body, nori) };
  // Some sites redirect a unique search result directly to its detail page.
  if (isBookAddress(response.url, nori, site)) {
    const result = await loadDetail(
      {
        ...input,
        book: {
          id: bookID(response.url, nori, site),
          kind: 'novel',
          title: input.query,
          locator: { url: response.url }
        }
      },
      nori,
      site
    );
    return { items: [result.book], next: null };
  }
  return bookList(response, nori, site, selectors);
}

export async function loadDetail(
  input,
  nori,
  site,
  selectors = {},
  catalogURL
) {
  const url = required(
    input.book.locator && input.book.locator.url,
    nori,
    '/book/locator/url'
  );
  const response = await fetchHTML({ url }, nori, site);
  if (!isBookAddress(response.url, nori, site))
    nori.fail(
      'value_invalid',
      '详情请求跳转到了其他页面，未返回作品详情。',
      '/book/locator/url'
    );
  return parseHTML(response, nori, (root) => {
    const title =
      valueAt(
        root,
        selectors.title,
        ['og:novel:book_name', 'og:title'],
        nori
      ) ||
      text(
        root,
        '#info h1, .book_info h2, .book-info h1, .bookname h1, h1',
        nori
      );
    const book = {
      ...input.book,
      title: selectors.cleanTitle ? selectors.cleanTitle(title) : title,
      locator: { ...input.book.locator, url: response.url }
    };
    required(book.title, nori, '/book/title');
    attachMetadata(book, root, selectors, nori, true);
    coverAsset(root, selectors.cover, response.url, book, nori, site, true);
    const tocURL = catalogURL
      ? catalogURL(response.url, nori, book)
      : response.url;
    return {
      book,
      editions: [
        {
          id: 'online',
          title: '在线阅读',
          kind: 'chapters',
          locator: {
            catalogURL: required(tocURL, nori, '/edition/locator/catalogURL')
          }
        }
      ]
    };
  });
}

export async function loadChapters(input, nori, site, options) {
  const url =
    typeof input.cursor === 'string'
      ? input.cursor
      : input.edition.locator && input.edition.locator.catalogURL;
  let response = await fetchHTML(
    { url: required(url, nori, '/edition/locator/catalogURL') },
    nori,
    site
  );
  if (options.transformHTML)
    response = {
      ...response,
      body: options.transformHTML(response.body, response, nori)
    };
  return parseHTML(response, nori, (root) => {
    const baseURL = options.baseURL
      ? options.baseURL(response.url, nori)
      : response.url;
    const items = [];
    const seen = new Set();
    for (const node of nori.dom.selectAll(root, options.selector)) {
      const address = options.linkURL
        ? options.linkURL(node, baseURL, nori)
        : offeredURL(node, baseURL, nori);
      const title = nori.dom.text(node).trim();
      if (
        !address ||
        !title ||
        /^(?:上一页|下一页|目录|目錄|返回|首页|尾页)$/.test(title)
      )
        continue;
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
        site.name + '没有提取到章节，请检查目录结构或访问限制。',
        '/chapters'
      );
    if (options.reverse) items.reverse();
    const next = nextPageURL(root, options.next, response.url, nori);
    return { items, next: next ? { kind: 'url', url: next } : null };
  });
}

function chapterStem(url, nori) {
  const parsed = nori.url.parse(url);
  return (
    parsed.host.replace(/^www\./, '') +
    parsed.path.replace(/[_-]\d+(?=\.(?:s?html?)$)/i, '')
  );
}

export function sameChapterPage(firstURL, nextURL, nori) {
  return chapterStem(firstURL, nori) === chapterStem(nextURL, nori);
}

function pageTitle(value) {
  return value
    .replace(
      /[（(]\s*(?:第\s*)?\d+\s*(?:[\/／]\s*\d+\s*(?:页|頁)?|页|頁)\s*[）)]/g,
      ''
    )
    .trim();
}

export async function loadContent(input, nori, site, options) {
  const firstURL = required(
    input.chapter.locator && input.chapter.locator.url,
    nori,
    '/chapter/locator/url'
  );
  const blocks = [];
  const assets = {};
  const visited = new Set();
  const pageBodies = new Set();
  const limit = nori.runtime.limits.maxRequests || 12;
  let url = firstURL;
  let chapterURL = firstURL;
  let firstTitle = '';
  while (url) {
    if (visited.has(url))
      nori.fail(
        'value_invalid',
        '正文分页出现循环，已停止读取。',
        '/content/pagination'
      );
    if (visited.size >= limit)
      nori.fail(
        'source_error',
        '本章页数超过宿主单次请求预算，未返回不完整正文。',
        '/content/pagination'
      );
    visited.add(url);
    const response = await fetchHTML({ url }, nori, site);
    if (visited.size === 1) chapterURL = response.url;
    const page = parseHTML(response, nori, (root) => {
      const title = options.title
        ? pageTitle(text(root, options.title, nori))
        : '';
      let extracted;
      if (options.decodeHTML) {
        const html = required(
          options.decodeHTML(root, response, nori),
          nori,
          '/content/decoded'
        );
        extracted = nori.content.blocks(html, {
          format: 'html',
          baseURL: response.url,
          endpoint: 'images',
          remove: options.remove || []
        });
      } else {
        const nodes = nori.dom.selectAll(root, options.selector);
        if (!nodes.length)
          nori.fail(
            'value_invalid',
            site.name + '没有找到正文，可能被限流或需要验证。',
            '/content'
          );
        const html = nodes.map((node) => nori.dom.html(node)).join('\n');
        extracted = nori.content.blocks(html, {
          format: 'html',
          baseURL: response.url,
          endpoint: 'images',
          remove: ['script', 'style', ...(options.remove || [])]
        });
      }
      const cleaned = extracted.blocks
        .map((block) => {
          if (!('text' in block) || !options.filter) return block;
          return {
            ...block,
            text: block.text.replace(options.filter, '').trim()
          };
        })
        .filter((block) => !('text' in block) || block.text.length);
      if (!cleaned.length)
        nori.fail(
          'value_invalid',
          site.name + '正文为空，未把限流或占位页面作为成功。',
          '/content'
        );
      const bodyText = cleaned
        .filter((block) => 'text' in block)
        .map((block) => block.text)
        .join('\n');
      if (
        /正在手打中，请稍等片刻|内容更新后，请重新刷新页面/.test(bodyText) &&
        bodyText.length < 300
      ) {
        nori.fail('source_error', '源站正文尚未更新，请稍后再试。', '/content');
      }
      const nextNode = options.next
        ? nori.dom.select(root, options.next)
        : null;
      const nextURL = options.nextURL
        ? options.nextURL(root, response, nori)
        : nextNode
          ? offeredURL(nextNode, response.url, nori)
          : null;
      const explicitPage = nextNode
        ? /下一[页頁]|下[页頁]|继续阅读/.test(nori.dom.text(nextNode))
        : false;
      if (explicitPage && !nextURL)
        nori.fail(
          'value_invalid',
          '网站声明还有续页，但没有提供有效链接，未返回半章。',
          '/content/pagination'
        );
      return {
        title,
        blocks: cleaned,
        assets: extracted.assets || {},
        nextURL,
        explicitPage
      };
    });
    if (!firstTitle) firstTitle = page.title;
    else if (page.title && page.title !== firstTitle)
      nori.fail(
        'value_invalid',
        '正文续页标题变更，已停止以避免串入其他章节。',
        '/content/title'
      );
    const fingerprint = JSON.stringify(page.blocks);
    if (pageBodies.has(fingerprint))
      nori.fail(
        'value_invalid',
        '源站重复返回同一页，未返回缺失后半章的正文。',
        '/content/pagination'
      );
    pageBodies.add(fingerprint);
    for (const [id, asset] of Object.entries(page.assets)) {
      const uniqueID = 'page' + visited.size + ':' + id;
      assets[uniqueID] = { ...asset, id: uniqueID };
    }
    blocks.push(
      ...page.blocks.map((block) =>
        block.kind === 'image'
          ? { ...block, asset: 'page' + visited.size + ':' + block.asset }
          : block
      )
    );
    if (!page.nextURL) break;
    const same = (options.sameChapter || sameChapterPage)(
      chapterURL,
      page.nextURL,
      nori
    );
    if (!same) {
      if (page.explicitPage)
        nori.fail(
          'value_invalid',
          '网站声称还有续页，但链接不属于当前章，未返回半章。',
          '/content/pagination'
        );
      break;
    }
    url = page.nextURL;
  }
  return {
    id: input.chapter.id,
    chapterID: input.chapter.id,
    kind: 'novel',
    title: input.chapter.title,
    blocks,
    assets
  };
}

function categoryOptions(root, baseURL, nori, site) {
  const firstURL = nori.url.resolve(
    site.catalogURL || site.baseURL,
    site.baseURL
  );
  const result = [
    { value: firstURL, title: site.catalogURL ? '全部小说' : '首页' }
  ];
  const seen = new Set([firstURL]);
  const navigationURLs = new Set(
    nori.dom
      .selectAll(
        root,
        'nav a[href], .nav a[href], #nav a[href], .navbar a[href], .navigation a[href]'
      )
      .map((node) => offeredURL(node, baseURL, nori))
      .filter(Boolean)
  );
  for (const node of nori.dom.selectAll(root, 'a[href]')) {
    const title = nori.dom.text(node).replace(/\s+/g, '').trim();
    const normalized = title.replace(/[·・]/g, '');
    const url = offeredURL(node, baseURL, nori);
    if (
      !url ||
      seen.has(url) ||
      nori.url.parse(url).host.replace(/^www\./, '') !==
        nori.url.parse(site.baseURL).host.replace(/^www\./, '')
    )
      continue;
    if (
      !title ||
      title.length > 14 ||
      /书架|書架|登录|登入|注册|註冊|阅读记录|阅读轨迹|閱讀記錄|下载|下載|客户端|手機|手机版|反馈|联系|留言|充值|作者|上一[页頁]|下一[页頁]/.test(
        title
      )
    )
      continue;
    if (site.bookPattern.test(nori.url.parse(url).path)) continue;
    if (
      !navigationURLs.has(url) &&
      !/^(?:全部小说|全部小說|书库|書庫|排行(?:榜)?|玄幻(?:魔法|小说)?|奇幻(?:小说)?|武侠(?:仙侠|小说)?|仙侠(?:修真|小说)?|修真(?:小说)?|都市(?:言情|生活|小说)?|言情(?:小说)?|历史(?:军事|小说)?|軍事|军事(?:小说)?|游戏(?:竞技|小说)?|游戏|网游(?:动漫|竞技|小说)?|科幻(?:灵异|小说)?|恐怖(?:灵异|小说)?|灵异(?:小说)?|悬疑|体育|古言|现言|幻言|青春|穿越(?:架空|小说)?|女生(?:频道|小说)?|女频|男频|轻小说|輕小說|其他(?:类型|小说)?|其它(?:类型|小说)?|全本(?:小说)?|完本(?:小说)?|完结(?:小说)?|经部|史部|子部|集部|古典名著)$/.test(
        normalized
      )
    )
      continue;
    seen.add(url);
    result.push({ value: url, title });
  }
  return result;
}

export async function filters(input, nori, site) {
  if (input.scope === 'search') return { fields: [] };
  const response = await fetchHTML(
    {
      url: nori.url.resolve(
        site.navigationURL || site.catalogURL || site.baseURL,
        site.baseURL
      )
    },
    nori,
    site
  );
  const options = parseHTML(response, nori, (root) =>
    categoryOptions(root, response.url, nori, site)
  );
  return {
    fields:
      options.length > 1
        ? [
            {
              id: 'category',
              title: '分类',
              control: 'select',
              defaultValue: options[0].value,
              options
            }
          ]
        : []
  };
}

export async function catalog(input, nori, site, selectors) {
  const url =
    typeof input.cursor === 'string'
      ? input.cursor
      : (input.filters && input.filters.category) ||
        nori.url.resolve(site.catalogURL || site.baseURL, site.baseURL);
  const response = await fetchHTML({ url }, nori, site);
  if (selectors) return bookList(response, nori, site, selectors);
  return parseHTML(response, nori, (root) => {
    const items = [];
    const seen = new Set();
    for (const node of nori.dom.selectAll(root, 'a[href]')) {
      const address = offeredURL(node, response.url, nori);
      if (!address || !isBookAddress(address, nori, site)) continue;
      const title = nori.dom
        .text(node)
        .trim()
        .replace(/^《|》$/g, '');
      if (
        !title ||
        /^(?:开始阅读|立即阅读|阅读|目录|最新章节|查看详情|详情)$/.test(title)
      )
        continue;
      const id = bookID(address, nori, site);
      if (seen.has(id)) continue;
      seen.add(id);
      items.push({ id, kind: 'novel', title, locator: { url: address } });
    }
    if (!items.length && !/暂无|沒有|没有|无相关/.test(nori.dom.text(root))) {
      nori.fail(
        'value_invalid',
        site.name + '当前列表没有可识别的书籍链接，请检查站点结构。',
        '/catalog'
      );
    }
    const next = nextPageURL(root, null, response.url, nori);
    return { items, next: next ? { kind: 'url', url: next } : null };
  });
}

export async function urlSearch(input, nori, site, selectors = {}, catalogURL) {
  const query = (input.query || '').trim();
  if (!/^https?:\/\//i.test(query)) {
    nori.fail(
      'unsupported_feature',
      site.name + '未提供可用的关键词搜索，请输入本站书籍详情页完整网址。',
      '/search/query'
    );
  }
  const parsed = nori.url.parse(query);
  if (!isBookAddress(query, nori, site)) {
    nori.fail(
      'value_invalid',
      '请输入' + site.name + '的书籍详情页网址。',
      '/search/query'
    );
  }
  const book = {
    id: bookID(query, nori, site),
    kind: 'novel',
    title: parsed.path,
    locator: { url: query }
  };
  const result = await loadDetail(
    { ...input, book },
    nori,
    site,
    selectors,
    catalogURL
  );
  return { items: [result.book], next: null };
}
