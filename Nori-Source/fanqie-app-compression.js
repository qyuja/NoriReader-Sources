const MAX_BYTES = 4 * 1024 * 1024;
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

function view(bytes) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function invalid(reason) {
  throw new Error('Fanqie gzip: ' + reason);
}

// Registration JSON is small; stored blocks avoid a separate compression dependency.
export function gzipStored(bytes) {
  const blocks = Math.max(1, Math.ceil(bytes.length / 65535));
  const result = new Uint8Array(18 + bytes.length + 5 * blocks);
  const header = view(result);
  result.set([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 255]);
  let offset = 10;
  for (let block = 0; block < blocks; block++) {
    const start = block * 65535;
    const length = Math.min(65535, bytes.length - start);
    result[offset] = block === blocks - 1 ? 1 : 0;
    header.setUint16(offset + 1, length, true);
    header.setUint16(offset + 3, length ^ 0xffff, true);
    result.set(bytes.subarray(start, start + length), offset + 5);
    offset += length + 5;
  }
  header.setUint32(offset, crc32(bytes), true);
  header.setUint32(offset + 4, bytes.length, true);
  return result;
}

// A single gzip member and ZIP method 8 share the same raw DEFLATE representation.
// Requires zip-v1 + binary-v1; the temporary archive never touches the filesystem.
export function gunzip(bytes, nori) {
  if (bytes.length < 20 || bytes[0] !== 0x1f || bytes[1] !== 0x8b || bytes[2] !== 8 || (bytes[3] & 0xe0))
    invalid('invalid header');
  const header = view(bytes);
  const end = bytes.length - 8;
  const flags = bytes[3];
  let offset = 10;
  if (flags & 4) {
    if (offset + 2 > end) invalid('truncated extra field');
    const length = header.getUint16(offset, true);
    offset += 2 + length;
    if (offset > end) invalid('truncated extra field');
  }
  for (const flag of [8, 16]) {
    if (!(flags & flag)) continue;
    while (offset < end && bytes[offset] !== 0) offset++;
    if (offset >= end) invalid('unterminated name or comment');
    offset++;
  }
  if (flags & 2) {
    if (offset + 2 > end || header.getUint16(offset, true) !== (crc32(bytes.subarray(0, offset)) & 0xffff))
      invalid('invalid header CRC16');
    offset += 2;
  }
  if (offset + 2 > end) invalid('missing DEFLATE payload');
  const checksum = header.getUint32(end, true);
  const size = header.getUint32(end + 4, true);
  if (size > MAX_BYTES) invalid('decoded size exceeds 4 MiB');

  const payloadSize = end - offset;
  const directoryOffset = 34 + payloadSize;
  const directorySize = 50;
  if (directoryOffset + directorySize + 22 > MAX_BYTES) invalid('archive exceeds native ZIP byte limit');
  const archiveBytes = new Uint8Array(directoryOffset + directorySize + 22);
  const zip = view(archiveBytes);
  const name = [100, 97, 116, 97]; // "data"
  zip.setUint32(0, 0x04034b50, true);
  zip.setUint16(4, 20, true);
  zip.setUint16(8, 8, true);
  zip.setUint16(12, 33, true); // DOS date: 1980-01-01.
  zip.setUint32(14, checksum, true);
  zip.setUint32(18, payloadSize, true);
  zip.setUint32(22, size, true);
  zip.setUint16(26, name.length, true);
  archiveBytes.set(name, 30);
  archiveBytes.set(bytes.subarray(offset, end), 34);

  zip.setUint32(directoryOffset, 0x02014b50, true);
  zip.setUint16(directoryOffset + 4, 20, true);
  zip.setUint16(directoryOffset + 6, 20, true);
  zip.setUint16(directoryOffset + 10, 8, true);
  zip.setUint16(directoryOffset + 14, 33, true);
  zip.setUint32(directoryOffset + 16, checksum, true);
  zip.setUint32(directoryOffset + 20, payloadSize, true);
  zip.setUint32(directoryOffset + 24, size, true);
  zip.setUint16(directoryOffset + 28, name.length, true);
  archiveBytes.set(name, directoryOffset + 46);
  const trailer = directoryOffset + directorySize;
  zip.setUint32(trailer, 0x06054b50, true);
  zip.setUint16(trailer + 8, 1, true);
  zip.setUint16(trailer + 10, 1, true);
  zip.setUint32(trailer + 12, directorySize, true);
  zip.setUint32(trailer + 16, directoryOffset, true);

  const archive = nori.zip.open(archiveBytes);
  try {
    const result = nori.zip.read(archive, 'data');
    if (result.length > MAX_BYTES || result.length !== size) invalid('decoded size mismatch');
    // The current ZIP bridge discards ZIPFoundation's returned CRC32.
    if (crc32(result) !== checksum) invalid('CRC32 mismatch');
    return result;
  } finally {
    nori.zip.close(archive);
  }
}
