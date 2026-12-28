import { Component, useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { SCREEN } from "../../shared/hall.ts";
import {
  carpetTexture,
  drawNightTrainFrame,
  fabricTexture,
  glowTexture,
  prefersReducedMotion,
  woodTexture,
} from "./textures.ts";
import { Hall } from "./Hall.tsx";
import { Seats } from "./Seats.tsx";
import { CameraRig } from "./Camera.tsx";
import { useStore } from "../store.ts";

const SCREEN_RADIUS = 28;

function curvedScreenGeo(width: number, height: number, zOffset = 0) {
  const geo = new THREE.PlaneGeometry(width, height, 48, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const curveZ = SCREEN_RADIUS - Math.sqrt(SCREEN_RADIUS ** 2 - x * x);
    pos.setZ(i, zOffset + curveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function CinemaScreen({ glow }: { glow: THREE.Texture }) {
  const invalidate = useThree((s) => s.invalidate);
  const captions = useStore((s) => s.captions);
  const reducedMotion = useMemo(prefersReducedMotion, []);

  const { canvas, ctx, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 330;
    const context = c.getContext("2d")!;
    drawNightTrainFrame(context, c.width, c.height, 2.5, true);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, ctx: context, texture: tex };
  }, []);

  const screenGeo = useMemo(() => curvedScreenGeo(SCREEN.width, SCREEN.height, 0), []);
  const frameGeo = useMemo(
    () => curvedScreenGeo(SCREEN.width + 0.4, SCREEN.height + 0.4, -0.06),
    []
  );
  const targetObj = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 1.5, 13);
    return o;
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
      screenGeo.dispose();
      frameGeo.dispose();
    };
  }, [texture, screenGeo, frameGeo]);

  // Update screen CanvasTexture at ~15 fps (and freeze when reduced motion is enabled)
  const timeRef = useRef(2.5);
  useEffect(() => {
    drawNightTrainFrame(ctx, canvas.width, canvas.height, timeRef.current, true);
    texture.needsUpdate = true;
    invalidate();
    if (reducedMotion) return;

    const id = window.setInterval(() => {
      if (document.hidden) return;
      timeRef.current += 1 / 15;
      drawNightTrainFrame(ctx, canvas.width, canvas.height, timeRef.current, true);
      texture.needsUpdate = true;
      invalidate();
    }, 67);
    return () => window.clearInterval(id);
  }, [ctx, canvas, texture, reducedMotion, captions, invalidate]);

  return (
    <group position={[SCREEN.center.x, SCREEN.center.y, SCREEN.center.z]}>
      <mesh position={[0, 0, -0.18]}>
        <planeGeometry args={[20, 11]} />
        <meshBasicMaterial
          map={glow}
          color="#a85548"
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={frameGeo}>
        <meshStandardMaterial color="#030304" roughness={1} />
      </mesh>
      <mesh geometry={screenGeo}>
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>

      <primitive object={targetObj} />
      <spotLight
        target={targetObj}
        position={[0, 1.5, 0.8]}
        angle={1.2}
        penumbra={1}
        intensity={210}
        distance={34}
        color="#ffc4a3"
      />
    </group>
  );
}

function Lighting() {
  return (
    <>
      <hemisphereLight args={["#ffd9bd", "#2b2440", 0.55]} />
      {[-4.5, 4.5].map((x) =>
        [7, 15].map((z) => (
          <pointLight
            key={`light-${x}-${z}`}
            position={[x, 8.2, z]}
            intensity={28}
            distance={18}
            color="#ffbd87"
          />
        ))
      )}
      <Environment resolution={64} frames={1} environmentIntensity={0.35}>
        <color attach="background" args={["#08070c"]} />
        <Lightformer position={[0, 4.5, 0]} scale={[14, 6, 1]} intensity={2.2} color="#ff9c78" />
        <Lightformer
          position={[0, 9.5, 11]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 16, 1]}
          intensity={1.1}
          color="#ffca9a"
        />
      </Environment>
    </>
  );
}

function TheatreContent() {
  const textures = useMemo(
    () => ({
      fabric: fabricTexture(),
      carpet: carpetTexture(),
      wood: woodTexture(),
      glow: glowTexture(),
    }),
    []
  );

  useEffect(() => {
    return () => {
      textures.fabric.dispose();
      textures.carpet.dispose();
      textures.wood.dispose();
      textures.glow.dispose();
    };
  }, [textures]);

  return (
    <>
      <color attach="background" args={["#060509"]} />
      <Lighting />
      <Hall
        fabric={textures.fabric}
        carpet={textures.carpet}
        wood={textures.wood}
        glow={textures.glow}
      />
      <CinemaScreen glow={textures.glow} />
      <Seats fabric={textures.fabric} />
      <CameraRig />
    </>
  );
}

class WebGLErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function checkWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function Scene() {
  const setWebglFailed = useStore((s) => s.setWebglFailed);
  const webglOk = useMemo(checkWebGLAvailable, []);

  useEffect(() => {
    if (!webglOk) {
      setWebglFailed();
    }
  }, [webglOk, setWebglFailed]);

  if (!webglOk) return null;

  return (
    <WebGLErrorBoundary onError={setWebglFailed}>
      <div className="relative w-full h-full flex items-center justify-center bg-[#060509]">
        {/* 16:9 frame container for consistent 60-deg vertical FOV across all seats */}
        <div
          className="w-full h-full max-w-full max-h-full aspect-video"
          aria-hidden="true"
        >
          <Canvas
            frameloop="demand"
            dpr={[1, 2]}
            camera={{ position: [0, 7.6, 20.6], fov: 60, near: 0.08, far: 80 }}
            gl={{ antialias: true, toneMappingExposure: 1.08 }}
            onCreated={({ camera, gl }) => {
              camera.lookAt(0, 2.8, 8.5);
              gl.domElement.addEventListener("webglcontextlost", (e) => {
                e.preventDefault();
                setWebglFailed();
              });
            }}
          >
            <TheatreContent />
          </Canvas>
        </div>
      </div>
    </WebGLErrorBoundary>
  );
}
