import { readContent, chapterAccess, accountSession } from './weread-content.js';
export { chapterAccess } from './weread-content.js';

// Public search/category APIs and reader SSR observed on weread.qq.com.
export const site = {
  id: 'weread',
  name: '微信读书',
  baseURL: 'https://weread.qq.com/',
  bookPattern: /^\/web\/reader\/([a-zA-Z0-9]+)\/?$/,
  notes: '公开内容不要求登录；可选官网微信扫码登录，仅使用个人已购或会员实际授权。登录不代表所有书可读，部分试读不作为完整章节。'
};

function required(value, nori, path) {
  if (typeof value !== 'string' || !value.trim()) {
    nori.fail('value_invalid', '微信读书缺少必要字段：' + path, path);
  }
  return value.trim();
}

async function request(options, nori) {
  let response;
  try {
    response = await nori.http.request({ endpoint: 'web', method: 'GET', ...options });
  } catch (error) {
    // These are public operations; a rejected request is not evidence of an account gate.
    if (error?.code === 'auth_required' && !options.session) {
      nori.fail('access_denied', '微信读书拒绝当前公开请求，请稍后重试', '/network');
    }
    throw error;
  }
  if (response.status === 429) nori.fail('rate_limited', '微信读书请求过于频繁，请稍后重试');
  if (response.status === 401 && options.session) nori.fail('auth_required', '微信读书登录已失效，请重新登录');
  if (response.status === 401 || response.status === 403) {
    nori.fail('access_denied', '微信读书拒绝当前公开请求（HTTP ' + response.status + '）');
  }
  if (response.status < 200 || response.status >= 300) {
    nori.fail('network', '微信读书返回 HTTP ' + response.status);
  }
  return response;
}

async function api(path, query, nori, options = {}) {
  const response = await request({ path, query, ...options }, nori);
  const data = response.json();
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    nori.fail('source_error', '微信读书接口没有返回预期对象：' + path);
  }
  if (data.errCode === -2041) nori.fail('verification_required', '微信读书要求官网验证', path);
  if (options.session && [-2010, -2012, -2013].includes(data.errCode)) {
    nori.fail('auth_required', '微信读书账号会话已失效，请重新登录', path);
  }
  if (data.errCode) nori.fail('source_error', '微信读书接口失败：' + data.errCode, path);
  return data;
}

function initialState(response, nori) {
  const prefix = 'window.__INITIAL_STATE__=';
  const start = response.body.indexOf(prefix);
  const end = response.body.indexOf(';(function', start);
  if (start < 0 || end < 0) {
    nori.fail('source_error', '微信读书页面没有返回预期数据，当前页面无法解析', '/page');
  }
  // Only the JSON value is read. The accompanying page scripts are never executed.
  return JSON.parse(response.body.slice(start + prefix.length, end));
}

export async function checkSession(input, nori) {
  try {
    // Official hasLogin uses SSR user.vid; /web/user then validates the identity
    // against the server. Neither HTTP 200 nor the presence of cookies is proof.
    const state = initialState(await request({ path: '/web/shelf', session: 'member' }, nori), nori);
    const vid = state.user?.vid;
    const user = await api('/web/user', vid ? { userVid: vid } : {}, nori, { session: 'member' });
    if (!vid || String(user.userVid) !== String(vid)) {
      nori.fail('source_error', '微信读书没有返回匹配的账号身份', '/session/member');
    }
    return { authenticated: true };
  } catch (error) {
    if (error?.code === 'auth_required') return { authenticated: false };
    throw error;
  }
}

function readerURL(book, nori) {
  const url = required(book.locator?.url, nori, '/book/locator/url');
  const address = nori.url.parse(url);
  const match = address.path.match(site.bookPattern);
  if (address.scheme !== 'https' || address.host !== 'weread.qq.com' || !match) {
    nori.fail('value_invalid', '微信读书作品地址无效', '/book/locator/url');
  }
  return site.baseURL + 'web/reader/' + match[1];
}

function model(data, nori) {
  const id = required(data.bookId, nori, '/book/id');
  const url = data.readerLink || (data.encodeId && site.baseURL + 'web/reader/' + data.encodeId);
  const book = {
    id,
    kind: 'novel',
    title: required(data.title, nori, '/book/title'),
    locator: { url: required(url, nori, '/book/locator/url') }
  };
  if (data.author) book.authors = [data.author];
  if (data.intro) book.summary = data.intro.trim();
  if (data.cover) {
    book.cover = { id: 'cover:' + id, role: 'cover', mediaType: 'image/jpeg',
      source: { url: data.cover, endpoint: 'images' } };
  }
  const metadata = {
    status: data.finished === 1 ? 'completed' : data.finished === 0 ? 'ongoing' : 'unknown',
    attributes: [{ name: '源站', value: '微信读书' }]
  };
  if (typeof data.totalWords === 'number') metadata.wordCount = data.totalWords;
  if (data.chapterSize > 0) metadata.chapterCount = data.chapterSize;
  if (data.updateTime > 0) metadata.updatedAt = new Date(data.updateTime * 1000).toISOString();
  if (data.category) metadata.tags = data.category.split('-').filter(Boolean);
  if (data.publisher) metadata.attributes.push({ name: '出版社', value: data.publisher });
  if (data.newRating) metadata.attributes.push({ name: '推荐值', value: (data.newRating / 10).toFixed(1) + '%' });
  book.metadata = metadata;
  return book;
}

