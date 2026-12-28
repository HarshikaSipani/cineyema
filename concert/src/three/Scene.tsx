import { Component, ReactNode, Suspense, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { CurvedScreen } from './CurvedScreen';
import { ConcertStage } from './ConcertStage';
import { HallArchitecture } from './HallArchitecture';
import { Seats } from './Seats';
import { WalkthroughArrows } from './WalkthroughArrows';
import { CameraController, ORBIT_DEFAULT_POS } from './CameraController';
import { createFabricTexture, createGlowTexture } from './textures';

interface ErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#080a10] p-8 text-center">
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#12151f] p-6">
            <h2 className="font-serif text-2xl text-white">3D Concert Arena Unavailable</h2>
            <p className="mt-2 text-sm text-white/70">
              WebGL could not be initialized on this browser. Please ensure hardware acceleration is
              enabled.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ArenaWorld() {
  const sharedTextures = useMemo(
    () => ({
      fabric: createFabricTexture(),
      glow: createGlowTexture(),
    }),
    []
  );

  useEffect(() => {
    return () => {
      sharedTextures.fabric.dispose();
      sharedTextures.glow.dispose();
    };
  }, [sharedTextures]);

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  return (
    <>
      <color attach="background" args={['#07090f']} />
      <fog attach="fog" args={['#07090f', 65, 165]} />

      {/* Cineverse-grade IBL Reflections + Balanced Night Arena Lighting */}
      <hemisphereLight args={['#a9c2e8', '#1e1b29', 0.58]} />
      <directionalLight
        position={[-24, 38, 22]}
        intensity={0.95}
        color="#e6eeff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-camera-near={5}
        shadow-camera-far={110}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[22, 24, -18]} intensity={0.45} color="#7e9ef5" />

      {/* Local procedural Environment reflections for metallic trims, suites, and sculpted seats */}
      <Environment resolution={64} frames={1} environmentIntensity={0.42}>
        <color attach="background" args={['#090b12']} />
        <Lightformer
          position={[0, 7, -18]}
          scale={[18, 8, 1]}
          intensity={2.6}
          color="#c794ff"
        />
        <Lightformer
          position={[0, 16, 4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[24, 32, 1]}
          intensity={1.1}
          color="#ffd9a8"
        />
        <Lightformer
          position={[-20, 8, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[24, 4, 1]}
          intensity={1.5}
          color="#ffca80"
        />
        <Lightformer
          position={[20, 8, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[24, 4, 1]}
          intensity={1.5}
          color="#ffca80"
        />
      </Environment>

      <CurvedScreen glow={sharedTextures.glow} />
      <ConcertStage glow={sharedTextures.glow} />
      <HallArchitecture glow={sharedTextures.glow} />
      <Seats fabric={sharedTextures.fabric} />
      <WalkthroughArrows glow={sharedTextures.glow} />
      <CameraController />

      {/* Subtle atmospheric concert dust motes in the stage air (cineverse polish!) */}
      {!reducedMotion && (
        <Sparkles
          count={95}
          position={[0, 6.5, -5]}
          scale={[24, 6, 26]}
          size={1.6}
          speed={0.14}
          opacity={0.32}
          color="#ffe3c2"
        />
      )}
    </>
  );
}

export function Scene() {
  return (
    <CanvasErrorBoundary>
      <div className="relative h-full w-full" aria-hidden="true">
        <Canvas
          shadows="percentage"
          dpr={[1, 1.75]}
          camera={{ position: ORBIT_DEFAULT_POS.toArray(), fov: 52, near: 0.1, far: 220 }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
            powerPreference: 'high-performance',
          }}
        >
          <Suspense fallback={null}>
            <ArenaWorld />
          </Suspense>
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
