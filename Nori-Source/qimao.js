// Public PC endpoints observed on qimao.com; no account or App API is used.
export const site = {
  id: 'qimao',
  name: '七猫小说',
  baseURL: 'https://www.qimao.com/',
  bookPattern: /^\/shuku\/(\d+(?:_\d+)?)\/$/,
  intervalMs: 400,
  hosts: [],
  coverHosts: ['cdn.wtzw.com', 'cdn.qimao.com'],
  requires: ['json-v1'],
  extraModules: [],
  notes: '2026-11-27 原生有/无结果搜索、搜索及书库前两页、真实筛选、详情和4598章完整目录通过。样本首/中/最新公开章80/71/67段与官网逐段逐字一致；该书仅前59章公开，第60章起为VIP，最新章锁定并返回access_denied。正文只取当前章SSR的chapterData，不执行网页脚本，不混入推荐书；无账号登录配置，App界面和设备未验证。'
};

const apiRoot = '/qimaoapi/api/';
const lockedReason = '七猫官网该章需要 App 会员权限；官网提示可在七猫免费小说 App 阅读，普通网页登录不能解锁。';

function required(value, nori, path) {
  if (typeof value !== 'string' || !value.trim()) {
    nori.fail('source_error', '七猫响应缺少必要字段：' + path, path);
  }
  return value.trim();
}

function bookID(book, nori) {
  const id = required(book.id, nori, '/book/id');
  if (!/^\d+(?:_\d+)?$/.test(id)) nori.fail('value_invalid', '七猫作品 ID 无效', '/book/id');
  return id;
}

function checkResponse(response, nori) {
  if (response.status === 429) nori.fail('rate_limited', '七猫请求过于频繁，请稍后重试');
  if (response.status === 401 || response.status === 403) {
    nori.fail('access_denied', '七猫官网拒绝公开请求（HTTP ' + response.status + '）');
  }
  if (response.status < 200 || response.status >= 300) {
    nori.fail('network', '七猫官网返回 HTTP ' + response.status);
  }
}

async function request(options, nori) {
  let response;
  try {
    response = await nori.http.request({ endpoint: 'web', method: 'GET', ...options });
  } catch (error) {
    // The native HTTP layer can reject a public 401 before returning a response.
    if (error && error.code === 'auth_required') {
      nori.fail('access_denied', '七猫公开接口拒绝访问；本源没有账号登录流程。');
    }
    throw error;
  }
  checkResponse(response, nori);
  return response;
}

async function requestJSON(path, query, nori) {
  const response = await request({ path: apiRoot + path, query }, nori);
  const result = response.json();
  if (!result || !result.data || typeof result.data !== 'object' || Array.isArray(result.data)) {
    nori.fail('source_error', '七猫接口未返回预期数据：' + path);
  }
  return result.data;
}

function wordCount(value, tenThousands = false) {
  if (value === undefined || value === null || value === '') return undefined;
  const text = String(value).replace(/,/g, '').trim();
  const match = text.match(/^(\d+(?:\.\d+)?)(万|亿)?(?:字)?$/);
  if (!match) return undefined;
  const scale = match[2] === '亿' ? 100000000 : match[2] === '万' || tenThousands ? 10000 : 1;
  return Math.round(Number(match[1]) * scale);
}

