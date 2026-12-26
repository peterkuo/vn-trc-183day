// Custom minimalist 183-day passport/calendar threshold icon for vn-trc-183day (#f5f3ec on #2f5746 sage).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const stroke = n * 0.04;
  const dotR = n * 0.058;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x + 0.5;
      const v = y + 0.5;
      // Outer clean calendar/document frame
      const dTop = distToSegment(u, v, n * 0.22, n * 0.24, n * 0.78, n * 0.24);
      const dBot = distToSegment(u, v, n * 0.22, n * 0.78, n * 0.78, n * 0.78);
      const dLeft = distToSegment(u, v, n * 0.22, n * 0.24, n * 0.22, n * 0.78);
      const dRight = distToSegment(u, v, n * 0.78, n * 0.24, n * 0.78, n * 0.78);
      // Top binding pins
      const dPin1 = distToSegment(u, v, n * 0.36, n * 0.17, n * 0.36, n * 0.29);
      const dPin2 = distToSegment(u, v, n * 0.64, n * 0.17, n * 0.64, n * 0.29);
      // 183-day progress bar & threshold tick inside frame
      const dBar = distToSegment(u, v, n * 0.31, n * 0.54, n * 0.69, n * 0.54);
      const dTick = distToSegment(u, v, n * 0.54, n * 0.43, n * 0.54, n * 0.65);
      const dFrame = Math.min(dTop, dBot, dLeft, dRight, dPin1, dPin2, dBar, dTick);
      const dot = Math.hypot(u - n * 0.54, v - n * 0.54);
      const color = dot < dotR ? 0xd9a441 : dFrame < stroke ? 0xf5f3ec : 0x2f5746;
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
