// Reader transport and access rules in the official 2026-11-28 bundles:
// app.2a4d58af.js module 0x9c; 9.c00d47c2.js reader store;
// utils.39587823.js module 0x65a. No account credentials or page evaluation.

export function accountSession(input) {
  return input.sessionStatus?.member?.authenticated === true ? 'member' : undefined;
}

const BUY_CHAPTER = 0x2;
const FREE_BOOK = 0x20;
const LIMIT_FREE_BOOK = 0x40;
const TRIAL_ONLY_BOOK = 0x80000;

function accountCanRead(reader, chapter) {
  const book = reader.bookInfo;
  if (book.paid === 1) return true;
  if (book.payType & TRIAL_ONLY_BOOK) return false;
  if ((book.payType & BUY_CHAPTER) && chapter.paid === 1) return true;
  // Official canBookFreeReading: server book grants precede card eligibility;
  // a card does not unlock separately purchased or chapter-priced books.
  if (book.shortTimeRead?.active === 1) return true;
  const card = reader.memberCardSummary;
  if (!card || !Object.keys(card).length) return false;
  if (card.freeBookIds?.includes(book.bookId)) return true;
  const valid = card.expired === 0 && card.expiredTime * 1000 > Date.now();
  if (!valid) return false;
  if (book.payingStatus === 5) return true;
  if ((book.payType & BUY_CHAPTER) || book.payingStatus === 6) return false;
  return card.isPaying === 1 || ![2, 4].includes(book.payingStatus);
}

export function chapterAccess(reader, chapter, authenticated = false) {
  const book = reader.bookInfo;
  if (reader.isBookForbidden === true) return { state: 'locked', reason: '官网未授权在网页端阅读本书' };
  if (authenticated && accountCanRead(reader, chapter)) return { state: 'available' };
  const free = book.free === 1 || !!(book.payType & (FREE_BOOK | LIMIT_FREE_BOOK));
  const boundary = book.maxFreeInfo?.maxFreeChapterIdx ?? book.maxFreeChapter;
  const ratio = book.maxFreeInfo?.maxFreeChapterRatio;
  if (!free && chapter.chapterIdx === boundary && typeof ratio === 'number' && ratio < 100) {
    return { state: 'locked', reason: '官网仅提供本章部分试读，不能作为完整正文' };
  }
  if (free || chapter.price === 0 || chapter.chapterIdx < boundary ||
      (chapter.chapterIdx === boundary && ratio === 100)) return { state: 'available' };
  return { state: 'locked', reason: '超出完整公开章节范围，需要账号实际拥有购买或会员阅读权限；登录本身不解锁' };
}

export async function encodeReaderID(value, nori) {
  const text = String(value);
  const digest = await nori.codec.digest('MD5', text);
  const numeric = /^\d+$/.test(text);
  const parts = [];
  if (numeric) {
    for (let offset = 0; offset < text.length; offset += 9) {
      parts.push(parseInt(text.slice(offset, offset + 9), 10).toString(16));
    }
  } else {
    parts.push(text.split('').map(character => character.charCodeAt(0).toString(16)).join(''));
  }
  let encoded = digest.slice(0, 3) + (numeric ? '3' : '4') + '2' + digest.slice(-2);
  encoded += parts.map(part => part.length.toString(16).padStart(2, '0') + part).join('g');
  if (encoded.length < 20) encoded += digest.slice(0, 20 - encoded.length);
  return encoded + (await nori.codec.digest('MD5', encoded)).slice(0, 3);
}

// The website signs public request parameters; this is not an account token.
export function contentSignature(parameters) {
  const query = Object.keys(parameters).sort()
    .map(key => key + '=' + encodeURIComponent(parameters[key])).join('&');
  let odd = 0x15051505;
  let even = odd;
  for (let index = query.length - 1; index > 0; index -= 2) {
    odd = (odd ^ (query.charCodeAt(index) << ((query.length - index) % 30))) & 0x7fffffff;
    even = (even ^ (query.charCodeAt(index - 1) << (index % 30))) & 0x7fffffff;
  }
  return (odd + even).toString(16);
}

export function decodeChapterPayload(payload, nori) {
  if (typeof payload !== 'string' || payload.length < 2) {
    nori.fail('source_error', '微信读书正文分片为空', '/content');
  }
  const encoded = payload.slice(1);
  const length = encoded.length;
  let positions = [];
  if (length >= 4 && length < 11) positions = [0, 2];
  if (length >= 11) {
    const tailLength = Math.min(4, Math.ceil(length / 10));
    let seed = '';
    for (let index = length - 1; index > length - 1 - tailLength; index--) {
      seed += parseInt(encoded.charCodeAt(index).toString(2), 4);
    }
    const modulus = length - tailLength - 2;
    const width = String(modulus).length;
    for (let index = 0; positions.length < 10 && index + width < seed.length; index += width) {
      positions.push(parseInt(seed.slice(index, index + width), 10) % modulus);
      positions.push(parseInt(seed.slice(index + 1, index + 1 + width), 10) % modulus);
    }
  }
  const characters = encoded.split('');
  for (let index = positions.length - 1; index >= 0; index -= 2) {
    for (let delta = 1; delta >= 0; delta--) {
      const right = positions[index] + delta;
      const left = positions[index - 1] + delta;
      const temporary = characters[right];
      characters[right] = characters[left];
      characters[left] = temporary;
    }
  }
  return nori.codec.base64Decode(characters.join(''));
}