function bookModel(data, nori, detailed = false) {
  const id = bookID({ id: data.book_id }, nori);
  const status = detailed
    ? (data.is_over === '1' ? 'completed' : data.is_over === '0' ? 'ongoing' : 'unknown')
    : (/完结/.test(data.is_over_txt || '') ? 'completed' : /连载/.test(data.is_over_txt || '') ? 'ongoing' : 'unknown');
  const metadata = { status, attributes: [{ name: '源站', value: '七猫中文网' }] };
  const count = wordCount(data.words_num, detailed);
  if (count !== undefined) metadata.wordCount = count;
  const tags = [data.category_1_name, data.category_2_name || data.category2_name].filter(Boolean);
  if (tags.length) metadata.tags = tags;
  if (data.catalogue_num !== undefined && /^\d+$/.test(String(data.catalogue_num))) {
    metadata.chapterCount = Number(data.catalogue_num);
  }
  const updatedAt = data.update_time_txt || data.update_time;
  if (updatedAt) metadata.updatedAt = updatedAt.replace(/更新$/, '');
  for (const [field, name] of [['latest_chapter_title', '最新章'], ['characters', '主角'], ['score', '评分']]) {
    if (data[field]) metadata.attributes.push({ name, value: String(data[field]) });
  }
  const book = { id, kind: 'novel', title: required(data.title, nori, '/book/title'), metadata,
    locator: { url: site.baseURL + 'shuku/' + id + '/' } };
  if (data.author) book.authors = [data.author];
  if (data.intro) book.summary = data.intro.trim();
  if (data.image_link) {
    const url = nori.url.resolve(data.image_link, site.baseURL);
    book.cover = { id: 'cover:' + id, role: 'cover', mediaType: /\.png(?:\?|$)/i.test(url) ? 'image/png' : 'image/jpeg',
      source: { url, endpoint: 'images' } };
  }
  return book;
}

function continuation(data, nori) {
  const pagination = data.page_data;
  if (!pagination || !/^\d+$/.test(String(pagination.count)) || !/^\d+$/.test(String(pagination.page)) ||
      !/^[1-9]\d*$/.test(String(pagination.page_size))) {
    nori.fail('source_error', '七猫列表缺少真实分页信息', '/page/next');
  }
  const page = Number(pagination.page);
  const count = Number(pagination.count);
  return page * Number(pagination.page_size) < count
    ? { kind: 'token', value: { page: page + 1, count } }
    : null;
}

function currentPage(input) {
  return input.cursor && typeof input.cursor === 'object' ? input.cursor.page : input.page || 1;
}

export async function search(input, nori) {
  const query = input.query.trim();
  if (!query) return { items: [], next: null };
  const data = await requestJSON('search/result', { keyword: query, count: input.cursor?.count || 0,
    page: currentPage(input), page_size: 15 }, nori);
  if (!Array.isArray(data.search_list)) nori.fail('source_error', '七猫搜索结果格式变化');
  // No-result responses also contain recommendations; those are not matches.
  return { items: data.search_list.map(item => bookModel(item, nori)), next: continuation(data, nori) };
}

export async function catalog(input, nori) {
  const selected = input.filters || {};
  // One category choice carries the two real IDs used by the PC site's route.
  const category = (selected.category || 'a-a').match(/^(a|\d+)-(a|\d+)$/);
  if (!category) nori.fail('value_invalid', '七猫分类值无效', '/filters/category');
  const data = await requestJSON('classify/book-list', {
    channel: selected.channel || 'a', category1: category[1], category2: category[2],
    words: selected.words || 'a', update_time: selected.update_time || 'a',
    is_vip: 'a', is_over: selected.is_over || 'a', order: selected.order || 'click', page: currentPage(input)
  }, nori);
  if (!Array.isArray(data.book_list)) nori.fail('source_error', '七猫书库列表格式变化');
  return { items: data.book_list.map(item => bookModel(item, nori)), next: continuation(data, nori) };
}

export async function filters(input, nori) {
  if (input.scope === 'search') return { fields: [] };
  const data = await requestJSON('classify/select-option', {}, nori);
  if (!data.filters || !Array.isArray(data.category)) nori.fail('source_error', '七猫分类筛选格式变化');
  const titles = { channel: '频道', words: '字数', update_time: '更新时间', is_over: '完结状态', order: '排序' };
  const fields = [];
  for (const id of ['channel', 'words', 'update_time', 'is_over', 'order']) {
    const values = data.filters[id];
    if (!Array.isArray(values) || !values.length) nori.fail('source_error', '七猫缺少筛选项：' + id);
    fields.push({ id, title: titles[id], control: 'select', defaultValue: values[0].value,
      options: values.map(option => ({ value: option.value, title: option.label })) });
  }
  const channel = input.filters?.channel || 'a';
  const options = [{ value: 'a-a', title: '全部' }];
  for (const parent of data.category) {
    if (parent.id === 'a' || (channel !== 'a' && parent.type !== channel)) continue;
    options.push({ value: parent.id + '-a', title: parent.name });
    for (const child of parent.children || []) {
      options.push({ value: parent.id + '-' + child.id, title: parent.name + ' / ' + child.name });
    }
  }
  fields.splice(1, 0, { id: 'category', title: '分类', control: 'select', defaultValue: 'a-a', options });
  return { fields };
}

