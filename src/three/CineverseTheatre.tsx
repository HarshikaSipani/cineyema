import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { Environment, Html, Lightformer, OrbitControls, Sparkles } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SEATS, WALK_SPOTS } from "../../shared/hall.ts";
import { useStore } from "../store.ts";

// ------------------------------------------------------------
// ORIGINAL CINEVERSE HALL VISUALS (adapted for PRD 10x14 seats)
// ------------------------------------------------------------

const ROWS = 10;
const SEAT_PITCH = 0.72;
const ROW_PITCH = 1.18;
const RISER = 0.3;
const FIRST_ROW_Z = -1.6;
const AISLE_GAP = 0.85;
const ROW_CURVE = 0.012;

const HALF_WIDTH = 7.4;
const HEIGHT = 7.4;
const FRONT_Z = -10.6;
const BACK_Z = 11.4;

const SCREEN_W = 11.2;
const SCREEN_H = 4.68; // 2.39:1 widescreen
const SCREEN_Y = 3.85;
const SCREEN_Z = -9.7;
const SCREEN_RADIUS = 22;

const EYE_HEIGHT = 1.2;

interface VisualSeat {
  id: string;
  row: number;
  number: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isWheelchair: boolean;
}

// Map all 138 PRD seats (A1..J14 minus pillars D2, D13) into cineverse's curved theatre layout
const VISUAL_SEATS: VisualSeat[] = SEATS.map((s) => {
  const n = s.number;
  // 3 blocks: L (1-4), M (5-10), R (11-14) with 2 aisles
  const rawX =
    (n - 1) * SEAT_PITCH +
    (n > 4 ? AISLE_GAP : 0) +
    (n > 10 ? AISLE_GAP : 0);
  const maxRawX = 13 * SEAT_PITCH + 2 * AISLE_GAP;
  const x = rawX - maxRawX / 2;
  const y = s.rowIndex * RISER;
  const z = FIRST_ROW_Z + s.rowIndex * ROW_PITCH - ROW_CURVE * x * x;
  const yaw = Math.atan(2 * ROW_CURVE * x);
  return {
    id: s.id,
    row: s.rowIndex,
    number: s.number,
    x,
    y,
    z,
    yaw,
    isWheelchair: s.isWheelchair,
  };
});

const VISUAL_SEAT_MAP = new Map(VISUAL_SEATS.map((s) => [s.id, s]));

