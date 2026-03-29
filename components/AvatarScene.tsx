"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import ParticleAvatar from "./ParticleAvatar";
import BackgroundParticles from "./BackgroundParticles";

interface AvatarSceneProps {
  amplitude: number;
  isSpeaking: boolean;
  isThinking: boolean;
  emotion?: string;
  shape?: string;
  action?: string;
}

function LoadingFallback() {
  return (
    <mesh>
      <sphereGeometry args={[0.5, 32, 32]} />
      <meshStandardMaterial color="#8b5cf6" wireframe />
    </mesh>
  );
}

export default function AvatarScene({ amplitude, isSpeaking, isThinking, emotion = "calm", shape = "head", action = "" }: AvatarSceneProps) {
  return (
    <Canvas
      camera={{ position: [0, 0.1, 2.2], fov: 35 }}
      style={{ width: "100%", height: "100%" }}
      gl={{ antialias: true, alpha: true }}
    >
      <color attach="background" args={["#1a1a2e"]} />
      <fog attach="fog" args={["#1a1a2e", 8, 18]} />

      <Suspense fallback={<LoadingFallback />}>
        <ParticleAvatar
          amplitude={amplitude}
          isSpeaking={isSpeaking}
          isThinking={isThinking}
          emotion={emotion}
          shape={shape}
          action={action}
        />
        <BackgroundParticles />
      </Suspense>

      <OrbitControls
        enableZoom={true}
        enablePan={false}
        minDistance={0.5}
        maxDistance={5}
      />
    </Canvas>
  );
}
