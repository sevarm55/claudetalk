/**
 * Generate point cloud for "ClaudeTalk" text using canvas 2D.
 * Samples bright pixels from rendered text as 3D points.
 */

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const WIDTH = 800;
const HEIGHT = 200;

const canvas = createCanvas(WIDTH, HEIGHT);
const ctx = canvas.getContext('2d');

// Draw text
ctx.fillStyle = 'black';
ctx.fillRect(0, 0, WIDTH, HEIGHT);
ctx.fillStyle = 'white';
ctx.font = 'bold 120px Arial';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText('ClaudeTalk', WIDTH / 2, HEIGHT / 2);

// Sample points from white pixels
const imageData = ctx.getImageData(0, 0, WIDTH, HEIGHT);
const points = [];

for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    const idx = (y * WIDTH + x) * 4;
    const brightness = imageData.data[idx];
    if (brightness > 128 && Math.random() < 0.5) {
      // Map to 3D coords centered at origin
      const px = (x / WIDTH - 0.5) * 3.5;
      const py = -(y / HEIGHT - 0.5) * 1.2;
      const pz = (Math.random() - 0.5) * 0.08;
      points.push(
        Math.round(px * 10000) / 10000,
        Math.round(py * 10000) / 10000,
        Math.round(pz * 10000) / 10000
      );
    }
  }
}

const numPoints = points.length / 3;
console.log(`Text points: ${numPoints}`);

const outputPath = path.join(__dirname, '..', 'public', 'models', 'textpoints.json');
fs.writeFileSync(outputPath, JSON.stringify(points));
console.log(`✅ Exported: ${outputPath}`);
