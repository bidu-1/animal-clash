import { createCanvas } from 'canvas';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

function generateIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#1a1a2e';
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * 0.18);
  ctx.fill();

  // Paw emoji centred
  const fontSize = Math.round(size * 0.55);
  ctx.font = `${fontSize}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🐾', size / 2, size / 2);

  return canvas.toBuffer('image/png');
}

const outDir = resolve(__dirname, '../public/icons');

writeFileSync(resolve(outDir, 'pwa-192.png'), generateIcon(192));
console.log('✔ pwa-192.png');

writeFileSync(resolve(outDir, 'pwa-512.png'), generateIcon(512));
console.log('✔ pwa-512.png');
