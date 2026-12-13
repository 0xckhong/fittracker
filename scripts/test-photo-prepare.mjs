import assert from 'node:assert/strict';
import { extractJpegPreview, sniffImageType } from '../photoPrepare.mjs';

function jpeg(third, extra = 1800) {
  // Minimal marker walk: SOI, one segment whose marker is `third`, SOF0, SOS, entropy, EOI.
  const bytes = new Uint8Array(extra + 80);
  let o = 0;
  bytes[o++] = 0xFF;
  bytes[o++] = 0xD8;
  bytes[o++] = 0xFF;
  bytes[o++] = third;
  bytes[o++] = 0x00;
  bytes[o++] = 0x04;
  bytes[o++] = 0x00;
  bytes[o++] = 0x00;
  bytes[o++] = 0xFF;
  bytes[o++] = 0xC0;
  bytes[o++] = 0x00;
  bytes[o++] = 0x0B;
  bytes[o++] = 0x08;
  bytes[o++] = 0x00;
  bytes[o++] = 0x10;
  bytes[o++] = 0x00;
  bytes[o++] = 0x10;
  bytes[o++] = 0x01;
  bytes[o++] = 0x01;
  bytes[o++] = 0x11;
  bytes[o++] = 0x00;
  bytes[o++] = 0xFF;
  bytes[o++] = 0xDA;
  bytes[o++] = 0x00;
  bytes[o++] = 0x08;
  bytes[o++] = 0x01;
  bytes[o++] = 0x01;
  bytes[o++] = 0x00;
  bytes[o++] = 0x00;
  bytes[o++] = 0x3F;
  bytes[o++] = 0x00;
  const end = bytes.length;
  bytes[end - 2] = 0xFF;
  bytes[end - 1] = 0xD9;
  return bytes;
}

/** Old client filter: third byte must be E0/E1/DB/C0/C2, EOI within 1.6MB, no SOF check. */
function oldExtract(bytes) {
  let bestLen = 0;
  for (let i = 0; i < bytes.length - 3; i += 1) {
    if (bytes[i] !== 0xFF || bytes[i + 1] !== 0xD8 || bytes[i + 2] !== 0xFF) continue;
    const marker = bytes[i + 3];
    if (marker !== 0xE0 && marker !== 0xE1 && marker !== 0xDB && marker !== 0xC0 && marker !== 0xC2) continue;
    const limit = Math.min(bytes.length - 1, i + 1_600_000);
    for (let j = i + 4; j < limit; j += 1) {
      if (bytes[j] !== 0xFF || bytes[j + 1] !== 0xD9) continue;
      const len = j + 2 - i;
      if (len >= 2_000 && len > bestLen) bestLen = len;
      break;
    }
  }
  return bestLen;
}

function buildExifWrapper(thumb) {
  // TIFF: II * 42, IFD0 at 8 with 0 entries, next IFD at IFD1.
  // IFD1 has JPEGInterchangeFormat + Length. Thumb sits after the IFDs.
  const ifd0 = 8;
  const ifd1 = ifd0 + 2 + 4; // count + next pointer, zero entries
  const thumbRel = ifd1 + 2 + 2 * 12 + 4;
  const tiffSize = thumbRel + thumb.length;
  const app1Payload = 6 + tiffSize; // Exif\0\0 + tiff
  const segLen = 2 + app1Payload;
  const out = new Uint8Array(2 + 2 + 2 + app1Payload + 8);
  let o = 0;
  out[o++] = 0xFF;
  out[o++] = 0xD8;
  out[o++] = 0xFF;
  out[o++] = 0xE1;
  out[o++] = (segLen >> 8) & 0xFF;
  out[o++] = segLen & 0xFF;
  out[o++] = 0x45;
  out[o++] = 0x78;
  out[o++] = 0x69;
  out[o++] = 0x66;
  out[o++] = 0;
  out[o++] = 0;
  const tiff = o;
  out[o++] = 0x49;
  out[o++] = 0x49;
  out[o++] = 42;
  out[o++] = 0;
  out[o++] = 8;
  out[o++] = 0;
  out[o++] = 0;
  out[o++] = 0;
  // IFD0: 0 entries, next = ifd1
  out[tiff + ifd0] = 0;
  out[tiff + ifd0 + 1] = 0;
  out[tiff + ifd0 + 2] = ifd1 & 0xFF;
  out[tiff + ifd0 + 3] = (ifd1 >> 8) & 0xFF;
  out[tiff + ifd0 + 4] = (ifd1 >> 16) & 0xFF;
  out[tiff + ifd0 + 5] = (ifd1 >> 24) & 0xFF;
  // IFD1: 2 entries
  const ifd = tiff + ifd1;
  out[ifd] = 2;
  out[ifd + 1] = 0;
  writeLongTag(out, ifd + 2, 0x0201, thumbRel);
  writeLongTag(out, ifd + 14, 0x0202, thumb.length);
  out.set(thumb, tiff + thumbRel);
  // fake main-image tail so the wrapper itself is not a complete small JPEG
  return out;
}

function writeLongTag(out, at, tag, value) {
  out[at] = tag & 0xFF;
  out[at + 1] = (tag >> 8) & 0xFF;
  out[at + 2] = 4; // LONG
  out[at + 3] = 0;
  out[at + 4] = 1;
  out[at + 5] = 0;
  out[at + 6] = 0;
  out[at + 7] = 0;
  out[at + 8] = value & 0xFF;
  out[at + 9] = (value >> 8) & 0xFF;
  out[at + 10] = (value >> 16) & 0xFF;
  out[at + 11] = (value >> 24) & 0xFF;
}

const c4 = jpeg(0xC4, 2400);
assert.equal(oldExtract(c4), 0, 'old filter must miss FF D8 FF C4');
const foundC4 = extractJpegPreview(c4);
assert.ok(foundC4 && foundC4.length === c4.length, 'new extractor keeps a C4 JPEG');

const e2 = jpeg(0xE2, 3200);
assert.equal(oldExtract(e2), 0, 'old filter must miss FF D8 FF E2');
const foundE2 = extractJpegPreview(e2);
assert.ok(foundE2 && foundE2[3] === 0xE2, 'new extractor keeps an E2 JPEG');

const wrapped = buildExifWrapper(c4);
const fromExif = extractJpegPreview(wrapped);
assert.ok(fromExif && fromExif[3] === 0xC4 && fromExif.length === c4.length, 'EXIF IFD1 thumb is returned, not the outer SOI');
assert.ok(oldExtract(wrapped) !== c4.length, 'old filter does not return the C4 thumb itself');

// 4MB camera JPEG: main image is too big to be the preview. Thumb sits at offset 800.
const big = new Uint8Array(4_000_000);
big[0] = 0xFF;
big[1] = 0xD8;
big[2] = 0xFF;
big[3] = 0xE1;
big.set(c4, 800);
const fromBig = extractJpegPreview(big);
assert.ok(fromBig && fromBig.length === c4.length && fromBig[3] === 0xC4, 'large camera JPEG yields the inner thumb, not the 4MB frame');

const heic = new Uint8Array(80_000);
heic.set([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63], 0);
heic.set(e2, 1200);
assert.equal(sniffImageType(heic, 'IMG_0001'), 'image/heic');
const fromHeic = extractJpegPreview(heic);
assert.ok(fromHeic && fromHeic[3] === 0xE2, 'HEIC embedded E2 preview is returned');
assert.equal(oldExtract(heic), 0, 'old filter misses the HEIC preview');

console.log('photoPrepare ok', {
  c4: foundC4.length,
  exif: fromExif.length,
  heic: fromHeic.length,
});
