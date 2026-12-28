import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ALL_SEATS, SeatData } from '../../shared/hall';
import { SeatColorMode, useVenueStore } from '../store';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function rbox(
  w: number,
  h: number,
  d: number,
  radius: number,
  position: [number, number, number],
  tilt = 0
) {
  const g = new RoundedBoxGeometry(w, h, d, 3, radius);
  if (tilt) g.rotateX(tilt);
  g.translate(...position);
  return g;
}

function merge(parts: THREE.BufferGeometry[]) {
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
}

/**
 * Cineverse-grade sculpted stadium concert chair built from RoundedBoxGeometry:
 * 3 merged meshes (upholstery, molded outer shell, brushed metal accents)
 * drawing all ~618 arena seats in just 3 draw calls!
 * Faces -Z locally; rotated per seat by seat.yaw toward the concert stage.
 */
function buildSculptedSeatGeometry() {
  const upholstery = merge([
    rbox(0.5, 0.14, 0.5, 0.055, [0, 0.43, -0.02], 0.05), // contoured cushion
    rbox(0.48, 0.34, 0.13, 0.055, [0, 0.66, 0.22], 0.15), // lower back
    rbox(0.46, 0.24, 0.12, 0.05, [0, 0.92, 0.26], 0.14), // upper back
    rbox(0.36, 0.14, 0.12, 0.05, [0, 1.08, 0.28], 0.08), // headrest bolster
  ]);

  const shell = merge([
    rbox(0.51, 0.72, 0.045, 0.018, [0, 0.76, 0.325], 0.14), // molded seat back shell
    rbox(0.46, 0.05, 0.44, 0.02, [0, 0.33, 0]), // under-seat pan
    rbox(0.08, 0.34, 0.32, 0.025, [-0.29, 0.17, 0.04]), // left stanchion leg
    rbox(0.08, 0.34, 0.32, 0.025, [0.29, 0.17, 0.04]), // right stanchion leg
    rbox(0.075, 0.05, 0.44, 0.02, [-0.29, 0.61, 0]), // left armrest
    rbox(0.075, 0.05, 0.44, 0.02, [0.29, 0.61, 0]), // right armrest
  ]);

  const metal = merge([
    rbox(0.06, 0.03, 0.008, 0.002, [0, 1.03, 0.36], 0.14), // seat number brass plate
  ]);

  return { upholstery, shell, metal };
}

const dummy = new THREE.Object3D();
const colorTmp = new THREE.Color();

function getSeatColorHex(
  seat: SeatData,
  colorMode: SeatColorMode,
  isActive: boolean,
  isInCart: boolean,
  isHovered: boolean
): string {
  if (seat.isBooked) return '#11131a';
  if (isActive || isInCart) return '#27b86a';
  if (isHovered) return '#dfb260';

  if (colorMode === 'realistic') {
    // Cohesive, moody, luxury matte dark concert arena palette (zero rainbow clutter!)
    if (seat.isVip) return '#3f1b26'; // deep oxblood-burgundy velvet for VIP lounges & deck
    if (seat.tierBand === 'platinum') return '#2b2833'; // smoked charcoal-pewter for Platinum
    return '#1f232d'; // sleek matte obsidian-charcoal stadium upholstery
  }

  // Understated, low-saturation architectural tier shading (refined, NOT overly colorful!)
  switch (seat.tierBand) {
    case 'green':
      return '#2e4039'; // muted deep slate-sage
    case 'blue':
      return '#2a3748'; // muted deep steel-navy
    case 'yellow':
      return '#453c30'; // muted warm bronze-taupe
    case 'red':
      return '#422932'; // muted deep wine-charcoal
    case 'platinum':
      return '#4a3a33'; // muted warm pewter-bronze
    case 'vip':
      return '#521e2e'; // rich oxblood-burgundy
    case 'charcoal':
    default:
      return '#2c303b';
  }
}

