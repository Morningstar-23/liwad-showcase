import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sceneState } from '../lib/scene';

const target = new THREE.Color();

function Particles() {
  const ref = useRef<THREE.Points>(null!);
  const mat = useRef<THREE.PointsMaterial>(null!);
  const positions = useMemo(() => {
    const count = 2800;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 2.2 + Math.random() * 7;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 6;
      pos[i * 3 + 2] = Math.sin(a) * r - 3;
    }
    return pos;
  }, []);

  useFrame((_, dt) => {
    const p = ref.current;
    p.rotation.y += dt * 0.025;
    p.rotation.x = THREE.MathUtils.lerp(p.rotation.x, sceneState.my * 0.06 + sceneState.scroll * 0.35, 0.04);
    target.set(sceneState.accent);
    mat.current.color.lerp(target, 0.05);
    mat.current.opacity = THREE.MathUtils.lerp(mat.current.opacity, 0.15 + sceneState.intensity * 0.6, 0.05);
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        ref={mat}
        size={0.016}
        sizeAttenuation
        transparent
        opacity={0.6}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function Core() {
  const group = useRef<THREE.Group>(null!);
  const ico = useRef<THREE.Mesh>(null!);
  const ring1 = useRef<THREE.Mesh>(null!);
  const ring2 = useRef<THREE.Mesh>(null!);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  const { viewport } = useThree();
  const wide = viewport.width > 7;

  const reg = (i: number) => (m: THREE.MeshBasicMaterial | null) => {
    if (m) mats.current[i] = m;
  };

  useFrame((_, dt) => {
    const g = group.current;
    const tx = wide ? viewport.width * 0.27 : 0;
    const ty = wide ? 0 : viewport.height * 0.3;
    g.position.x = THREE.MathUtils.lerp(g.position.x, tx + sceneState.mx * 0.25, 0.04);
    g.position.y = THREE.MathUtils.lerp(g.position.y, ty - sceneState.scroll * 2.2 - sceneState.my * 0.15, 0.04);
    const k = wide ? 1 : 0.62;
    const s = THREE.MathUtils.lerp(g.scale.x, (0.5 + sceneState.intensity * 0.45 + sceneState.pulse * 0.12) * k, 0.05);
    g.scale.setScalar(s);
    sceneState.pulse *= 0.92;

    ico.current.rotation.x += dt * 0.12;
    ico.current.rotation.y += dt * 0.18 + sceneState.scroll * 0.01;
    ring1.current.rotation.z += dt * 0.25;
    ring1.current.rotation.x = 1.1 + sceneState.my * 0.3;
    ring2.current.rotation.z -= dt * 0.18;
    ring2.current.rotation.y = 0.5 + sceneState.mx * 0.3;

    target.set(sceneState.accent);
    mats.current.forEach((m, i) => {
      if (!m) return;
      m.color.lerp(target, 0.06);
      const base = i === 0 ? 0.5 : 0.28;
      m.opacity = THREE.MathUtils.lerp(m.opacity, base * (0.15 + sceneState.intensity * 0.85) * (wide ? 1 : 0.55), 0.05);
    });
  });

  return (
    <group ref={group}>
      <mesh ref={ico}>
        <icosahedronGeometry args={[1.5, 1]} />
        <meshBasicMaterial ref={reg(0)} wireframe transparent opacity={0.4} />
      </mesh>
      <mesh ref={ring1}>
        <torusGeometry args={[2.3, 0.006, 8, 160]} />
        <meshBasicMaterial ref={reg(1)} transparent opacity={0.3} />
      </mesh>
      <mesh ref={ring2}>
        <torusGeometry args={[2.9, 0.005, 8, 160]} />
        <meshBasicMaterial ref={reg(2)} transparent opacity={0.2} />
      </mesh>
    </group>
  );
}

function Floor() {
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(44, 44, 0xffffff, 0xffffff);
    const m = g.material as THREE.LineBasicMaterial;
    m.transparent = true;
    m.opacity = 0.07;
    m.depthWrite = false;
    return g;
  }, []);
  useFrame(() => {
    const m = grid.material as THREE.LineBasicMaterial;
    target.set(sceneState.accent);
    m.color.lerp(target, 0.04);
    grid.position.z = (sceneState.scroll * 6) % 1;
  });
  return <primitive object={grid} position={[0, -3, -4]} />;
}

export default function Scene3D() {
  return (
    <div className="scene" aria-hidden>
      <Canvas
        dpr={[1, 1.6]}
        camera={{ position: [0, 0, 6.5], fov: 55 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <fog attach="fog" args={['#06080c', 7, 16]} />
        <Particles />
        <Core />
        <Floor />
      </Canvas>
      <div className="scene-vignette" />
    </div>
  );
}
