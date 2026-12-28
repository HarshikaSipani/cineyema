import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { SCREEN, SEAT_MAP, WALK_SPOTS } from "../../shared/hall.ts";
import { prefersReducedMotion } from "./textures.ts";
import { useStore } from "../store.ts";

const OVERVIEW_POS = new THREE.Vector3(0, 7.6, 20.6);
const OVERVIEW_TARGET = new THREE.Vector3(0, 2.8, 8.5);
const SCREEN_CENTRE = new THREE.Vector3(
  SCREEN.center.x,
  SCREEN.center.y,
  SCREEN.center.z
);

const DEG2RAD = Math.PI / 180;

export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);

  const cameraMode = useStore((s) => s.cameraMode);
  const selectedSeatId = useStore((s) => s.selectedSeatId);
  const cameraFocusTarget = useStore((s) => s.cameraFocusTarget);
  const activeWalkSpotId = useStore((s) => s.activeWalkSpotId);

  const [moving, setMoving] = useState(false);
  const lookRef = useRef(OVERVIEW_TARGET.clone());
  const animRef = useRef({
    elapsed: 1.2,
    duration: 1.2,
    fromPos: OVERVIEW_POS.clone(),
    fromLook: OVERVIEW_TARGET.clone(),
    toPos: OVERVIEW_POS.clone(),
    toLook: OVERVIEW_TARGET.clone(),
    rise: 0,
  });

  // Trigger smooth 1.2s camera transition whenever mode, seat, walk spot, or agent focus changes
  useEffect(() => {
    const a = animRef.current;
    const ahead = new THREE.Vector3();
    camera.getWorldDirection(ahead);
    a.fromPos.copy(camera.position);
    a.fromLook.copy(camera.position).addScaledVector(ahead, 10);

    if (cameraMode === "seat" && selectedSeatId) {
      const seat = SEAT_MAP.get(selectedSeatId);
      if (seat) {
        a.toPos.set(seat.x, seat.eyeY, seat.z);
        a.toLook.copy(SCREEN_CENTRE);
        a.duration = 1.2;
        a.rise = 0.35;
      }
    } else if (cameraMode === "walk") {
      const spot = WALK_SPOTS.find((w) => w.id === activeWalkSpotId) ?? WALK_SPOTS[0];
      a.toPos.set(spot.position.x, spot.position.y + 1.6, spot.position.z);
      a.toLook.set(spot.lookAt.x, spot.lookAt.y, spot.lookAt.z);
      a.duration = 1.2;
      a.rise = 0;
    } else if (cameraFocusTarget) {
      const [fx, fy, fz] = cameraFocusTarget;
      a.toPos.set(fx * 0.6, Math.min(7.8, fy + 4.4), Math.min(21.2, fz + 5.2));
      a.toLook.set(fx, fy, fz);
      a.duration = 1.0;
      a.rise = 0;
    } else {
      a.toPos.copy(OVERVIEW_POS);
      a.toLook.copy(OVERVIEW_TARGET);
      a.duration = 1.2;
      a.rise = 0;
    }

    if (prefersReducedMotion()) {
      camera.position.copy(a.toPos);
      lookRef.current.copy(a.toLook);
      camera.lookAt(a.toLook);
      a.elapsed = a.duration;
      setMoving(false);
      invalidate();
      return;
    }

    a.elapsed = 0;
    setMoving(true);
    invalidate();
  }, [cameraMode, selectedSeatId, activeWalkSpotId, cameraFocusTarget, camera, invalidate]);

  useFrame((_, delta) => {
    if (!moving) return;
    const a = animRef.current;
    a.elapsed = Math.min(a.duration, a.elapsed + Math.min(delta, 0.05));
    const t = a.elapsed / a.duration;
    // Ease-in-out cubic
    const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    camera.position.lerpVectors(a.fromPos, a.toPos, k);
    if (a.rise > 0) {
      camera.position.y += Math.sin(k * Math.PI) * a.rise;
    }
    lookRef.current.lerpVectors(a.fromLook, a.toLook, k);
    camera.lookAt(lookRef.current);
    invalidate();

    if (t >= 1) {
      setMoving(false);
    }
  });

  // Compute Seat View look-around limits: ±70° sideways, ±35° up/down
  const seatLookConfig = useMemo(() => {
    if (cameraMode !== "seat" || !selectedSeatId) return null;
    const seat = SEAT_MAP.get(selectedSeatId);
    if (!seat) return null;
    const eye = new THREE.Vector3(seat.x, seat.eyeY, seat.z);
    const dir = SCREEN_CENTRE.clone().sub(eye).normalize();
    const target = eye.clone().addScaledVector(dir, 0.06);
    // Vector from target to camera is -dir
    const back = dir.clone().negate();
    const baseAzimuth = Math.atan2(back.x, back.z);
    const basePolar = Math.acos(THREE.MathUtils.clamp(back.y, -1, 1));
    return {
      target,
      minAzimuth: baseAzimuth - 70 * DEG2RAD,
      maxAzimuth: baseAzimuth + 70 * DEG2RAD,
      minPolar: Math.max(0.1, basePolar - 35 * DEG2RAD),
      maxPolar: Math.min(Math.PI - 0.1, basePolar + 35 * DEG2RAD),
    };
  }, [cameraMode, selectedSeatId]);

  const walkLookTarget = useMemo(() => {
    if (cameraMode !== "walk") return null;
    const spot = WALK_SPOTS.find((w) => w.id === activeWalkSpotId) ?? WALK_SPOTS[0];
    const eye = new THREE.Vector3(spot.position.x, spot.position.y + 1.6, spot.position.z);
    const look = new THREE.Vector3(spot.lookAt.x, spot.lookAt.y, spot.lookAt.z);
    const dir = look.sub(eye).normalize();
    return eye.addScaledVector(dir, 0.06);
  }, [cameraMode, activeWalkSpotId]);

  if (moving) return null;

  if (cameraMode === "seat" && seatLookConfig) {
    return (
      <OrbitControls
        key={`seat-${selectedSeatId}`}
        target={seatLookConfig.target}
        enablePan={false}
        enableZoom={false}
        rotateSpeed={-0.38}
        minAzimuthAngle={seatLookConfig.minAzimuth}
        maxAzimuthAngle={seatLookConfig.maxAzimuth}
        minPolarAngle={seatLookConfig.minPolar}
        maxPolarAngle={seatLookConfig.maxPolar}
      />
    );
  }

  if (cameraMode === "walk" && walkLookTarget) {
    return (
      <OrbitControls
        key={`walk-${activeWalkSpotId}`}
        target={walkLookTarget}
        enablePan={false}
        enableZoom={false}
        rotateSpeed={-0.42}
        minPolarAngle={0.45}
        maxPolarAngle={Math.PI - 0.45}
      />
    );
  }

  const orbitTarget = cameraFocusTarget
    ? new THREE.Vector3(...cameraFocusTarget)
    : OVERVIEW_TARGET;

  return (
    <OrbitControls
      key="orbit"
      target={orbitTarget}
      enablePan={false}
      minDistance={5}
      maxDistance={24}
      minPolarAngle={0.4}
      maxPolarAngle={1.48}
      rotateSpeed={0.45}
    />
  );
}