const eyeOf = (s: VisualSeat) =>
  new THREE.Vector3(s.x, s.y + EYE_HEIGHT, s.z - 0.05);

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ------------------------------------------------------------
// PROCEDURAL TEXTURES (exact cineverse textures)
// ------------------------------------------------------------

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d")! };
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function fabricTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const image = ctx.createImageData(256, 256);
  const rand = seeded(7);
  for (let i = 0; i < 256 * 256; i++) {
    const x = i % 256;
    const y = Math.floor(i / 256);
    const weave = ((x >> 1) + (y >> 1)) % 2 ? 24 : -24;
    const v = 170 + weave + (rand() - 0.5) * 70;
    image.data.set([v, v, v, 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

function carpetTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = seeded(21);
  ctx.fillStyle = "#2b2230";
  ctx.fillRect(0, 0, 512, 512);
  ctx.lineWidth = 3;
  for (let y = 0; y <= 4; y++) {
    for (let x = 0; x <= 4; x++) {
      const cx = x * 128 + (y % 2) * 64;
      const cy = y * 128;
      for (let r = 14; r <= 62; r += 16) {
        ctx.strokeStyle = r === 30 ? "#7a5236" : "#46303f";
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.16)";
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.7, 0.7);
  t.anisotropy = 8;
  return t;
}

function woodTexture() {
  const { canvas, ctx } = makeCanvas(128, 512);
  const rand = seeded(99);
  ctx.fillStyle = "#6d4327";
  ctx.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = rand() > 0.5 ? "rgba(35,16,6,0.28)" : "rgba(205,140,85,0.16)";
    ctx.lineWidth = 0.5 + rand() * 1.8;
    const x = rand() * 128;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + rand() * 10 - 5, 170, x + rand() * 10 - 5, 340, x, 512);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.45)");
  g.addColorStop(0.6, "rgba(255,255,255,0.1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function exitTexture() {
  const { canvas, ctx } = makeCanvas(256, 96);
  ctx.fillStyle = "#04552f";
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = "#dcffe9";
  ctx.font = "bold 62px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("EXIT", 128, 51);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------
// SCREEN: exact cineverse curved animated landscape shader
// ------------------------------------------------------------

const filmVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const filmFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.03 + 11.7;
      a *= 0.5;
    }
    return v;
  }

  const float HORIZON = 0.33;

  vec3 landscape(vec2 p) {
    float h = clamp((p.y - HORIZON) / (1.0 - HORIZON), 0.0, 1.0);
    vec3 col = mix(vec3(1.0, 0.60, 0.30), vec3(0.80, 0.30, 0.38), smoothstep(0.0, 0.38, h));
    col = mix(col, vec3(0.13, 0.15, 0.38), smoothstep(0.25, 0.95, h));

    vec2 sun = vec2(1.52, 0.55);
    float d = length(p - sun);
    col += vec3(1.0, 0.55, 0.25) * exp(-d * 4.5) * 0.75;
    col = mix(col, vec3(1.0, 0.93, 0.74), smoothstep(0.066, 0.060, d));

    float cloud = fbm(vec2(p.x * 1.7 + uTime * 0.012, p.y * 7.0));
    col = mix(col, vec3(1.0, 0.62, 0.46), smoothstep(0.50, 0.78, cloud) * 0.6);

    float drift = uTime * 0.004;
    float m1 = HORIZON + 0.07 + 0.30 * fbm(vec2(p.x * 1.6 + 3.0 + drift, 1.0));
    float m2 = HORIZON + 0.01 + 0.26 * fbm(vec2(p.x * 2.3 + 9.0 + drift * 2.0, 4.0));
    float m3 = HORIZON - 0.03 + 0.17 * fbm(vec2(p.x * 4.2 + 17.0 + drift * 3.0, 8.0));
    col = mix(col, vec3(0.55, 0.28, 0.40), smoothstep(0.003, -0.003, p.y - m1));
    col = mix(col, vec3(0.27, 0.16, 0.31), smoothstep(0.003, -0.003, p.y - m2));
    col = mix(col, vec3(0.09, 0.07, 0.17), smoothstep(0.003, -0.003, p.y - m3));
    return col;
  }

  void main() {
    vec2 p = vec2(vUv.x * 2.39, vUv.y);
    vec3 col;
    if (p.y > HORIZON) {
      col = landscape(p);
    } else {
      float depth = (HORIZON - p.y) / HORIZON;
      float ripple = noise(vec2(p.x * 9.0, p.y * 85.0 - uTime * 0.7)) - 0.5;
      vec2 q = vec2(p.x + ripple * 0.05 * (0.3 + depth), 2.0 * HORIZON - p.y + ripple * 0.03);
      col = landscape(q) * mix(0.82, 0.40, depth) + vec3(0.0, 0.012, 0.035);
    }
    vec2 v = vUv - 0.5;
    col *= 1.0 - dot(v, v) * 0.45;
    gl_FragColor = vec4(pow(col, vec3(2.2)) * 1.15, 1.0);
    #include <colorspace_fragment>
  }
`;

function curvedPanel(width: number, height: number, z: number) {
  const geo = new THREE.PlaneGeometry(width, height, 64, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, z + SCREEN_RADIUS - Math.sqrt(SCREEN_RADIUS ** 2 - x * x));
  }
  geo.computeVertexNormals();
  return geo;
}

const SAMPLE_CAPTIONS = [
  "[Train whistle echoes softly in the distance]",
  "MEERA: We reach the coast before sunrise, don't we?",
  "KABIR: Only if the midnight express stays on track.",
  "[Gentle rain taps against the compartment window]",
];

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  line: string
) {
  ctx.clearRect(0, 0, w, h);
  ctx.font = "600 30px system-ui, -apple-system, sans-serif";
  const padX = 28;
  const textW = Math.min(w - 80, ctx.measureText(line).width);
  const boxW = textW + padX * 2;
  const boxH = 56;
  const bx = (w - boxW) / 2;
  const by = h - 92;

  ctx.fillStyle = "rgba(10, 9, 12, 0.86)";
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = "rgba(214, 180, 119, 0.65)";
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, boxW, boxH);

  ctx.fillStyle = "#FAF6EE";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(line, w / 2, by + boxH / 2 + 1, w - 96);
}

function CinemaScreen({ glow }: { glow: THREE.Texture }) {
  const captionMode = useStore((s) => s.captionMode);
  const light = useRef<THREE.SpotLight>(null);
  const material = useRef<THREE.ShaderMaterial>(null);
  const still = useMemo(prefersReducedMotion, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const picture = useMemo(() => curvedPanel(SCREEN_W, SCREEN_H, SCREEN_Z), []);
  const captionPanel = useMemo(
    () => curvedPanel(SCREEN_W, SCREEN_H, SCREEN_Z + 0.03),
    []
  );
  const surround = useMemo(
    () => curvedPanel(SCREEN_W + 0.35, SCREEN_H + 0.35, SCREEN_Z - 0.05),
    []
  );
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 0.8, 5);
    return o;
  }, []);

  const captionCanvas = useMemo(() => {
    const { canvas, ctx } = makeCanvas(1024, 428);
    drawCaptionOverlay(ctx, canvas.width, canvas.height, SAMPLE_CAPTIONS[0]);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { canvas, ctx, tex };
  }, []);

  useEffect(() => {
    return () => {
      captionCanvas.tex.dispose();
      captionPanel.dispose();
    };
  }, [captionCanvas, captionPanel]);

  useEffect(() => {
    if (!captionMode || still) return;
    let idx = 0;
    const id = window.setInterval(() => {
      idx = (idx + 1) % SAMPLE_CAPTIONS.length;
      drawCaptionOverlay(
        captionCanvas.ctx,
        captionCanvas.canvas.width,
        captionCanvas.canvas.height,
        SAMPLE_CAPTIONS[idx]
      );
      captionCanvas.tex.needsUpdate = true;
    }, 4000);
    return () => window.clearInterval(id);
  }, [captionMode, still, captionCanvas]);

  useFrame(({ clock }) => {
    if (still) return;
    const t = clock.elapsedTime;
    if (material.current) material.current.uniforms.uTime.value = t;
    if (light.current) {
      light.current.intensity = 230 + Math.sin(t * 0.9) * 12 + Math.sin(t * 2.3) * 6;
    }
  });

  return (
    <group>
      <mesh position={[0, SCREEN_Y, SCREEN_Z - 0.2]}>
        <planeGeometry args={[19, 11]} />
        <meshBasicMaterial
          map={glow}
          color="#b45a4c"
          transparent
          opacity={0.5}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={surround} position={[0, SCREEN_Y, 0]}>
        <meshStandardMaterial color="#020203" roughness={1} />
      </mesh>
      <mesh geometry={picture} position={[0, SCREEN_Y, 0]}>
        <shaderMaterial
          ref={material}
          vertexShader={filmVertex}
          fragmentShader={filmFragment}
          uniforms={uniforms}
          toneMapped={false}
        />
      </mesh>
      {captionMode && (
        <mesh geometry={captionPanel} position={[0, SCREEN_Y, 0]}>
          <meshBasicMaterial
            map={captionCanvas.tex}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      <primitive object={target} />
      <spotLight
        ref={light}
        target={target}
        position={[0, SCREEN_Y + 1, SCREEN_Z + 0.6]}
        angle={1.15}
        penumbra={1}
        intensity={230}
        distance={30}
        color="#ffb493"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
    </group>
  );
}

// ------------------------------------------------------------
// SEATS: exact cineverse velvet chairs
// ------------------------------------------------------------

function box(
  w: number,
  h: number,
  d: number,
  radius: number,
  position: [number, number, number],
  tilt = 0
) {
  const g = new RoundedBoxGeometry(w, h, d, 4, radius);
  g.rotateX(tilt);
  g.translate(...position);
  return g;
}

function merge(parts: THREE.BufferGeometry[]) {
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
}

function buildSeatGeometry() {
  const upholstery = merge([
    box(0.54, 0.17, 0.56, 0.07, [0, 0.45, -0.02], 0.06),
    box(0.54, 0.05, 0.1, 0.024, [0, 0.42, -0.31], 0.06),
    box(0.52, 0.32, 0.15, 0.065, [0, 0.66, 0.26], 0.16),
    box(0.52, 0.25, 0.14, 0.06, [0, 0.93, 0.305], 0.16),
    box(0.4, 0.17, 0.15, 0.065, [0, 1.12, 0.325], 0.1),
    box(0.075, 0.5, 0.17, 0.035, [-0.255, 0.79, 0.265], 0.16),
    box(0.075, 0.5, 0.17, 0.035, [0.255, 0.79, 0.265], 0.16),
  ]);

  const shell = merge([
    box(0.55, 0.78, 0.05, 0.022, [0, 0.79, 0.375], 0.14),
    box(0.5, 0.06, 0.5, 0.025, [0, 0.345, 0]),
    box(0.1, 0.34, 0.36, 0.03, [-0.34, 0.17, 0.05]),
    box(0.1, 0.34, 0.36, 0.03, [0.34, 0.17, 0.05]),
    box(0.075, 0.34, 0.4, 0.03, [-0.34, 0.46, 0.05]),
    box(0.075, 0.34, 0.4, 0.03, [0.34, 0.46, 0.05]),
    box(0.1, 0.055, 0.5, 0.025, [-0.34, 0.65, 0]),
    box(0.1, 0.055, 0.5, 0.025, [0.34, 0.65, 0]),
  ]);

  const ring = new THREE.TorusGeometry(0.043, 0.007, 10, 28);
  ring.rotateX(Math.PI / 2);
  ring.translate(0.34, 0.68, -0.17);
  const plate = box(0.07, 0.035, 0.008, 0.003, [0, 1.08, 0.415], 0.14);
  const metal = merge([ring, plate]);

  return { upholstery, shell, metal };
}

const VELVET = new THREE.Color("#75182a");
const VELVET_HOVER = new THREE.Color("#d8455a");
const VELVET_SELECTED = new THREE.Color("#f0a63c");
const VELVET_SUGGESTED = new THREE.Color("#e8c47a");
const VELVET_BOOKED = new THREE.Color("#2b2630");
const VELVET_HELD = new THREE.Color("#7c3aed");
const VELVET_WHEELCHAIR = new THREE.Color("#38bdf8");
const VELVET_COMPANION = new THREE.Color("#D6B477");

function CinemaSeats({ fabric }: { fabric: THREE.Texture }) {
  const upholsteryRef = useRef<THREE.InstancedMesh>(null);
  const shellRef = useRef<THREE.InstancedMesh>(null);
  const metalRef = useRef<THREE.InstancedMesh>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const geometry = useMemo(buildSeatGeometry, []);

  const selectedSeatId = useStore((s) => s.selectedSeatId);
  const cameraMode = useStore((s) => s.cameraMode);
  const booked = useStore((s) => s.booked);
  const held = useStore((s) => s.held);
  const sessionId = useStore((s) => s.sessionId);
  const wheelchair = useStore((s) => s.wheelchair);
  const options = useStore((s) => s.options);
  const activeOptionIndex = useStore((s) => s.activeOptionIndex);
  const companionArrangement = useStore((s) => s.companionArrangement);
  const selectSeat = useStore((s) => s.selectSeat);

  const companionMap = useMemo(() => {
    const m = new Map<string, { memberName: string; role: "wheelchair" | "companion" }>();
    if (companionArrangement) {
      for (const a of companionArrangement.assignments) {
        m.set(a.seatId, { memberName: a.memberName, role: a.role });
      }
    }
    return m;
  }, [companionArrangement]);

  const bookedSet = useMemo(() => new Set(booked), [booked]);
  const heldMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const h of held) m.set(h.seatId, h.sessionId);
    return m;
  }, [held]);

  const suggestedSet = useMemo(() => {
    const opt = options[activeOptionIndex] ?? options[0];
    return new Set(opt ? opt.seatIds : []);
  }, [options, activeOptionIndex]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    for (const mesh of [upholsteryRef.current, shellRef.current, metalRef.current]) {
      if (!mesh) continue;
      VISUAL_SEATS.forEach((s, i) => {
        const hideWC = s.isWheelchair && !wheelchair;
        if (hideWC) {
          dummy.position.set(0, -100, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
        } else {
          dummy.position.set(s.x, s.y, s.z);
          dummy.scale.set(1, 1, 1);
        }
        dummy.rotation.set(0, s.yaw, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [wheelchair]);

  useLayoutEffect(() => {
    const mesh = upholsteryRef.current;
    if (!mesh) return;
    const rand = seeded(5);
    const color = new THREE.Color();
    VISUAL_SEATS.forEach((s, i) => {
      const wear = 0.9 + rand() * 0.2;
      const comp = companionMap.get(s.id);
      if (comp) {
        color.copy(comp.role === "wheelchair" ? VELVET_WHEELCHAIR : VELVET_COMPANION);
      } else if (s.id === selectedSeatId) color.copy(VELVET_SELECTED);
      else if (bookedSet.has(s.id)) color.copy(VELVET_BOOKED);
      else if (heldMap.has(s.id)) color.copy(VELVET_HELD);
      else if (i === hovered) color.copy(VELVET_HOVER);
      else if (suggestedSet.has(s.id)) color.copy(VELVET_SUGGESTED);
      else color.copy(VELVET).multiplyScalar(wear);
      mesh.setColorAt(i, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [hovered, selectedSeatId, bookedSet, heldMap, suggestedSet, companionMap]);

  useEffect(() => {
    if (hovered === null) {
      document.body.style.cursor = "auto";
      return;
    }
    const s = VISUAL_SEATS[hovered];
    const blocked =
      !s ||
      bookedSet.has(s.id) ||
      (heldMap.has(s.id) && heldMap.get(s.id) !== sessionId);
    document.body.style.cursor = blocked ? "not-allowed" : "pointer";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered, bookedSet, heldMap, sessionId]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 5 || e.instanceId === undefined) return;
    const s = VISUAL_SEATS[e.instanceId];
    if (!s) return;
    if (bookedSet.has(s.id)) return;
    if (heldMap.has(s.id) && heldMap.get(s.id) !== sessionId) return;
    selectSeat(s.id, true);
  };

  return (
    <group
      onClick={handleClick}
      onPointerMove={(e) => {
        e.stopPropagation();
        setHovered(e.instanceId ?? null);
      }}
      onPointerOut={() => setHovered(null)}
    >
      <instancedMesh
        ref={upholsteryRef}
        args={[geometry.upholstery, undefined, VISUAL_SEATS.length]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          roughness={0.82}
          bumpMap={fabric}
          bumpScale={0.6}
          sheen={1}
          sheenRoughness={0.45}
          sheenColor="#a8404f"
        />
      </instancedMesh>
      <instancedMesh
        ref={shellRef}
        args={[geometry.shell, undefined, VISUAL_SEATS.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#251d22" roughness={0.45} metalness={0.15} />
      </instancedMesh>
      <instancedMesh ref={metalRef} args={[geometry.metal, undefined, VISUAL_SEATS.length]}>
        <meshStandardMaterial color="#d9b98a" roughness={0.25} metalness={1} />
      </instancedMesh>
      {/* CompanionSync 3D seat rings & person assignment badges (wheelchair vs companion) */}
      {companionArrangement &&
        companionArrangement.assignments.map((a) => {
          const vs = VISUAL_SEAT_MAP.get(a.seatId);
          if (!vs) return null;
          const isWC = a.role === "wheelchair";
          return (
            <group key={`comp-${a.memberId}-${a.seatId}`} position={[vs.x, vs.y, vs.z]}>
              <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.38, 0.48, 28]} />
                <meshBasicMaterial
                  color={isWC ? "#38bdf8" : "#D6B477"}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
              {cameraMode !== "seat" && (
                <Html position={[0, 1.55, 0]} center distanceFactor={12}>
                  <div
                    style={{
                      background: isWC ? "#0c334a" : "#18151a",
                      border: `1px solid ${isWC ? "#38bdf8" : "#D6B477"}`,
                      color: "#F4EFE7",
                      padding: "3px 8px",
                      fontSize: "11px",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      pointerEvents: "none",
                    }}
                  >
                    {a.memberName}: {a.seatId} {isWC ? "(Wheelchair)" : "(Companion)"}
                  </div>
                </Html>
              )}
            </group>
          );
        })}
      {/* Subtle golden ring around the pointed/selected seat so it stands out as the camera turns into it */}
      {selectedSeatId && VISUAL_SEAT_MAP.has(selectedSeatId) && (() => {
        const sel = VISUAL_SEAT_MAP.get(selectedSeatId)!;
        return (
          <mesh position={[sel.x, sel.y + 0.02, sel.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.36, 0.45, 28]} />
            <meshBasicMaterial color="#f5b942" side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        );
      })()}
    </group>
  );
}

// ------------------------------------------------------------
// STEPPED FLOOR, WALLS, STAGE, PROJECTOR, CEILING, LIGHTING
// (exact cineverse visuals)
// ------------------------------------------------------------

const stepFront = (row: number) => FIRST_ROW_Z + row * ROW_PITCH - 0.68;

function stepGeometry(row: number) {
  const shape = new THREE.Shape();
  const n = 32;
  for (let i = 0; i <= n; i++) {
    const x = -HALF_WIDTH + (i / n) * HALF_WIDTH * 2;
    const z = stepFront(row) - ROW_CURVE * x * x;
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  shape.lineTo(HALF_WIDTH, -BACK_Z);
  shape.lineTo(-HALF_WIDTH, -BACK_Z);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: RISER, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, (row - 1) * RISER, 0);
  return geo;
}

function SteppedFloor({ carpet, glow }: { carpet: THREE.Texture; glow: THREE.Texture }) {
  const steps = useMemo(
    () => Array.from({ length: ROWS - 1 }, (_, i) => stepGeometry(i + 1)),
    []
  );
  const floorCarpet = useMemo(() => {
    const t = carpet.clone();
    t.repeat.set(9, 14);
    t.needsUpdate = true;
    return t;
  }, [carpet]);
  const aisleXs = [-2.6, 2.6];

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[HALF_WIDTH * 2, BACK_Z - FRONT_Z]} />
        <meshStandardMaterial map={floorCarpet} roughness={0.95} />
      </mesh>

      {steps.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial map={carpet} roughness={0.95} />
        </mesh>
      ))}

      {steps.map((_, i) => {
        const row = i + 1;
        const z = stepFront(row);
        return (
          <group key={i}>
            {aisleXs.map((x) => {
              const edge = z - ROW_CURVE * x * x;
              return (
                <group key={x} position={[x, 0, edge]}>
                  <mesh position={[0, row * RISER + 0.004, 0.03]}>
                    <boxGeometry args={[0.95, 0.012, 0.035]} />
                    <meshBasicMaterial color={[0.03, 0.36, 1]} toneMapped={false} />
                  </mesh>
                  <mesh
                    position={[0, row * RISER + 0.014, 0.12]}
                    rotation={[-Math.PI / 2, 0, 0]}
                  >
                    <planeGeometry args={[1.6, 0.7]} />
                    <meshBasicMaterial
                      map={glow}
                      color="#1689e0"
                      transparent
                      opacity={0.48}
                      blending={THREE.AdditiveBlending}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

const BAYS = [-6.6, -3.3, 0, 3.3, 6.6];

function Slats({ wood }: { wood: THREE.Texture }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const matrices = useMemo(() => {
    const list: THREE.Matrix4[] = [];
    for (const side of [-1, 1]) {
      for (const bay of BAYS) {
        for (let i = 0; i < 9; i++) {
          list.push(
            new THREE.Matrix4().makeTranslation(
              side * (HALF_WIDTH - 0.06),
              HEIGHT / 2,
              bay - 1.65 + (i - 4) * 0.11
            )
          );
        }
      }
    }
    return list;
  }, []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, matrices.length]} receiveShadow>
      <boxGeometry args={[0.12, HEIGHT, 0.055]} />
      <meshStandardMaterial map={wood} roughness={0.5} />
    </instancedMesh>
  );
}

function Sconce({ side, z, glow }: { side: number; z: number; glow: THREE.Texture }) {
  const x = side * (HALF_WIDTH - 0.2);
  return (
    <group position={[x, 4.1, z]} rotation={[0, -side * (Math.PI / 2), 0]}>
      <mesh>
        <cylinderGeometry args={[0.075, 0.075, 0.42, 24]} />
        <meshStandardMaterial color="#c79a63" metalness={1} roughness={0.28} />
      </mesh>
      {[0.215, -0.215].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.012, 24]} />
          <meshBasicMaterial color={[3, 1.9, 1]} toneMapped={false} />
        </mesh>
      ))}
      {[0.8, -0.8].map((y) => (
        <mesh key={y} position={[0, y, -0.045]}>
          <planeGeometry args={[1.5, 3]} />
          <meshBasicMaterial
            map={glow}
            color="#ff9a4d"
            transparent
            opacity={0.55}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function Walls({
  fabric,
  wood,
  glow,
}: {
  fabric: THREE.Texture;
  wood: THREE.Texture;
  glow: THREE.Texture;
}) {
  const panel = useMemo(() => new RoundedBoxGeometry(0.12, 2.1, 1.95, 4, 0.05), []);
  const depth = BACK_Z - FRONT_Z;

  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * (HALF_WIDTH + 0.1), HEIGHT / 2, 0.4]} receiveShadow>
            <boxGeometry args={[0.2, HEIGHT, depth]} />
            <meshStandardMaterial color="#1b161f" roughness={0.95} />
          </mesh>
          {BAYS.map((z) => (
            <group key={z}>
              {[1.25, 3.5, 5.75].map((y) => (
                <mesh
                  key={y}
                  geometry={panel}
                  position={[side * (HALF_WIDTH - 0.05), y, z]}
                  receiveShadow
                >
                  <meshStandardMaterial
                    color="#3a2531"
                    roughness={0.95}
                    bumpMap={fabric}
                    bumpScale={0.8}
                  />
                </mesh>
              ))}
              <Sconce side={side} z={z} glow={glow} />
            </group>
          ))}
        </group>
      ))}
      <Slats wood={wood} />

      <mesh position={[0, HEIGHT / 2, FRONT_Z]}>
        <planeGeometry args={[HALF_WIDTH * 2, HEIGHT]} />
        <meshStandardMaterial color="#0b090d" roughness={1} />
      </mesh>
      <mesh position={[0, HEIGHT / 2, BACK_Z]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[HALF_WIDTH * 2, HEIGHT]} />
        <meshStandardMaterial color="#2a1c25" roughness={0.95} />
      </mesh>
    </group>
  );
}

function curtainGeometry() {
  const geo = new THREE.PlaneGeometry(1.4, HEIGHT - 0.35, 120, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, Math.sin(x * 23) * 0.11 + Math.sin(x * 51) * 0.025);
  }
  geo.computeVertexNormals();
  return geo;
}

function Stage({ wood }: { wood: THREE.Texture }) {
  const curtain = useMemo(curtainGeometry, []);
  const exit = useMemo(exitTexture, []);

  return (
    <group>
      <mesh position={[0, 0.3, -9.3]} castShadow receiveShadow>
        <boxGeometry args={[HALF_WIDTH * 2, 0.6, 2.6]} />
        <meshStandardMaterial color="#120e13" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.57, -7.99]}>
        <boxGeometry args={[HALF_WIDTH * 2, 0.07, 0.05]} />
        <meshStandardMaterial map={wood} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.51, -7.985]}>
        <boxGeometry args={[HALF_WIDTH * 2 - 0.4, 0.015, 0.02]} />
        <meshBasicMaterial color={[1, 0.5, 0.18]} toneMapped={false} />
      </mesh>

      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh geometry={curtain} position={[side * 6.55, HEIGHT / 2 + 0.15, -8.95]}>
            <meshPhysicalMaterial
              color="#6d1024"
              roughness={0.85}
              sheen={1}
              sheenColor="#c94a5f"
              sheenRoughness={0.5}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh
            position={[side * (HALF_WIDTH - 0.16), 2.75, -7.3]}
            rotation={[0, -side * (Math.PI / 2), 0]}
          >
            <planeGeometry args={[0.62, 0.23]} />
            <meshBasicMaterial map={exit} />
          </mesh>
        </group>
      ))}

      <mesh position={[0, HEIGHT - 0.35, -8.5]} castShadow>
        <boxGeometry args={[HALF_WIDTH * 2, 0.7, 0.35]} />
        <meshStandardMaterial color="#160f15" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Projector({ glow }: { glow: THREE.Texture }) {
  return (
    <group>
      <mesh position={[0, 6.1, BACK_Z - 0.03]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.7, 0.4]} />
        <meshBasicMaterial color={[2, 1.8, 1.6]} toneMapped={false} />
      </mesh>
      <mesh position={[0, 6.1, BACK_Z - 0.06]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.6, 2]} />
        <meshBasicMaterial
          map={glow}
          color="#ffcfa8"
          transparent
          opacity={0.6}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function roundedRect(w: number, d: number, r: number) {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = d / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

function Ceiling() {
  const { panel, cove, stars } = useMemo(() => {
    const inner = roundedRect(9.8, 14.2, 1.6);
    const outer = roundedRect(10.3, 14.7, 1.85);
    outer.holes.push(new THREE.Path(inner.getPoints(16)));

    const rand = seeded(33);
    const points: number[] = [];
    for (let i = 0; i < 260; i++) {
      points.push((rand() - 0.5) * 9, HEIGHT - 0.345, 1 + (rand() - 0.5) * 13);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));

    return {
      panel: new THREE.ExtrudeGeometry(inner, { depth: 0.12, bevelEnabled: false }),
      cove: new THREE.ExtrudeGeometry(outer, { depth: 0.04, bevelEnabled: false }),
      stars: starGeo,
    };
  }, []);

  return (
    <group>
      <mesh position={[0, HEIGHT, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALF_WIDTH * 2, BACK_Z - FRONT_Z]} />
        <meshStandardMaterial color="#1d161c" roughness={0.95} />
      </mesh>
      <mesh geometry={panel} position={[0, HEIGHT - 0.2, 1]} rotation={[Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color="#0d0c15" roughness={0.9} />
      </mesh>
      <mesh geometry={cove} position={[0, HEIGHT - 0.2, 1]} rotation={[Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color={[1, 0.5, 0.18]} toneMapped={false} />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial color="#dfe8ff" size={0.035} sizeAttenuation toneMapped={false} />
      </points>
    </group>
  );
}

function Lighting() {
  return (
    <>
      <hemisphereLight args={["#ffd9bd", "#2b2440", 0.45]} />
      {[-3.5, 3.5].map((x) =>
        [-2.5, 5].map((z) => (
          <pointLight
            key={`${x}${z}`}
            position={[x, 6.2, z]}
            intensity={22}
            distance={15}
            color="#ffbd87"
          />
        ))
      )}
      <Environment resolution={64} frames={1} environmentIntensity={0.35}>
        <color attach="background" args={["#08070c"]} />
        <Lightformer position={[0, 3, -8]} scale={[11, 5, 1]} intensity={2.5} color="#ff9c78" />
        <Lightformer
          position={[0, 7, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8, 12, 1]}
          intensity={1.2}
          color="#ffca9a"
        />
      </Environment>
    </>
  );
}

// ------------------------------------------------------------
// CAMERA RIG (exact cineverse glide + Seat View + Walk)
// ------------------------------------------------------------

const OVERVIEW_POSITION = new THREE.Vector3(3.8, 5.7, 10.2);
const OVERVIEW_TARGET = new THREE.Vector3(0, 2.3, -4.5);
const SCREEN_CENTRE = new THREE.Vector3(0, SCREEN_Y, SCREEN_Z);

function CameraRig() {
  const camera = useThree((s) => s.camera);
  const selectedSeatId = useStore((s) => s.selectedSeatId);
  const cameraMode = useStore((s) => s.cameraMode);
  const cameraMoveNonce = useStore((s) => s.cameraMoveNonce);
  const activeWalkSpotId = useStore((s) => s.activeWalkSpotId);

  const seat = cameraMode === "seat" && selectedSeatId ? VISUAL_SEAT_MAP.get(selectedSeatId) ?? null : null;

  const [moving, setMoving] = useState(false);
  const look = useRef(OVERVIEW_TARGET.clone());
  const move = useRef({
    t: 1,
    duration: 1.6,
    fromPosition: new THREE.Vector3(),
    midPosition: new THREE.Vector3(),
    toPosition: new THREE.Vector3(),
    fromLook: new THREE.Vector3(),
    midLook: new THREE.Vector3(),
    toLook: new THREE.Vector3(),
  });

  useEffect(() => {
    const m = move.current;
    const ahead = new THREE.Vector3();
    camera.getWorldDirection(ahead);
    m.fromPosition.copy(camera.position);
    m.fromLook.copy(camera.position).addScaledVector(ahead, 10);

    if (seat) {
      const dest = eyeOf(seat);
      m.toPosition.copy(dest);
      m.toLook.copy(SCREEN_CENTRE);

      // Walk/turn waypoint through the nearest aisle so the camera visibly turns into the row & seat
      const nearestAisleX = seat.x <= 0 ? -2.6 : 2.6;
      const midZ = Math.min(BACK_Z - 1.1, Math.max(FIRST_ROW_Z - 1.0, (m.fromPosition.z + dest.z) * 0.5));
      m.midPosition.set(
        nearestAisleX,
        Math.max(m.fromPosition.y, dest.y) + 0.75,
        midZ
      );
      // Mid-journey gaze turns clearly toward the target row/seat before sweeping to the screen
      m.midLook.set(seat.x, seat.y + 0.85, seat.z - 0.6);
      m.duration = 1.65;
    } else if (cameraMode === "walk") {
      const idx = Math.max(0, WALK_SPOTS.findIndex((w) => w.id === activeWalkSpotId));
      const walkPositions: Array<[number, number, number]> = [
        [-5.5, 1.7, -6.5],
        [-2.6, 1.7, -5.5],
        [-2.6, 2.5, 2.0],
        [-2.6, 3.8, 8.5],
        [0, 5.4, 9.8],
      ];
      const pos = walkPositions[idx % walkPositions.length];
      m.toPosition.set(...pos);
      m.toLook.copy(SCREEN_CENTRE);
      m.midPosition.lerpVectors(m.fromPosition, m.toPosition, 0.5);
      m.midLook.lerpVectors(m.fromLook, m.toLook, 0.5);
      m.duration = 1.3;
    } else {
      m.toPosition.copy(OVERVIEW_POSITION);
      m.toLook.copy(OVERVIEW_TARGET);
      m.midPosition.lerpVectors(m.fromPosition, m.toPosition, 0.5);
      m.midPosition.y += 0.6;
      m.midLook.lerpVectors(m.fromLook, m.toLook, 0.5);
      m.duration = 1.35;
    }

    m.t = prefersReducedMotion() ? 0.999 : 0;
    setMoving(true);
  }, [seat, cameraMode, cameraMoveNonce, activeWalkSpotId, camera]);

  useFrame((_, delta) => {
    const m = move.current;
    if (!moving) return;
    m.t = Math.min(1, m.t + Math.min(delta, 0.05) / m.duration);
    // Smooth ease-in-out cubic
    const k = m.t < 0.5 ? 4 * m.t * m.t * m.t : 1 - Math.pow(-2 * m.t + 2, 3) / 2;
    const inv = 1 - k;

    // Quadratic Bezier arc for position (curves through aisle and turns into the seat)
    camera.position.set(
      inv * inv * m.fromPosition.x + 2 * inv * k * m.midPosition.x + k * k * m.toPosition.x,
      inv * inv * m.fromPosition.y + 2 * inv * k * m.midPosition.y + k * k * m.toPosition.y,
      inv * inv * m.fromPosition.z + 2 * inv * k * m.midPosition.z + k * k * m.toPosition.z
    );

    // Quadratic Bezier sweep for lookAt (turns toward the seat, then turns smoothly onto the screen)
    look.current.set(
      inv * inv * m.fromLook.x + 2 * inv * k * m.midLook.x + k * k * m.toLook.x,
      inv * inv * m.fromLook.y + 2 * inv * k * m.midLook.y + k * k * m.toLook.y,
      inv * inv * m.fromLook.z + 2 * inv * k * m.midLook.z + k * k * m.toLook.z
    );
    camera.lookAt(look.current);
    if (m.t >= 1) setMoving(false);
  });

  const target = useMemo(() => {
    if (seat) {
      const eye = eyeOf(seat);
      return eye.add(SCREEN_CENTRE.clone().sub(eye).normalize().multiplyScalar(0.05));
    }
    return OVERVIEW_TARGET.clone();
  }, [seat]);

  if (moving) return null;

  return seat ? (
    <OrbitControls
      key={`seat-${seat.id}`}
      target={target}
      enablePan={false}
      enableZoom={false}
      rotateSpeed={-0.35}
      minPolarAngle={0.7}
      maxPolarAngle={2.3}
    />
  ) : (
    <OrbitControls
      key="overview"
      target={target}
      enablePan={false}
      minDistance={8}
      maxDistance={15.6}
      minAzimuthAngle={-0.45}
      maxAzimuthAngle={0.45}
      minPolarAngle={1.22}
      maxPolarAngle={1.45}
      rotateSpeed={0.4}
    />
  );
}

function Theatre() {
  const textures = useMemo(
    () => ({
      fabric: fabricTexture(),
      carpet: carpetTexture(),
      wood: woodTexture(),
      glow: glowTexture(),
    }),
    []
  );
  const still = useMemo(prefersReducedMotion, []);

  return (
    <>
      <color attach="background" args={["#050409"]} />
      <Lighting />
      <Walls fabric={textures.fabric} wood={textures.wood} glow={textures.glow} />
      <Ceiling />
      <SteppedFloor carpet={textures.carpet} glow={textures.glow} />
      <Stage wood={textures.wood} />
      <CinemaScreen glow={textures.glow} />
      <Projector glow={textures.glow} />
      <CinemaSeats fabric={textures.fabric} />
      {!still && (
        <Sparkles
          count={70}
          position={[0, 4.6, 1]}
          scale={[7, 2.4, 14]}
          size={1.3}
          speed={0.15}
          opacity={0.35}
          color="#ffe2c8"
        />
      )}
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

export function CineverseTheatre() {
  const setWebglFailed = useStore((s) => s.setWebglFailed);

  return (
    <WebGLErrorBoundary onError={setWebglFailed}>
      <Canvas
        shadows="percentage"
        dpr={[1, 1.75]}
        camera={{ position: OVERVIEW_POSITION.toArray(), fov: 60, near: 0.05, far: 60 }}
        gl={{ antialias: true, toneMappingExposure: 1.1 }}
        onCreated={({ camera }) => camera.lookAt(OVERVIEW_TARGET)}
        aria-hidden="true"
      >
        <Theatre />
        <CameraRig />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
