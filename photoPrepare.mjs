/** Pull a JPEG the model can see without decoding a 12–48MP iPhone frame.
 *  Home-screen WebKit often fails Image() on library files. The old scanner
 *  also dropped real thumbs: it required the third byte to be E0/E1/DB/C0/C2
 *  and gave up if EOI was more than 1.6MB after SOI. iPhone EXIF thumbs often
 *  start FF D8 FF C4, and HEIC previews often start FF D8 FF E2. */

export const PHOTO_PIPELINE = 'preview-bytes-v3';

const MIN_JPEG = 800;
const MAX_JPEG = 2_800_000;

function u16(bytes, offset, le) {
  if (offset + 1 >= bytes.length) return 0;
  return le
    ? bytes[offset] | (bytes[offset + 1] << 8)
    : (bytes[offset] << 8) | bytes[offset + 1];
}

function u32(bytes, offset, le) {
  if (offset + 3 >= bytes.length) return 0;
  return le
    ? (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
    : ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

export function sniffImageType(bytes, name = '') {
  const n = (name || '').toLowerCase();
  if (bytes && bytes.length >= 3 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg';
  if (bytes && bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png';
  if (bytes && bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp';
  if (bytes && bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (brand.startsWith('hei') || brand.startsWith('mif') || brand.startsWith('hevc') || brand.startsWith('avif') || brand === 'msf1') {
      return brand.startsWith('avif') ? 'image/avif' : 'image/heic';
    }
  }
  if (n.endsWith('.png')) return 'image/png';
  if (n.endsWith('.webp')) return 'image/webp';
  if (n.endsWith('.heic') || n.endsWith('.heif')) return 'image/heic';
  if (n.endsWith('.jpg') || n.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

function sliceJpeg(bytes, start, end) {
  if (end - start < MIN_JPEG || end - start > MAX_JPEG) return null;
  if (end > bytes.length) return null;
  if (bytes[start] !== 0xFF || bytes[start + 1] !== 0xD8) return null;
  if (bytes[end - 2] !== 0xFF || bytes[end - 1] !== 0xD9) return null;
  return bytes.slice(start, end);
}

/** Walk JPEG markers from SOI. Returns end offset, or -1. */
function jpegEnd(bytes, start) {
  const limit = Math.min(bytes.length, start + MAX_JPEG);
  if (start + 4 > limit || bytes[start] !== 0xFF || bytes[start + 1] !== 0xD8) return -1;
  let i = start + 2;
  let sawSof = false;
  while (i + 1 < limit) {
    if (bytes[i] !== 0xFF) return -1;
    while (i < limit && bytes[i] === 0xFF) i += 1;
    if (i >= limit) return -1;
    const marker = bytes[i];
    i += 1;
    if (marker === 0xD9) return sawSof ? i : -1;
    if (marker === 0xD8 || marker === 0x00) return -1;
    if (marker >= 0xD0 && marker <= 0xD7) continue;
    if (i + 1 >= limit) return -1;
    const seglen = (bytes[i] << 8) | bytes[i + 1];
    if (seglen < 2 || i + seglen > limit) return -1;
    if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2) sawSof = true;
    if (marker === 0xDA) {
      i += seglen;
      while (i + 1 < limit) {
        if (bytes[i] !== 0xFF) {
          i += 1;
          continue;
        }
        const next = bytes[i + 1];
        if (next === 0x00) {
          i += 2;
          continue;
        }
        if (next === 0xD9) return sawSof ? i + 2 : -1;
        i += 2;
      }
      return -1;
    }
    i += seglen;
  }
  return -1;
}

function exifThumbnail(bytes) {
  if (bytes.length < 20 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return null;
  let i = 2;
  while (i + 4 < bytes.length && i < 128_000) {
    if (bytes[i] !== 0xFF) return null;
    const marker = bytes[i + 1];
    if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) {
      i += 2;
      continue;
    }
    const seglen = (bytes[i + 2] << 8) | bytes[i + 3];
    if (seglen < 2 || i + 2 + seglen > bytes.length) return null;
    if (marker === 0xDA) return null;
    if (marker === 0xE1) {
      const payload = i + 4;
      if (
        payload + 14 < bytes.length
        && bytes[payload] === 0x45
        && bytes[payload + 1] === 0x78
        && bytes[payload + 2] === 0x69
        && bytes[payload + 3] === 0x66
        && bytes[payload + 4] === 0
        && bytes[payload + 5] === 0
      ) {
        const found = thumbnailFromTiff(bytes, payload + 6);
        if (found) return found;
      }
    }
    i += 2 + seglen;
  }
  return null;
}

function thumbnailFromTiff(bytes, tiff) {
  if (tiff + 8 > bytes.length) return null;
  const le = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49;
  const be = bytes[tiff] === 0x4D && bytes[tiff + 1] === 0x4D;
  if (!le && !be) return null;
  if (u16(bytes, tiff + 2, le) !== 42) return null;
  const ifd0 = tiff + u32(bytes, tiff + 4, le);
  const ifd1 = nextIfd(bytes, tiff, ifd0, le);
  if (ifd1 == null) return null;
  return jpegFromThumbnailIfd(bytes, tiff, ifd1, le);
}

function nextIfd(bytes, tiff, ifd, le) {
  if (ifd < tiff || ifd + 2 > bytes.length) return null;
  const count = u16(bytes, ifd, le);
  if (count > 80) return null;
  const nextPtr = ifd + 2 + count * 12;
  if (nextPtr + 4 > bytes.length) return null;
  const rel = u32(bytes, nextPtr, le);
  if (!rel) return null;
  return tiff + rel;
}

function jpegFromThumbnailIfd(bytes, tiff, ifd, le) {
  if (ifd + 2 > bytes.length) return null;
  const count = u16(bytes, ifd, le);
  if (count > 80) return null;
  let offset = 0;
  let length = 0;
  for (let n = 0; n < count; n += 1) {
    const ent = ifd + 2 + n * 12;
    if (ent + 12 > bytes.length) return null;
    const tag = u16(bytes, ent, le);
    const val = u32(bytes, ent + 8, le);
    if (tag === 0x0201) offset = val;
    if (tag === 0x0202) length = val;
  }
  if (offset <= 0 || length < MIN_JPEG || length > MAX_JPEG) return null;
  const start = tiff + offset;
  const end = start + length;
  if (end > bytes.length || bytes[start] !== 0xFF || bytes[start + 1] !== 0xD8) return null;
  return bytes.slice(start, end);
}

function scanEmbeddedJpegs(bytes) {
  let best = null;
  const limit = Math.min(bytes.length, 18_000_000);
  for (let i = 0; i < limit - 4; i += 1) {
    if (bytes[i] !== 0xFF || bytes[i + 1] !== 0xD8 || bytes[i + 2] !== 0xFF) continue;
    const marker = bytes[i + 3];
    if (marker === 0x00 || marker === 0xD8 || marker === 0xD9) continue;
    const end = jpegEnd(bytes, i);
    if (end < 0) {
      i += 2;
      continue;
    }
    const len = end - i;
    // The file itself, when it is already a huge JPEG, is not a preview.
    if (i === 0 && len > 1_200_000) {
      i = Math.max(i + 2, end - 1);
      continue;
    }
    const candidate = sliceJpeg(bytes, i, end);
    if (candidate && (!best || candidate.length > best.length)) best = candidate;
    i = Math.max(i + 2, end - 1);
  }
  return best;
}

/** Largest usable JPEG inside the file: EXIF thumb, or any complete embedded JPEG. */
export function extractJpegPreview(bytes) {
  if (!bytes || bytes.length < MIN_JPEG) return null;
  const exif = exifThumbnail(bytes);
  const scanned = scanEmbeddedJpegs(bytes);
  if (exif && scanned) return scanned.length > exif.length ? scanned : exif;
  return exif || scanned;
}

/** DNG / ProRAW preview location. Offset is into the whole file, not this buffer.
 *  Apple ProRAW is a 50MB+ DNG. The food photo is the embedded JPEG, not the raw. */
export function tiffJpegLocation(bytes) {
  if (!bytes || bytes.length < 16) return null;
  const le = bytes[0] === 0x49 && bytes[1] === 0x49;
  const be = bytes[0] === 0x4D && bytes[1] === 0x4D;
  if (!le && !be) return null;
  if (u16(bytes, 2, le) !== 42) return null;
  const queue = [u32(bytes, 4, le)];
  const seen = new Set();
  let best = null;
  const consider = (offset, length) => {
    if (offset < 8 || length < MIN_JPEG || length > 8_000_000) return;
    if (!best || length > best.length) best = { offset, length };
  };
  while (queue.length && seen.size < 12) {
    const ifd = queue.shift();
    if (!ifd || seen.has(ifd) || ifd + 2 > bytes.length) continue;
    seen.add(ifd);
    const count = u16(bytes, ifd, le);
    if (!count || count > 80) continue;
    let compression = 0;
    let stripOff = 0;
    let stripLen = 0;
    let jpegOff = 0;
    let jpegLen = 0;
    for (let n = 0; n < count; n += 1) {
      const ent = ifd + 2 + n * 12;
      if (ent + 12 > bytes.length) break;
      const tag = u16(bytes, ent, le);
      const type = u16(bytes, ent + 2, le);
      const nvals = u32(bytes, ent + 4, le) || 1;
      const inline = type === 3 ? u16(bytes, ent + 8, le) : u32(bytes, ent + 8, le);
      if (tag === 0x0103) compression = inline;
      if (tag === 0x0111) stripOff = inline;
      if (tag === 0x0117) stripLen = inline;
      if (tag === 0x0201) jpegOff = inline;
      if (tag === 0x0202) jpegLen = inline;
      if (tag === 0x014a && inline) {
        if (nvals <= 1) queue.push(inline);
        else {
          for (let k = 0; k < Math.min(nvals, 4); k += 1) {
            const p = inline + k * 4;
            if (p + 4 <= bytes.length) queue.push(u32(bytes, p, le));
          }
        }
      }
    }
    if (jpegOff && jpegLen) consider(jpegOff, jpegLen);
    if ((compression === 6 || compression === 7 || compression === 34892) && stripOff && stripLen) {
      consider(stripOff, stripLen);
    }
    const nextPtr = ifd + 2 + count * 12;
    if (nextPtr + 4 <= bytes.length) {
      const next = u32(bytes, nextPtr, le);
      if (next) queue.push(next);
    }
  }
  return best;
}

export function bytesToDataUrl(bytes, mime) {
  const type = mime || 'image/jpeg';
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const part = bytes.subarray(i, i + chunk);
    let piece = '';
    for (let j = 0; j < part.length; j += 1) piece += String.fromCharCode(part[j]);
    binary += piece;
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return `data:${type};base64,${b64}`;
}
