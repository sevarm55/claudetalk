"use client";

import { useRef, useEffect, useState, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

interface ParticleAvatarProps {
  amplitude: number;
  isSpeaking: boolean;
  isThinking: boolean;
  emotion?: string;
  action?: string;
}

const EMOTION_COLORS: Record<string, [number, number, number][]> = {
  happy:    [[1.0, 0.85, 0.2],  [1.0, 0.95, 0.5]],   // gold
  excited:  [[1.0, 0.5, 0.1],   [1.0, 0.8, 0.3]],     // orange
  sad:      [[0.2, 0.3, 0.8],   [0.4, 0.5, 1.0]],     // blue
  angry:    [[0.9, 0.15, 0.1],  [1.0, 0.3, 0.2]],     // red
  love:     [[0.9, 0.2, 0.5],   [1.0, 0.5, 0.7]],     // pink
  surprised:[[0.2, 0.9, 0.7],   [0.5, 1.0, 0.9]],     // cyan
  thinking: [[0.5, 0.4, 0.9],   [0.8, 0.7, 1.0]],     // purple
  calm:     [[0.7, 0.7, 0.78],  [1.0, 1.0, 1.0]],     // white/default
};


export default function ParticleAvatar({ amplitude, isSpeaking, isThinking, emotion = "calm", shape = "head", action = "" }: ParticleAvatarProps & { shape?: string }) {
  const pointsRef = useRef<THREE.Points>(null);
  const [basePositions, setBasePositions] = useState<Float32Array | null>(null);
  const currentPositions = useRef<Float32Array | null>(null);
  const velocities = useRef<Float32Array | null>(null);
  const shapes = useRef<Record<string, Float32Array>>({});
  const activeShape = useRef("head");
  const breathPhase = useRef(0);
  const headRotation = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const { camera, gl } = useThree();
  const isDragging = useRef(false);
  const mouseWorld = useRef(new THREE.Vector3());
  const prevMouse = useRef(new THREE.Vector3());
  const mouseForce = useRef(0);
  const isHovering = useRef(false);

  const introTime = useRef(0);
  const [introDone, setIntroDone] = useState(false);
  const actionTime = useRef(0);
  const activeAction = useRef("");

  // Load all shapes
  useEffect(() => {
    Promise.all([
      fetch("/models/pointcloud.json").then(r => r.json()),
      fetch("/models/smiley.json").then(r => r.json()),
      fetch("/models/eyes.json").then(r => r.json()),
      fetch("/models/body.json").then(r => r.json()),
    ]).then(([headData, smileyData, eyesData, bodyData]) => {
      const base = new Float32Array(headData);
      setBasePositions(base);
      shapes.current = {
        head: base,
        smiley: new Float32Array(smileyData),
        eyes: new Float32Array(eyesData),
        body: new Float32Array(bodyData),
      };

      // Start scattered
      const scattered = new Float32Array(base.length);
      for (let i = 0; i < base.length; i += 3) {
        scattered[i] = (Math.random() - 0.5) * 5;
        scattered[i + 1] = (Math.random() - 0.5) * 4;
        scattered[i + 2] = (Math.random() - 0.5) * 3;
      }
      currentPositions.current = scattered;
      velocities.current = new Float32Array(base.length).fill(0);

    });
  }, []);

  // Mouse interaction
  useEffect(() => {
    const canvas = gl.domElement;

    const getMouseWorldPos = (e: MouseEvent | Touch) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const vec = new THREE.Vector3(x, y, 0.5);
      vec.unproject(camera);
      const dir = vec.sub(camera.position).normalize();
      const dist = -camera.position.z / dir.z;
      return camera.position.clone().add(dir.multiplyScalar(dist));
    };

    const onMove = (e: MouseEvent) => {
      const pos = getMouseWorldPos(e);
      mouseForce.current = 1.0;
      isDragging.current = true;
      isHovering.current = true;
      prevMouse.current.copy(mouseWorld.current);
      mouseWorld.current.copy(pos);
    };

    const onLeave = () => {
      isDragging.current = false;
      isHovering.current = false;
      mouseForce.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        const pos = getMouseWorldPos(e.touches[0]);
        mouseForce.current = 1.0;
        isDragging.current = true;
        prevMouse.current.copy(mouseWorld.current);
        mouseWorld.current.copy(pos);
      }
    };

    const onTouchEnd = () => {
      isDragging.current = false;
      mouseForce.current = 0;
    };

    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("touchmove", onTouchMove);
    canvas.addEventListener("touchend", onTouchEnd);

    return () => {
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
    };
  }, [gl, camera]);

  // Per-particle random data
  const particleData = useMemo(() => {
    if (!basePositions) return null;
    const count = basePositions.length / 3;
    const offsets = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      offsets[i * 3] = Math.random() * 6.28;
      offsets[i * 3 + 1] = Math.random() * 6.28;
      offsets[i * 3 + 2] = Math.random() * 6.28;
      sizes[i] = 1.2 + Math.random() * 2.5;
      speeds[i] = 0.5 + Math.random() * 1.5;
    }

    return { offsets, sizes, speeds };
  }, [basePositions]);

  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAmplitude: { value: 0 },
        uColor1: { value: new THREE.Color(0.7, 0.7, 0.78) },
        uColor2: { value: new THREE.Color(1.0, 1.0, 1.0) },
        uOpacity: { value: 0.95 },
        uMouthOpen: { value: 0.0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uMouseActive: { value: 0.0 },
      },
      vertexShader: `
        attribute float size;
        attribute vec3 offset;
        attribute float speed;
        uniform float uTime;
        uniform float uAmplitude;
        uniform float uMouthOpen;
        uniform vec2 uMouse;
        uniform float uMouseActive;
        varying float vAlpha;
        varying float vBrightness;
        varying float vHighlight;

        void main() {
          vec3 pos = position;
          float px = offset.x;
          float py = offset.y;
          float pz = offset.z;
          float spd = speed;

          // Mouth open/close
          float mouthX = smoothstep(0.15, 0.0, abs(pos.x));
          float mouthY = smoothstep(0.08, 0.0, abs(pos.y + 0.05));
          float mouthZ = smoothstep(0.2, 0.35, pos.z);
          float mouthMask = mouthX * mouthY * mouthZ;

          if (mouthMask > 0.1) {
            float isLower = smoothstep(-0.04, -0.08, pos.y);
            float isUpper = smoothstep(-0.04, 0.0, pos.y);
            pos.y -= isLower * mouthMask * uMouthOpen * 0.14;
            pos.y += isUpper * mouthMask * uMouthOpen * 0.04;
            pos.z -= mouthMask * uMouthOpen * 0.01;
          }

          float chinMask = smoothstep(-0.1, -0.18, pos.y) * smoothstep(0.15, 0.0, abs(pos.x)) * smoothstep(0.05, 0.25, pos.z);
          pos.y -= chinMask * uMouthOpen * 0.03;

          // === SAND IN WIND EFFECT ===
          float t = uTime * spd;

          pos.x += sin(t * 0.2 + py * 2.0) * 0.025;
          pos.y += cos(t * 0.15 + px * 1.5) * 0.0125;

          pos.x += sin(t * 0.3 + px * 2.0 + py * 1.5) * 0.02;
          pos.y += sin(t * 0.25 + py * 2.5 + pz * 1.0) * 0.02;
          pos.z += cos(t * 0.2 + pz * 2.0 + px * 1.5) * 0.012;

          pos.x += sin(t * 0.75 + px * 5.0) * 0.01;
          pos.y += cos(t * 0.6 + py * 4.0) * 0.01;
          pos.z += sin(t * 0.65 + pz * 4.5) * 0.006;

          pos.x += sin(t * 2.5 + px * 15.0) * 0.003;
          pos.y += cos(t * 2.25 + py * 12.0) * 0.003;

          float escape = sin(px * 50.0 + py * 30.0);
          if (escape > 0.97) {
            float escapeT = uTime * 0.3 + px * 10.0;
            pos.x += sin(escapeT) * 0.06;
            pos.y += cos(escapeT * 0.7) * 0.04 + uTime * 0.005;
          }

          pos.y += sin(t * 0.08 + px * 3.0 + pz * 2.0) * 0.008;

          // Noise distortion — subtle waves
          float noiseWave = sin(pos.y * 8.0 + uTime * 1.5) * cos(pos.x * 6.0 + uTime * 1.2);
          pos.x += noiseWave * 0.003;
          pos.z += noiseWave * 0.002;

          // Speaking energy
          if (uAmplitude > 0.01) {
            float dist = length(pos);
            float wave = sin(uTime * 12.0 - dist * 5.0) * uAmplitude * 0.018;
            pos += normalize(pos + vec3(0.001)) * wave;
            pos.x += sin(uTime * 5.0 + px * 10.0) * uAmplitude * 0.008;
            pos.y += cos(uTime * 4.0 + py * 8.0) * uAmplitude * 0.008;
          }

          // === RAYCASTING — mouse hover reaction ===
          vHighlight = 0.0;
          if (uMouseActive > 0.1) {
            float mouseDist = length(pos.xy - uMouse);

            if (mouseDist < 0.15) {
              float strength = (1.0 - mouseDist / 0.15) * uMouseActive;

              // Particles glow and push outward near cursor
              pos.z += strength * 0.03;
              pos.x += (pos.x - uMouse.x) * strength * 0.08;
              pos.y += (pos.y - uMouse.y) * strength * 0.08;

              // Size boost near cursor
              vHighlight = strength;
            }
          }

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float sizeBoost = 1.0 + vHighlight * 0.5;
          gl_PointSize = size * (5.0 / -mvPosition.z) * sizeBoost;
          gl_PointSize = max(gl_PointSize, 1.5);

          vAlpha = 0.3 + 0.7 * smoothstep(-8.0, 0.5, mvPosition.z);
          vAlpha *= 0.8 + 0.2 * sin(uTime * 1.5 + px * 4.0 + py * 3.0);
          vAlpha += vHighlight * 0.3;
          vBrightness = 0.6 + 0.4 * sin(px * 5.0 + py * 3.0 + uTime * 0.5);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        uniform float uOpacity;
        varying float vAlpha;
        varying float vBrightness;
        varying float vHighlight;

        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.45) discard;

          float glow = smoothstep(0.5, 0.0, dist);
          float core = smoothstep(0.2, 0.0, dist) * 0.5;

          vec3 color = mix(uColor1, uColor2, vBrightness);
          color += vec3(0.3, 0.2, 0.5) * vHighlight;
          float alpha = (glow + core) * vAlpha * uOpacity;
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, []);

  useFrame((_, delta) => {
    if (!pointsRef.current || !basePositions || !currentPositions.current || !velocities.current) return;
    const dt = Math.min(delta, 0.05);
    const count = basePositions.length / 3;
    const cur = currentPositions.current;
    const vel = velocities.current;
    const base = basePositions;

    // === INTRO: spin then assemble ===
    introTime.current += dt;
    const iTime = introTime.current;

    if (pointsRef.current) {
      if (iTime < 2.0) {
        // Spin
        pointsRef.current.rotation.y = iTime * 1.5;
      } else if (iTime < 5.0) {
        // Smoothly decelerate to 0
        pointsRef.current.rotation.y *= 0.95;
      } else if (!introDone) {
        pointsRef.current.rotation.y = 0;
        setIntroDone(true);
      }
    }

    // Intro spring — starts weak, gets strong
    const introSpring = iTime < 1.0 ? 0 : Math.min((iTime - 1.0) / 2.5, 1.0);

    // === MOUSE EXPLOSION ===
    if (isDragging.current && mouseForce.current > 0) {
      const mx = mouseWorld.current.x;
      const my = mouseWorld.current.y;
      const RADIUS = 0.15;
      const FORCE = 0.2;

      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const dx = cur[idx] - mx;
        const dy = cur[idx + 1] - my;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < RADIUS && dist > 0.001) {
          const strength = (1 - dist / RADIUS) * FORCE;
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = (Math.random() - 0.5) * 0.5;

          vel[idx] += nx * strength;
          vel[idx + 1] += ny * strength;
          vel[idx + 2] += nz * strength;
        }
      }
    }

    mouseForce.current *= 0.9;

    // === SHAPE MORPH ===
    activeShape.current = shape || "head";
    const targetShape = shapes.current[activeShape.current] || base;

    // === PHYSICS: spring back + damping ===
    const SPRING = 25.0;
    const DAMPING = 0.75;

    for (let i = 0; i < count; i++) {
      const idx = i * 3;

      const sp = introDone ? SPRING : SPRING * introSpring;
      vel[idx] += (targetShape[idx] - cur[idx]) * sp * dt;
      vel[idx + 1] += (targetShape[idx + 1] - cur[idx + 1]) * sp * dt;
      vel[idx + 2] += (targetShape[idx + 2] - cur[idx + 2]) * sp * dt;

      vel[idx] *= DAMPING;
      vel[idx + 1] *= DAMPING;
      vel[idx + 2] *= DAMPING;

      cur[idx] += vel[idx] * dt;
      cur[idx + 1] += vel[idx + 1] * dt;
      cur[idx + 2] += vel[idx + 2] * dt;
    }

    // Update geometry
    const posAttr = pointsRef.current.geometry.getAttribute("position") as THREE.BufferAttribute;
    posAttr.array.set(cur);
    posAttr.needsUpdate = true;

    // === CAMERA ZOOM for body ===
    const isBody = activeShape.current === "body";
    const targetZ = isBody ? 12.0 : 2.2;
    const targetY = isBody ? -1.5 : 0.1;
    camera.position.z += (targetZ - camera.position.z) * 0.03;
    camera.position.y += (targetY - camera.position.y) * 0.03;
    if (isBody) {
      camera.lookAt(0, -1.5, 0);
    }

    // === SHADER UNIFORMS ===
    const mat = pointsRef.current.material as THREE.ShaderMaterial;
    mat.uniforms.uTime.value += dt;
    mat.uniforms.uAmplitude.value += (amplitude - mat.uniforms.uAmplitude.value) * 0.15;

    const targetMouth = isSpeaking ? Math.min(amplitude * 3.5, 1.0) : 0;
    mat.uniforms.uMouthOpen.value += (targetMouth - mat.uniforms.uMouthOpen.value) * 0.2;

    // Mouse hover position for raycasting
    mat.uniforms.uMouse.value.set(mouseWorld.current.x, mouseWorld.current.y);
    const targetActive = isHovering.current ? 1.0 : 0.0;
    mat.uniforms.uMouseActive.value += (targetActive - mat.uniforms.uMouseActive.value) * 0.1;

    // Breathing
    breathPhase.current += dt * 1.0;
    pointsRef.current.position.y = Math.sin(breathPhase.current) * 0.008;

    // === ACTION ANIMATIONS ===
    if (!action) {
      activeAction.current = "";
    } else if (action !== activeAction.current) {
      activeAction.current = action;
      actionTime.current = 0;
    }
    const act = activeAction.current ? activeAction.current.split("_")[0] : "";
    if (act) {
      actionTime.current += dt;
      const at = actionTime.current;

      if (act === "nod") {
        // Кивок — голова качается вверх-вниз 3 раза за 2 сек
        if (at < 2.0) {
          pointsRef.current.rotation.x = Math.sin(at * Math.PI * 3) * 0.15;
        } else {
          pointsRef.current.rotation.x *= 0.9;
          if (Math.abs(pointsRef.current.rotation.x) < 0.001) activeAction.current = "";
        }
      } else if (act === "shake") {
        // Нет — голова качается влево-вправо
        if (at < 2.0) {
          pointsRef.current.rotation.z = Math.sin(at * Math.PI * 3.5) * 0.12;
        } else {
          pointsRef.current.rotation.z *= 0.9;
          if (Math.abs(pointsRef.current.rotation.z) < 0.001) activeAction.current = "";
        }
      } else if (act === "spin") {
        // Покрутись — полный оборот
        if (at < 2.5) {
          pointsRef.current.rotation.y = at * Math.PI * 2 / 2.5;
        } else {
          pointsRef.current.rotation.y *= 0.85;
          if (Math.abs(pointsRef.current.rotation.y) < 0.01) {
            pointsRef.current.rotation.y = 0;
            activeAction.current = "";
          }
        }
      } else if (act === "dance") {
        // Танец — комбинация движений
        if (at < 4.0) {
          pointsRef.current.rotation.z = Math.sin(at * 6) * 0.1;
          pointsRef.current.rotation.x = Math.sin(at * 4) * 0.08;
          pointsRef.current.position.y = Math.sin(at * 8) * 0.03 + Math.sin(at) * 0.008;
          pointsRef.current.position.x = Math.sin(at * 3) * 0.02;
        } else {
          pointsRef.current.rotation.z *= 0.9;
          pointsRef.current.rotation.x *= 0.9;
          pointsRef.current.position.x *= 0.9;
          if (Math.abs(pointsRef.current.rotation.z) < 0.001) activeAction.current = "";
        }
      } else if (act === "jump") {
        // Прыжок
        if (at < 0.3) {
          pointsRef.current.position.y = -at * 0.1;
        } else if (at < 1.0) {
          pointsRef.current.position.y = Math.sin((at - 0.3) * Math.PI / 0.7) * 0.15;
        } else {
          pointsRef.current.position.y *= 0.85;
          if (Math.abs(pointsRef.current.position.y) < 0.001) activeAction.current = "";
        }
      }
    }

    // Head sway
    if (Math.random() < 0.005) {
      headRotation.current.tx = (Math.random() - 0.5) * 0.05;
      headRotation.current.ty = (Math.random() - 0.5) * 0.04;
    }
    if (isSpeaking) {
      headRotation.current.tx = Math.sin(Date.now() * 0.002) * 0.025;
      headRotation.current.ty = Math.sin(Date.now() * 0.0015) * 0.02;
    }
    headRotation.current.x += (headRotation.current.tx - headRotation.current.x) * 0.02;
    headRotation.current.y += (headRotation.current.ty - headRotation.current.y) * 0.02;
    pointsRef.current.rotation.x = headRotation.current.x;
    pointsRef.current.rotation.z = headRotation.current.y;

    // Colors — emotion-based
    const colors = EMOTION_COLORS[emotion] || EMOTION_COLORS.calm;
    const targetC1 = new THREE.Color(colors[0][0], colors[0][1], colors[0][2]);
    const targetC2 = new THREE.Color(colors[1][0], colors[1][1], colors[1][2]);

    if (isThinking) {
      const tc = EMOTION_COLORS.thinking;
      mat.uniforms.uColor1.value.lerp(new THREE.Color(tc[0][0], tc[0][1], tc[0][2]), 0.04);
      mat.uniforms.uColor2.value.lerp(new THREE.Color(tc[1][0], tc[1][1], tc[1][2]), 0.04);
      mat.uniforms.uOpacity.value += (1.0 - mat.uniforms.uOpacity.value) * 0.04;
    } else {
      mat.uniforms.uColor1.value.lerp(targetC1, 0.05);
      mat.uniforms.uColor2.value.lerp(targetC2, 0.05);
      mat.uniforms.uOpacity.value += (0.95 - mat.uniforms.uOpacity.value) * 0.03;
    }
  });

  if (!basePositions || !particleData || !currentPositions.current) return null;

  return (
    <points ref={pointsRef} scale={1.0} position={[0, 0, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[currentPositions.current, 3]} />
        <bufferAttribute attach="attributes-size" args={[particleData.sizes, 1]} />
        <bufferAttribute attach="attributes-offset" args={[particleData.offsets, 3]} />
        <bufferAttribute attach="attributes-speed" args={[particleData.speeds, 1]} />
      </bufferGeometry>
      <primitive object={shaderMaterial} attach="material" />
    </points>
  );
}
