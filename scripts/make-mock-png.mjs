// Generates simple fictional cartoon PNGs for the local mock asset folder (no dependencies).
import fs from 'node:fs';
import zlib from 'node:zlib';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, pixel) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = pixel(x, y);
      const i = y * (w * 4 + 1) + 1 + x * 4;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const inCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

// Fictional face: teal background, round face, two eyes, smile
const face = png(160, 160, (x, y) => {
  if (inCircle(x, y, 58, 72, 9) || inCircle(x, y, 102, 72, 9)) return [24, 27, 32, 255];
  const smile = inCircle(x, y, 80, 92, 30) && !inCircle(x, y, 80, 84, 28) && y > 100;
  if (smile) return [24, 27, 32, 255];
  if (inCircle(x, y, 80, 30, 46) && y < 44) return [76, 29, 149, 255];
  if (inCircle(x, y, 80, 82, 56)) return [242, 194, 155, 255];
  return [31, 122, 134, 255];
});
fs.writeFileSync(process.argv[2], face);

// Meme card placeholder: diagonal carnival stripes
const meme = png(240, 135, (x, y) => (Math.floor((x + y) / 18) % 2 ? [240, 93, 94, 255] : [255, 248, 231, 255]));
fs.writeFileSync(process.argv[3], meme);
