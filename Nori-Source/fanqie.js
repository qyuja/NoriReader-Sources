import { decodeTexts } from './fanqie-fonts.js';
import { readerSession } from './fanqie-auth.js';
import { searchBooks } from './fanqie-search.js';
import { readAppChapter } from './fanqie-app.js';
import { detailBook, chaptersPage } from './fanqie-app-metadata.js';

export const site = {
  id: 'fanqie',
  name: '番茄小说',
  baseURL: 'https://fanqienovel.com/',
  bookPattern: /^\/page\/(\d+)\/?$/,
  intervalMs: 800,
  hosts: ['lf6-awef.bytetos.com', 'lf3-awef.bytetos.com'],
  coverHosts: [
    'p3-novel-sign.byteimg.com', 'p6-novel-sign.byteimg.com', 'p9-novel-sign.byteimg.com',
    'p3-novel.byteimg.com',
    'p3-reading-sign.fqnovelpic.com',
    'p9-reading-sign.fqnovelpic.com', 'p6-novel.byteimg.com'
  ],
  requires: ['json-v1', 'binary-v1', 'http-extended-v1', 'http-insecure-v1', 'auth-web-v1', 'state-v1', 'crypto-v1', 'zip-v1'],
  extraModules: ['fanqie-fonts.js', 'fanqie-auth.js', 'fanqie-search.js', 'fanqie-app.js', 'fanqie-app-crypto.js', 'fanqie-app-compression.js', 'fanqie-app-metadata.js'],
  notes: '关键词搜索使用番茄官方移动搜索，按服务端offset/has_more翻页；结果可能含推荐，排序由接口决定。免费网文正文使用App匿名设备、动态请求签名及本地解密，不需要网页SVIP；网页试读锁与付费章分别判断，付费或试读响应仍拒绝。可选官网账号会话与App匿名设备分开，不作为App购买凭据。未使用第三方接口或他人设备身份。App界面、真实账号及付费阅读未验证。'
};

function required(value, nori, path) {
  if (typeof value !== 'string' || !value.trim())
    nori.fail('value_invalid', '番茄官网缺少必要字段', path);
  return value.trim();
}

function numericID(value, nori, path) {
  const id = required(value, nori, path);
  if (!/^\d+$/.test(id)) nori.fail('value_invalid', '番茄作品或章节编号无效', path);
  return id;
}

function bookURL(id) {
  return site.baseURL + 'page/' + id;
}

function chapterURL(id) {
  return site.baseURL + 'reader/' + id;
}

async function api(path, query, input, nori) {
  const response = await publicRequest({ endpoint: 'web', method: 'GET', path, query }, input, nori);
  if (!response.body.trim())
    nori.fail('verification_required', '番茄官网接口返回空响应，当前请求未通过网站验证', path);
  if (!response.body.trim().startsWith('{'))
    nori.fail('verification_required', '番茄官网接口返回了网页验证而非数据', path);
  const result = response.json();
  if (result.code !== 0)
    nori.fail('source_error', '番茄接口失败：' + (result.message || String(result.code)), path);
  return { data: result.data, response };
}

async function publicRequest(request, input, nori) {
  const session = readerSession(input);
  try {
    return await nori.http.request({ ...request, ...(session ? { session } : {}) });
  } catch (error) {
    if (!session && error?.code === 'auth_required')
      nori.fail('access_denied', '番茄官网拒绝当前公开请求，不代表需要添加账号', '/network');
    throw error;
  }
}

function timestamp(value) {
  const seconds = Number(value);
  return seconds > 0 ? new Date(seconds * 1000).toISOString() : undefined;
}

function cover(id, url) {
  if (!url) return undefined;
  return {
    id: 'cover:' + id,
    role: 'cover',
    mediaType: 'image/jpeg',
    // Signed URLs must be preserved verbatim; a fresh detail call renews them.
    source: { url: url.replace(/\\u0026/g, '&'), endpoint: 'images' }
  };
}

function model(data, nori) {
  const id = numericID(data.bookId ?? data.book_id, nori, '/book/id');
  const book = {
    id,
    kind: 'novel',
    title: required(data.bookName ?? data.book_name, nori, '/book/title'),
    locator: { url: bookURL(id) }
  };
  const author = data.authorName || data.author;
  if (author) book.authors = [author];
  const summary = data.abstract || data.book_abstract;
  if (summary) book.summary = summary.replace(/\\n/g, '\n');
  const image = cover(id, data.thumbUrl || data.thumb_url || data.thumbUri);
  if (image) book.cover = image;
  const status = Number(data.creationStatus ?? data.creation_status);
  const metadata = { status: status === 0 ? 'completed' : status === 1 ? 'ongoing' : 'unknown' };
  const words = data.wordNumber ?? data.word_count;
  if ((typeof words === 'number' || /^\d+$/.test(words || '')) && Number(words) >= 0)
    metadata.wordCount = Number(words);
  const count = Number(data.chapterTotal);
  if (count > 0) metadata.chapterCount = count;
  const updated = timestamp(data.lastPublishTime || data.last_chapter_time);
  if (updated) metadata.updatedAt = updated;
  const tags = data.categoryV2
    ? JSON.parse(data.categoryV2).map(item => item.Name)
    : (data.category || '').split(',').filter(Boolean);
  if (tags.length) metadata.tags = tags;
  const attributes = [];
  const latest = data.lastChapterTitle || data.last_chapter_title;
  if (latest) attributes.push({ name: '最新章节', value: latest });
  if (typeof words === 'string' && words) attributes.push({ name: '字数', value: words });
  if (data.readCount || data.read_count)
    attributes.push({ name: '在读人数', value: String(data.readCount || data.read_count) });
  if (attributes.length) metadata.attributes = attributes;
  book.metadata = metadata;
  return book;
}

