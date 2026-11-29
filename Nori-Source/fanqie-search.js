// The official mobile search mixes text books with audio/video results.
// Genre 0 includes the verified web novel 惊鸿. Samples of 6/8 describe text
// books, so retain them as candidates without claiming every ID is web-readable.
// Audio/video types and unknown genres stay excluded; detail checks access.
const TEXT_GENRES = new Set(['0', '6', '8']);
const SEARCH_PATH = '/api/novel/channel/homepage/search/search/v1/';

function coverURL(row) {
  // Use actual response URLs. The legacy p6-tt.bytecdn.cn thumb_url returns 403.
  return [row.audio_thumb_uri, row.thumb_url].find(value =>
    typeof value === 'string' && /^https:\/\/(?:p3|p6)-novel\.byteimg\.com\//.test(value)
  );
}

export async function searchBooks(input, nori, modelBook) {
  if (typeof input.query !== 'string' || !input.query.trim())
    nori.fail('value_invalid', '请输入番茄作品名或作者', '/query');
  const offset = input.cursor == null ? 0 : input.cursor.offset;
  if (!Number.isSafeInteger(offset) || offset < 0)
    nori.fail('value_invalid', '番茄搜索分页偏移无效', '/cursor/offset');

  // This endpoint uses its own relevance order and offers no verified sort filter.
  // This is anonymous search: a remote 401 does not establish a login requirement.
  let response;
  try {
    response = await nori.http.request({
      endpoint: 'search', method: 'GET', path: SEARCH_PATH,
      query: { aid: 1967, offset, q: input.query.trim() }
    });
  } catch (error) {
    if (error?.code === 'auth_required')
      nori.fail('access_denied', '番茄官网拒绝当前公开搜索，不代表需要添加账号', SEARCH_PATH);
    throw error;
  }
  if (!response.body.trim())
    nori.fail('verification_required', '番茄官方搜索接口返回空响应', SEARCH_PATH);
  const result = response.json();
  if (!result || typeof result.code !== 'number')
    nori.fail('value_invalid', '番茄官方搜索缺少状态码', '/search/code');
  if (result.code !== 0)
    nori.fail('source_error', '番茄官方搜索失败（' + result.code + '）：' + String(result.message || '未返回原因'), SEARCH_PATH);
  const data = result.data;
  if (!data || !Array.isArray(data.ret_data) || typeof data.has_more !== 'boolean')
    nori.fail('value_invalid', '番茄官方搜索缺少作品列表或分页状态', '/search/data');
  if (!Number.isSafeInteger(data.offset) || data.offset < 0 || (data.has_more && data.offset <= offset))
    nori.fail('value_invalid', '番茄官方搜索未返回有效的下一页偏移', '/search/data/offset');

  const items = [];
  const seen = new Set();
  for (const [index, row] of data.ret_data.entries()) {
    if (!row || typeof row !== 'object' || Array.isArray(row))
      nori.fail('value_invalid', '番茄搜索作品数据无效', '/search/items/' + index);
    if (!TEXT_GENRES.has(row.genre)) continue;
    if (typeof row.book_id !== 'string' || !/^\d+$/.test(row.book_id))
      nori.fail('value_invalid', '番茄搜索作品编号无效', '/search/items/' + index + '/book_id');
    if (typeof row.title !== 'string' || !row.title.trim())
      nori.fail('value_invalid', '番茄搜索作品名无效', '/search/items/' + index + '/title');
    if (seen.has(row.book_id)) continue;
    const image = coverURL(row);
    items.push(modelBook({
      book_id: row.book_id,
      book_name: row.title.replace(/<\/?em>/gi, '').trim(),
      author: row.author,
      abstract: row.abstract,
      category: row.category,
      creation_status: row.creation_status,
      ...(image ? { thumb_url: image } : {})
    }, nori));
    seen.add(row.book_id);
  }
  // Keep the server's recommendations and relative order. Even a page containing
  // only excluded media may have another page; item count is not an end signal.
  return {
    items,
    next: data.has_more ? { kind: 'token', value: { offset: data.offset } } : null
  };
}
