import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 32, 48, 128];
const OUT_DIR = path.resolve(process.cwd(), 'public', 'icons');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Precompute CRC32 table for valid PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter type None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function blendPixel(buf, idx, r, g, b, a) {
  const alpha = clamp(a, 0, 1);
  const inv = 1 - alpha;
  buf[idx] = Math.round(r * alpha + buf[idx] * inv);
  buf[idx + 1] = Math.round(g * alpha + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(b * alpha + buf[idx + 2] * inv);
  buf[idx + 3] = Math.round(clamp(alpha + (buf[idx + 3] / 255) * inv, 0, 1) * 255);
}

// Signed distance to a rounded box centered at (cx, cy)
function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - r;
}

// Distance from point (px, py) to line segment (x1, y1)-(x2, y2)
function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy || 1;
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4, 0);
  const s = size;
  const cx = s / 2;
  const cy = s / 2;
  const radius = s * 0.23;
  const margin = s * 0.04;
  const half = s / 2 - margin;

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const idx = (y * s + x) * 4;

      // 1. Rounded dark vault tile background
      const dTile = sdRoundedBox(px, py, cx, cy, half, half, radius);
      if (dTile < 1.0) {
        const tileAlpha = clamp(0.5 - dTile, 0, 1);
        const grad = (px + py) / (2 * s);
        // Deep obsidian-to-indigo gradient
        const bgR = 14 + grad * 24;
        const bgG = 15 + grad * 18;
        const bgB = 26 + grad * 48;
        blendPixel(buf, idx, bgR, bgG, bgB, tileAlpha);

        // Subtle inner top-left highlight border
        const borderDist = Math.abs(dTile + s * 0.025);
        if (borderDist < 1.2) {
          const borderAlpha = clamp(1 - borderDist / 1.2, 0, 1) * 0.28 * tileAlpha;
          blendPixel(buf, idx, 165, 180, 252, borderAlpha);
        }

        // Ambient radial indigo glow near center
        const distCenter = Math.hypot((px - cx) / s, (py - cy * 0.9) / s);
        const glow = clamp(1 - distCenter * 2.1, 0, 1);
        if (glow > 0) {
          blendPixel(buf, idx, 99, 102, 241, glow * 0.22 * tileAlpha);
        }
      }

      // 2. Bookmark ribbon silhouette (subtle emerald/indigo badge behind X)
      const bmLeft = s * 0.26;
      const bmRight = s * 0.74;
      const bmTop = s * 0.20;
      const bmBottom = s * 0.80;
      const notchDepth = s * 0.14;
      const insideRect = px >= bmLeft && px <= bmRight && py >= bmTop && py <= bmBottom;
      if (insideRect) {
        const notchY = bmBottom - notchDepth * (1 - Math.abs(px - cx) / ((bmRight - bmLeft) / 2));
        if (py <= notchY) {
          const borderW = Math.max(1.2, s * 0.055);
          const nearEdge =
            px - bmLeft < borderW ||
            bmRight - px < borderW ||
            py - bmTop < borderW ||
            notchY - py < borderW * 1.1;
          if (nearEdge) {
            blendPixel(buf, idx, 129, 140, 248, 0.9);
          } else {
            blendPixel(buf, idx, 30, 32, 58, 0.78);
          }
        }
      }

      // 3. Crisp stylized "X" emblem in foreground
      const stroke = Math.max(1.3, s * 0.062);
      const d1 = distToSegment(px, py, s * 0.36, s * 0.33, s * 0.64, s * 0.61);
      const d2 = distToSegment(px, py, s * 0.64, s * 0.33, s * 0.36, s * 0.61);
      const dX = Math.min(d1, d2) - stroke;
      if (dX < 1.0) {
        const aX = clamp(0.5 - dX, 0, 1);
        const t = clamp((py - s * 0.3) / (s * 0.35), 0, 1);
        // White-to-cyan/emerald crisp mark
        const r = 248 - t * 65;
        const g = 250 - t * 12;
        const b = 255 - t * 25;
        blendPixel(buf, idx, r, g, b, aX);
      }
    }
  }

  return encodePNG(s, s, buf);
}

for (const size of SIZES) {
  const png = renderIcon(size);
  const outPath = path.join(OUT_DIR, `icon${size}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`[x-vault] Generated ${outPath} (${png.length} bytes)`);
}
