import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SEATS, TALL_VISITORS } from "../../shared/hall.ts";
import { evaluateSeat } from "../../shared/rating.ts";
import { useStore } from "../store.ts";

function box(
  w: number,
  h: number,
  d: number,
  radius: number,
  position: [number, number, number],
  tilt = 0
) {
  const g = new RoundedBoxGeometry(w, h, d, 3, radius);
  g.rotateX(tilt);
  g.translate(...position);
  return g;
}

function merge(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  parts.forEach((p) => p.dispose());
  return merged;
}

// Plush velvet cinema seat adapted from cineverse, facing -Z
function buildSeatGeometry() {
  const upholstery = merge([
    box(0.54, 0.16, 0.54, 0.06, [0, 0.44, -0.02], 0.05),
    box(0.52, 0.32, 0.14, 0.06, [0, 0.65, 0.25], 0.14),
    box(0.52, 0.25, 0.13, 0.05, [0, 0.92, 0.29], 0.14),
    box(0.4, 0.16, 0.14, 0.05, [0, 1.1, 0.31], 0.1),
  ]);

  const shell = merge([
    box(0.55, 0.76, 0.05, 0.02, [0, 0.78, 0.36], 0.13),
    box(0.48, 0.06, 0.48, 0.02, [0, 0.34, 0]),
    box(0.09, 0.34, 0.34, 0.025, [-0.33, 0.17, 0.05]),
    box(0.09, 0.34, 0.34, 0.025, [0.33, 0.17, 0.05]),
    box(0.075, 0.32, 0.38, 0.025, [-0.33, 0.45, 0.05]),
    box(0.075, 0.32, 0.38, 0.025, [0.33, 0.45, 0.05]),
    box(0.095, 0.05, 0.48, 0.02, [-0.33, 0.64, 0]),
    box(0.095, 0.05, 0.48, 0.02, [0.33, 0.64, 0]),
  ]);

  const ring = new THREE.TorusGeometry(0.04, 0.007, 8, 20);
  ring.rotateX(Math.PI / 2);
  ring.translate(0.33, 0.67, -0.16);
  const plate = box(0.07, 0.032, 0.008, 0.003, [0, 1.06, 0.4], 0.13);
  const metal = merge([ring, plate]);

  return { upholstery, shell, metal };
}

const COLOR_BOOKED = new THREE.Color("#494452");
const COLOR_HELD = new THREE.Color("#9333ea");
const COLOR_SELECTED = new THREE.Color("#f5b942");
const COLOR_RED = new THREE.Color("#dc2626");
const COLOR_YELLOW = new THREE.Color("#eab308");
const COLOR_GREEN = new THREE.Color("#22c55e");

function ratingToColor(rating: number, target: THREE.Color): THREE.Color {
  const r = Math.max(1, Math.min(5, rating));
  if (r <= 3) {
    return target.copy(COLOR_RED).lerp(COLOR_YELLOW, (r - 1) / 2);
  }
  return target.copy(COLOR_YELLOW).lerp(COLOR_GREEN, (r - 3) / 2);
}