function bookPage(data, input, nori) {
  if (!Array.isArray(data.books)) nori.fail('source_error', '微信读书响应缺少作品列表', '/page/items');
  const previousIndex = input.cursor?.maxIndex || 0;
  const maxIndex = Math.max(previousIndex, ...data.books.map(row => Number(row.searchIdx) || 0));
  const hasMore = data.hasMore === 1 || data.hasMore === true;
  if (hasMore && maxIndex <= previousIndex) {
    nori.fail('source_error', '微信读书分页没有向后推进', '/page/next');
  }
  return {
    // Lists may also contain lecture/audio entries. Only electronic books belong here.
    items: data.books.filter(row => row.type === 0 && row.bookInfo).map(row => model(row.bookInfo, nori)),
    next: hasMore ? { kind: 'token', value: { maxIndex } } : null
  };
}

export async function search(input, nori) {
  const query = input.query.trim();
  if (!query) return { items: [], next: null };
  if (/^https:\/\/weread\.qq\.com\/web\/reader\//.test(query)) {
    const response = await request({ url: readerURL({ locator: { url: query } }, nori) }, nori);
    const reader = initialState(response, nori).reader;
    if (!reader?.bookInfo?.bookId) nori.fail('source_error', '微信读书作品不存在或已下架');
    return { items: [model(reader.bookInfo, nori)], next: null };
  }
  const data = await api('/web/search/name_books', {
    keyword: query, maxIdx: input.cursor?.maxIndex || 0, count: 40
  }, nori);
  return bookPage(data, input, nori);
}

export async function catalog(input, nori) {
  const category = input.filters?.category || 'all';
  if (!/^[a-zA-Z0-9_]+$/.test(category)) nori.fail('value_invalid', '微信读书分类无效', '/filters/category');
  const query = {};
  if (input.cursor?.maxIndex) query.maxIndex = input.cursor.maxIndex;
  if (!/^\d+$/.test(category)) query.rank = 1;
  const data = await api('/web/bookListInCategory/' + category, query, nori);
  return bookPage(data, input, nori);
}

export async function filters(input, nori) {
  if (input.scope === 'search') return { fields: [] };
  const response = await request({ path: '/web/category/all' }, nori);
  const home = initialState(response, nori).homeStoreModule;
  if (!home || !Array.isArray(home.categories) || !Array.isArray(home.topCategories)) {
    nori.fail('source_error', '微信读书未返回官网分类', '/filters/category');
  }
  const options = [];
  const seen = new Set();
  function add(category, prefix = '') {
    const id = category.CategoryId;
    if (typeof id !== 'string' || !id || seen.has(id)) return;
    seen.add(id);
    options.push({ value: id, title: prefix + category.title });
    for (const child of category.sublist || []) add(child, category.title + ' / ');
  }
  for (const category of home.topCategories) add(category);
  for (const category of home.categories) add(category);
  for (const category of home.maleCategories || []) add(category, '男生小说 / ');
  for (const category of home.femaleCategories || []) add(category, '女生小说 / ');
  return { fields: [{ id: 'category', title: '分类与榜单', control: 'select', defaultValue: 'all', options }] };
}

async function readerData(input, nori) {
  const book = input.book;
  const session = accountSession(input);
  const response = await request({ url: readerURL(book, nori), ...(session ? { session } : {}) }, nori);
  const reader = initialState(response, nori).reader;
  if (!reader?.bookInfo || reader.bookId !== book.id || reader.bookInfo.bookId !== book.id) {
    nori.fail('source_error', '微信读书详情与当前作品不符', '/book/id');
  }
  if (!session) return reader;
  // Refresh the same account-specific data as the official reader. The SSR may
  // contain defaults after a backend timeout; login alone never grants access.
  const bookInfo = await api('/web/book/info', { bookId: book.id }, nori, { session });
  if (bookInfo.bookId !== book.id) nori.fail('source_error', '微信读书账号详情与当前作品不符', '/book/id');
  const chapters = await api('/web/book/chapterInfos', undefined, nori, {
    session, method: 'POST', json: { bookIds: [book.id] }
  });
  const entry = Array.isArray(chapters.data) ? chapters.data.find(row => row.bookId === book.id) : undefined;
  if (!Array.isArray(entry?.updated) || !entry.updated.length) {
    nori.fail('source_error', '微信读书账号目录缺失', '/chapters');
  }
  const memberCardSummary = await api('/web/pay/memberCardSummary', { pf: 'ios' }, nori, { session });
  const chapterInfos = entry.updated.filter(row => row.title !== '封面').map(row => ({ ...row, title: row.title.trim() }));
  return { ...reader, bookInfo, chapterInfos, memberCardSummary };
}

export async function detail(input, nori) {
  const reader = await readerData(input, nori);
  const book = model(reader.bookInfo, nori);
  const latest = reader.chapterInfos?.[reader.chapterInfos.length - 1];
  if (latest) book.metadata.attributes.push({ name: '最新章节', value: latest.title });
  return { book, editions: [{ id: 'online', title: '官网阅读', kind: 'chapters', locator: { url: book.locator.url } }] };
}

export async function chapters(input, nori) {
  const reader = await readerData(input, nori);
  if (!Array.isArray(reader.chapterInfos) || !reader.chapterInfos.length) {
    nori.fail('source_error', '微信读书没有返回章节目录', '/chapters');
  }
  // This is the same ordered list the reader renders, including its copyright handling.
  const items = reader.chapterInfos.map(row => ({
    kind: 'chapter', id: String(row.chapterUid), title: row.title,
    depth: Math.max(0, (row.level || 1) - 1),
    locator: { bookID: reader.bookId, index: row.chapterIdx },
    access: chapterAccess(reader, row, !!accountSession(input))
  }));
  return { items, next: null };
}

export async function content(input, nori) {
  const reader = await readerData(input, nori);
  return readContent(input, nori, reader);
}
