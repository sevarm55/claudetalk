/**
 * Generate point clouds for smiley face and eyes shapes.
 * Must match the same point count as the head (116667).
 */

const fs = require('fs');
const path = require('path');

// Read head point count
const headData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'models', 'pointcloud.json')));
const POINT_COUNT = headData.length / 3;
console.log(`Target point count: ${POINT_COUNT}`);

function sdCircle(x, y, cx, cy, r) {
  const dx = x - cx, dy = y - cy;
  return Math.sqrt(dx*dx + dy*dy) - r;
}

function sdEllipse(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  return Math.sqrt(dx*dx + dy*dy) - 1.0;
}

// ============================================================
// SMILEY FACE
// ============================================================
function smileyShape(x, y) {
  // Outer circle
  const face = sdCircle(x, y, 0, 0, 0.7);

  // Left eye
  const eyeL = sdCircle(x, y, -0.25, 0.2, 0.09);

  // Right eye
  const eyeR = sdCircle(x, y, 0.25, 0.2, 0.09);

  // Smile arc — check if point is near the arc
  const smileAngle = Math.atan2(y + 0.05, x);
  const smileDist = Math.sqrt(x*x + (y+0.05)*(y+0.05));
  const isSmileArc = smileDist > 0.3 && smileDist < 0.42 &&
                     smileAngle < -0.3 && smileAngle > -Math.PI + 0.3;
  const smile = isSmileArc ? -0.01 : 1.0;

  return { face, eyeL, eyeR, smile };
}

function generateSmiley() {
  const points = [];
  const maxAttempts = POINT_COUNT * 50;
  let attempts = 0;

  while (points.length < POINT_COUNT * 3 && attempts < maxAttempts) {
    attempts++;
    const x = (Math.random() - 0.5) * 2.0;
    const y = (Math.random() - 0.5) * 2.0;
    const z = (Math.random() - 0.5) * 0.1;

    const s = smileyShape(x, y);

    // Face outline
    if (Math.abs(s.face) < 0.025) {
      points.push(round(x), round(y), round(z));
      continue;
    }

    // Eyes (filled)
    if (s.eyeL < 0 || s.eyeR < 0) {
      if (Math.random() < 0.4) {
        points.push(round(x), round(y), round(z));
        continue;
      }
    }

    // Smile
    if (s.smile < 0) {
      points.push(round(x), round(y), round(z));
      continue;
    }

    // Fill face interior sparsely
    if (s.face < 0 && s.eyeL > 0.03 && s.eyeR > 0.03 && s.smile > 0 && Math.random() < 0.03) {
      points.push(round(x), round(y), round(z));
    }
  }

  // Pad or trim to exact count
  while (points.length < POINT_COUNT * 3) {
    const idx = Math.floor(Math.random() * (points.length / 3)) * 3;
    points.push(
      points[idx] + (Math.random()-0.5)*0.01,
      points[idx+1] + (Math.random()-0.5)*0.01,
      points[idx+2] + (Math.random()-0.5)*0.01
    );
  }
  points.length = POINT_COUNT * 3;

  return points;
}

// ============================================================
// EYES
// ============================================================
function generateEyes() {
  const points = [];
  const maxAttempts = POINT_COUNT * 50;
  let attempts = 0;

  while (points.length < POINT_COUNT * 3 && attempts < maxAttempts) {
    attempts++;
    const x = (Math.random() - 0.5) * 2.5;
    const y = (Math.random() - 0.5) * 1.2;
    const z = (Math.random() - 0.5) * 0.15;

    for (const side of [-1, 1]) {
      const cx = 0.45 * side;

      // Eye outline (almond shape)
      const ex = (x - cx) / 0.35;
      const ey = y / 0.15;
      const eyeDist = Math.sqrt(ex*ex + ey*ey) - 1.0;

      // Iris
      const irisDist = sdCircle(x, y, cx, 0, 0.1);

      // Pupil
      const pupilDist = sdCircle(x, y, cx, 0, 0.05);

      // Eye outline
      if (Math.abs(eyeDist) < 0.08) {
        points.push(round(x), round(y), round(z));
        break;
      }

      // Iris ring
      if (Math.abs(irisDist) < 0.02) {
        points.push(round(x), round(y), round(z));
        break;
      }

      // Pupil filled
      if (pupilDist < 0 && Math.random() < 0.5) {
        points.push(round(x), round(y), round(z));
        break;
      }

      // Eye interior sparse fill
      if (eyeDist < 0 && irisDist > 0.02 && Math.random() < 0.02) {
        points.push(round(x), round(y), round(z));
        break;
      }

      // Highlight dot
      const hlDist = sdCircle(x, y, cx + 0.03*side, 0.03, 0.015);
      if (hlDist < 0) {
        points.push(round(x), round(y), round(z));
        break;
      }
    }

    // Eyebrow arcs
    for (const side of [-1, 1]) {
      const bx = x - 0.45 * side;
      const by = y - 0.25;
      const browDist = Math.sqrt((bx/0.3)**2 + (by/0.03)**2) - 1.0;
      if (Math.abs(browDist) < 0.1 && by > -0.02) {
        points.push(round(x), round(y), round(z));
      }
    }
  }

  // Pad to exact count
  while (points.length < POINT_COUNT * 3) {
    const idx = Math.floor(Math.random() * (points.length / 3)) * 3;
    points.push(
      points[idx] + (Math.random()-0.5)*0.01,
      points[idx+1] + (Math.random()-0.5)*0.01,
      points[idx+2] + (Math.random()-0.5)*0.01
    );
  }
  points.length = POINT_COUNT * 3;

  return points;
}

