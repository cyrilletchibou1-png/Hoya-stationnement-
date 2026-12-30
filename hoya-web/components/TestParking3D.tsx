"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

export default function TestParking3D() {
  return (
    <div className="h-96 w-full">
      <Canvas camera={{ position: [6, 6, 8], fov: 45 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[5, 10, 5]} />

        {/* Sol */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[12, 8]} />
          <meshStandardMaterial color="#555" />
        </mesh>

        {/* 5 places : des bandes claires */}
        {[-4, -2, 0, 2, 4].map((x) => (
          <mesh key={x} position={[x, 0.02, 0]}>
            <boxGeometry args={[1.6, 0.02, 3]} />
            <meshStandardMaterial color="#ddd" />
          </mesh>
        ))}

        <OrbitControls />
      </Canvas>
    </div>
  );
}