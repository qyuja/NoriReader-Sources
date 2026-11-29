import { signedHeaders, registrationBody, keyRequest, decryptKey } from './fanqie-app-crypto.js';
import { gzipStored, gunzip } from './fanqie-app-compression.js';

const APP_BASE = 'https://reading.snssdk.com/reading/';
const INSTALLATION_KEY = 'fanqie-anonymous-installation-v1';

function uuid(nori) {
  const bytes = nori.crypto.randomBytes(16);
  bytes[6] = bytes[6] & 15 | 64; bytes[8] = bytes[8] & 63 | 128;
  const hex = nori.codec.toHex(bytes);
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

async function publicRequest(options, nori) {
  try { return await nori.http.request(options); }
  catch (error) {
    if (error?.code === 'auth_required')
      nori.fail('access_denied', '番茄App拒绝当前匿名设备请求，不代表需要网页登录', '/app');
    throw error;
  }
}

function json(response, nori, path) {
  if (!response.body.trim() || !response.body.trim().startsWith('{'))
    nori.fail('verification_required', '番茄App接口未返回数据，当前设备请求未通过网站验证', path);
  return response.json();
}

async function installation(nori) {
  const existing = nori.state.get(INSTALLATION_KEY);
  if (existing) return existing;
  const now = Date.now();
  const hex = count => nori.codec.toHex(nori.crypto.randomBytes(count));
  const payload = { magic_tag: 'ss_app_log', header: {
    display_name: '番茄免费小说', aid: 1967, channel: '43536163a', package: 'com.dragon.read',
    sdk_version: '3.7.0-rc.25-fanqie-xiaoshuo', sdk_target_version: 29, git_hash: '711d1a7',
    density_dpi: 240, display_density: 'hdpi', resolution: '720x1280', language: 'zh', timezone: 8,
    access: 'wifi', not_request_sender: 0, carrier: 'CHINA MOBILE', mcc_mnc: '46000', region: 'CN',
    tz_name: 'Asia/Shanghai', tz_offset: 28800, sim_region: 'cn', sim_serial_number: [],
    oaid_may_support: false, device_platform: 'android', custom: { host_bit: 32, dragon_device_type: 0 },
    pre_installed_channel: '', is_system_app: 0, sdk_flavor: 'china', guest_mode: 0,
    os: 'Android', os_version: '12', os_api: 32, device_model: 'Pixel 6', device_brand: 'google',
    device_manufacturer: 'google', cpu_abi: 'arm64-v8a', release_build: hex(7), cdid: uuid(nori),
    sig_hash: 'a4a27c2633195374c15651ffc3c4a497', openudid: hex(10), clientudid: uuid(nori),
    req_id: uuid(nori), rom: hex(7).toUpperCase(), rom_version: 'android release-keys',
    apk_first_install_time: now - 86400000, ipv6_list: [{ type: 'client_anpi', value: '::1' }]
  }, _gen_time: now };
  const compressed = gzipStored(nori.codec.encode(JSON.stringify(payload)));
  const response = await publicRequest({ endpoint: 'register', method: 'POST',
    path: '/service/2/device_register/', query: { tt_data: 'a' },
    headers: { 'User-Agent': 'okhttp/4.10.0', 'Content-Type': 'application/octet-stream; tt-data=a' },
    bytes: await registrationBody(compressed, nori) }, nori);
  const data = json(response, nori, '/app/device');
  // Never round the 64-bit identifiers through a JS Number. The server provides
  // these exact strings alongside its numeric fields.
  if (typeof data.device_id_str !== 'string' || !/^\d+$/.test(data.device_id_str)
      || typeof data.install_id_str !== 'string' || !/^\d+$/.test(data.install_id_str))
    nori.fail('value_invalid', '番茄App没有返回有效的匿名设备编号', '/app/device');
  const device = { device_id: data.device_id_str, install_id: data.install_id_str,
    device_type: 'Pixel 6', device_brand: 'google' };
  // These newly generated anonymous installation references are not an account.
  // Do not persist device_token, cookies, signing headers or content keys here.
  nori.state.set(INSTALLATION_KEY, device);
  return device;
}

function query(device, extra = {}) {
  const parameters = { iid: device.install_id, device_id: device.device_id, ac: 'wifi', channel: '43536163a',
    aid: '1967', app_name: 'novelapp', version_code: '70132', version_name: '7.0.1.32',
    device_platform: 'android', os: 'android', ssmix: 'a', os_version: '10',
    device_type: device.device_type, device_brand: device.device_brand,
    update_version_code: '70132', manifest_version_code: '70132', pv_player: '70132', ...extra };
  const encode = value => encodeURIComponent(String(value)).replace(/%20/g, '+');
  return Object.entries(parameters).map(([key, value]) => encode(key) + '=' + encode(value)).join('&');
}

async function request(path, device, extra, body, nori) {
  const parameters = query(device, extra);
  const headers = await signedHeaders(parameters, body, nori);
  const response = await publicRequest({ endpoint: 'app', url: APP_BASE + path + '?' + parameters,
    method: body ? 'POST' : 'GET', headers: { ...headers, 'User-Agent': 'com.dragon.read',
      ...(body ? { 'Content-Type': 'application/json; charset=utf-8' } : {}) },
    ...(body ? { bytes: body } : {}) }, nori);
  const result = json(response, nori, '/app/' + path);
  if (result.code !== 0)
    nori.fail('source_error', '番茄App接口失败：' + String(result.code), '/app/' + path);
  return result.data;
}

export async function appData(path, parameters, nori) {
  return request(path, await installation(nori), parameters, undefined, nori);
}

export async function readAppChapter(input, nori) {
  // A web trial lock is different from a charge. Paid chapters keep their
  // explicit server flag; an anonymous App identity grants no purchase rights.
  if (input.chapter.locator?.requiresPayment === true)
    nori.fail('access_denied', '番茄当前章节需要付费，匿名App设备没有购买权限', '/content');
  // all_items does not include payment flags. Check the official per-chapter
  // metadata before allocating a device or requesting encrypted content.
  const information = json(await publicRequest({ endpoint: 'search', method: 'GET',
    path: '/api/novel/book/directory/detail/v1/', query: { aid: 1967, item_ids: input.chapter.id } }, nori),
  nori, '/app/chapter');
  if (information.code !== 0 || !Array.isArray(information.data))
    nori.fail('source_error', '番茄App没有返回章节权限信息', '/app/chapter');
  const chapter = information.data.find(row => row.item_id === input.chapter.id);
  if (!chapter || chapter.book_id !== input.book.id)
    nori.fail('value_invalid', '番茄App章节与当前作品不符', '/content/chapterID');
  if (chapter.need_pay !== '0' && chapter.need_pay !== 0)
    nori.fail('access_denied', '番茄App当前章节未确认可匿名免费阅读', '/content');
  const device = await installation(nori);
  const registration = await request('crypt/registerkey', device, {}, await keyRequest(device.device_id, nori), nori);
  if (typeof registration?.key !== 'string')
    nori.fail('value_invalid', '番茄App没有返回正文密钥', '/app/key');
  const key = await decryptKey(registration.key, nori);
  try {
    const items = await request('reader/batch_full/v', device, { item_ids: input.chapter.id,
      book_id: input.book.id, novel_text_type: '1', req_type: '1' }, undefined, nori);
    const item = items?.[input.chapter.id];
    if (!item || typeof item.content !== 'string' || !item.content || item.content === 'Invalid')
      nori.fail('access_denied', '番茄App未提供当前章节的完整正文', '/content');
    const bytes = nori.codec.fromBase64(item.content);
    if (bytes.length < 32 || bytes.length % 16)
      nori.fail('value_invalid', '番茄App正文密文长度无效', '/content');
    let plain = await nori.crypto.decrypt({ algorithm: 'AES-CBC', key, iv: bytes.slice(0, 16), data: bytes.slice(16) });
    if (item.compress_status === 1) plain = gunzip(plain, nori);
    const html = nori.codec.decode(plain, 'utf-8');
    if (/data-fanqie-type=["']pay_tag/.test(html))
      nori.fail('access_denied', '番茄App只返回当前章节的付费试读', '/content');
    return { html, title: typeof item.title === 'string' && item.title.trim() ? item.title : input.chapter.title };
  } finally {
    // The chapter key lives only inside this operation, including error paths.
    key.fill(0);
  }
}