function round(n) { return Math.round(n * 10000) / 10000; }

// ============================================================
// REALISTIC HAND — 3D with depth, natural proportions
// ============================================================
function generateHand() {
  const points = [];

  // Build hand using capsule segments for each finger bone
  // A capsule is defined by two endpoints and a radius
  function capsuleDist(px, py, pz, ax, ay, az, bx, by, bz, r) {
    const abx = bx-ax, aby = by-ay, abz = bz-az;
    const apx = px-ax, apy = py-ay, apz = pz-az;
    const t = Math.max(0, Math.min(1, (apx*abx + apy*aby + apz*abz) / (abx*abx + aby*aby + abz*abz)));
    const cx = ax + t*abx - px, cy = ay + t*aby - py, cz = az + t*abz - pz;
    return Math.sqrt(cx*cx + cy*cy + cz*cz) - r;
  }

  // Hand proportions (right hand, palm facing viewer)
  const scale = 0.65;

  // Palm as a thick rounded box
  function palmDist(x, y, z) {
    // Palm center at origin, extends from y=-0.5 to y=0.3
    const px = Math.abs(x) - 0.32 * scale;
    const py = Math.abs(y + 0.1 * scale) - 0.42 * scale;
    const pz = Math.abs(z) - 0.08 * scale;
    return Math.max(px, py, pz);
  }

  // Define finger bones: each finger has 3 segments (metacarpal tip, proximal, middle, distal)
  // Format: { base:[x,y], segments:[[length, angle]], radius }
  const fingers = [
    { // Index
      joints: [[0.18, 0.32, 0], [0.18, 0.62, 0], [0.17, 0.82, 0], [0.16, 0.97, 0]],
      r: 0.052
    },
    { // Middle
      joints: [[0.06, 0.32, 0], [0.06, 0.65, 0], [0.055, 0.88, 0], [0.05, 1.05, 0]],
      r: 0.055
    },
    { // Ring
      joints: [[-0.06, 0.32, 0], [-0.07, 0.6, 0], [-0.075, 0.8, 0], [-0.08, 0.93, 0]],
      r: 0.05
    },
    { // Pinky
      joints: [[-0.18, 0.28, 0], [-0.2, 0.5, 0], [-0.21, 0.64, 0], [-0.22, 0.75, 0]],
      r: 0.042
    },
  ];

  // Thumb — angled outward
  const thumb = {
    joints: [[0.32, -0.05, 0.02], [0.42, 0.12, 0.03], [0.47, 0.28, 0.03], [0.48, 0.4, 0.02]],
    r: 0.058
  };

  // Wrist
  const wrist = {
    joints: [[0.0, -0.52, 0], [0.0, -0.85, 0]],
    r: 0.15
  };

  // Scale all joints
  function scaleJoints(finger) {
    return {
      joints: finger.joints.map(j => [j[0]*scale, j[1]*scale, j[2]*scale]),
      r: finger.r * scale
    };
  }

  const allFingers = [...fingers, thumb].map(scaleJoints);
  const scaledWrist = scaleJoints(wrist);

  function handSDF(x, y, z) {
    let d = palmDist(x, y, z);

    // Fingers
    for (const f of allFingers) {
      for (let i = 0; i < f.joints.length - 1; i++) {
        const a = f.joints[i], b = f.joints[i+1];
        // Taper radius slightly toward tips
        const r = f.r * (1.0 - i * 0.08);
        const cd = capsuleDist(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], r);
        d = Math.min(d, cd);
      }
      // Fingertip — rounded end
      const tip = f.joints[f.joints.length - 1];
      const tipR = f.r * 0.7;
      const tipD = Math.sqrt((x-tip[0])**2 + (y-tip[1])**2 + (z-tip[2])**2) - tipR;
      d = Math.min(d, tipD);
    }

    // Wrist
    for (let i = 0; i < scaledWrist.joints.length - 1; i++) {
      const a = scaledWrist.joints[i], b = scaledWrist.joints[i+1];
      const cd = capsuleDist(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], scaledWrist.r);
      d = Math.min(d, cd);
    }

    return d;
  }

  // Knuckle positions for extra density
  function isKnuckle(x, y, z) {
    for (const f of allFingers) {
      for (let i = 1; i < f.joints.length - 1; i++) {
        const j = f.joints[i];
        const d = Math.sqrt((x-j[0])**2 + (y-j[1])**2 + (z-j[2])**2);
        if (d < f.r * 1.3) return true;
      }
    }
    return false;
  }

  // Sample volume
  const maxAttempts = POINT_COUNT * 40;
  let attempts = 0;

  while (points.length < POINT_COUNT * 3 && attempts < maxAttempts) {
    attempts++;
    const x = (Math.random() - 0.5) * 1.4;
    const y = (Math.random() - 0.5) * 2.5 + 0.1;
    const z = (Math.random() - 0.5) * 0.25;

    const d = handSDF(x, y, z);

    // Surface shell — concentrate points near surface for definition
    if (Math.abs(d) < 0.012) {
      points.push(round(x), round(y), round(z));
      continue;
    }

    // Slightly inside surface
    if (d < 0 && d > -0.025 && Math.random() < 0.3) {
      points.push(round(x), round(y), round(z));
      continue;
    }

    // Interior fill sparse
    if (d < -0.025 && Math.random() < 0.04) {
      points.push(round(x), round(y), round(z));
      continue;
    }

    // Extra density at knuckles
    if (d < 0.02 && d > -0.03 && isKnuckle(x, y, z) && Math.random() < 0.2) {
      points.push(round(x), round(y), round(z));
      continue;
    }

    // Nail outlines on fingertips
    for (const f of allFingers) {
      const tip = f.joints[f.joints.length - 1];
      const prev = f.joints[f.joints.length - 2];
      const nx = x - tip[0], ny = y - tip[1], nz = z - tip[2];
      const nd = Math.sqrt(nx*nx + ny*ny);
      if (nd < f.r * 0.7 && nz > 0.01 && nz < f.r * 0.5 && ny > -f.r * 0.3) {
        // Nail shape — slightly curved rectangle on top of fingertip
        if (Math.abs(Math.sqrt(nx*nx + (nz-0.02)**2) - f.r * 0.4) < 0.008) {
          points.push(round(x), round(y), round(z));
          break;
        }
      }
    }
  }

  while (points.length < POINT_COUNT * 3) {
    const idx = Math.floor(Math.random() * (points.length / 3)) * 3;
    points.push(
      points[idx] + (Math.random()-0.5)*0.005,
      points[idx+1] + (Math.random()-0.5)*0.005,
      points[idx+2] + (Math.random()-0.5)*0.005
    );
  }
  points.length = POINT_COUNT * 3;
  return points;
}

// Generate and save
console.log('Generating smiley...');
const smiley = generateSmiley();
const smileyPath = path.join(__dirname, '..', 'public', 'models', 'smiley.json');
fs.writeFileSync(smileyPath, JSON.stringify(smiley));
console.log(`✅ Smiley: ${smiley.length/3} points, ${(fs.statSync(smileyPath).size/1024).toFixed(0)} KB`);

console.log('Generating eyes...');
const eyes = generateEyes();
const eyesPath = path.join(__dirname, '..', 'public', 'models', 'eyes.json');
fs.writeFileSync(eyesPath, JSON.stringify(eyes));
console.log(`✅ Eyes: ${eyes.length/3} points, ${(fs.statSync(eyesPath).size/1024).toFixed(0)} KB`);

console.log('Generating hand...');
const hand = generateHand();
const handPath = path.join(__dirname, '..', 'public', 'models', 'hand.json');
fs.writeFileSync(handPath, JSON.stringify(hand));
console.log(`✅ Hand: ${hand.length/3} points, ${(fs.statSync(handPath).size/1024).toFixed(0)} KB`);