function pageIndex(input) {
  return input.cursor && typeof input.cursor === 'object' ? input.cursor.pageIndex : 0;
}

function selection(input, key, fallback = '-1') {
  return input.filters?.[key] ?? fallback;
}

export async function search(input, nori) {
  const query = required(input.query, nori, '/query');
  if (/^https?:\/\//i.test(query)) {
    const address = nori.url.parse(query);
    const match = address.path.match(site.bookPattern);
    if (address.host !== 'fanqienovel.com' || !match)
      nori.fail('value_invalid', '请输入番茄作品页地址或书名', '/query');
    const result = await detail({ ...input, book: { id: match[1], kind: 'novel', title: match[1] } }, nori);
    return { items: [result.book], next: null };
  }
  return searchBooks({ ...input, query }, nori, model);
}

export async function catalog(input, nori) {
  const index = pageIndex(input);
  const { data, response } = await api('/api/author/library/book_list/v0/', {
    page_count: 18, page_index: index, gender: selection(input, 'gender'),
    category_id: selection(input, 'category'), creation_status: selection(input, 'status'),
    word_count: selection(input, 'words'), book_type: '-1', sort: selection(input, 'sort', '0')
  }, input, nori);
  if (!Array.isArray(data?.book_list))
    nori.fail('value_invalid', '番茄书库缺少作品列表', '/catalog/items');
  const rows = await decodeTexts(data.book_list, response, nori);
  return {
    items: rows.map(row => model(row, nori)),
    next: data.has_more === true
      ? { kind: 'token', value: { pageIndex: index + 1 } } : null
  };
}

function select(id, title, options, defaultValue = '-1') {
  return { id, title, control: 'select', defaultValue, options: options.map(([value, title]) => ({ value, title })) };
}

export async function filters(input, nori) {
  if (input.scope === 'search') return { fields: [] };
  const { data } = await api('/api/author/book/category_list/v0/', { gender: '-1' }, input, nori);
  if (!Array.isArray(data)) nori.fail('value_invalid', '番茄分类接口缺少分类', '/filters/category');
  return { fields: [
    select('gender', '读者', [['-1', '全部'], ['1', '男生'], ['0', '女生']]),
    select('category', '分类', [['-1', '全部'], ...data.map(row => [String(row.category_id), row.name])]),
    select('status', '状态', [['-1', '全部'], ['0', '已完结'], ['1', '连载中']]),
    select('words', '字数', [['-1', '全部'], ['0', '30万以下'], ['1', '30-50万'], ['2', '50-100万'], ['3', '100-200万'], ['4', '200万以上']]),
    select('sort', '排序', [['0', '最热'], ['1', '最新'], ['2', '字数']], '0')
  ] };
}

export async function detail(input, nori) {
  return detailBook(input, nori, model);
}

export async function chapters(input, nori) {
  return chaptersPage(input, nori);
}

function imagePlaceholders(html) {
  // Same public image transformation as Reader.25ccaad3.js.
  return html.replace(/src="\{\{image_domain\}\}(\{[^}]*\})"/g, (_, json) => {
    const image = JSON.parse(json);
    return 'src="https://p6-novel.byteimg.com/large/' + image.web_uri + '"';
  });
}

export async function content(input, nori) {
  const id = numericID(input.chapter.id, nori, '/chapter/id');
  numericID(input.book.id, nori, '/book/id');
  if (input.chapter.locator?.bookID && input.chapter.locator.bookID !== input.book.id)
    nori.fail('value_invalid', '番茄正文与请求的作品或章节不符', '/content/chapterID');
  const data = await readAppChapter(input, nori);
  const extracted = nori.content.blocks(imagePlaceholders(data.html), {
    format: 'html', baseURL: chapterURL(id), endpoint: 'images',
    remove: ['head', 'h1', 'header', 'footer', 'tt_keyword']
  });
  if (!extracted.blocks.some(block => block.kind === 'paragraph' && block.text.trim()))
    nori.fail('value_invalid', '番茄公开章节没有正文段落', '/content/blocks');
  return { id, chapterID: id, kind: 'novel', title: data.title, ...extracted };
}
