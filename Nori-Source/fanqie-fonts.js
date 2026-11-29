// Glyph order verified against the three publicly served reader/search/library
// OpenType fonts on 2026-11-27. Their cmap varies; their glyph programs do not.
// Character-label attribution: gs1147/fanqie-booksource, charset.json (MIT).
// https://github.com/gs1147/fanqie-booksource/blob/main/charset.json
// https://github.com/gs1147/fanqie-booksource#许可证
const glyphs = '?0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ的一是了我不人在他有这个上们来到时大地为子中你说生国年着就那和要她出也得里后自以会家可下而过天去能对小多然于心学么之都好看起发当没成只如事把还用第样道想作种开美总从无情己面最女但现前些所同日手又行意动方期它头经长儿回位分爱老因很给名法间斯知世什两次使身者被高已亲其进此话常与活正感见明问力理尔点文几定本公特做外孩相西果走将月十实向声车全信重三机工物气每并别真打太新比才便夫再书部水像眼等体却加电主界门利海受听表德少克代员许稜先口由死安写性马光白或住难望教命花结乐色更拉东神记处让母父应直字场平报友关放至张认接告入笑内英军候民岁往何度山觉路带万男边风解叫任金快原吃妈变通师立象数四失满战远格士音轻目条呢';

function u16(bytes, at) {
  return bytes[at] * 256 + bytes[at + 1];
}

function u32(bytes, at) {
  return bytes[at] * 16777216 + bytes[at + 1] * 65536 + u16(bytes, at + 2);
}

function table(bytes, name, nori) {
  for (let index = 0; index < u16(bytes, 4); index++) {
    const at = 12 + index * 16;
    if (String.fromCharCode(...bytes.slice(at, at + 4)) === name)
      return u32(bytes, at + 8);
  }
  nori.fail('value_invalid', '番茄字体缺少 ' + name + ' 表', '/font');
}

function cffIndex(bytes, at) {
  const count = u16(bytes, at);
  if (!count) return { entries: [], end: at + 2 };
  const size = bytes[at + 2];
  const start = at + 3 + (count + 1) * size;
  const offset = index => {
    let value = 0;
    for (let byte = 0; byte < size; byte++) value = value * 256 + bytes[at + 3 + index * size + byte];
    return start + value - 1;
  };
  return {
    entries: Array.from({ length: count }, (_, index) => bytes.slice(offset(index), offset(index + 1))),
    end: offset(count)
  };
}

async function verifyGlyphs(bytes, nori) {
  if (u16(bytes, table(bytes, 'maxp', nori) + 4) !== glyphs.length)
    nori.fail('unsupported_feature', '番茄字体字形已变化，需要重新核对字符映射', '/font');
  const start = table(bytes, 'CFF ', nori);
  const names = cffIndex(bytes, start + bytes[start + 2]);
  const top = cffIndex(bytes, names.end).entries[0];
  const operands = [];
  let charstrings;
  for (let at = 0; at < top.length; at++) {
    const value = top[at];
    if (value >= 32 && value <= 246) operands.push(value - 139);
    else if (value >= 247 && value <= 250) operands.push((value - 247) * 256 + top[++at] + 108);
    else if (value >= 251 && value <= 254) operands.push(-(value - 251) * 256 - top[++at] - 108);
    else if (value === 28) { operands.push(u16(top, at + 1)); at += 2; }
    else if (value === 29) { operands.push(u32(top, at + 1)); at += 4; }
    else if (value === 30) {
      // CFF real operands terminate at nibble 0xF; their value is immaterial here.
      while (++at < top.length && (top[at] & 15) !== 15 && top[at] >> 4 !== 15) {}
      operands.push(0);
    } else {
      if (value === 17) { charstrings = start + operands[0]; break; }
      if (value === 12) at++;
      operands.length = 0;
    }
  }
  if (charstrings === undefined)
    nori.fail('value_invalid', '番茄字体未找到字形程序', '/font');
  const programs = cffIndex(bytes, charstrings);
  const digest = await nori.codec.digest('SHA-256', nori.codec.toBase64(bytes.slice(charstrings, programs.end)));
  if (digest !== '8064fcd5138c1b9fe9a710c2fd0247978882f05a9bd3e6eddc9697bcb1a8b182')
    nori.fail('unsupported_feature', '番茄字体字形已更新，拒绝用旧映射生成错误正文', '/font');
}

