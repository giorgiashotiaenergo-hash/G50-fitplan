import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Simple valid PNG generator from RGBA pixel data
function createPng(width, height, getPixelRgba) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // Bit depth: 8
  ihdr[9] = 6; // Color type: 6 (RGBA)
  ihdr[10] = 0; // Compression
  ihdr[11] = 0; // Filter
  ihdr[12] = 0; // Interlace
  const ihdrChunk = makeChunk('IHDR', ihdr);

  // Raw image data with filter byte 0 at start of each scanline
  const scanlineLength = width * 4 + 1;
  const rawData = Buffer.alloc(height * scanlineLength);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * scanlineLength;
    rawData[rowOffset] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = getPixelRgba(x, y, width, height);
      const pixelOffset = rowOffset + 1 + x * 4;
      rawData[pixelOffset] = r;
      rawData[pixelOffset + 1] = g;
      rawData[pixelOffset + 2] = b;
      rawData[pixelOffset + 3] = a;
    }
  }

  const compressedData = zlib.deflateSync(rawData);
  const idatChunk = makeChunk('IDAT', compressedData);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// CRC32 calculation for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    if (c & 1) c = 0xedb88320 ^ (c >>> 1);
    else c = c >>> 1;
  }
  CRC_TABLE[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = data.length;
  const chunk = Buffer.alloc(8 + len + 4);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);

  const crcData = chunk.subarray(4, 8 + len);
  const crcVal = crc32(crcData);
  chunk.writeUInt32BE(crcVal, 8 + len);
  return chunk;
}

// Render brand icon: Orange gradient background with athletic white barbell / "F" monogram
function getBrandPixel(x, y, width, height, isMaskable = false) {
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) / 2;

  // Normalized coords [-1, 1]
  const nx = (x - cx) / radius;
  const ny = (y - cy) / radius;
  const dist = Math.sqrt(nx * nx + ny * ny);

  // Background: Orange gradient
  const gradRatio = (y / height);
  const bgR = Math.round(255 - gradRatio * 40);
  const bgG = Math.round(107 - gradRatio * 35);
  const bgB = Math.round(0 + gradRatio * 15);

  // Rounded squircle mask for standard icons
  let inBackground = true;
  if (!isMaskable) {
    const squircle = Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(ny), 4);
    inBackground = squircle <= 0.85;
    if (!inBackground) return [0, 0, 0, 0];
  }

  // Scale inside safe zone (0.8 scale for maskable)
  const safeScale = isMaskable ? 0.72 : 0.88;
  const sx = nx / safeScale;
  const sy = ny / safeScale;

  // Dumbbell Bar: sx in [-0.55, 0.55], sy in [-0.06, 0.06]
  const inBar = Math.abs(sx) <= 0.55 && Math.abs(sy) <= 0.06;

  // Left & right outer plates
  const inLeftPlate1 = sx >= -0.55 && sx <= -0.42 && Math.abs(sy) <= 0.32;
  const inLeftPlate2 = sx >= -0.72 && sx <= -0.58 && Math.abs(sy) <= 0.22;
  const inRightPlate1 = sx >= 0.42 && sx <= 0.55 && Math.abs(sy) <= 0.32;
  const inRightPlate2 = sx >= 0.58 && sx <= 0.72 && Math.abs(sy) <= 0.22;

  // Central circle
  const centerDist = Math.sqrt(sx * sx + sy * sy);
  const inCenterCircle = centerDist <= 0.32;
  const inCenterBorder = centerDist <= 0.35 && centerDist >= 0.30;

  // Center "G" Letter: top, left stem, bottom, right lower spur, and inward horizontal bar
  const inGTop = sx >= -0.12 && sx <= 0.12 && sy >= -0.18 && sy <= -0.10;
  const inGStem = sx >= -0.12 && sx <= -0.04 && sy >= -0.18 && sy <= 0.18;
  const inGBottom = sx >= -0.12 && sx <= 0.12 && sy >= 0.10 && sy <= 0.18;
  const inGRight = sx >= 0.04 && sx <= 0.12 && sy >= 0.00 && sy <= 0.18;
  const inGMid = sx >= -0.02 && sx <= 0.12 && sy >= -0.02 && sy <= 0.06;
  const inGLetter = inGTop || inGStem || inGBottom || inGRight || inGMid;

  if (inGLetter) {
    return [255, 107, 0, 255]; // Orange "G"
  }

  if (inCenterCircle) {
    return [15, 23, 42, 255]; // Dark slate badge center
  }

  if (inCenterBorder || inBar || inLeftPlate1 || inLeftPlate2 || inRightPlate1 || inRightPlate2) {
    return [255, 255, 255, 255]; // Crisp white barbell plates
  }

  return [bgR, bgG, bgB, 255];
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

// Generate PWA icons
console.log('Generating pwa-192x192.png...');
const icon192 = createPng(192, 192, (x, y, w, h) => getBrandPixel(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), icon192);

console.log('Generating pwa-512x512.png...');
const icon512 = createPng(512, 512, (x, y, w, h) => getBrandPixel(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), icon512);

console.log('Generating pwa-maskable-512x512.png...');
const iconMaskable = createPng(512, 512, (x, y, w, h) => getBrandPixel(x, y, w, h, true));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), iconMaskable);

console.log('Generating apple-touch-icon.png (180x180)...');
const appleIcon = createPng(180, 180, (x, y, w, h) => getBrandPixel(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), appleIcon);

console.log('All icons generated successfully!');
