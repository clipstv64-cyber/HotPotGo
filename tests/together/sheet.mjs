// puts the screenshots of a two-game test on one sheet: node sheet.mjs <outDir> (H/*.png then C/*.png, by time)
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const require = createRequire(path.join(process.argv[3], 'x.js')); const sharp = require('sharp');
const out = process.argv[2], W = 520, tiles = [];
for (const d of ['H', 'C']) for (const f of fs.readdirSync(path.join(out, d)).filter((n) => n.endsWith('.png')).sort()){
  const label = Buffer.from(`<svg width="${W}" height="22"><rect width="100%" height="100%" fill="#222"/><text x="6" y="16" font-family="Arial" font-size="14" fill="#fff">${d}: ${f.replace('.png', '').replace(/&/g, '+')}</text></svg>`);
  const img = await sharp(path.join(out, d, f)).resize({ width: W }).png().toBuffer(), m = await sharp(img).metadata();
  tiles.push({ img, label, h: m.height });
}
const H = (tiles[0] ? tiles[0].h : 0) + 22, cols = 3, rows = Math.ceil(tiles.length / cols), comp = [];
tiles.forEach((t, i) => { const x = (i % cols) * W, y = Math.floor(i / cols) * H; comp.push({ input: t.label, left: x, top: y }, { input: t.img, left: x, top: y + 22 }); });
await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: '#222' } }).composite(comp).png().toFile(path.join(out, 'sheet.png'));
console.log(tiles.length + ' frames -> ' + path.join(out, 'sheet.png'));
