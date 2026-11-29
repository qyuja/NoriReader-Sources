import { feedHTML } from './zhuishushenqi-doc-stream.js';
import { accountSession } from './zhuishushenqi-auth.js';

const WEB = 'https://www.zhuishushenqi.com/';
const TOC_RANGE_BYTES = 524288;
const TOC_RANGES_PER_PAGE = 3;
const CHANNELS = [
  { value: 'male', title: '男生' },
  { value: 'female', title: '女生' },
  { value: 'press', title: '出版物' }
];

function required(value, nori, path) {
  if (typeof value !== 'string' || !value.trim()) {
    nori.fail('value_invalid', '追书神器缺少必要字段：' + path, path);
  }
  return value.trim();
}

function text(root, selector, nori) {
  const node = nori.dom.select(root, selector);
  return node ? nori.dom.text(node).trim() : '';
}

function hidden(root, selector, nori) {
  const node = nori.dom.select(root, selector);
  return node ? nori.dom.attr(node, 'value') : null;
}

async function request(nori, options) {
  let response;
  try {
    response = await nori.http.request({ method: 'GET', ...options });
  } catch (error) {
    // Anonymous failures do not prove a login requirement; named sessions do.
    if (error && error.code === 'auth_required' && !options.session) {
      nori.fail('access_denied', '追书神器公开请求被拒绝：' + (options.url || options.path));
    }
    throw error;
  }
  if (response.status < 200 || response.status >= 300) {
    const code = response.status === 429 ? 'rate_limited'
      : response.status === 401 || response.status === 403 ? 'access_denied' : 'network';
    nori.fail(code, '追书神器 HTTP ' + response.status + '：' + response.url);
  }
  return response;
}

function webRequest(input, nori, options) {
  const session = accountSession(input);
  return request(nori, { endpoint: 'web', ...options, ...(session ? { session } : {}) });
}