export function Seats({ fabric }: { fabric: THREE.Texture }) {
  const upholsteryRef = useRef<THREE.InstancedMesh>(null);
  const shellRef = useRef<THREE.InstancedMesh>(null);
  const metalRef = useRef<THREE.InstancedMesh>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  const booked = useStore((s) => s.booked);
  const held = useStore((s) => s.held);
  const sessionId = useStore((s) => s.sessionId);
  const feedback = useStore((s) => s.feedback);
  const needs = useStore((s) => s.needs);
  const stepFree = useStore((s) => s.stepFree);
  const wheelchair = useStore((s) => s.wheelchair);
  const selectedSeatId = useStore((s) => s.selectedSeatId);
  const cameraMode = useStore((s) => s.cameraMode);
  const options = useStore((s) => s.options);
  const activeOptionIndex = useStore((s) => s.activeOptionIndex);
  const selectSeat = useStore((s) => s.selectSeat);

  const geometry = useMemo(buildSeatGeometry, []);

  useEffect(() => {
    return () => {
      geometry.upholstery.dispose();
      geometry.shell.dispose();
      geometry.metal.dispose();
    };
  }, [geometry]);

  const bookedSet = useMemo(() => new Set(booked), [booked]);
  const heldMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const h of held) m.set(h.seatId, h.sessionId);
    return m;
  }, [held]);

  const suggestedIds = useMemo(() => {
    const opt = options[activeOptionIndex] ?? options[0];
    return new Set(opt ? opt.seatIds : []);
  }, [options, activeOptionIndex]);

  // Update instance transforms (hide selected seat in Seat View, hide wheelchair spaces unless requested)
  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    for (const mesh of [upholsteryRef.current, shellRef.current, metalRef.current]) {
      if (!mesh) continue;
      SEATS.forEach((s, i) => {
        const hideSelected = cameraMode === "seat" && s.id === selectedSeatId;
        const hideWheelchair = s.isWheelchair && !wheelchair;
        if (hideSelected || hideWheelchair) {
          dummy.position.set(0, -100, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
        } else {
          dummy.position.set(s.x, s.floorY, s.z);
          dummy.scale.set(1, 1, 1);
        }
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [cameraMode, selectedSeatId, wheelchair]);

  // Update seat colours from rating / booked / held / selected
  useLayoutEffect(() => {
    const mesh = upholsteryRef.current;
    if (!mesh) return;
    const color = new THREE.Color();
    const prefs = { needs, stepFree, wheelchair };

    SEATS.forEach((s, i) => {
      if (s.id === selectedSeatId) {
        color.copy(COLOR_SELECTED);
      } else if (bookedSet.has(s.id)) {
        color.copy(COLOR_BOOKED);
      } else if (heldMap.has(s.id)) {
        color.copy(COLOR_HELD);
      } else {
        const ev = evaluateSeat(s.id, prefs, feedback);
        ratingToColor(ev.rating, color);
        if (i === hovered) {
          color.lerp(new THREE.Color("#ffffff"), 0.28);
        }
      }
      mesh.setColorAt(i, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [bookedSet, heldMap, feedback, needs, stepFree, wheelchair, selectedSeatId, hovered]);

  useEffect(() => {
    if (hovered === null) {
      document.body.style.cursor = "auto";
      return;
    }
    const s = SEATS[hovered];
    const blocked =
      !s ||
      (s.isWheelchair && !wheelchair) ||
      bookedSet.has(s.id) ||
      (heldMap.has(s.id) && heldMap.get(s.id) !== sessionId);
    document.body.style.cursor = blocked ? "not-allowed" : "pointer";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered, bookedSet, heldMap, sessionId, wheelchair]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 5 || e.instanceId === undefined) return;
    const s = SEATS[e.instanceId];
    if (!s) return;
    if (s.isWheelchair && !wheelchair) return;
    if (bookedSet.has(s.id)) return;
    if (heldMap.has(s.id) && heldMap.get(s.id) !== sessionId) return;
    selectSeat(s.id, true);
  };

  // Seated people silhouettes in booked seats only (no faces; tall visitors higher)
  const bookedSeatsList = useMemo(
    () => SEATS.filter((s) => bookedSet.has(s.id)),
    [bookedSet]
  );

  // Suggested seat outlines (white highlight ring under/around suggested seats)
  const suggestedSeatsList = useMemo(
    () => SEATS.filter((s) => suggestedIds.has(s.id) && !(cameraMode === "seat" && s.id === selectedSeatId)),
    [suggestedIds, cameraMode, selectedSeatId]
  );

  return (
    <group>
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
          args={[geometry.upholstery, undefined, SEATS.length]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            roughness={0.82}
            bumpMap={fabric}
            bumpScale={0.45}
            sheen={0.8}
            sheenRoughness={0.5}
            sheenColor="#ffffff"
          />
        </instancedMesh>
        <instancedMesh
          ref={shellRef}
          args={[geometry.shell, undefined, SEATS.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#251d22" roughness={0.48} metalness={0.15} />
        </instancedMesh>
        <instancedMesh ref={metalRef} args={[geometry.metal, undefined, SEATS.length]}>
          <meshStandardMaterial color="#d9b98a" roughness={0.28} metalness={0.95} />
        </instancedMesh>
      </group>

      {/* Suggested seats: bright white outline rings */}
      {suggestedSeatsList.map((s) => (
        <group key={`sug-${s.id}`} position={[s.x, s.floorY + 0.03, s.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.38, 0.46, 28]} />
            <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.24, 0.29]}>
            <boxGeometry args={[0.58, 0.05, 0.05]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Wheelchair space floor pad when wheelchair mode is active */}
      {wheelchair &&
        SEATS.filter((s) => s.isWheelchair).map((s) => (
          <mesh
            key={`wc-${s.id}`}
            position={[s.x, s.floorY + 0.02, s.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.85, 0.95]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} />
          </mesh>
        ))}

      {/* Seated people silhouettes in booked seats only (no faces) */}
      {bookedSeatsList.map((s) => {
        const tall = TALL_VISITORS.has(s.id);
        const headY = s.floorY + (tall ? 1.29 : 1.17);
        return (
          <group key={`person-${s.id}`} position={[s.x, 0, s.z + 0.06]}>
            {/* Torso */}
            <mesh position={[0, s.floorY + (tall ? 0.88 : 0.8), 0]} castShadow>
              <capsuleGeometry args={[0.17, tall ? 0.34 : 0.26, 6, 10]} />
              <meshStandardMaterial color="#1f1b26" roughness={0.9} />
            </mesh>
            {/* Head (no face) */}
            <mesh position={[0, headY, 0]} castShadow>
              <sphereGeometry args={[0.125, 14, 14]} />
              <meshStandardMaterial color="#2a2432" roughness={0.85} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
