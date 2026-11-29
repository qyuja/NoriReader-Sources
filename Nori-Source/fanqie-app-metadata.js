import { appData } from './fanqie-app.js';

function required(value, nori, path) {
  if (typeof value !== 'string' || !value.trim())
    nori.fail('value_invalid', '番茄App缺少必要字段', path);
  return value.trim();
}

function numericID(value, nori, path) {
  const id = required(value, nori, path);
  if (!/^\d+$/.test(id)) nori.fail('value_invalid', '番茄App作品或章节编号无效', path);
  return id;
}

function bookURL(id) {
  return 'https://fanqienovel.com/page/' + id;
}

function checkBook(data, id, nori) {
  if (!data || data.book_id !== id)
    nori.fail('value_invalid', '番茄App返回的作品与请求不符', '/book/id');
}

export async function detailBook(input, nori, modelBook) {
  const id = numericID(input.book.id, nori, '/book/id');
  const data = await appData('bookapi/detail/v', { book_id: id }, nori);
  checkBook(data, id, nori);
  // Some App responses still expose the obsolete p6-tt.bytecdn.cn URL. Use an
  // actual returned URL on the source's existing image hosts, without rewriting it.
  const thumbURL = [data.thumb_url, data.audio_thumb_uri].find(value => typeof value === 'string'
    && /^https:\/\/(?:(?:p3|p9)-reading-sign\.fqnovelpic\.com|(?:p3|p6|p9)-novel-sign\.byteimg\.com|(?:p3|p6)-novel\.byteimg\.com)\//.test(value));
  return {
    book: modelBook({
      ...data,
      // The App may promote an alias in book_name. Keep the canonical title
      // used by the existing source, e.g. 惊鸿 rather than its alias 烟雨楼.
      book_name: data.original_book_name || data.book_name,
      thumb_url: thumbURL,
      categoryV2: data.category_v2,
      wordNumber: data.word_number,
      chapterTotal: data.serial_count,
      lastPublishTime: data.last_publish_time,
      lastChapterTitle: data.last_chapter_title,
      readCount: data.read_count
    }, nori),
    editions: [{ id: 'online', title: 'App阅读', kind: 'chapters', locator: { bookID: id, url: bookURL(id) } }]
  };
}

export async function chaptersPage(input, nori) {
  const id = numericID(input.book.id, nori, '/book/id');
  // Empty hashes explicitly request all directory data instead of a cache hit.
  const data = await appData('bookapi/directory/all_items/v', {
    book_type: '0', item_data_list_md5: '', catalog_data_md5: '', book_id: id,
    book_info_md5: '', need_version: 'true', need_personal_recommend: '1', player_so_load: '1',
    is_android_pad_screen: '0', host_abi: 'arm64-v8a', dragon_device_type: 'phone', compliance_status: '0'
  }, nori);
  checkBook(data?.book_info, id, nori);
  const rows = data.item_data_list;
  const catalog = data.catalog_data;
  // Some books return the complete item_data_list with catalog_data=null.
  // That second index is optional; when present, still cross-check it below.
  const hasCatalog = catalog != null;
  if (!Array.isArray(rows) || hasCatalog && (!Array.isArray(catalog) || rows.length !== catalog.length))
    nori.fail('value_invalid', '番茄App返回的章节目录或索引无效', '/chapters');
  // chapter_number is an unrelated/stale field on this API; serial_count is
  // the count verified against the chapter list and the website directory.
  const expected = Number(data.book_info.serial_count);
  if (!Number.isSafeInteger(expected) || expected < 0 || rows.length !== expected)
    nori.fail('value_invalid', '番茄App目录与作品章节总数不符', '/chapters/items');

  const items = [];
  const seen = new Set();
  let volumeName;
  let volumeIndex = -1;
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    const chapterID = numericID(row.item_id, nori, '/chapter/id');
    const title = required(row.title, nori, '/chapter/title');
    if (seen.has(chapterID) || hasCatalog
        && (catalog[index]?.item_id !== chapterID || catalog[index]?.catalog_title !== title))
      nori.fail('value_invalid', '番茄App目录存在缺章、重复或错序', '/chapters/items');
    seen.add(chapterID);
    if (row.volume_name && row.volume_name !== volumeName) {
      volumeName = row.volume_name;
      volumeIndex++;
      items.push({ kind: 'section', id: 'volume:' + volumeIndex, title: volumeName, depth: 0 });
    }
    // The directory supplies no verified public-access guarantee. The content
    // operation still checks the actual server response and payment markers.
    const chapter = {
      kind: 'chapter', id: chapterID, title, depth: 1,
      locator: { url: 'https://fanqienovel.com/reader/' + chapterID, bookID: id },
      access: { state: 'unknown' }
    };
    const published = Number(row.first_pass_time);
    if (published > 0) chapter.updatedAt = new Date(published * 1000).toISOString();
    items.push(chapter);
  }
  // all_items returns the complete chapter list without an offset or next-page token.
  return { items, next: null };
}
