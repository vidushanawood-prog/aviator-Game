import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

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
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const crcVal = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const v0x = cx - ax;
  const v0y = cy - ay;
  const v1x = bx - ax;
  const v1y = by - ay;
  const v2x = px - ax;
  const v2y = py - ay;

  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;

  const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);
  const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
  const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
  return u >= 0 && v >= 0 && u + v <= 1;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderIconPng(size, maskable = false) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const pad = maskable ? 0.16 : 0.08;
  const scale = 1 - pad * 2;

  const toNorm = (coord) => (coord / size - pad) / scale;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type 0

    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;

      // Rich dark cockpit radial background (#090C12 -> #1A0B12)
      const cx = nx - 0.5;
      const cy = ny - 0.5;
      const radial = Math.hypot(cx, cy);

      let r = Math.round(14 + Math.max(0, 0.65 - radial) * 32);
      let g = Math.round(16 + Math.max(0, 0.55 - radial) * 10);
      let b = Math.round(26 + Math.max(0, 0.65 - radial) * 20);
      let a = 255;

      // Rounded squircle border for non-maskable icon
      if (!maskable) {
        const rx = Math.abs(nx - 0.5) * 2;
        const ry = Math.abs(ny - 0.5) * 2;
        const corner = Math.pow(Math.max(0, rx - 0.62) / 0.38, 2) + Math.pow(Math.max(0, ry - 0.62) / 0.38, 2);
        if (corner > 1.0) {
          a = 0;
        } else if (corner > 0.88) {
          // Subtle crimson rim
          r = 225;
          g = 29;
          b = 72;
        }
      }

      if (a > 0) {
        const ux = toNorm(x);
        const uy = toNorm(y);

        // Soft crimson radar glow in center
        const glowDist = Math.hypot(ux - 0.52, uy - 0.48);
        if (glowDist < 0.45) {
          const glow = Math.pow(1 - glowDist / 0.45, 2) * 0.42;
          r = Math.min(255, Math.round(r + 225 * glow));
          g = Math.min(255, Math.round(g + 29 * glow));
          b = Math.min(255, Math.round(b + 72 * glow));
        }

        // Exponential flight curve from bottom-left (0.12, 0.78) to top-right (0.76, 0.28)
        if (ux >= 0.10 && ux <= 0.77) {
          const t = Math.max(0, Math.min(1, (ux - 0.12) / 0.64));
          const curveY = 0.78 - Math.pow(t, 1.85) * 0.50;
          const dCurve = Math.abs(uy - curveY);

          // Area fill under curve
          if (uy > curveY && uy < 0.80 && ux >= 0.12 && ux <= 0.76) {
            const fillFade = Math.max(0, 1 - (uy - curveY) / 0.45) * 0.28;
            r = Math.min(255, Math.round(r + 244 * fillFade));
            g = Math.min(255, Math.round(g + 63 * fillFade));
            b = Math.min(255, Math.round(b + 94 * fillFade));
          }

          // Bright crimson-amber curve stroke
          if (dCurve < 0.028) {
            const blend = 1 - dCurve / 0.028;
            r = Math.round(r * (1 - blend) + 251 * blend);
            g = Math.round(g * (1 - blend) + 113 * blend);
            b = Math.round(b * (1 - blend) + 133 * blend);
          }
        }

        // Stylized Aviator Jet Delta Wing at (0.76, 0.28)
        const inMainWing = pointInTriangle(ux, uy, 0.88, 0.20, 0.54, 0.30, 0.71, 0.44);
        const inFuselage = pointInTriangle(ux, uy, 0.88, 0.20, 0.64, 0.36, 0.76, 0.24);
        const inTail = pointInTriangle(ux, uy, 0.62, 0.32, 0.52, 0.23, 0.56, 0.36);

        if (inMainWing || inFuselage || inTail) {
          r = 244;
          g = 63;
          b = 94;
          if (inFuselage) {
            r = 255;
            g = 241;
            b = 242;
          }
        }

        // Emerald multiplier badge accent bar at bottom
        const dBar = distToSegment(ux, uy, 0.22, 0.86, 0.78, 0.86);
        if (dBar < 0.022) {
          r = 16;
          g = 185;
          b = 129;
        }
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const iend = Buffer.alloc(0);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', iend),
  ]);
}

const pubDir = path.join(process.cwd(), 'public');
fs.mkdirSync(pubDir, { recursive: true });

fs.writeFileSync(path.join(pubDir, 'pwa-192x192.png'), renderIconPng(192, false));
fs.writeFileSync(path.join(pubDir, 'pwa-512x512.png'), renderIconPng(512, false));
fs.writeFileSync(path.join(pubDir, 'pwa-maskable-512x512.png'), renderIconPng(512, true));
fs.writeFileSync(path.join(pubDir, 'apple-touch-icon.png'), renderIconPng(180, false));

const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <rect width="512" height="512" rx="112" fill="#090C12"/>
  <circle cx="268" cy="244" r="190" fill="url(#glow)" opacity="0.55"/>
  <path d="M76 392 C 190 385, 292 315, 388 148 L 388 392 Z" fill="url(#area)" opacity="0.32"/>
  <path d="M76 392 C 190 385, 292 315, 388 148" stroke="#FB7185" stroke-width="18" stroke-linecap="round"/>
  <polygon points="444,104 282,158 360,224" fill="#E11D48"/>
  <polygon points="444,104 328,184 388,128" fill="#FFF1F2"/>
  <polygon points="318,164 268,118 288,184" fill="#FB7185"/>
  <line x1="128" y1="436" x2="384" y2="436" stroke="#10B981" stroke-width="16" stroke-linecap="round"/>
  <defs>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0%" stop-color="#E11D48"/>
      <stop offset="100%" stop-color="#090C12" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F43F5E"/>
      <stop offset="100%" stop-color="#090C12" stop-opacity="0"/>
    </linearGradient>
  </defs>
</svg>`;

fs.writeFileSync(path.join(pubDir, 'icon.svg'), svgContent, 'utf8');
console.log('Generated PWA & Play Store icons: pwa-192x192.png, pwa-512x512.png, pwa-maskable-512x512.png, apple-touch-icon.png, icon.svg');
