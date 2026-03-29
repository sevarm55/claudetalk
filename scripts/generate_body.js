/**
 * Generate full human body point cloud.
 * Head stays in same position as head-only model, body extends downward.
 */
const fs = require('fs');
const path = require('path');

const headData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'models', 'pointcloud.json')));
const POINT_COUNT = headData.length / 3;
console.log(`Target: ${POINT_COUNT} points`);

function sdSphere(px,py,pz,cx,cy,cz,r) {
  const dx=px-cx,dy=py-cy,dz=pz-cz;
  return Math.sqrt(dx*dx+dy*dy+dz*dz)-r;
}
function sdEllipsoid(px,py,pz,cx,cy,cz,rx,ry,rz) {
  const dx=(px-cx)/rx,dy=(py-cy)/ry,dz=(pz-cz)/rz;
  return (Math.sqrt(dx*dx+dy*dy+dz*dz)-1.0)*Math.min(rx,ry,rz);
}
function sdCylinder(px,py,pz,cx,cy,cz,r,h) {
  const dx=px-cx,dz=pz-cz;
  const dh=Math.abs(py-cy)-h;
  const dr=Math.sqrt(dx*dx+dz*dz)-r;
  return Math.max(dr,dh);
}
function smoothUnion(d1,d2,k) {
  const h=Math.max(k-Math.abs(d1-d2),0)/k;
  return Math.min(d1,d2)-h*h*h*k/6;
}

function bodySDF(x, y, z) {
  // === HEAD (same as generate_human_points.js) ===
  let d = sdEllipsoid(x,y,z, 0,0.35,0, 0.42,0.5,0.45);
  const facePlane = sdEllipsoid(x,y,z, 0,0.2,0.15, 0.38,0.45,0.35);
  d = smoothUnion(d, facePlane, 0.15);
  const jaw = sdEllipsoid(x,y,z, 0,-0.05,0.05, 0.3,0.18,0.3);
  d = smoothUnion(d, jaw, 0.2);
  const chin = sdSphere(x,y,z, 0,-0.15,0.18, 0.1);
  d = smoothUnion(d, chin, 0.12);
  const cheekL = sdEllipsoid(x,y,z, -0.28,0.1,0.2, 0.12,0.08,0.1);
  const cheekR = sdEllipsoid(x,y,z, 0.28,0.1,0.2, 0.12,0.08,0.1);
  d = smoothUnion(d, cheekL, 0.15);
  d = smoothUnion(d, cheekR, 0.15);
  const browL = sdEllipsoid(x,y,z, -0.18,0.35,0.32, 0.14,0.04,0.06);
  const browR = sdEllipsoid(x,y,z, 0.18,0.35,0.32, 0.14,0.04,0.06);
  d = smoothUnion(d, browL, 0.08);
  d = smoothUnion(d, browR, 0.08);
  const noseBridge = sdEllipsoid(x,y,z, 0,0.2,0.38, 0.04,0.12,0.06);
  d = smoothUnion(d, noseBridge, 0.06);
  const noseTip = sdSphere(x,y,z, 0,0.08,0.44, 0.05);
  d = smoothUnion(d, noseTip, 0.05);
  const earL = sdEllipsoid(x,y,z, -0.47,0.2,0, 0.06,0.1,0.04);
  const earR = sdEllipsoid(x,y,z, 0.47,0.2,0, 0.06,0.1,0.04);
  d = smoothUnion(d, earL, 0.05);
  d = smoothUnion(d, earR, 0.05);
  const backHead = sdEllipsoid(x,y,z, 0,0.3,-0.15, 0.4,0.45,0.42);
  d = smoothUnion(d, backHead, 0.1);

  // === NECK ===
  const neck = sdCylinder(x,y,z, 0,-0.35,-0.03, 0.14,0.35);
  d = smoothUnion(d, neck, 0.15);

  // === SHOULDERS ===
  const shoulderL = sdEllipsoid(x,y,z, -0.45,-0.7,0, 0.3,0.12,0.2);
  const shoulderR = sdEllipsoid(x,y,z, 0.45,-0.7,0, 0.3,0.12,0.2);
  d = smoothUnion(d, shoulderL, 0.15);
  d = smoothUnion(d, shoulderR, 0.15);

  // === TORSO ===
  const chest = sdEllipsoid(x,y,z, 0,-1.0,0, 0.45,0.35,0.25);
  d = smoothUnion(d, chest, 0.15);
  const belly = sdEllipsoid(x,y,z, 0,-1.5,0.02, 0.38,0.3,0.22);
  d = smoothUnion(d, belly, 0.15);
  const waist = sdEllipsoid(x,y,z, 0,-1.8,0, 0.32,0.2,0.2);
  d = smoothUnion(d, waist, 0.12);

  // === ARMS ===
  // Upper arms
  const armL = sdCylinder(x,y,z, -0.6,-1.1,0, 0.1,0.35);
  const armR = sdCylinder(x,y,z, 0.6,-1.1,0, 0.1,0.35);
  d = smoothUnion(d, armL, 0.1);
  d = smoothUnion(d, armR, 0.1);
  // Forearms (slightly angled inward)
  const forearmL = sdCylinder(x,y,z, -0.55,-1.7,0.05, 0.08,0.3);
  const forearmR = sdCylinder(x,y,z, 0.55,-1.7,0.05, 0.08,0.3);
  d = smoothUnion(d, forearmL, 0.08);
  d = smoothUnion(d, forearmR, 0.08);
  // Hands
  const handL = sdEllipsoid(x,y,z, -0.52,-2.1,0.06, 0.07,0.1,0.04);
  const handR = sdEllipsoid(x,y,z, 0.52,-2.1,0.06, 0.07,0.1,0.04);
  d = smoothUnion(d, handL, 0.06);
  d = smoothUnion(d, handR, 0.06);

  // === LEGS ===
  const hipL = sdEllipsoid(x,y,z, -0.2,-2.05,0, 0.18,0.15,0.18);
  const hipR = sdEllipsoid(x,y,z, 0.2,-2.05,0, 0.18,0.15,0.18);
  d = smoothUnion(d, hipL, 0.12);
  d = smoothUnion(d, hipR, 0.12);
  // Thighs
  const thighL = sdCylinder(x,y,z, -0.22,-2.6,0, 0.13,0.4);
  const thighR = sdCylinder(x,y,z, 0.22,-2.6,0, 0.13,0.4);
  d = smoothUnion(d, thighL, 0.1);
  d = smoothUnion(d, thighR, 0.1);
  // Knees
  const kneeL = sdSphere(x,y,z, -0.22,-3.0,0.05, 0.12);
  const kneeR = sdSphere(x,y,z, 0.22,-3.0,0.05, 0.12);
  d = smoothUnion(d, kneeL, 0.08);
  d = smoothUnion(d, kneeR, 0.08);
  // Calves
  const calfL = sdCylinder(x,y,z, -0.22,-3.5,0, 0.1,0.35);
  const calfR = sdCylinder(x,y,z, 0.22,-3.5,0, 0.1,0.35);
  d = smoothUnion(d, calfL, 0.08);
  d = smoothUnion(d, calfR, 0.08);
  // Feet
  const footL = sdEllipsoid(x,y,z, -0.22,-3.9,0.08, 0.1,0.06,0.18);
  const footR = sdEllipsoid(x,y,z, 0.22,-3.9,0.08, 0.1,0.06,0.18);
  d = smoothUnion(d, footL, 0.06);
  d = smoothUnion(d, footR, 0.06);

  return d;
}