function cover(value, bookID, nori) {
  if (!value) return undefined;
  // The official image proxy supports HTTPS even when SSR emits an HTTP link.
  const url = nori.url.resolve(value, 'https://statics.zhuishushenqi.com/agent/')
    .replace(/^http:\/\/statics\.zhuishushenqi\.com\//, 'https://statics.zhuishushenqi.com/');
  return {
    id: 'cover:' + bookID, role: 'cover',
    mediaType: /\.png(?:%|\/|\?|$)/i.test(url) ? 'image/png' : 'image/jpeg',
    source: { url, endpoint: 'images' }
  };
}

function categoryQuery(input, nori) {
  const selection = input.filters.category || '/category?gender=male';
  const parsed = nori.url.parse(selection, WEB);
  if (parsed.host !== 'www.zhuishushenqi.com' || parsed.path !== '/category') {
    nori.fail('value_invalid', '分类地址不属于追书神器官网', '/filters/category');
  }
  const query = {};
  for (const [key, value] of parsed.query) {
    if (['gender', 'major', 'minor', 'type', 'alias'].includes(key)) query[key] = value || '';
  }
  if (input.filters.type !== undefined) query.type = input.filters.type;
  if (input.filters.minor !== undefined) query.minor = input.filters.minor;
  return query;
}

function listBook(node, responseURL, nori) {
  const anchor = nori.dom.select(node, '.name a');
  const href = nori.dom.attr(node, 'data-href') || nori.dom.attr(node, 'href')
    || (anchor && nori.dom.attr(anchor, 'href'));
  const match = required(href, nori, '/book/locator/url').match(/^\/book\/([a-zA-Z0-9]+)\/?$/);
  if (!match) nori.fail('value_invalid', '书籍地址没有稳定 ID', '/book/id');
  const id = match[1];
  const image = nori.dom.select(node, 'img.cover');
  const book = {
    id, kind: 'novel', title: required(text(node, '.name', nori), nori, '/book/title'),
    locator: { url: nori.url.resolve(href, responseURL) }
  };
  const author = text(node, '.author span:first-child', nori);
  const summary = text(node, '.desc', nori);
  if (author) book.authors = [author];
  if (summary) book.summary = summary;
  if (image) book.cover = cover(nori.dom.attr(image, 'src'), id, nori);
  return book;
}

async function list(input, nori, searching) {
  const response = await webRequest(input, nori, typeof input.cursor === 'string'
    ? { url: input.cursor }
    : { path: searching ? '/search' : '/category',
        query: searching ? { val: input.query } : categoryQuery(input, nori) });
  const document = nori.dom.parse(response);
  try {
    const root = nori.dom.select(document, searching ? '.page-search .content' : '.books-list');
    if (!root) nori.fail('source_error', '追书神器列表结构缺失，不能当作无结果');
    const items = nori.dom.selectAll(document, '.books-list .book')
      .map(node => listBook(node, response.url, nori));
    if (!items.length && !nori.dom.select(document, '.no_data')) {
      nori.fail('source_error', '列表为空且没有官网无结果标记');
    }
    const nextNode = nori.dom.select(document, '.c-full-page a.next');
    const href = nextNode && nori.dom.attr(nextNode, 'href');
    const next = href && href.startsWith('/')
      ? { kind: 'url', url: nori.url.resolve(href, response.url) } : null;
    return { items, next };
  } finally {
    nori.dom.free(document);
  }
}

export async function search(input, nori) {
  if (!input.query.trim()) return { items: [], next: null };
  return list(input, nori, true);
}

export async function catalog(input, nori) {
  return list(input, nori, false);
}

function options(root, selector, parameter, nori) {
  return nori.dom.selectAll(root, selector).map(node => {
    const href = required(nori.dom.attr(node, 'href'), nori, '/filters');
    const entry = nori.url.parse(href, WEB).query.find(pair => pair[0] === parameter);
    return { value: entry ? entry[1] || '' : '', title: nori.dom.text(node).trim() };
  });
}

export async function filters(input, nori) {
  if (input.scope === 'search') return { fields: [] };
  const categories = [];
  for (const channel of CHANNELS) {
    const response = await webRequest(input, nori, { path: '/category', query: { gender: channel.value } });
    const document = nori.dom.parse(response);
    try {
      const nodes = nori.dom.selectAll(document, '.sort-cells a.sort-cell');
      if (!nodes.length) nori.fail('source_error', '官网分类菜单缺失：' + channel.title);
      for (const node of nodes) {
        categories.push({ value: required(nori.dom.attr(node, 'href'), nori, '/filters/category'),
          title: channel.title + ' · ' + nori.dom.text(node).trim() });
      }
    } finally {
      nori.dom.free(document);
    }
  }
  const selected = categories.find(option => option.value === input.filters.category) || categories[0];
  const response = await webRequest(input, nori, { path: '/category',
    query: categoryQuery({ ...input, filters: { category: selected.value } }, nori) });
  const document = nori.dom.parse(response);
  try {
    const fields = [{ id: 'category', title: '分类', control: 'select',
      defaultValue: categories[0].value, options: categories }];
    for (const [id, title, selector] of [
      ['minor', '类型', '.sub-sort-cells a.sub-sort-cell'],
      ['type', '筛选', '.more-cells a.more-cell']
    ]) {
      const choices = options(document, selector, id, nori);
      if (choices.length) fields.push({ id, title, control: 'select', defaultValue: choices[0].value,
        options: choices, when: { category: selected.value } });
    }
    return { fields };
  } finally {
    nori.dom.free(document);
  }
}

async function reader(input, order, nori) {
  // Mobile SSR remains the public reading route; web login is not a purchase grant.
  return request(nori, { endpoint: 'mobile',
    path: '/book/{bookID}/{order}', parameters: { bookID: input.book.id, order }, query: { from: 'pc' } });
}

export async function detail(input, nori) {
  const response = await reader(input, '1', nori);
  const document = nori.dom.parse(response);
  try {
    const raw = required(hidden(document, '#J_hiddenDetail', nori), nori, '/book');
    const data = JSON.parse(raw);
    if (!data || data._id !== input.book.id) nori.fail('value_invalid', '官网详情与输入书籍 ID 不一致', '/book/id');
    const metadata = { status: typeof data.isSerial === 'boolean' ? data.isSerial ? 'ongoing' : 'completed' : 'unknown' };
    if (Number.isInteger(data.wordCount)) metadata.wordCount = data.wordCount;
    if (Number.isInteger(data.chaptersCount)) metadata.chapterCount = data.chaptersCount;
    if (data.updated) metadata.updatedAt = data.updated;
    if (Array.isArray(data.tags) && data.tags.length) metadata.tags = data.tags;
    metadata.attributes = [{ name: '源站', value: '追书神器' }];
    if (data.lastChapter) metadata.attributes.push({ name: '最新章', value: data.lastChapter });
    const book = { id: input.book.id, kind: 'novel',
      title: required(data.title, nori, '/book/title'), metadata,
      locator: { url: WEB + 'book/' + input.book.id } };
    if (data.author) book.authors = [data.author];
    if (data.longIntro || data.shortIntro) book.summary = data.longIntro || data.shortIntro;
    if (data.cover) book.cover = cover(data.cover, book.id, nori);
    return { book, editions: [{ id: 'online', title: '官网公开阅读', kind: 'chapters' }] };
  } finally {
    nori.dom.free(document);
  }
}

function access(chapter) {
  if (chapter.isLock) return { state: 'locked', reason: '官网锁定章节' };
  if (chapter.unreadble || chapter.unreadable) return { state: 'locked', reason: '官网标记不可阅读' };
  if (chapter.isVip && !chapter.isLimitFree) return { state: 'locked', reason: '官网付费章节，需购买后阅读' };
  return { state: chapter.isVip === false || chapter.isLimitFree === true ? 'available' : 'unknown' };
}

function responseHeader(response, name) {
  const key = Object.keys(response.headers).find(key => key.toLowerCase() === name);
  return key ? response.headers[key] : '';
}

async function directoryRange(cursor, input, nori) {
  const end = cursor.offset + TOC_RANGE_BYTES - 1;
  const response = await webRequest(input, nori, { url: cursor.url, responseType: 'bytes',
    headers: { Range: 'bytes=' + cursor.offset + '-' + end, 'Accept-Encoding': 'identity',
      Accept: 'text/html,application/xhtml+xml' } });
  const bytes = response.bytes();
  const match = responseHeader(response, 'content-range').match(/^bytes (\d+)-(\d+)\/(\d+)$/);
  let total;
  if (response.status === 200 && cursor.offset === 0 && bytes.length <= TOC_RANGE_BYTES) {
    total = bytes.length;
  } else if (response.status === 206 && match) {
    const start = Number(match[1]), last = Number(match[2]);
    total = Number(match[3]);
    if (start !== cursor.offset || last !== Math.min(end, total - 1) || bytes.length !== last - start + 1) {
      nori.fail('source_error', '官网 HTML 分段范围与实际字节数不一致', '/chapters');
    }
  } else {
    nori.fail('unsupported_feature', '官网未按 Range 返回可验证的 HTML 分段', '/chapters');
  }
  if (!bytes.length || !Number.isSafeInteger(total) || total <= 0 || cursor.total && cursor.total !== total) {
    nori.fail('source_error', '官网目录快照大小发生变化，请重新加载目录', '/chapters');
  }
  cursor.total = total;
  cursor.offset += bytes.length;
  return bytes;
}

function directoryText(cursor, bytes, nori) {
  const joined = new Uint8Array(cursor.pending.length + bytes.length);
  joined.set(cursor.pending); joined.set(bytes, cursor.pending.length);
  let end = joined.length;
  // A byte range can end inside a Chinese character. Decode complete UTF-8 only.
  if (cursor.offset < cursor.total) {
    let lead = end - 1;
    while (lead >= 0 && (joined[lead] & 0xc0) === 0x80) lead -= 1;
    if (lead >= 0) {
      const byte = joined[lead];
      const width = byte < 0x80 ? 1 : byte < 0xe0 ? 2 : byte < 0xf0 ? 3 : 4;
      if (end - lead < width) end = lead;
    }
  }
  cursor.pending = Array.from(joined.subarray(end));
  return nori.codec.decode(joined.subarray(0, end), 'utf-8');
}

function verifyDirectoryBook(html, bookID, nori) {
  // The QR link precedes the large hidden directory in the desktop reader Doc.
  const document = nori.dom.parse(html.slice(0, 8192));
  try {
    const link = required(hidden(document, '#J_link', nori), nori, '/chapters/book');
    const parsed = nori.url.parse(link);
    if (parsed.host !== 'm.zhuishushenqi.com' || parsed.path !== '/book/' + bookID + '/1') {
      nori.fail('value_invalid', '官网目录 HTML 与输入书籍不一致', '/chapters/book');
    }
  } finally {
    nori.dom.free(document);
  }
}

export async function chapters(input, nori) {
  const path = '/book/' + input.book.id + '/1.html';
  const cursor = input.cursor ? { ...input.cursor } : { mode: 'doc-range-v1', bookID: input.book.id,
    url: WEB.slice(0, -1) + path + '?_nori_toc=' + Date.now(), offset: 0, total: 0, pending: [], stream: null };
  const url = nori.url.parse(cursor.url || '', WEB);
  if (cursor.mode !== 'doc-range-v1' || cursor.bookID !== input.book.id
      || url.host !== 'www.zhuishushenqi.com' || url.path !== path) {
    nori.fail('value_invalid', '追书神器目录续页与书籍不匹配，请重新加载', '/cursor');
  }
  const items = [];
  for (let range = 0; range < TOC_RANGES_PER_PAGE; range += 1) {
    const first = cursor.offset === 0;
    const bytes = await directoryRange(cursor, input, nori);
    const html = directoryText(cursor, bytes, nori);
    if (first) verifyDirectoryBook(html, input.book.id, nori);
    let parsed;
    try { parsed = feedHTML(cursor.stream, html, input.book.id); }
    catch (error) { nori.fail('source_error', '追书神器 HTML 目录解析失败：' + error.message, '/chapters'); }
    cursor.stream = parsed.state;
    for (const chapter of parsed.chapters) {
      items.push({ kind: 'chapter', id: chapter.id, title: chapter.title,
        locator: { order: String(chapter.order) }, access: access(chapter) });
    }
    if (parsed.done) {
      if (!cursor.stream.count) nori.fail('source_error', '官网 HTML 没有提供章节', '/chapters');
      return { items, next: null };
    }
    if (cursor.offset === cursor.total) {
      nori.fail('source_error', '官网 HTML 已结束，章节目录尚未完整闭合', '/chapters');
    }
  }
  // This is real byte pagination of one HTML snapshot; IDs remain the official IDs.
  return { items, next: { kind: 'token', value: cursor } };
}

export async function content(input, nori) {
  if (input.chapter.access && input.chapter.access.state === 'locked') {
    nori.fail('access_denied', input.chapter.access.reason || '官网锁定章节', '/chapter/access');
  }
  const order = required(input.chapter.locator && input.chapter.locator.order, nori, '/chapter/locator/order');
  const response = await reader(input, order, nori);
  const document = nori.dom.parse(response);
  try {
    if (hidden(document, '#J_hiddenBookId', nori) !== input.book.id
        || hidden(document, '#J_hiddenChapterIndex', nori) !== order) {
      nori.fail('value_invalid', '阅读页与输入书籍或章节顺序不一致', '/content');
    }
    if (hidden(document, '#J_hiddenIsVipChapter', nori) === 'true') {
      nori.fail('access_denied', '官网阅读页标记为付费章节', '/chapter/access');
    }
    const raw = required(hidden(document, '#J_hiddenChapterDetail', nori), nori, '/content');
    const chapter = JSON.parse(raw);
    if (!chapter) nori.fail('source_error', '官网未提供此章正文，不能当作空章成功', '/content');
    if (chapter.id !== input.chapter.id || String(chapter.order) !== order) {
      nori.fail('value_invalid', '正文与目录章节 ID 不一致', '/content/chapterID');
    }
    if (chapter.isVip || chapter.isLock) nori.fail('access_denied', '官网付费或锁定章节', '/chapter/access');
    // cpContent is the SSR reader's actual body; its body field can instead be an app-install notice.
    const html = required(chapter.cpContent, nori, '/content/cpContent');
    if (!/^\s*</.test(html)) nori.fail('unsupported_feature', '官网未提供可直接读取的公开正文', '/content/cpContent');
    const extracted = nori.content.blocks(html, { format: 'html', baseURL: response.url });
    if (!extracted.blocks.length) nori.fail('source_error', '官网公开正文没有内容块', '/content');
    return { id: input.chapter.id, chapterID: input.chapter.id, kind: 'novel',
      title: chapter.title, ...extracted };
  } finally {
    nori.dom.free(document);
  }
}
