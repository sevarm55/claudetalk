/**
 * Generate a dense human head+bust point cloud using signed distance functions.
 * Outputs JSON array of [x,y,z, x,y,z, ...] for Three.js
 */

const fs = require('fs');
const path = require('path');

const TOTAL_POINTS = 350000;
const points = [];

// === SDF Primitives ===
function sdSphere(px, py, pz, cx, cy, cz, r) {
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  return Math.sqrt(dx*dx + dy*dy + dz*dz) - r;
}

function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const dx = (px - cx) / rx, dy = (py - cy) / ry, dz = (pz - cz) / rz;
  const k = Math.sqrt(dx*dx + dy*dy + dz*dz);
  return k > 0 ? (k - 1.0) * Math.min(rx, ry, rz) : -Math.min(rx, ry, rz);
}

function sdCylinder(px, py, pz, cx, cy, cz, r, h) {
  const dx = px - cx, dz = pz - cz;
  const d2d = Math.sqrt(dx*dx + dz*dz) - r;
  const dy = Math.abs(py - cy) - h/2;
  return Math.max(d2d, dy);
}

function smoothUnion(d1, d2, k) {
  const h = Math.max(k - Math.abs(d1 - d2), 0) / k;
  return Math.min(d1, d2) - h*h*h*k/6;
}

// === Human Head SDF ===
function humanSDF(x, y, z) {
  // Main cranium (slightly tall ellipsoid)
  let d = sdEllipsoid(x, y, z, 0, 0.35, 0, 0.42, 0.5, 0.45);

  // Face front - flatten and push forward
  const facePlane = sdEllipsoid(x, y, z, 0, 0.2, 0.15, 0.38, 0.45, 0.35);
  d = smoothUnion(d, facePlane, 0.15);

  // Jaw
  const jaw = sdEllipsoid(x, y, z, 0, -0.05, 0.05, 0.3, 0.18, 0.3);
  d = smoothUnion(d, jaw, 0.2);

  // Chin
  const chin = sdSphere(x, y, z, 0, -0.15, 0.18, 0.1);
  d = smoothUnion(d, chin, 0.12);

  // Cheekbones
  const cheekL = sdEllipsoid(x, y, z, -0.28, 0.1, 0.2, 0.12, 0.08, 0.1);
  const cheekR = sdEllipsoid(x, y, z, 0.28, 0.1, 0.2, 0.12, 0.08, 0.1);
  d = smoothUnion(d, cheekL, 0.15);
  d = smoothUnion(d, cheekR, 0.15);

  // Brow ridge
  const browL = sdEllipsoid(x, y, z, -0.18, 0.35, 0.32, 0.14, 0.04, 0.06);
  const browR = sdEllipsoid(x, y, z, 0.18, 0.35, 0.32, 0.14, 0.04, 0.06);
  d = smoothUnion(d, browL, 0.08);
  d = smoothUnion(d, browR, 0.08);

  // Nose — subtle ridge, not a blob
  const noseBridge = sdEllipsoid(x, y, z, 0, 0.2, 0.38, 0.04, 0.12, 0.06);
  d = smoothUnion(d, noseBridge, 0.06);
  const noseTip = sdSphere(x, y, z, 0, 0.08, 0.44, 0.05);
  d = smoothUnion(d, noseTip, 0.05);
  const nostrilL = sdSphere(x, y, z, -0.03, 0.05, 0.4, 0.025);
  const nostrilR = sdSphere(x, y, z, 0.03, 0.05, 0.4, 0.025);
  d = smoothUnion(d, nostrilL, 0.03);
  d = smoothUnion(d, nostrilR, 0.03);

  // Lips — subtle
  const upperLip = sdEllipsoid(x, y, z, 0, -0.03, 0.35, 0.1, 0.02, 0.04);
  d = smoothUnion(d, upperLip, 0.04);
  const lowerLip = sdEllipsoid(x, y, z, 0, -0.08, 0.33, 0.09, 0.025, 0.04);
  d = smoothUnion(d, lowerLip, 0.04);

  // Ears
  const earL = sdEllipsoid(x, y, z, -0.47, 0.2, 0, 0.06, 0.1, 0.04);
  const earR = sdEllipsoid(x, y, z, 0.47, 0.2, 0, 0.06, 0.1, 0.04);
  d = smoothUnion(d, earL, 0.05);
  d = smoothUnion(d, earR, 0.05);

  // Back of head
  const backHead = sdEllipsoid(x, y, z, 0, 0.3, -0.15, 0.4, 0.45, 0.42);
  d = smoothUnion(d, backHead, 0.1);

  // Neck
  const neck = sdCylinder(x, y, z, 0, -0.35, -0.03, 0.14, 0.35);
  d = smoothUnion(d, neck, 0.15);

  // Shoulders
  const shoulderL = sdEllipsoid(x, y, z, -0.4, -0.6, -0.05, 0.25, 0.1, 0.18);
  const shoulderR = sdEllipsoid(x, y, z, 0.4, -0.6, -0.05, 0.25, 0.1, 0.18);
  d = smoothUnion(d, shoulderL, 0.15);
  d = smoothUnion(d, shoulderR, 0.15);

  // Upper torso
  const torso = sdEllipsoid(x, y, z, 0, -0.65, -0.05, 0.5, 0.2, 0.22);
  d = smoothUnion(d, torso, 0.12);

  // Collar area
  const collar = sdEllipsoid(x, y, z, 0, -0.45, 0.02, 0.2, 0.08, 0.16);
  d = smoothUnion(d, collar, 0.1);

  return d;
}

