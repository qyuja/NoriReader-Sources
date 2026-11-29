/*
 * App protocol adapted from Jees996/fanqie-novel-downloader, core/appapi.py.
 * https://github.com/Jees996/fanqie-novel-downloader/blob/main/core/appapi.py
 * MIT License — Copyright (c) 2026 xian lee
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// Protocol constants are public algorithm parameters, never an account or
// another installation's device identity. Fresh identities are registered locally.
const SIGN_HEX = 'ac1adaae95a7af94a5114ab3b3a97dd80050aa0a39314c40528caec95256c28c';
const SHARED = new Uint8Array([172, 37, 198, 125, 221, 143, 56, 193, 179, 122, 35, 72, 130, 142, 34, 46]);
const MASK64 = (1n << 64n) - 1n;

export function concat(...parts) {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; }
  return result;
}

function rotate32(value, count) {
  count &= 31;
  return ((value << count) | (value >>> (32 - count))) >>> 0;
}

export function sm3(bytes) {
  const padding = (64 - (bytes.length + 9) % 64) % 64;
  const message = new Uint8Array(bytes.length + 9 + padding);
  message.set(bytes); message[bytes.length] = 128;
  let bits = BigInt(bytes.length) * 8n;
  for (let i = 0; i < 8; i++) { message[message.length - 1 - i] = Number(bits & 255n); bits >>= 8n; }
  const state = new Uint32Array([0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600,
    0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e]);
  for (let off = 0; off < message.length; off += 64) {
    const words = new Uint32Array(68);
    for (let i = 0; i < 16; i++) {
      const at = off + i * 4;
      words[i] = message[at] << 24 | message[at + 1] << 16 | message[at + 2] << 8 | message[at + 3];
    }
    for (let i = 16; i < 68; i++) {
      const x = words[i - 16] ^ words[i - 9] ^ rotate32(words[i - 3], 15);
      words[i] = x ^ rotate32(x, 15) ^ rotate32(x, 23) ^ rotate32(words[i - 13], 7) ^ words[i - 6];
    }
    let [a, b, c, d, e, f, g, h] = state;
    for (let i = 0; i < 64; i++) {
      const s1 = rotate32((rotate32(a, 12) + e + rotate32(i < 16 ? 0x79cc4519 : 0x7a879d8a, i)) >>> 0, 7);
      const s2 = s1 ^ rotate32(a, 12);
      const ff = i < 16 ? a ^ b ^ c : (a & b) | (a & c) | (b & c);
      const gg = i < 16 ? e ^ f ^ g : (e & f) | (~e & g);
      const t1 = (ff + d + s2 + (words[i] ^ words[i + 4])) >>> 0;
      const t2 = (gg + h + s1 + words[i]) >>> 0;
      d = c; c = rotate32(b, 9); b = a; a = t1;
      h = g; g = rotate32(f, 19); f = e; e = t2 ^ rotate32(t2, 9) ^ rotate32(t2, 17);
    }
    [a, b, c, d, e, f, g, h].forEach((word, i) => { state[i] ^= word; });
  }
  return new Uint8Array(Array.from(state).flatMap(word => [word >>> 24, word >>> 16 & 255, word >>> 8 & 255, word & 255]));
}

function read64(bytes, offset) {
  let value = 0n;
  for (let i = 7; i >= 0; i--) value = value << 8n | BigInt(bytes[offset + i]);
  return value;
}

function write64(value) {
  const result = new Uint8Array(8);
  for (let i = 0; i < 8; i++) { result[i] = Number(value & 255n); value >>= 8n; }
  return result;
}

const rotate64 = (value, count) => ((value << BigInt(count)) | (value >> BigInt(64 - count))) & MASK64;
const rotateRight64 = (value, count) => rotate64(value, 64 - count);

function pad(bytes) {
  const count = 16 - bytes.length % 16;
  return concat(bytes, new Uint8Array(count).fill(count));
}

function simon(bytes, key) {
  const keys = [...key];
  for (let i = 4; i < 72; i++) {
    let x = rotateRight64(keys[i - 1], 3) ^ keys[i - 3];
    x ^= rotateRight64(x, 1);
    const bit = 0x3dc94c3a046d678bn >> BigInt((i - 4) % 62) & 1n;
    keys.push((~keys[i - 4] & MASK64) ^ x ^ bit ^ 3n);
  }
  const result = new Uint8Array(bytes.length);
  for (let off = 0; off < bytes.length; off += 16) {
    let x = read64(bytes, off), y = read64(bytes, off + 8);
    for (const k of keys) {
      const old = y;
      y = (x ^ (rotate64(y, 1) & rotate64(y, 8)) ^ rotate64(y, 2) ^ k) & MASK64;
      x = old;
    }
    result.set(write64(x), off); result.set(write64(y), off + 8);
  }
  return result;
}

function speck(key, bytes) {
  const keys = [read64(key, 0)], words = [];
  for (let i = 8; i < key.length; i += 8) words.push(read64(key, i));
  for (let i = 0; i < 33; i++) {
    const next = (BigInt(i) ^ ((rotateRight64(words[i], 8) + keys[i]) & MASK64)) & MASK64;
    words.push(next); keys.push((next ^ rotate64(keys[i], 3)) & MASK64);
  }
  const input = pad(bytes), result = new Uint8Array(input.length);
  for (let off = 0; off < input.length; off += 16) {
    let y = read64(input, off), x = read64(input, off + 8);
    for (const k of keys) {
      x = (k ^ ((rotateRight64(x, 8) + y) & MASK64)) & MASK64;
      y = (x ^ rotate64(y, 3)) & MASK64;
    }
    result.set(write64(y), off); result.set(write64(x), off + 8);
  }
  return result;
}

class Protobuf {
  constructor(nori) { this.nori = nori; this.bytes = []; }
  varint(value) {
    let number = BigInt(value) & MASK64;
    while (number >= 128n) { this.bytes.push(Number(number & 127n) | 128); number >>= 7n; }
    this.bytes.push(Number(number)); return this;
  }
  number(field, value) { this.varint(field * 8); return this.varint(value); }
  data(field, bytes) { this.varint(field * 8 + 2).varint(bytes.length); this.bytes.push(...bytes); return this; }
  text(field, value) { return this.data(field, this.nori.codec.encode(value)); }
  message(field, build) { const sub = new Protobuf(this.nori); build(sub); return this.data(field, sub.value()); }
  value() { return new Uint8Array(this.bytes); }
}

async function argus(query, stub, timestamp, nori) {
  // Only the two unescaped numeric/version fields enter this message directly;
  // the entire original query byte sequence is hashed without re-serialization.
  const values = Object.fromEntries(query.split('&').map(part => {
    const at = part.indexOf('='); return [part.slice(0, at), part.slice(at + 1)];
  }));
  const random = nori.crypto.randomBytes(4);
  const number = (random[0] | random[1] << 8 | random[2] << 16 | random[3] << 24) & 0x7fffffff;
  const p = new Protobuf(nori);
  p.number(1, 0x20200929 * 2).number(2, 2).number(3, number)
    .text(4, '1967').text(5, values.device_id || '').text(6, '1611921764')
    .text(7, values.version_name || '').text(8, 'v04.04.05-ov-android').number(9, 134744640)
    .data(10, new Uint8Array(8)).number(11, 0).number(12, timestamp * 2)
    .data(13, sm3(stub ? nori.codec.fromHex(stub) : new Uint8Array(16)).slice(0, 6))
    .data(14, sm3(query ? nori.codec.encode(query) : new Uint8Array(16)).slice(0, 6))
    .message(15, sub => sub.number(1, 1).number(2, 1).number(3, 1).number(7, 3348294860))
    .text(16, '').text(20, 'none').number(21, 738)
    .message(23, sub => sub.text(1, 'NX551J').number(2, 8196).number(4, 2162219008)).number(25, 2);
  const sign = nori.codec.fromHex(SIGN_HEX);
  const digest = sm3(concat(sign, new Uint8Array([0xf2, 0x81, 0x61, 0x6f]), sign));
  const key = [0, 8, 16, 24].map(off => read64(digest, off));
  const data = concat(new Uint8Array([0xf2, 0xf7, 0xfc, 0xff, 0xf2, 0xf7, 0xfc, 0xff]), simon(pad(p.value()), key));
  for (let i = 8; i < data.length; i++) data[i] ^= data[i % 8];
  data.reverse();
  const plain = concat(new Uint8Array([0xa6, 0x6e, 0xad, 0x9f, 0x77, 0x01, 0xd0, 0x0c, 0x18]), data, new Uint8Array([0x61, 0x6f]));
  const encrypted = await nori.crypto.encrypt({ algorithm: 'AES-CBC',
    key: await nori.crypto.digest('MD5', sign.slice(0, 16)),
    iv: await nori.crypto.digest('MD5', sign.slice(16)), data: plain });
  return nori.codec.toBase64(concat(new Uint8Array([0xf2, 0x81]), encrypted));
}

export async function signedHeaders(query, body, nori) {
  const now = Date.now(), timestamp = Math.floor(now / 1000);
  const stub = body ? nori.codec.toHex(await nori.crypto.digest('MD5', body)) : '';
  const seed = nori.crypto.randomBytes(4);
  const digest = await nori.crypto.digest('MD5', concat(seed, nori.codec.encode('1967')));
  const key = nori.codec.encode(nori.codec.toHex(digest));
  return {
    'x-argus': await argus(query, stub, timestamp, nori),
    'x-ladon': nori.codec.toBase64(concat(seed, speck(key, nori.codec.encode(timestamp + '-1611921764-1967')))),
    'x-khronos': String(timestamp), 'x-ss-req-ticket': String(now),
    ...(body ? { 'X-SS-STUB': stub } : {})
  };
}

export async function registrationBody(compressed, nori) {
  const random = nori.crypto.randomBytes(32);
  const fixed = nori.codec.fromBase64('TdTC5rgxYgkOUrPHpnM7pByyRiuCmrWKGWs521cXdST0m69/COjWjSanLjfBqVovHwWlGJKu8pSXMrYqOKrdWA==');
  const hash = await nori.crypto.digest('SHA-512', concat(await nori.crypto.digest('SHA-512', random), fixed));
  const encrypted = await nori.crypto.encrypt({ algorithm: 'AES-CBC', key: hash.slice(0, 16), iv: hash.slice(16, 32),
    data: concat(await nori.crypto.digest('SHA-512', compressed), compressed) });
  return concat(new Uint8Array([116, 99, 5, 16, 0, 0]), random, encrypted);
}

export async function keyRequest(deviceID, nori) {
  const iv = nori.crypto.randomBytes(16);
  const content = concat(iv, await nori.crypto.encrypt({ algorithm: 'AES-CBC', key: SHARED, iv, data: write64(BigInt(deviceID)) }));
  return nori.codec.encode(JSON.stringify({ content: nori.codec.toBase64(content) }));
}

export async function decryptKey(value, nori) {
  const bytes = nori.codec.fromBase64(value);
  if (bytes.length < 32 || bytes.length % 16)
    nori.fail('value_invalid', '番茄App正文密钥响应长度无效', '/app/key');
  return nori.crypto.decrypt({ algorithm: 'AES-CBC', key: SHARED, iv: bytes.slice(0, 16), data: bytes.slice(16) });
}