// Sample points
console.log('Generating full body...');
const points = [];
const BOUNDS = { minX:-1.0, maxX:1.0, minY:-4.1, maxY:1.0, minZ:-0.7, maxZ:0.7 };
const SHELL = 0.025;
const INTERIOR_CHANCE = 0.03;
let attempts = 0;
const maxAttempts = POINT_COUNT * 60;

while (points.length < POINT_COUNT * 3 && attempts < maxAttempts) {
  attempts++;
  const x = BOUNDS.minX + Math.random() * (BOUNDS.maxX - BOUNDS.minX);
  const y = BOUNDS.minY + Math.random() * (BOUNDS.maxY - BOUNDS.minY);
  const z = BOUNDS.minZ + Math.random() * (BOUNDS.maxZ - BOUNDS.minZ);

  const d = bodySDF(x, y, z);

  if (Math.abs(d) < SHELL) {
    points.push(
      Math.round(x * 10000) / 10000,
      Math.round(y * 10000) / 10000,
      Math.round(z * 10000) / 10000
    );
  } else if (d < 0 && Math.random() < INTERIOR_CHANCE) {
    points.push(
      Math.round(x * 10000) / 10000,
      Math.round(y * 10000) / 10000,
      Math.round(z * 10000) / 10000
    );
  }
}

// Pad if needed
while (points.length < POINT_COUNT * 3) {
  const idx = Math.floor(Math.random() * (points.length / 3)) * 3;
  points.push(
    points[idx] + (Math.random()-0.5)*0.005,
    points[idx+1] + (Math.random()-0.5)*0.005,
    points[idx+2] + (Math.random()-0.5)*0.005
  );
}
points.length = POINT_COUNT * 3;

const outPath = path.join(__dirname, '..', 'public', 'models', 'body.json');
fs.writeFileSync(outPath, JSON.stringify(points));
console.log(`✅ Body: ${points.length/3} points, ${(fs.statSync(outPath).size/1024).toFixed(0)} KB`);
