"use client";

import { useRef, useEffect } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";

interface AdamAvatarProps {
  amplitude: number;
  isSpeaking: boolean;
  isThinking: boolean;
}

export default function AdamAvatar({ amplitude, isSpeaking, isThinking }: AdamAvatarProps) {
  const gltf = useLoader(GLTFLoader, "/models/adamHead.glb");
  const innerRef = useRef<THREE.Group>(null);

  // References for animated parts
  const jawRef = useRef<THREE.Object3D | null>(null);
  const eyeLNullRef = useRef<THREE.Object3D | null>(null);
  const eyeRNullRef = useRef<THREE.Object3D | null>(null);

  // Animation state
  const blinkTimer = useRef(0);
  const nextBlink = useRef(3 + Math.random() * 2);
  const headTarget = useRef({ x: 0, y: 0 });
  const headCurrent = useRef({ x: 0, y: 0 });
  const breathPhase = useRef(0);
  const initialRotations = useRef<Map<string, THREE.Euler>>(new Map());

  useEffect(() => {
    const scene = gltf.scene;

    scene.traverse((child) => {
      const name = child.name;
      initialRotations.current.set(name, child.rotation.clone());

      if (name.includes("Adam_spine") || name.includes("Object001")) {
        jawRef.current = child;
      }
      if (name.includes("Eye_L_Null")) {
        eyeLNullRef.current = child;
      }
      if (name.includes("Eye_R_Null")) {
        eyeRNullRef.current = child;
      }
    });
  }, [gltf]);

  useFrame((_, delta) => {
    const inner = innerRef.current;
    if (!inner) return;
    const dt = Math.min(delta, 0.05);

    // === BREATHING ===
    breathPhase.current += dt * 1.2;
    inner.position.y = Math.sin(breathPhase.current) * 0.002;

    // === HEAD MOVEMENT (applied to inner group, not overriding base rotation) ===
    if (Math.random() < 0.008) {
      headTarget.current.x = (Math.random() - 0.5) * 0.06;
      headTarget.current.y = (Math.random() - 0.5) * 0.05;
    }
    if (isSpeaking) {
      headTarget.current.x = Math.sin(Date.now() * 0.003) * 0.03;
      headTarget.current.y = Math.sin(Date.now() * 0.002) * 0.025;
    }
    headCurrent.current.x += (headTarget.current.x - headCurrent.current.x) * 0.03;
    headCurrent.current.y += (headTarget.current.y - headCurrent.current.y) * 0.03;
    inner.rotation.x = headCurrent.current.x;
    inner.rotation.y = headCurrent.current.y;

    // === BLINKING ===
    blinkTimer.current += dt;
    let blinkAmount = 0;
    if (blinkTimer.current > nextBlink.current) {
      const blinkProgress = (blinkTimer.current - nextBlink.current) * 8;
      if (blinkProgress < 1) {
        blinkAmount = Math.sin(blinkProgress * Math.PI);
      } else {
        blinkTimer.current = 0;
        nextBlink.current = 2.5 + Math.random() * 3;
      }
    }

    gltf.scene.traverse((child) => {
      if (child.name.includes("EyelidSegment")) {
        const initRot = initialRotations.current.get(child.name);
        if (initRot) {
          const segNum = parseInt(child.name.match(/Segment_(\d+)/)?.[1] || "99");
          if (segNum < 8) {
            child.rotation.x = initRot.x + blinkAmount * 0.3;
          }
        }
      }
    });

    // === EYE LOOK ===
    const lookX = Math.sin(Date.now() * 0.0007) * 0.04;
    const lookY = Math.sin(Date.now() * 0.0005) * 0.03;
    if (eyeLNullRef.current) {
      eyeLNullRef.current.rotation.y = lookX;
      eyeLNullRef.current.rotation.x = lookY;
    }
    if (eyeRNullRef.current) {
      eyeRNullRef.current.rotation.y = lookX;
      eyeRNullRef.current.rotation.x = lookY;
    }

    // === JAW ===
    if (jawRef.current) {
      const initRot = initialRotations.current.get(jawRef.current.name);
      if (initRot) {
        if (isSpeaking && amplitude > 0.01) {
          const jawOpen = Math.min(amplitude * 2, 1);
          const time = Date.now() * 0.012;
          const variation = jawOpen * (0.03 + Math.sin(time) * 0.015);
          jawRef.current.rotation.x = initRot.x + variation;
        } else {
          jawRef.current.rotation.x +=
            (initRot.x - jawRef.current.rotation.x) * 0.1;
        }
      }
    }
  });

  return (
    // Outer group: base rotation to face camera. Inner group: animated head movement.
    <group rotation={[0, -Math.PI / 2, 0]} scale={0.5} position={[0, -0.15, 0]}>
      <group ref={innerRef}>
        <primitive object={gltf.scene} />
      </group>
    </group>
  );
}
