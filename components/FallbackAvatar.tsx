"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface FallbackAvatarProps {
  amplitude: number;
  isSpeaking: boolean;
  isThinking: boolean;
}

// Smooth skin-like material
function SkinMaterial({ color = "#e8b4a0" }: { color?: string }) {
  return (
    <meshStandardMaterial
      color={color}
      roughness={0.55}
      metalness={0.02}
      envMapIntensity={0.5}
    />
  );
}

export default function FallbackAvatar({ amplitude, isSpeaking, isThinking }: FallbackAvatarProps) {
  const groupRef = useRef<THREE.Group>(null);
  const mouthTopRef = useRef<THREE.Mesh>(null);
  const mouthBottomRef = useRef<THREE.Mesh>(null);
  const mouthInnerRef = useRef<THREE.Mesh>(null);
  const leftEyeLidRef = useRef<THREE.Mesh>(null);
  const rightEyeLidRef = useRef<THREE.Mesh>(null);
  const leftBrowRef = useRef<THREE.Group>(null);
  const rightBrowRef = useRef<THREE.Group>(null);
  const leftPupilRef = useRef<THREE.Group>(null);
  const rightPupilRef = useRef<THREE.Group>(null);

  const blinkTimer = useRef(0);
  const nextBlink = useRef(3 + Math.random() * 2);
  const lookTarget = useRef({ x: 0, y: 0 });
  const lookCurrent = useRef({ x: 0, y: 0 });
  const headTarget = useRef({ x: 0, y: 0 });
  const headCurrent = useRef({ x: 0, y: 0 });
  const breathPhase = useRef(0);

  // Teeth geometry
  const teethGeo = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.14, 0.025, 0.03);
    geo.translate(0, 0, 0);
    return geo;
  }, []);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);

    // === BREATHING ===
    breathPhase.current += dt * 1.2;
    const breathOffset = Math.sin(breathPhase.current) * 0.003;
    groupRef.current.position.y = breathOffset;

    // === HEAD MOVEMENT ===
    if (Math.random() < 0.008) {
      headTarget.current.x = (Math.random() - 0.5) * 0.08;
      headTarget.current.y = (Math.random() - 0.5) * 0.06;
    }
    if (isSpeaking) {
      // Subtle nods while speaking
      headTarget.current.x = Math.sin(Date.now() * 0.003) * 0.04;
      headTarget.current.y = Math.sin(Date.now() * 0.002) * 0.03;
    }
    headCurrent.current.x += (headTarget.current.x - headCurrent.current.x) * 0.03;
    headCurrent.current.y += (headTarget.current.y - headCurrent.current.y) * 0.03;
    groupRef.current.rotation.x = headCurrent.current.x;
    groupRef.current.rotation.y = headCurrent.current.y;

    // === EYE TRACKING ===
    if (Math.random() < 0.01) {
      lookTarget.current.x = (Math.random() - 0.5) * 0.03;
      lookTarget.current.y = (Math.random() - 0.5) * 0.02;
    }
    lookCurrent.current.x += (lookTarget.current.x - lookCurrent.current.x) * 0.08;
    lookCurrent.current.y += (lookTarget.current.y - lookCurrent.current.y) * 0.08;

    if (leftPupilRef.current && rightPupilRef.current) {
      leftPupilRef.current.position.x = -0.165 + lookCurrent.current.x;
      leftPupilRef.current.position.y = 0.07 + lookCurrent.current.y;
      rightPupilRef.current.position.x = 0.165 + lookCurrent.current.x;
      rightPupilRef.current.position.y = 0.07 + lookCurrent.current.y;
    }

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

    if (leftEyeLidRef.current && rightEyeLidRef.current) {
      leftEyeLidRef.current.scale.y = 0.01 + blinkAmount * 0.99;
      rightEyeLidRef.current.scale.y = 0.01 + blinkAmount * 0.99;
      leftEyeLidRef.current.visible = blinkAmount > 0.05;
      rightEyeLidRef.current.visible = blinkAmount > 0.05;
    }

    // === MOUTH / LIP SYNC ===
    if (mouthTopRef.current && mouthBottomRef.current && mouthInnerRef.current) {
      if (isSpeaking && amplitude > 0.01) {
        const open = Math.min(amplitude * 3, 1);
        const time = Date.now() * 0.012;

        // Varying mouth shapes
        const jawOpen = open * (0.04 + Math.sin(time) * 0.015);
        const width = 1 + Math.sin(time * 0.7) * 0.15 * open;

        mouthBottomRef.current.position.y = -0.22 - jawOpen;
        mouthTopRef.current.position.y = -0.19 + jawOpen * 0.15;
        mouthTopRef.current.scale.x = width;
        mouthBottomRef.current.scale.x = width;

        // Inner mouth (dark cavity)
        mouthInnerRef.current.visible = open > 0.1;
        mouthInnerRef.current.scale.set(width * 0.8, 1 + open * 3, 1);
        mouthInnerRef.current.position.y = -0.21 - jawOpen * 0.4;
      } else {
        // Resting / slight smile
        mouthBottomRef.current.position.y = -0.22;
        mouthTopRef.current.position.y = -0.19;
        mouthTopRef.current.scale.x = 1;
        mouthBottomRef.current.scale.x = 1;
        mouthInnerRef.current.visible = false;
      }
    }

    // === EYEBROWS ===
    if (leftBrowRef.current && rightBrowRef.current) {
      let browLift = 0;
      let browTilt = 0;
      if (isThinking) {
        browLift = 0.02 + Math.sin(Date.now() * 0.003) * 0.005;
        browTilt = 0.05;
      } else if (isSpeaking) {
        browLift = Math.sin(Date.now() * 0.004) * 0.008;
      }
      leftBrowRef.current.position.y = 0.22 + browLift;
      rightBrowRef.current.position.y = 0.22 + browLift;
      leftBrowRef.current.rotation.z = 0.1 + browTilt;
      rightBrowRef.current.rotation.z = -0.1 - browTilt;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]} scale={1.1}>
      {/* === HEAD === */}
      {/* Main head shape — slightly elongated sphere */}
      <mesh>
        <sphereGeometry args={[0.58, 64, 64]} />
        <SkinMaterial />
      </mesh>
      {/* Jaw area — wider at bottom */}
      <mesh position={[0, -0.3, 0.08]}>
        <sphereGeometry args={[0.42, 32, 32]} />
        <SkinMaterial />
      </mesh>
      {/* Forehead smoothing */}
      <mesh position={[0, 0.18, 0.15]}>
        <sphereGeometry args={[0.46, 32, 32]} />
        <SkinMaterial />
      </mesh>

      {/* === NOSE === */}
      <group position={[0, -0.04, 0.52]}>
        {/* Bridge */}
        <mesh position={[0, 0.06, 0]} rotation={[0.3, 0, 0]}>
          <capsuleGeometry args={[0.028, 0.08, 8, 16]} />
          <SkinMaterial color="#dba48a" />
        </mesh>
        {/* Tip */}
        <mesh position={[0, -0.02, 0.02]}>
          <sphereGeometry args={[0.038, 16, 16]} />
          <SkinMaterial color="#d9a088" />
        </mesh>
        {/* Nostrils */}
        <mesh position={[-0.025, -0.03, 0]}>
          <sphereGeometry args={[0.02, 12, 12]} />
          <SkinMaterial color="#c8907a" />
        </mesh>
        <mesh position={[0.025, -0.03, 0]}>
          <sphereGeometry args={[0.02, 12, 12]} />
          <SkinMaterial color="#c8907a" />
        </mesh>
      </group>

      {/* === EYES === */}
      <group position={[0, 0.07, 0.45]}>
        {/* Eye sockets (slight indentation) */}
        <mesh position={[-0.165, 0, 0]}>
          <sphereGeometry args={[0.075, 24, 24]} />
          <meshStandardMaterial color="white" roughness={0.1} metalness={0} />
        </mesh>
        <mesh position={[0.165, 0, 0]}>
          <sphereGeometry args={[0.075, 24, 24]} />
          <meshStandardMaterial color="white" roughness={0.1} metalness={0} />
        </mesh>

        {/* Pupils + iris */}
        <group ref={leftPupilRef} position={[-0.165, 0.07, 0]}>
          {/* Iris */}
          <mesh position={[0, -0.07, 0.06]}>
            <circleGeometry args={[0.04, 32]} />
            <meshStandardMaterial color="#4a7c59" roughness={0.3} />
          </mesh>
          {/* Pupil */}
          <mesh position={[0, -0.07, 0.065]}>
            <circleGeometry args={[0.02, 32]} />
            <meshStandardMaterial color="#1a1a1a" />
          </mesh>
          {/* Eye highlight */}
          <mesh position={[0.012, -0.055, 0.07]}>
            <circleGeometry args={[0.008, 16]} />
            <meshStandardMaterial color="white" emissive="white" emissiveIntensity={0.3} />
          </mesh>
        </group>

        <group ref={rightPupilRef} position={[0.165, 0.07, 0]}>
          <mesh position={[0, -0.07, 0.06]}>
            <circleGeometry args={[0.04, 32]} />
            <meshStandardMaterial color="#4a7c59" roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.07, 0.065]}>
            <circleGeometry args={[0.02, 32]} />
            <meshStandardMaterial color="#1a1a1a" />
          </mesh>
          <mesh position={[0.012, -0.055, 0.07]}>
            <circleGeometry args={[0.008, 16]} />
            <meshStandardMaterial color="white" emissive="white" emissiveIntensity={0.3} />
          </mesh>
        </group>

        {/* Eyelids (for blinking) */}
        <mesh ref={leftEyeLidRef} position={[-0.165, 0.04, 0.04]} visible={false}>
          <sphereGeometry args={[0.078, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <SkinMaterial />
        </mesh>
        <mesh ref={rightEyeLidRef} position={[0.165, 0.04, 0.04]} visible={false}>
          <sphereGeometry args={[0.078, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <SkinMaterial />
        </mesh>

        {/* Lower eyelid creases */}
        <mesh position={[-0.165, -0.06, 0.055]} rotation={[0.3, 0, 0]}>
          <torusGeometry args={[0.065, 0.004, 8, 16, Math.PI]} />
          <SkinMaterial color="#d4a090" />
        </mesh>
        <mesh position={[0.165, -0.06, 0.055]} rotation={[0.3, 0, 0]}>
          <torusGeometry args={[0.065, 0.004, 8, 16, Math.PI]} />
          <SkinMaterial color="#d4a090" />
        </mesh>
      </group>

      {/* === EYEBROWS === */}
      <group ref={leftBrowRef} position={[-0.165, 0.22, 0.5]} rotation={[0, 0, 0.1]}>
        <mesh>
          <capsuleGeometry args={[0.015, 0.1, 6, 12]} />
          <meshStandardMaterial color="#3d2b1f" roughness={0.9} />
        </mesh>
      </group>
      <group ref={rightBrowRef} position={[0.165, 0.22, 0.5]} rotation={[0, 0, -0.1]}>
        <mesh>
          <capsuleGeometry args={[0.015, 0.1, 6, 12]} />
          <meshStandardMaterial color="#3d2b1f" roughness={0.9} />
        </mesh>
      </group>

      {/* === MOUTH === */}
      <group position={[0, 0, 0.5]}>
        {/* Upper lip */}
        <mesh ref={mouthTopRef} position={[0, -0.19, 0]}>
          <capsuleGeometry args={[0.018, 0.1, 6, 12]} />
          <meshStandardMaterial color="#c4706a" roughness={0.4} />
        </mesh>
        {/* Lower lip */}
        <mesh ref={mouthBottomRef} position={[0, -0.22, 0]}>
          <capsuleGeometry args={[0.02, 0.09, 6, 12]} />
          <meshStandardMaterial color="#c4706a" roughness={0.4} />
        </mesh>
        {/* Mouth inner (dark) */}
        <mesh ref={mouthInnerRef} position={[0, -0.21, -0.005]} visible={false}>
          <planeGeometry args={[0.1, 0.02]} />
          <meshStandardMaterial color="#2d1518" side={THREE.DoubleSide} />
        </mesh>
        {/* Upper teeth */}
        <mesh position={[0, -0.195, 0.005]} visible={false}>
          <primitive object={teethGeo} />
          <meshStandardMaterial color="#f0ede5" roughness={0.2} />
        </mesh>
      </group>

      {/* === EARS === */}
      <group position={[-0.55, 0.02, 0]} rotation={[0, -0.3, 0]}>
        <mesh>
          <sphereGeometry args={[0.07, 16, 16]} />
          <SkinMaterial color="#d9a088" />
        </mesh>
      </group>
      <group position={[0.55, 0.02, 0]} rotation={[0, 0.3, 0]}>
        <mesh>
          <sphereGeometry args={[0.07, 16, 16]} />
          <SkinMaterial color="#d9a088" />
        </mesh>
      </group>

      {/* === HAIR === */}
      <group position={[0, 0.22, -0.05]}>
        {/* Main hair volume */}
        <mesh>
          <sphereGeometry args={[0.56, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#2c1810" roughness={0.85} />
        </mesh>
        {/* Side hair left */}
        <mesh position={[-0.4, -0.18, 0.1]}>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshStandardMaterial color="#2c1810" roughness={0.85} />
        </mesh>
        {/* Side hair right */}
        <mesh position={[0.4, -0.18, 0.1]}>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshStandardMaterial color="#2c1810" roughness={0.85} />
        </mesh>
        {/* Back hair */}
        <mesh position={[0, -0.2, -0.2]}>
          <sphereGeometry args={[0.45, 24, 24]} />
          <meshStandardMaterial color="#231510" roughness={0.9} />
        </mesh>
        {/* Fringe / bangs */}
        <mesh position={[0, -0.1, 0.38]} rotation={[0.5, 0, 0]}>
          <capsuleGeometry args={[0.06, 0.25, 8, 12]} />
          <meshStandardMaterial color="#2c1810" roughness={0.85} />
        </mesh>
      </group>

      {/* === NECK === */}
      <mesh position={[0, -0.72, -0.02]}>
        <cylinderGeometry args={[0.14, 0.16, 0.28, 16]} />
        <SkinMaterial />
      </mesh>

      {/* === SHOULDERS / SHIRT === */}
      <group position={[0, -1.05, -0.02]}>
        {/* Torso */}
        <mesh>
          <capsuleGeometry args={[0.35, 0.3, 12, 24]} />
          <meshStandardMaterial color="#6d28d9" roughness={0.6} metalness={0.05} />
        </mesh>
        {/* Collar */}
        <mesh position={[0, 0.25, 0.08]} rotation={[0.3, 0, 0]}>
          <torusGeometry args={[0.15, 0.025, 8, 24, Math.PI]} />
          <meshStandardMaterial color="#5b21b6" roughness={0.6} />
        </mesh>
        {/* Left shoulder */}
        <mesh position={[-0.4, 0.1, 0]}>
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshStandardMaterial color="#6d28d9" roughness={0.6} metalness={0.05} />
        </mesh>
        {/* Right shoulder */}
        <mesh position={[0.4, 0.1, 0]}>
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshStandardMaterial color="#6d28d9" roughness={0.6} metalness={0.05} />
        </mesh>
      </group>
    </group>
  );
}
