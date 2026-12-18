import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'store-assets');

fs.mkdirSync(outDir, { recursive: true });

// Minimal zero-dependency valid PNG generator for Chrome/Edge store promotional tiles
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, pixelFn) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y, width, height);
      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderPromoBanner(x, y, w, h) {
  const nx = x / w;
  const ny = y / h;

  // Deep obsidian canvas with subtle radial indigo/violet glow
  const dx = nx - 0.5;
  const dy = ny - 0.35;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const glow = Math.max(0, 1 - dist * 1.65);

  let r = Math.round(10 + glow * 58);
  let g = Math.round(10 + glow * 44);
  let b = Math.round(15 + glow * 138);

  // Subtle architectural grid
  const gridStep = Math.max(24, Math.round(w / 24));
  if (x % gridStep === 0 || y % gridStep === 0) {
    r = Math.min(255, r + 8);
    g = Math.min(255, g + 8);
    b = Math.min(255, b + 14);
  }

  // Stylized floating vault card emblem in the center
  const cardW = w * 0.42;
  const cardH = h * 0.46;
  const cx = (w - cardW) / 2;
  const cy = (h - cardH) / 2;
  const inCard = x >= cx && x <= cx + cardW && y >= cy && y <= cy + cardH;

  if (inCard) {
    const border =
      x - cx < 2 || cx + cardW - x < 2 || y - cy < 2 || cy + cardH - y < 2;
    if (border) {
      return [129, 140, 248, 255];
    }
    // Inner card dark surface
    r = 18;
    g = 19;
    b = 27;

    // Stylized bookmark ribbon + clean lines inside the card
    const lx = (x - cx) / cardW;
    const ly = (y - cy) / cardH;

    // Left indigo bookmark icon block
    if (lx > 0.08 && lx < 0.24 && ly > 0.22 && ly < 0.78) {
      if (!(ly > 0.62 && Math.abs(lx - 0.16) < (ly - 0.62) * 0.45)) {
        return [99, 102, 241, 255];
      }
    }
    // Clean horizontal content bars representing structured export cards
    if (lx > 0.32 && lx < 0.86 && ly > 0.28 && ly < 0.38) {
      return [228, 228, 231, 255];
    }
    if (lx > 0.32 && lx < 0.72 && ly > 0.46 && ly < 0.54) {
      return [161, 161, 170, 255];
    }
    if (lx > 0.32 && lx < 0.54 && ly > 0.62 && ly < 0.72) {
      return [52, 211, 153, 255];
    }
    if (lx > 0.58 && lx < 0.78 && ly > 0.62 && ly < 0.72) {
      return [139, 92, 246, 255];
    }
  }

  return [r, g, b, 255];
}

const targets = [
  { file: 'promo-small-440x280.png', w: 440, h: 280 },
  { file: 'promo-marquee-1400x560.png', w: 1400, h: 560 },
];

for (const t of targets) {
  const png = encodePng(t.w, t.h, renderPromoBanner);
  const fullPath = path.join(outDir, t.file);
  fs.writeFileSync(fullPath, png);
  console.log(`[store-assets] Generated ${t.file} (${t.w}x${t.h}, ${png.length} bytes)`);
}
