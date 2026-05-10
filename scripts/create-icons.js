const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const iconsDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });

function createPNG(size) {
  const navy = [0x1E, 0x3A, 0x5F];
  const white = [0xFF, 0xFF, 0xFF];
  const cornerRadius = Math.round(size * 0.18);

  const pixels = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    pixels[i * 3] = navy[0];
    pixels[i * 3 + 1] = navy[1];
    pixels[i * 3 + 2] = navy[2];
  }

  function setPixel(x, y, rgb) {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const idx = (y * size + x) * 3;
    pixels[idx] = rgb[0];
    pixels[idx + 1] = rgb[1];
    pixels[idx + 2] = rgb[2];
  }

  function isInsideRoundedRect(x, y, w, h, r) {
    if (x >= r && x < w - r) return true;
    if (y >= r && y < h - r) return true;
    let cx, cy;
    if (x < r && y < r) { cx = r; cy = r; }
    else if (x >= w - r && y < r) { cx = w - r; cy = r; }
    else if (x < r && y >= h - r) { cx = r; cy = h - r; }
    else if (x >= w - r && y >= h - r) { cx = w - r; cy = h - r; }
    else return true;
    const dx = x - cx, dy = y - cy;
    return (dx * dx + dy * dy) <= (r * r);
  }

  // Clear corners to a "transparent" cream color to simulate rounded rect
  const cream = [0xF5, 0xF2, 0xED];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isInsideRoundedRect(x, y, size, size, cornerRadius)) {
        setPixel(x, y, cream);
      }
    }
  }

  // Draw "KC" text using simple bitmap font
  // Each letter is defined on a grid, scaled to fit
  const letterK = [
    [1,0,0,0,1],
    [1,0,0,1,0],
    [1,0,1,0,0],
    [1,1,0,0,0],
    [1,0,1,0,0],
    [1,0,0,1,0],
    [1,0,0,0,1],
  ];
  const letterC = [
    [0,1,1,1,0],
    [1,0,0,0,1],
    [1,0,0,0,0],
    [1,0,0,0,0],
    [1,0,0,0,0],
    [1,0,0,0,1],
    [0,1,1,1,0],
  ];

  function drawLetter(grid, startX, startY, cellSize) {
    const rows = grid.length;
    const cols = grid[0].length;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c]) {
          for (let dy = 0; dy < cellSize; dy++) {
            for (let dx = 0; dx < cellSize; dx++) {
              setPixel(startX + c * cellSize + dx, startY + r * cellSize + dy, white);
            }
          }
        }
      }
    }
  }

  const cellSize = Math.round(size * 0.06);
  const letterW = 5 * cellSize;
  const letterH = 7 * cellSize;
  const gap = Math.round(size * 0.04);
  const totalW = letterW * 2 + gap;
  const offsetX = Math.round((size - totalW) / 2);
  const offsetY = Math.round((size - letterH) / 2);

  drawLetter(letterK, offsetX, offsetY, cellSize);
  drawLetter(letterC, offsetX + letterW + gap, offsetY, cellSize);

  // Encode as PNG
  const rawRows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    row[0] = 0; // filter: none
    pixels.copy(row, 1, y * size * 3, (y + 1) * size * 3);
    rawRows.push(row);
  }
  const rawData = Buffer.concat(rawRows);
  const compressed = zlib.deflateSync(rawData, { level: 9 });

  function crc32(buf) {
    const table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c;
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const typeAndData = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typeAndData));
    return Buffer.concat([len, typeAndData, crc]);
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Generate both sizes
[192, 512].forEach(size => {
  const png = createPNG(size);
  const outPath = path.join(iconsDir, `icon-${size}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`✓ icon-${size}.png (${png.length} bytes)`);
});

// Also create sized SVGs as fallback
const svgTemplate = (size) => {
  const rx = Math.round(size * 0.18);
  const fontSize = Math.round(size * 0.41);
  const textY = Math.round(size * 0.58);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rx}" fill="#1E3A5F"/>
  <text x="${size/2}" y="${textY}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fontSize}" fill="white">KC</text>
</svg>`;
};

fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svgTemplate(512));
console.log('✓ icon.svg');

console.log('\nDone! Icons saved to public/icons/');
