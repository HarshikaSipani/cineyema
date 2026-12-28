import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { STAGE_CENTER } from '../../shared/hall';
import { createMarqueeTexture } from './textures';

const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Bespoke GLSL concert visual shader inspired by Acrisure Arena's glowing luminous wave screen
const screenFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  float ribbon(vec2 uv, float freq, float speed, float amp, float yOff, float thickness) {
    float env = pow(sin(clamp(uv.x, 0.0, 1.0) * 3.14159265), 0.55);
    float y = yOff
      + sin(uv.x * freq + uTime * speed) * amp * env
      + cos(uv.x * freq * 1.75 - uTime * speed * 0.65) * (amp * 0.35) * env;
    float d = abs(uv.y - y);
    return exp(-d * thickness);
  }

  void main() {
    vec2 uv = vUv;

    // Deep arena midnight gradient
    vec3 col = mix(vec3(0.03, 0.03, 0.08), vec3(0.08, 0.04, 0.14), uv.y);
    col = mix(col, vec3(0.02, 0.04, 0.10), uv.x);

    // Soft atmospheric nebula bloom
    float d1 = length((uv - vec2(0.28 + 0.05 * sin(uTime * 0.25), 0.52)) * vec2(1.0, 1.8));
    float d2 = length((uv - vec2(0.72 + 0.05 * cos(uTime * 0.22), 0.48)) * vec2(1.0, 1.8));
    col += vec3(0.55, 0.20, 0.90) * exp(-d1 * 3.2) * 0.55;
    col += vec3(1.00, 0.45, 0.18) * exp(-d2 * 3.0) * 0.58;

    // Sweeping luminous silk waves (signature concert LED look!)
    float r1 = ribbon(uv, 6.2, 0.55, 0.17, 0.50, 26.0);
    float r2 = ribbon(uv, 7.8, -0.45, 0.14, 0.54, 30.0);
    float r3 = ribbon(uv, 9.2, 0.72, 0.11, 0.45, 34.0);
    float r4 = ribbon(uv, 5.4, 0.40, 0.19, 0.52, 14.0);

    col += vec3(1.00, 0.58, 0.24) * r1 * 1.15;
    col += vec3(0.88, 0.32, 0.96) * r2 * 0.95;
    col += vec3(0.32, 0.66, 1.00) * r3 * 0.90;
    col += vec3(1.00, 0.85, 0.65) * r4 * 0.28;

    // Fine subtle LED pixel-pitch shimmer
    float scan = 0.94 + 0.06 * sin(uv.y * 260.0);
    col *= scan;

    // Soft cinema/concert edge vignette
    vec2 v = uv - 0.5;
    col *= 1.0 - dot(v, v) * 0.5;

    gl_FragColor = vec4(col * 1.15, 1.0);
    #include <colorspace_fragment>
  }
`;

const SCREEN_W = 17.6;
const SCREEN_H = 7.4;
const SCREEN_RADIUS = 30;

function buildCurvedScreenGeo(width: number, height: number, zOffset: number) {
  const geo = new THREE.PlaneGeometry(width, height, 64, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    // Curves gently forward (+z) at the outer edges toward the arena bowl
    const z = zOffset + SCREEN_RADIUS - Math.sqrt(SCREEN_RADIUS * SCREEN_RADIUS - x * x);
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function CurvedScreen({ glow }: { glow: THREE.Texture }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const spotRef = useRef<THREE.SpotLight>(null);
  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const screenGeo = useMemo(() => buildCurvedScreenGeo(SCREEN_W, SCREEN_H, 0), []);
  const bezelGeo = useMemo(() => buildCurvedScreenGeo(SCREEN_W + 0.6, SCREEN_H + 0.6, -0.08), []);
  const marqueeTex = useMemo(() => createMarqueeTexture('G R A N D   C O N C E R T   A R E N A'), []);

  const spotTarget = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(0, 0.5, -2.0);
    return obj;
  }, []);

  useEffect(() => {
    return () => {
      screenGeo.dispose();
      bezelGeo.dispose();
      marqueeTex.dispose();
    };
  }, [screenGeo, bezelGeo, marqueeTex]);

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const t = clock.elapsedTime;
    if (matRef.current) matRef.current.uniforms.uTime.value = t;
    if (spotRef.current) {
      spotRef.current.intensity = 340 + Math.sin(t * 0.8) * 18 + Math.sin(t * 2.1) * 8;
    }
  });

  return (
    <group position={[STAGE_CENTER.x, STAGE_CENTER.y + 0.9, STAGE_CENTER.z - 1.2]}>
      {/* Soft additive luminous halo radiating behind the curved LED wall */}
      <mesh position={[0, 0, -0.35]}>
        <planeGeometry args={[28, 14]} />
        <meshBasicMaterial
          map={glow}
          color="#a862c9"
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Dark proscenium LED frame */}
      <mesh geometry={bezelGeo}>
        <meshStandardMaterial color="#05060a" roughness={0.9} metalness={0.3} />
      </mesh>

      {/* Curved GLSL Concert LED Screen */}
      <mesh geometry={screenGeo}>
        <shaderMaterial
          ref={matRef}
          vertexShader={screenVertex}
          fragmentShader={screenFragment}
          uniforms={uniforms}
          toneMapped={false}
        />
      </mesh>

      {/* Towering Proscenium Arch Header + Illuminated Arena Marquee (cleanly above stage truss) */}
      <group position={[0, 6.05, 1.35]}>
        <mesh>
          <boxGeometry args={[23.5, 2.5, 1.4]} />
          <meshStandardMaterial color="#080a10" roughness={0.85} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.12, 0.72]}>
          <planeGeometry args={[10.5, 1.3]} />
          <meshBasicMaterial map={marqueeTex} />
        </mesh>
      </group>

      {/* Dramatic Shadow-Casting Concert Screen/Stage Spotlight washing across the arena floor */}
      <primitive object={spotTarget} />
      <spotLight
        ref={spotRef}
        target={spotTarget}
        position={[0, 3.2, 4.5]}
        angle={1.18}
        penumbra={0.95}
        intensity={340}
        distance={56}
        color="#c7a4ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />

      {/* Signature violet & cobalt stage spill light pools on the arena floor (Acrisure photo!) */}
      <pointLight position={[-6, -0.5, 9]} color="#7c5cff" intensity={34} distance={26} decay={1.6} />
      <pointLight position={[6, -0.5, 9]} color="#3b82f6" intensity={34} distance={26} decay={1.6} />
      <pointLight position={[0, -0.5, 6]} color="#ff9d5c" intensity={30} distance={22} decay={1.6} />
    </group>
  );
}