// === Sample points on the surface ===
console.log('Generating human head point cloud...');

const BOUNDS = {
  minX: -0.8, maxX: 0.8,
  minY: -0.85, maxY: 0.9,
  minZ: -0.55, maxZ: 0.55
};
const SURFACE_THRESHOLD = 0.018;

let attempts = 0;
const maxAttempts = TOTAL_POINTS * 200;

while (points.length < TOTAL_POINTS && attempts < maxAttempts) {
  attempts++;

  const x = BOUNDS.minX + Math.random() * (BOUNDS.maxX - BOUNDS.minX);
  const y = BOUNDS.minY + Math.random() * (BOUNDS.maxY - BOUNDS.minY);
  const z = BOUNDS.minZ + Math.random() * (BOUNDS.maxZ - BOUNDS.minZ);

  const dist = humanSDF(x, y, z);

  const onSurface = Math.abs(dist) < SURFACE_THRESHOLD;
  const nearSurface = dist < 0 && dist > -0.03 && Math.random() < 0.3;

  if (onSurface || nearSurface) {
    // === CARVE FACIAL FEATURES (remove points to create shadows) ===

    // Eye sockets — dark hollows
    let skip = false;
    for (const side of [-1, 1]) {
      const ex = x - 0.17 * side;
      const ey = y - 0.22;
      const ez = z - 0.32;
      const eyeDist = (ex/0.08)**2 + (ey/0.05)**2 + (ez/0.06)**2;
      if (eyeDist < 1.0) {
        skip = true; // remove points = dark eye socket
      }
    }

    // Mouth line — thin horizontal gap
    const mouthLine = Math.abs(y + 0.05) < 0.008 && Math.abs(x) < 0.08 && z > 0.28;
    if (mouthLine) skip = true;

    // Nostrils — small holes
    for (const side of [-1, 1]) {
      const nx = x - 0.025 * side;
      const ny = y - 0.04;
      const nz = z - 0.4;
      if (nx*nx + ny*ny + nz*nz < 0.008*0.008) skip = true;
    }

    if (!skip) {
      const jitter = 0.003;
      points.push(
        Math.round((x + (Math.random() - 0.5) * jitter) * 10000) / 10000,
        Math.round((y + (Math.random() - 0.5) * jitter) * 10000) / 10000,
        Math.round((z + (Math.random() - 0.5) * jitter) * 10000) / 10000
      );
    }
  }
}

const numPoints = points.length / 3;
console.log(`Generated ${numPoints} points (${attempts} attempts)`);

const outputPath = path.join(__dirname, '..', 'public', 'models', 'pointcloud.json');
fs.writeFileSync(outputPath, JSON.stringify(points));

const fileSize = fs.statSync(outputPath).size;
console.log(`\n✅ Exported: ${outputPath}`);
console.log(`   Points: ${numPoints}`);
console.log(`   Size: ${(fileSize / 1024).toFixed(1)} KB`);