export function Seats({ fabric }: { fabric: THREE.Texture }) {
  const mode = useVenueStore((s) => s.mode);
  const seatColorMode = useVenueStore((s) => s.seatColorMode);
  const activeSeatId = useVenueStore((s) => s.activeSeatId);
  const hoveredSeatId = useVenueStore((s) => s.hoveredSeatId);
  const cartSeatIds = useVenueStore((s) => s.cartSeatIds);
  const enterSeatView = useVenueStore((s) => s.enterSeatView);
  const setHoveredSeat = useVenueStore((s) => s.setHoveredSeat);

  const upholsteryRef = useRef<THREE.InstancedMesh>(null);
  const shellRef = useRef<THREE.InstancedMesh>(null);
  const metalRef = useRef<THREE.InstancedMesh>(null);
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);

  const geometry = useMemo(buildSculptedSeatGeometry, []);
  const bookedSeats = useMemo(() => ALL_SEATS.filter((s) => s.isBooked), []);

  useEffect(() => {
    return () => {
      geometry.upholstery.dispose();
      geometry.shell.dispose();
      geometry.metal.dispose();
    };
  }, [geometry]);

  const hiddenSeatId = mode === 'seat' ? activeSeatId : null;

  // Position & rotate all ~618 arena seats accurately toward the concert stage
  useLayoutEffect(() => {
    const meshes = [upholsteryRef.current, shellRef.current, metalRef.current];
    if (meshes.some((m) => !m)) return;

    ALL_SEATS.forEach((s, idx) => {
      const hidden = s.id === hiddenSeatId;
      const scale = hidden ? 0 : s.isVip ? 1.08 : 1.0;

      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();

      meshes[0]!.setMatrixAt(idx, dummy.matrix);
      meshes[1]!.setMatrixAt(idx, dummy.matrix);
      meshes[2]!.setMatrixAt(idx, dummy.matrix);
    });

    meshes.forEach((m) => {
      m!.instanceMatrix.needsUpdate = true;
      m!.computeBoundingSphere();
    });
  }, [hiddenSeatId]);

  // Subtle realistic per-seat wear variation (cineverse technique!) + hover/active color
  useLayoutEffect(() => {
    const mesh = upholsteryRef.current;
    if (!mesh) return;
    const rand = seeded(5);

    ALL_SEATS.forEach((s, idx) => {
      const wear = 0.88 + rand() * 0.24;
      const isActive = s.id === activeSeatId;
      const isInCart = cartSeatIds.includes(s.id);
      const isHovered = s.id === hoveredSeatId;
      const hex = getSeatColorHex(s, seatColorMode, isActive, isInCart, isHovered);

      colorTmp.set(hex);
      if (!isActive && !isInCart && !isHovered) {
        colorTmp.multiplyScalar(wear);
      }
      mesh.setColorAt(idx, colorTmp);
    });

    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [seatColorMode, activeSeatId, hoveredSeatId, cartSeatIds]);

  // Subtle dark silhouettes in booked seats (visible in Seat View for authentic crowd scale!)
  useLayoutEffect(() => {
    const tMesh = torsoRef.current;
    const hMesh = headRef.current;
    if (!tMesh || !hMesh) return;

    bookedSeats.forEach((s, idx) => {
      dummy.position.set(s.x, s.y + 0.82, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tMesh.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(s.x, s.y + 1.18, s.z);
      dummy.scale.set(1, 1.08, 1);
      dummy.updateMatrix();
      hMesh.setMatrixAt(idx, dummy.matrix);
    });

    tMesh.instanceMatrix.needsUpdate = true;
    hMesh.instanceMatrix.needsUpdate = true;
  }, [bookedSeats]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    const seat = ALL_SEATS[e.instanceId];
    if (!seat || seat.isBooked) {
      document.body.style.cursor = 'not-allowed';
      setHoveredSeat(null);
      return;
    }
    document.body.style.cursor = 'pointer';
    setHoveredSeat(seat.id);
  };

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto';
    setHoveredSeat(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    if (e.instanceId === undefined) return;
    const seat = ALL_SEATS[e.instanceId];
    if (!seat || seat.isBooked) return;
    enterSeatView(seat.id);
  };

  return (
    <group>
      {/* Sculpted Physical Upholstery with Woven Fabric Bump & Sheen (cineverse look!) */}
      <instancedMesh
        ref={upholsteryRef}
        args={[geometry.upholstery, undefined, ALL_SEATS.length]}
        castShadow
        receiveShadow
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <meshPhysicalMaterial
          roughness={0.82}
          bumpMap={fabric}
          bumpScale={0.5}
          sheen={0.85}
          sheenRoughness={0.5}
          sheenColor="#8a94b8"
        />
      </instancedMesh>

      {/* Molded Seat Shells & Armrests */}
      <instancedMesh
        ref={shellRef}
        args={[geometry.shell, undefined, ALL_SEATS.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#191c24" roughness={0.45} metalness={0.2} />
      </instancedMesh>

      {/* Metallic Seat Number Plates */}
      <instancedMesh ref={metalRef} args={[geometry.metal, undefined, ALL_SEATS.length]}>
        <meshStandardMaterial color="#d4ba8b" roughness={0.25} metalness={1} />
      </instancedMesh>

      {/* Understated Crowd Silhouettes in Booked Seats */}
      <instancedMesh ref={torsoRef} args={[undefined, undefined, bookedSeats.length]}>
        <capsuleGeometry args={[0.16, 0.22, 6, 10]} />
        <meshStandardMaterial color="#14161e" roughness={0.94} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, bookedSeats.length]}>
        <sphereGeometry args={[0.11, 10, 10]} />
        <meshStandardMaterial color="#191c25" roughness={0.9} />
      </instancedMesh>
    </group>
  );
}
