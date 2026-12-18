// Pure TypeScript byte/UTF-8/Base64 helpers with zero Node Buffer dependency
// so Hermes (iOS/Android) and Jest run identically.

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const BASE64_LOOKUP = (() => {
  const table = new Int16Array(256);
  table.fill(-1);
  for (let i = 0; i < BASE64_CHARS.length; i += 1) {
    table[BASE64_CHARS.charCodeAt(i)] = i;
  }
  table['='.charCodeAt(0)] = -2;
  return table;
})();

export function utf8ToBytes(input: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input);
  }
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i += 1) {
    let code = input.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        const cp = 0x10000 + (((code - 0xd800) << 10) | (next - 0xdc00));
        bytes.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f),
        );
        i += 1;
        continue;
      }
      bytes.push(0xef, 0xbf, 0xbd);
    } else if (code >= 0xd800 && code <= 0xdfff) {
      bytes.push(0xef, 0xbf, 0xbd);
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return new Uint8Array(bytes);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
      i += 1;
    } else if ((b0 & 0xe0) === 0xc0 && i + 1 < bytes.length) {
      const b1 = bytes[i + 1];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
      i += 2;
    } else if ((b0 & 0xf0) === 0xe0 && i + 2 < bytes.length) {
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
      i += 3;
    } else if ((b0 & 0xf8) === 0xf0 && i + 3 < bytes.length) {
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      const b3 = bytes[i + 3];
      const cp =
        ((b0 & 0x07) << 18) |
        ((b1 & 0x3f) << 12) |
        ((b2 & 0x3f) << 6) |
        (b3 & 0x3f);
      const adj = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff));
      i += 4;
    } else {
      out += '\uFFFD';
      i += 1;
    }
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    const triplet = (b0 << 16) | (b1 << 8) | b2;
    const c0 = BASE64_CHARS[(triplet >> 18) & 0x3f];
    const c1 = BASE64_CHARS[(triplet >> 12) & 0x3f];
    const c2 = hasB1 ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    const c3 = hasB2 ? BASE64_CHARS[triplet & 0x3f] : '=';
    chunks.push(c0 + c1 + c2 + c3);
  }
  return chunks.join('');
}

export function base64ToBytes(base64: string): Uint8Array {
  // Strip optional data URI prefix and whitespace
  const cleaned = base64
    .replace(/^data:[^;]+;base64,/, '')
    .replace(/\s+/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  if (cleaned.length === 0) {
    return new Uint8Array(0);
  }

  if (cleaned.length % 4 === 1) {
    throw new Error('Invalid base64 length');
  }

  const padded =
    cleaned.length % 4 === 0
      ? cleaned
      : cleaned + '='.repeat(4 - (cleaned.length % 4));

  const len = padded.length;
  let paddingBytes = 0;
  if (padded[len - 1] === '=') paddingBytes += 1;
  if (padded[len - 2] === '=') paddingBytes += 1;

  const outLen = (len / 4) * 3 - paddingBytes;
  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < len; i += 4) {
    const c0 = padded.charCodeAt(i);
    const c1 = padded.charCodeAt(i + 1);
    const c2 = padded.charCodeAt(i + 2);
    const c3 = padded.charCodeAt(i + 3);
    if (c0 > 255 || c1 > 255 || c2 > 255 || c3 > 255) {
      throw new Error('Invalid base64 character encountered');
    }

    const v0 = BASE64_LOOKUP[c0];
    const v1 = BASE64_LOOKUP[c1];
    const v2 = BASE64_LOOKUP[c2];
    const v3 = BASE64_LOOKUP[c3];

    if (v0 < 0 || v1 < 0 || v2 === -1 || v3 === -1) {
      throw new Error('Invalid base64 character encountered');
    }
    const isFinalBlock = i + 4 === len;
    if ((v2 === -2 && (!isFinalBlock || v3 !== -2)) || (v3 === -2 && !isFinalBlock)) {
      throw new Error('Invalid base64 padding encountered');
    }

    const s2 = v2 === -2 ? 0 : v2;
    const s3 = v3 === -2 ? 0 : v3;
    const triplet = (v0 << 18) | (v1 << 12) | (s2 << 6) | s3;

    if (outIdx < outLen) {
      out[outIdx] = (triplet >> 16) & 0xff;
      outIdx += 1;
    }
    if (outIdx < outLen && v2 !== -2) {
      out[outIdx] = (triplet >> 8) & 0xff;
      outIdx += 1;
    }
    if (outIdx < outLen && v3 !== -2) {
      out[outIdx] = triplet & 0xff;
      outIdx += 1;
    }
  }

  return out;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function toForwardSlashPath(inputPath: string): string {
  const normalized = inputPath.replace(/\\/g, '/');
  const schemeMatch = normalized.match(/^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/\/?)(.*)$/);
  if (schemeMatch) {
    return `${schemeMatch[1]}${schemeMatch[2].replace(/\/+/g, '/')}`;
  }
  return normalized.replace(/\/+/g, '/');
}
