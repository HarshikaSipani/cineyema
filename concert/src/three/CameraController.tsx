import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  FANPIT_BY_ID,
  SEATS_BY_ID,
  STAGE_CENTER,
  WALKTHROUGH_BY_ID,
  WALKTHROUGH_NODES,
} from '../../shared/hall';
import { useVenueStore } from '../store';

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const ORBIT_DEFAULT_POS = new THREE.Vector3(-27.5, 34.0, 36.5);
export const ORBIT_DEFAULT_TARGET = new THREE.Vector3(0, 1.5, -1.0);

export function CameraController() {
  const { camera, gl } = useThree();
  const orbitRef = useRef<OrbitControlsImpl>(null);

  const mode = useVenueStore((s) => s.mode);
  const activeSeatId = useVenueStore((s) => s.activeSeatId);
  const activeFanpitId = useVenueStore((s) => s.activeFanpitId);
  const activeSpotId = useVenueStore((s) => s.activeSpotId);
  const walkViaArrow = useVenueStore((s) => s.walkViaArrow);
  const walkFromSpotId = useVenueStore((s) => s.walkFromSpotId);
  const walkTransitionCounter = useVenueStore((s) => s.walkTransitionCounter);
  const orbitResetCounter = useVenueStore((s) => s.orbitResetCounter);
  const exitSeatView = useVenueStore((s) => s.exitSeatView);
  const exitFanpitView = useVenueStore((s) => s.exitFanpitView);
  const exitWalkthrough = useVenueStore((s) => s.exitWalkthrough);
  const goToSpot = useVenueStore((s) => s.goToSpot);

  const reducedMotionRef = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const animRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    arcLift: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromQuat: THREE.Quaternion;
    toQuat: THREE.Quaternion;
    onComplete?: () => void;
  }>({
    active: false,
    elapsed: 0,
    duration: 1.2,
    arcLift: 0,
    fromPos: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    fromQuat: new THREE.Quaternion(),
    toQuat: new THREE.Quaternion(),
  });

  const lookRef = useRef({
    baseYaw: 0,
    basePitch: 0,
    deltaYaw: 0,
    deltaPitch: 0,
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  const helperEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const helperMat = useRef(new THREE.Matrix4());

  const computeBaseLook = (pos: THREE.Vector3, target: THREE.Vector3) => {
    helperMat.current.lookAt(pos, target, camera.up);
    const q = new THREE.Quaternion().setFromRotationMatrix(helperMat.current);
    helperEuler.current.setFromQuaternion(q, 'YXZ');
    return {
      quat: q,
      yaw: helperEuler.current.y,
      pitch: helperEuler.current.x,
    };
  };

  const startGlide = (
    toPos: THREE.Vector3,
    lookTarget: THREE.Vector3,
    duration: number,
    arcLift = 0,
    onComplete?: () => void
  ) => {
    const { quat, yaw, pitch } = computeBaseLook(toPos, lookTarget);
    lookRef.current.baseYaw = yaw;
    lookRef.current.basePitch = pitch;
    lookRef.current.deltaYaw = 0;
    lookRef.current.deltaPitch = 0;

    if (reducedMotionRef.current) {
      camera.position.copy(toPos);
      camera.quaternion.copy(quat);
      animRef.current.active = false;
      onComplete?.();
      return;
    }

    animRef.current = {
      active: true,
      elapsed: 0,
      duration,
      arcLift,
      fromPos: camera.position.clone(),
      toPos: toPos.clone(),
      fromQuat: camera.quaternion.clone(),
      toQuat: quat,
      onComplete,
    };
  };

  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = mode === 'seat' ? 60 : mode === 'walk' || mode === 'fanpit' ? 62 : 52;
      camera.updateProjectionMatrix();
    }

    if (mode === 'seat' && activeSeatId) {
      const seat = SEATS_BY_ID[activeSeatId];
      if (!seat) return;
      const toPos = new THREE.Vector3(seat.x, seat.eyeY, seat.z);
      const target = new THREE.Vector3(STAGE_CENTER.x, STAGE_CENTER.y, STAGE_CENTER.z);
      startGlide(toPos, target, 1.25, 0.75);
      return;
    }

    if (mode === 'fanpit') {
      const zone = FANPIT_BY_ID[activeFanpitId];
      if (!zone) return;
      const toPos = new THREE.Vector3(zone.viewPos.x, zone.viewPos.y, zone.viewPos.z);
      const target = new THREE.Vector3(zone.lookAt.x, zone.lookAt.y, zone.lookAt.z);
      startGlide(toPos, target, 1.15, 0.45);
      return;
    }

    if (mode === 'walk') {
      const node = WALKTHROUGH_BY_ID[activeSpotId] ?? WALKTHROUGH_NODES[0];
      const toPos = new THREE.Vector3(
        node.position.x,
        node.position.y + node.eyeHeight,
        node.position.z
      );
      const target = new THREE.Vector3(node.lookAt.x, node.lookAt.y, node.lookAt.z);
      const fromNode = walkFromSpotId ? WALKTHROUGH_BY_ID[walkFromSpotId] : null;
      const heightDiff = fromNode ? Math.abs(node.position.y - fromNode.position.y) : 0;
      const lift = walkViaArrow ? Math.min(0.6, 0.18 + heightDiff * 0.14) : 0.35;
      const dist = camera.position.distanceTo(toPos);
      const dur = walkViaArrow ? THREE.MathUtils.clamp(0.75 + dist * 0.03, 0.85, 1.35) : 1.05;
      startGlide(toPos, target, dur, lift);
      return;
    }

    if (mode === 'orbit') {
      startGlide(ORBIT_DEFAULT_POS, ORBIT_DEFAULT_TARGET, 1.0, 0, () => {
        if (orbitRef.current) {
          orbitRef.current.target.copy(ORBIT_DEFAULT_TARGET);
          orbitRef.current.update();
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeSeatId, activeFanpitId, activeSpotId, walkTransitionCounter, orbitResetCounter]);

  // Two-finger trackpad pan (Figma / Maps style) in Orbit mode, while pinch (ctrlKey) zooms!
  useEffect(() => {
    const dom = gl.domElement;

    const onWheel = (e: WheelEvent) => {
      if (useVenueStore.getState().mode !== 'orbit') return;
      const controls = orbitRef.current;
      if (!controls || animRef.current.active) return;

      // Trackpad pinch-to-zoom sets ctrlKey=true -> let OrbitControls zoom smoothly
      if (e.ctrlKey) return;

      // Two-finger trackpad pan (horizontal deltaX, or smooth small trackpad deltaY, or Shift+scroll)
      const isTrackpadPan =
        e.shiftKey ||
        Math.abs(e.deltaX) > 0 ||
        (e.deltaMode === 0 && Math.abs(e.deltaY) < 48);

      if (!isTrackpadPan) return; // regular desktop mouse wheel continues to zoom!

      e.preventDefault();
      e.stopImmediatePropagation();

      const dist = camera.position.distanceTo(controls.target);
      const panScale = dist * 0.0014;

      // Compute camera-aligned horizontal right & forward-on-ground axes for natural map panning
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0).normalize();
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() < 0.0001) forward.set(0, 0, -1);
      forward.normalize();

      const move = new THREE.Vector3()
        .addScaledVector(right, e.deltaX * panScale)
        .addScaledVector(forward, -e.deltaY * panScale);

      // Keep pan bounds gently within the arena campus
      const nextTarget = controls.target.clone().add(move);
      nextTarget.x = THREE.MathUtils.clamp(nextTarget.x, -30, 30);
      nextTarget.z = THREE.MathUtils.clamp(nextTarget.z, -24, 28);
      const actualDelta = nextTarget.sub(controls.target);

      controls.target.add(actualDelta);
      camera.position.add(actualDelta);
      controls.update();
    };

    dom.addEventListener('wheel', onWheel, { passive: false, capture: true });
    return () => dom.removeEventListener('wheel', onWheel, { capture: true });
  }, [camera, gl]);

  // Keyboard navigation for Walkthrough + Escape to exit Seat / Fanpit / Walkthrough
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const state = useVenueStore.getState();

      if (e.key === 'Escape') {
        if (state.mode === 'seat') exitSeatView();
        else if (state.mode === 'fanpit') exitFanpitView();
        else if (state.mode === 'walk') exitWalkthrough();
        return;
      }

      if (state.mode !== 'walk') return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        lookRef.current.deltaYaw += THREE.MathUtils.degToRad(26);
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        lookRef.current.deltaYaw -= THREE.MathUtils.degToRad(26);
        return;
      }

      if (
        e.key === 'ArrowUp' ||
        e.key === 'w' ||
        e.key === 'W' ||
        e.key === 'ArrowDown' ||
        e.key === 's' ||
        e.key === 'S'
      ) {
        e.preventDefault();
        const node = WALKTHROUGH_BY_ID[state.activeSpotId];
        if (!node || node.connections.length === 0) return;

        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0;
        if (forward.lengthSq() < 0.0001) return;
        forward.normalize();

        const wantBackward = e.key === 'ArrowDown' || e.key === 's' || e.key === 'S';
        if (wantBackward) forward.negate();

        let bestId: string | null = null;
        let bestDot = -2;

        for (const conn of node.connections) {
          const target = WALKTHROUGH_BY_ID[conn.targetId];
          if (!target) continue;
          const dir = new THREE.Vector3(
            target.position.x - node.position.x,
            0,
            target.position.z - node.position.z
          ).normalize();
          const dot = forward.dot(dir);
          if (dot > bestDot) {
            bestDot = dot;
            bestId = conn.targetId;
          }
        }

        if (bestId && bestDot > 0.15) {
          goToSpot(bestId, true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [camera, exitSeatView, exitFanpitView, exitWalkthrough, goToSpot]);

  // First-person drag-to-look for Walk, Seat View & Fanpit Standing View
  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (useVenueStore.getState().mode === 'orbit') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      lookRef.current.dragging = true;
      lookRef.current.moved = false;
      lookRef.current.startX = e.clientX;
      lookRef.current.startY = e.clientY;
      lookRef.current.lastX = e.clientX;
      lookRef.current.lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!lookRef.current.dragging) return;
      const curMode = useVenueStore.getState().mode;
      if (curMode === 'orbit') return;

      if (!lookRef.current.moved) {
        if (
          Math.hypot(e.clientX - lookRef.current.startX, e.clientY - lookRef.current.startY) < 5
        ) {
          return;
        }
        lookRef.current.moved = true;
      }

      if (animRef.current.active && animRef.current.elapsed > 0.25) {
        animRef.current.active = false;
      }

      const dx = e.clientX - lookRef.current.lastX;
      const dy = e.clientY - lookRef.current.lastY;
      lookRef.current.lastX = e.clientX;
      lookRef.current.lastY = e.clientY;

      const sensitivity = 0.0036;
      lookRef.current.deltaYaw += dx * sensitivity;
      lookRef.current.deltaPitch += dy * sensitivity;

      if (curMode === 'seat') {
        const maxYaw = THREE.MathUtils.degToRad(70);
        const maxPitch = THREE.MathUtils.degToRad(35);
        lookRef.current.deltaYaw = THREE.MathUtils.clamp(lookRef.current.deltaYaw, -maxYaw, maxYaw);
        lookRef.current.deltaPitch = THREE.MathUtils.clamp(
          lookRef.current.deltaPitch,
          -maxPitch,
          maxPitch
        );
      } else {
        const minPitch = THREE.MathUtils.degToRad(-55) - lookRef.current.basePitch;
        const maxPitch = THREE.MathUtils.degToRad(65) - lookRef.current.basePitch;
        lookRef.current.deltaPitch = THREE.MathUtils.clamp(
          lookRef.current.deltaPitch,
          minPitch,
          maxPitch
        );
      }
    };

    const onPointerUp = () => {
      lookRef.current.dragging = false;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    const anim = animRef.current;

    if (anim.active) {
      anim.elapsed += dt;
      const progress = Math.min(1, anim.elapsed / anim.duration);
      const eased = easeInOutCubic(progress);
      camera.position.lerpVectors(anim.fromPos, anim.toPos, eased);
      if (anim.arcLift > 0) {
        camera.position.y += Math.sin(eased * Math.PI) * anim.arcLift;
      }
      camera.quaternion.slerpQuaternions(anim.fromQuat, anim.toQuat, eased);

      if (progress >= 1) {
        anim.active = false;
        anim.onComplete?.();
      }
      return;
    }

    if (mode === 'walk' || mode === 'seat' || mode === 'fanpit') {
      const targetYaw = lookRef.current.baseYaw + lookRef.current.deltaYaw;
      const targetPitch = lookRef.current.basePitch + lookRef.current.deltaPitch;
      helperEuler.current.set(targetPitch, targetYaw, 0, 'YXZ');
      const targetQ = new THREE.Quaternion().setFromEuler(helperEuler.current);
      camera.quaternion.slerp(targetQ, Math.min(1, dt * 14));
    }
  });

  return (
    <OrbitControls
      ref={orbitRef}
      enabled={mode === 'orbit' && !animRef.current.active}
      target={ORBIT_DEFAULT_TARGET}
      enableDamping
      dampingFactor={0.07}
      enablePan
      screenSpacePanning={false}
      panSpeed={1.0}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      minDistance={12}
      maxDistance={82}
      maxPolarAngle={Math.PI * 0.46}
      minPolarAngle={0.22}
    />
  );
}