export async function detail(input, nori) {
  const id = bookID(input.book, nori);
  const data = await requestJSON('book-detail/main-info', { book_id: id }, nori);
  if (!data.book_detail) nori.fail('source_error', '七猫缺少作品详情');
  const book = bookModel(data.book_detail, nori, true);
  if (book.id !== id) nori.fail('source_error', '七猫返回了其他作品的详情');
  const intro = await requestJSON('book-detail/intro', { book_id: id }, nori);
  if (typeof intro.intro === 'string') book.summary = intro.intro.trim();
  return { book, editions: [{ id: 'online', title: '官网阅读', kind: 'chapters', locator: { bookID: id } }] };
}

export async function chapters(input, nori) {
  const id = bookID(input.book, nori);
  const data = await requestJSON('book/chapter-list', { book_id: id }, nori);
  if (!Array.isArray(data.chapters)) nori.fail('source_error', '七猫章节目录格式变化');
  // This endpoint and the PC page return the complete ordered list in one request.
  const items = data.chapters.map(chapter => {
    const chapterID = required(chapter.id, nori, '/chapter/id');
    const locked = chapter.is_vip === '1';
    const item = { kind: 'chapter', id: chapterID, title: required(chapter.title, nori, '/chapter/title'),
      locator: { url: site.baseURL + 'shuku/' + id + '-' + chapterID + '/', isVIP: locked },
      access: locked ? { state: 'locked', reason: lockedReason }
        : { state: chapter.is_vip === '0' ? 'available' : 'unknown' } };
    if (chapter.update_time && /^\d+$/.test(chapter.update_time)) {
      item.updatedAt = new Date(Number(chapter.update_time) * 1000).toISOString();
    }
    return item;
  });
  return { items, next: null };
}

export async function content(input, nori) {
  const id = bookID(input.book, nori);
  const chapterID = required(input.chapter.id, nori, '/chapter/id');
  if (!/^\d+$/.test(chapterID)) nori.fail('value_invalid', '七猫章节 ID 无效', '/chapter/id');
  if (input.chapter.locator?.isVIP || input.chapter.access?.state === 'locked') {
    nori.fail('access_denied', lockedReason, '/chapter/access');
  }
  const url = site.baseURL + 'shuku/' + id + '-' + chapterID + '/';
  const response = await request({ url }, nori);
  if (nori.url.parse(response.url).path !== '/shuku/' + id + '-' + chapterID + '/') {
    nori.fail('source_error', '七猫章节被重定向，未返回当前章节');
  }
  // Nuxt serializes this one HTML string as a JSON-compatible quoted literal.
  // Parse only that literal: evaluating the SSR function would run untrusted JS.
  const match = response.body.match(/\breaderChapterInfo:\{[\s\S]*?\bchapterData:("(?:[^"\\]|\\.)*")/);
  if (!match) nori.fail('source_error', '七猫网页缺少当前章的 SSR 正文', '/content');
  const html = JSON.parse(match[1]);
  if (!/^\s*<p(?:\s|>)/i.test(html)) {
    nori.fail('access_denied', '七猫没有公开该章完整正文；不会将加密预览或推荐书作为正文。', '/content');
  }
  const root = nori.dom.parse(html);
  try {
    const blocks = nori.dom.selectAll(root, 'p').map(node => ({ kind: 'paragraph', text: nori.dom.text(node).trim() }))
      .filter(block => block.text.length);
    if (!blocks.length) nori.fail('source_error', '七猫当前章节正文为空', '/content');
    return { id: chapterID, chapterID, kind: 'novel', title: input.chapter.title, blocks, assets: {} };
  } finally {
    nori.dom.free(root);
  }
}
