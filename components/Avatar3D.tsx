"use client";

import { useRef, useEffect, useMemo } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";
import { LipSyncController, VISEME_NAMES } from "@/lib/lip-sync";

interface Avatar3DProps {
  amplitude: number;
  isSpeaking: boolean;
  isThinking: boolean;
}

export default function Avatar3D({ amplitude, isSpeaking, isThinking }: Avatar3DProps) {
  const gltf = useLoader(GLTFLoader, "/models/avatar.glb");
  const meshRef = useRef<THREE.SkinnedMesh | null>(null);
  const lipSync = useMemo(() => new LipSyncController(), []);
  const blinkTimer = useRef(0);
  const headRotation = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  // Find the head mesh with morph targets
  useEffect(() => {
    gltf.scene.traverse((child) => {
      if (
        child instanceof THREE.SkinnedMesh &&
        child.morphTargetDictionary &&
        child.morphTargetInfluences
      ) {
        // Find the mesh with viseme morph targets
        if ("viseme_sil" in child.morphTargetDictionary) {
          meshRef.current = child;
        }
      }
    });
  }, [gltf]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh?.morphTargetDictionary || !mesh.morphTargetInfluences) return;

    // Lip sync
    if (isSpeaking) {
      const influences = lipSync.update(amplitude, delta);
      VISEME_NAMES.forEach((name) => {
        const idx = mesh.morphTargetDictionary![name];
        if (idx !== undefined) {
          mesh.morphTargetInfluences![idx] = influences.get(name) || 0;
        }
      });
    } else {
      lipSync.reset();
      VISEME_NAMES.forEach((name) => {
        const idx = mesh.morphTargetDictionary![name];
        if (idx !== undefined) {
          mesh.morphTargetInfluences![idx] *= 0.9; // smooth fade out
        }
      });
    }

    // Blinking
    blinkTimer.current += delta;
    const blinkIdx = mesh.morphTargetDictionary["eyesClosed"] ??
      mesh.morphTargetDictionary["eyeBlink_L"];
    const blinkIdxR = mesh.morphTargetDictionary["eyeBlink_R"];

    if (blinkIdx !== undefined) {
      const blinkCycle = blinkTimer.current % 4; // blink every ~4 seconds
      let blinkValue = 0;
      if (blinkCycle > 3.8 && blinkCycle < 4.0) {
        blinkValue = Math.sin((blinkCycle - 3.8) * Math.PI / 0.2);
      }
      mesh.morphTargetInfluences![blinkIdx] = blinkValue;
      if (blinkIdxR !== undefined) {
        mesh.morphTargetInfluences![blinkIdxR] = blinkValue;
      }
    }

    // Subtle head movement
    const head = headRotation.current;
    if (Math.random() < 0.005) {
      head.targetX = (Math.random() - 0.5) * 0.06;
      head.targetY = (Math.random() - 0.5) * 0.04;
    }
    head.x += (head.targetX - head.x) * 0.02;
    head.y += (head.targetY - head.y) * 0.02;

    // Apply to scene
    const scene = gltf.scene;
    scene.rotation.x = head.x;
    scene.rotation.y = head.y + Math.sin(Date.now() * 0.001) * 0.01;
  });

  return (
    <primitive
      object={gltf.scene}
      scale={1.8}
      position={[0, -1.6, 0]}
    />
  );
}
