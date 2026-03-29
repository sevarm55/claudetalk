"use client";

import { useRef, useEffect, useMemo } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";

interface BlenderAvatarProps {
  amplitude: number;
  isSpeaking: boolean;
  isThinking: boolean;
}

export default function BlenderAvatar({ amplitude, isSpeaking, isThinking }: BlenderAvatarProps) {
  const gltf = useLoader(GLTFLoader, "/models/avatar.glb");
  const groupRef = useRef<THREE.Group>(null);

  // Refs for animated parts
  const lowerLipRef = useRef<THREE.Object3D | null>(null);
  const upperLipRef = useRef<THREE.Object3D | null>(null);
  const mouthInnerRef = useRef<THREE.Object3D | null>(null);
  const teethRef = useRef<THREE.Object3D | null>(null);
  const leftBrowRef = useRef<THREE.Object3D | null>(null);
  const rightBrowRef = useRef<THREE.Object3D | null>(null);
  const leftEyelidRef = useRef<THREE.Object3D | null>(null);
  const rightEyelidRef = useRef<THREE.Object3D | null>(null);
  const leftPupilRef = useRef<THREE.Object3D | null>(null);
  const rightPupilRef = useRef<THREE.Object3D | null>(null);
  const leftIrisRef = useRef<THREE.Object3D | null>(null);
  const rightIrisRef = useRef<THREE.Object3D | null>(null);

  // Initial positions
  const initialPositions = useRef<Map<string, THREE.Vector3>>(new Map());

  // Animation state
  const blinkTimer = useRef(0);
  const nextBlink = useRef(3 + Math.random() * 2);
  const headTarget = useRef({ x: 0, y: 0 });
  const headCurrent = useRef({ x: 0, y: 0 });
  const breathPhase = useRef(0);
  const lookTarget = useRef({ x: 0, y: 0 });
  const lookCurrent = useRef({ x: 0, y: 0 });

  useEffect(() => {
    gltf.scene.traverse((child) => {
      const name = child.name;
      initialPositions.current.set(name, child.position.clone());

      if (name === "LowerLip") lowerLipRef.current = child;
      if (name === "UpperLip") upperLipRef.current = child;
      if (name === "MouthInner") mouthInnerRef.current = child;
      if (name === "TeethUpper") teethRef.current = child;
      if (name === "Eyebrow_L") leftBrowRef.current = child;
      if (name === "Eyebrow_R") rightBrowRef.current = child;
      if (name === "UpperEyelid_L") leftEyelidRef.current = child;
      if (name === "UpperEyelid_R") rightEyelidRef.current = child;
      if (name === "Pupil_L") leftPupilRef.current = child;
      if (name === "Pupil_R") rightPupilRef.current = child;
      if (name === "Iris_L") leftIrisRef.current = child;
      if (name === "Iris_R") rightIrisRef.current = child;
    });
  }, [gltf]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = Math.min(delta, 0.05);

    // === BREATHING ===
    breathPhase.current += dt * 1.2;
    group.position.y = Math.sin(breathPhase.current) * 0.003;

    // === HEAD MOVEMENT ===
    if (Math.random() < 0.008) {
      headTarget.current.x = (Math.random() - 0.5) * 0.06;
      headTarget.current.y = (Math.random() - 0.5) * 0.05;
    }
    if (isSpeaking) {
      headTarget.current.x = Math.sin(Date.now() * 0.003) * 0.03;
      headTarget.current.y = Math.sin(Date.now() * 0.002) * 0.02;
    }
    headCurrent.current.x += (headTarget.current.x - headCurrent.current.x) * 0.03;
    headCurrent.current.y += (headTarget.current.y - headCurrent.current.y) * 0.03;
    group.rotation.x = headCurrent.current.x;
    group.rotation.z = headCurrent.current.y;

    // === BLINKING ===
    blinkTimer.current += dt;
    let blinkAmount = 0;
    if (blinkTimer.current > nextBlink.current) {
      const progress = (blinkTimer.current - nextBlink.current) * 8;
      if (progress < 1) {
        blinkAmount = Math.sin(progress * Math.PI);
      } else {
        blinkTimer.current = 0;
        nextBlink.current = 2.5 + Math.random() * 3;
      }
    }

    if (leftEyelidRef.current && rightEyelidRef.current) {
      const initL = initialPositions.current.get("UpperEyelid_L");
      const initR = initialPositions.current.get("UpperEyelid_R");
      if (initL && initR) {
        leftEyelidRef.current.position.z = initL.z - blinkAmount * 0.06;
        rightEyelidRef.current.position.z = initR.z - blinkAmount * 0.06;
      }
    }

    // === EYE LOOK ===
    if (Math.random() < 0.01) {
      lookTarget.current.x = (Math.random() - 0.5) * 0.025;
      lookTarget.current.y = (Math.random() - 0.5) * 0.015;
    }
    lookCurrent.current.x += (lookTarget.current.x - lookCurrent.current.x) * 0.06;
    lookCurrent.current.y += (lookTarget.current.y - lookCurrent.current.y) * 0.06;

    [leftPupilRef, rightPupilRef, leftIrisRef, rightIrisRef].forEach((ref) => {
      if (ref.current) {
        const init = initialPositions.current.get(ref.current.name);
        if (init) {
          ref.current.position.x = init.x + lookCurrent.current.x;
          ref.current.position.z = init.z + lookCurrent.current.y;
        }
      }
    });

    // === LIP SYNC ===
    if (lowerLipRef.current && upperLipRef.current) {
      const initLower = initialPositions.current.get("LowerLip");
      const initUpper = initialPositions.current.get("UpperLip");
      if (initLower && initUpper) {
        if (isSpeaking && amplitude > 0.01) {
          const open = Math.min(amplitude * 2.5, 1);
          const time = Date.now() * 0.012;
          const jawMove = open * (0.03 + Math.sin(time) * 0.012);

          lowerLipRef.current.position.z = initLower.z - jawMove;
          upperLipRef.current.position.z = initUpper.z + jawMove * 0.2;

          if (mouthInnerRef.current) {
            mouthInnerRef.current.visible = open > 0.15;
            mouthInnerRef.current.scale.y = 1 + open * 2;
          }
          if (teethRef.current) {
            teethRef.current.visible = open > 0.2;
          }
        } else {
          lowerLipRef.current.position.z += (initLower.z - lowerLipRef.current.position.z) * 0.1;
          upperLipRef.current.position.z += (initUpper.z - upperLipRef.current.position.z) * 0.1;
          if (mouthInnerRef.current) mouthInnerRef.current.visible = false;
          if (teethRef.current) teethRef.current.visible = false;
        }
      }
    }

    // === EYEBROWS ===
    if (leftBrowRef.current && rightBrowRef.current) {
      const initL = initialPositions.current.get("Eyebrow_L");
      const initR = initialPositions.current.get("Eyebrow_R");
      if (initL && initR) {
        let lift = 0;
        if (isThinking) {
          lift = 0.015 + Math.sin(Date.now() * 0.003) * 0.003;
        } else if (isSpeaking) {
          lift = Math.sin(Date.now() * 0.004) * 0.005;
        }
        leftBrowRef.current.position.z = initL.z + lift;
        rightBrowRef.current.position.z = initR.z + lift;
      }
    }
  });

  return (
    <group rotation={[Math.PI / 2, 0, 0]} scale={1.8} position={[0, -0.6, 0]}>
      <group ref={groupRef}>
        <primitive object={gltf.scene} />
      </group>
    </group>
  );
}