function checkBusinessError(body, nori, session) {
  if (!/^\s*\{/.test(body)) return;
  let result;
  try { result = JSON.parse(body); }
  catch { nori.fail('source_error', '微信读书返回无法解析的正文响应', '/content'); }
  const code = result.errCode ?? result.errcode;
  // Official reader: -0x7da/-0x7dc => forceReload; -0x7dd => sessionTimeout.
  // An anonymous reader context can expire; this does not prove account login is needed.
  if (code === -2010 || code === -2012) {
    nori.fail('source_error', '微信读书阅读页上下文已失效，请重新打开章节（' + code + '）', '/content');
  }
  if (code === -2013) {
    if (session) nori.fail('auth_required', '微信读书账号阅读会话已过期，请重新登录', '/content');
    nori.fail('source_error', '微信读书阅读会话已过期，请重新打开章节', '/content');
  }
  // Official POST wrapper opens TencentCaptcha for -0x7f9.
  if (code === -2041) {
    nori.fail('verification_required', '微信读书正文接口要求网站验证', '/chapter/access');
  }
  nori.fail('source_error', '微信读书正文接口返回错误（' + String(code ?? 'unknown') + '）', '/content');
}

async function readPart(path, identifiers, reader, style, nori, session) {
  const parameters = {
    b: identifiers.book, c: identifiers.chapter,
    r: Math.floor(10000 * Math.random()) ** 2,
    st: style ? 1 : 0, ct: Math.floor(Date.now() / 1000),
    ps: reader.psvts || 0, pc: identifiers.clientTimestamp, sc: 0
  };
  parameters.s = contentSignature(parameters);
  let response;
  try {
    response = await nori.http.request({ endpoint: 'web', method: 'POST', path, json: parameters, ...(session ? { session } : {}) });
  } catch (error) {
    if (error?.code === 'auth_required' && !session) {
      nori.fail('access_denied', '微信读书拒绝公开正文请求，HTTP 状态无法证明需要账号', '/content');
    }
    throw error;
  }
  if (response.status === 429) nori.fail('rate_limited', '微信读书正文请求过于频繁', '/content');
  if (response.status === 401 && session) nori.fail('auth_required', '微信读书登录已失效，请重新登录', '/content');
  if (response.status === 401 || response.status === 403) {
    nori.fail('access_denied', '微信读书拒绝公开正文请求', '/content');
  }
  const body = response.body;
  checkBusinessError(body, nori, session);
  if (body.length <= 32) nori.fail('source_error', '微信读书正文分片缺失：' + path, '/content');
  const payload = body.slice(32);
  if (body.slice(0, 32) !== (await nori.codec.digest('MD5', payload)).toUpperCase()) {
    nori.fail('source_error', '微信读书正文分片校验失败：' + path, '/content');
  }
  return payload;
}

function readableChapter(input, reader, nori) {
  const chapter = reader.chapterInfos?.find(item => String(item.chapterUid) === input.chapter.id);
  if (!chapter) nori.fail('source_error', '微信读书当前目录中不存在该章', '/chapter/id');
  if (String(reader.bookId) !== input.book.id) {
    nori.fail('source_error', '微信读书正文与输入作品不符', '/book/id');
  }
  const access = chapterAccess(reader, chapter, !!accountSession(input));
  if (access.state !== 'available') nori.fail('access_denied', access.reason, '/chapter/access');
  return chapter;
}

export async function readContent(input, nori, reader) {
  const chapter = readableChapter(input, reader, nori);
  const session = accountSession(input);
  const identifiers = {
    book: await encodeReaderID(reader.bookId, nori),
    chapter: await encodeReaderID(chapter.chapterUid, nori),
    // SSR leaves pclts at zero. The mounted reader encodes Unix seconds here.
    clientTimestamp: await encodeReaderID(Math.floor(Date.now() / 1000), nori)
  };
  const epub = reader.bookInfo.format === 'epub';
  if (!epub && reader.bookInfo.format !== 'txt') {
    nori.fail('unsupported_feature', '暂不支持微信读书此正文格式', '/content/kind');
  }
  const paths = epub ? ['e_0', 'e_1', 'e_2', 'e_3'] : ['t_0', 't_1'];
  const parts = [];
  for (const path of paths) {
    parts.push(await readPart('/web/book/chapter/' + path, identifiers, reader, path === 'e_2', nori, session));
  }
  const payload = epub ? parts[0] + parts[1] + parts[3] : parts.join('');
  let text = decodeChapterPayload(payload, nori);
  if (!text.trim() || text === '...') {
    nori.fail('source_error', '微信读书未提供本章完整正文', '/content');
  }
  if (epub) {
    // Resolve book images exactly as the website does; keep all story paragraphs.
    text = text.replace(/\.\.\/images\/(.*?\.(png|jpg|jpeg|gif))/gi,
      'https://res.weread.qq.com/wrepub/web/' + reader.bookId + '/$1');
  }
  const extracted = nori.content.blocks(text, {
    format: epub ? 'html' : 'text', endpoint: 'images',
    baseURL: 'https://weread.qq.com/web/reader/' + identifiers.book
  });
  if (!extracted.blocks.length) nori.fail('source_error', '微信读书正文解析后为空', '/content');
  return {
    id: input.chapter.id, chapterID: input.chapter.id, kind: 'novel',
    title: chapter.title, blocks: extracted.blocks, assets: extracted.assets
  };
}