async function fontMap(response, nori) {
  const header = Object.entries(response.headers).find(([name]) => name.toLowerCase() === 'x-tt-zhal')?.[1] || '';
  const metadata = Object.fromEntries(header.split(';').map(part => {
    const at = part.indexOf('=');
    return [part.slice(0, at).trim(), part.slice(at + 1).trim()];
  }));
  const cssURL = (header + '\n' + response.body).match(/https:\/\/(?:lf6|lf3)-awef\.bytetos\.com\/obj\/awesome-font\/c\/[a-f0-9]+\.otf/)?.[0];
  const url = cssURL || (metadata.f && metadata.d1
    ? 'https://' + metadata.d1 + '/obj/awesome-font/c/' + metadata.f + '.otf' : '');
  if (!url) nori.fail('value_invalid', '番茄返回混淆文字但未提供公开字体地址', '/font/url');
  let font;
  try {
    font = await nori.http.request({ endpoint: 'web', method: 'GET', url, responseType: 'bytes' });
  } catch (error) {
    if (error?.code === 'auth_required')
      nori.fail('access_denied', '番茄公开字体下载被网站拒绝，不代表需要账号登录', '/font');
    throw error;
  }
  const bytes = font.bytes();
  await verifyGlyphs(bytes, nori);
  const cmap = table(bytes, 'cmap', nori);
  let offset;
  for (let index = 0; index < u16(bytes, cmap + 2); index++) {
    const at = cmap + 4 + index * 8;
    const candidate = cmap + u32(bytes, at + 4);
    if (u16(bytes, at) === 3 && u16(bytes, candidate) === 4) { offset = candidate; break; }
  }
  if (offset === undefined) nori.fail('unsupported_feature', '番茄字体 cmap 格式已变化', '/font/cmap');
  const count = u16(bytes, offset + 6) / 2;
  const endCodes = offset + 14;
  const startCodes = endCodes + count * 2 + 2;
  const deltas = startCodes + count * 2;
  const ranges = deltas + count * 2;
  const mapping = {};
  for (let index = 0; index < count; index++) {
    const end = u16(bytes, endCodes + index * 2);
    for (let code = u16(bytes, startCodes + index * 2); code <= end && code < 65535; code++) {
      const range = u16(bytes, ranges + index * 2);
      const gid = range ? u16(bytes, ranges + index * 2 + range + (code - u16(bytes, startCodes + index * 2)) * 2) : code;
      const glyph = range && !gid ? 0 : (gid + u16(bytes, deltas + index * 2)) & 65535;
      if (glyph > 0 && glyph < glyphs.length) mapping[String.fromCharCode(code)] = glyphs[glyph];
    }
  }
  return mapping;
}

export async function decodeTexts(value, response, nori) {
  if (!/[\uE000-\uF8FF]/.test(JSON.stringify(value))) return value;
  const mapping = await fontMap(response, nori);
  function decode(item, key = '') {
    if (typeof item === 'string') {
      // Only display data uses this font; IDs and signed resource URLs do not.
      if (/^(?:bookId|book_id|itemId|.*[Ii][Dd]|thumb.*|.*[Uu][Rr][Ll])$/.test(key)) return item;
      return item.replace(/[\uE000-\uF8FF]/g, char => {
        if (!mapping[char]) nori.fail('value_invalid', '番茄文字出现字体未声明的字符', '/font/cmap');
        return mapping[char];
      });
    }
    if (Array.isArray(item)) return item.map(value => decode(value));
    if (item && typeof item === 'object') return Object.fromEntries(Object.entries(item).map(([key, value]) => [key, decode(value, key)]));
    return item;
  }
  return decode(value);
}
