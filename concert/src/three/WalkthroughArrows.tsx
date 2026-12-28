import { useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WALKTHROUGH_BY_ID, WalkthroughConnection, WalkthroughNode } from '../../shared/hall';
import { useVenueStore } from '../store';

/**
 * Builds a sleek sculpted 3D Street-View directional chevron arrow pointing along -Z
 */
function createChevronGeometry(scale = 1) {
  const shape = new THREE.Shape();
  // Chevron pointing toward +Y in 2D shape => after rotateX(-PI/2) points toward -Z!
  const s = scale;
  shape.moveTo(0, 0.42 * s); // sharp front tip
  shape.lineTo(0.46 * s, -0.14 * s); // right outer wing
  shape.lineTo(0.32 * s, -0.3 * s); // right back edge
  shape.lineTo(0, 0.08 * s); // inner notch
  shape.lineTo(-0.32 * s, -0.3 * s); // left back edge
  shape.lineTo(-0.46 * s, -0.14 * s); // left outer wing
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function DirectionalArrow({
  origin,
  target,
  connection,
  chevronGeo,
  rimGeo,
  glow,
  onNavigate,
  onHover,
}: {
  origin: WalkthroughNode;
  target: WalkthroughNode;
  connection: WalkthroughConnection;
  chevronGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  glow: THREE.Texture;
  onNavigate: (targetId: string) => void;
  onHover: (label: string | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const { pos, yaw } = useMemo(() => {
    const dx = target.position.x - origin.position.x;
    const dz = target.position.z - origin.position.z;
    const dist = Math.hypot(dx, dz) || 1;
    const ux = dx / dist;
    const uz = dz / dist;

    // Place chevron 3.4m–4.0m ahead so it sits immediately visible inside the lower viewport on arrival!
    const offset = Math.min(3.8, Math.max(2.6, dist * 0.42));
    const angle = Math.atan2(-ux, -uz);

    return {
      pos: new THREE.Vector3(
        origin.position.x + ux * offset,
        origin.position.y + 0.14,
        origin.position.z + uz * offset
      ),
      yaw: angle,
    };
  }, [origin, target]);

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const targetScale = hovered ? 1.2 : 1.05;
    groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.16);

    if (!reducedMotion) {
      const bob = Math.sin(clock.elapsedTime * 2.6 + yaw) * 0.03;
      groupRef.current.position.y = pos.y + bob;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 14) return;
    onHover(null);
    document.body.style.cursor = 'auto';
    onNavigate(connection.targetId);
  };

  return (
    <group
      ref={groupRef}
      position={[pos.x, pos.y, pos.z]}
      rotation={[0, yaw, 0]}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
        onHover(connection.label);
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
        onHover(null);
      }}
    >
      {/* Generous DoubleSide invisible hit pad for rock-solid clicking & mobile tapping */}
      <mesh position={[0, 0.06, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.15, 24]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>

      {/* Soft Burgundy / Champagne-Gold Floor Halo */}
      <mesh position={[0, -0.02, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial
          map={glow}
          color={hovered ? '#f5cb78' : '#a82246'}
          transparent
          opacity={hovered ? 0.55 : 0.34}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Outer Champagne-Gold Sculpted Chevron Rim */}
      <mesh geometry={rimGeo} position={[0, -0.008, 0]}>
        <meshStandardMaterial
          color={hovered ? '#ffe29c' : '#e0b260'}
          emissive={hovered ? '#e8b454' : '#8a6224'}
          emissiveIntensity={hovered ? 1.15 : 0.6}
          metalness={0.85}
          roughness={0.22}
        />
      </mesh>

      {/* Inner Deep Burgundy Sculpted Chevron Fill */}
      <mesh geometry={chevronGeo} position={[0, 0.015, 0]}>
        <meshStandardMaterial
          color={hovered ? '#c92a54' : '#7d1532'}
          emissive={hovered ? '#a61e44' : '#4a0b1d'}
          emissiveIntensity={hovered ? 0.95 : 0.5}
          roughness={0.35}
          metalness={0.25}
        />
      </mesh>

      {/* Subtle second trailing micro-chevron for unmistakable Street-View motion cue */}
      <mesh geometry={chevronGeo} position={[0, 0.006, 0.42]} scale={[0.58, 0.7, 0.58]}>
        <meshStandardMaterial
          color={hovered ? '#f7d588' : '#d4a352'}
          emissive={hovered ? '#c99338' : '#704d18'}
          emissiveIntensity={0.6}
          roughness={0.3}
          metalness={0.7}
          transparent
          opacity={hovered ? 0.95 : 0.65}
        />
      </mesh>
    </group>
  );
}

/**
 * Renders Google Street View–style directional navigation arrows inside the live 3D scene
 * ONLY while in Walkthrough mode (keeping Orbit and Seat View 100% uncluttered).
 */
export function WalkthroughArrows({ glow }: { glow: THREE.Texture }) {
  const mode = useVenueStore((s) => s.mode);
  const activeSpotId = useVenueStore((s) => s.activeSpotId);
  const goToSpot = useVenueStore((s) => s.goToSpot);
  const setHoveredWalkLabel = useVenueStore((s) => s.setHoveredWalkLabel);

  const { chevronGeo, rimGeo } = useMemo(
    () => ({
      chevronGeo: createChevronGeometry(0.92),
      rimGeo: createChevronGeometry(1.06),
    }),
    []
  );

  useEffect(() => {
    return () => {
      chevronGeo.dispose();
      rimGeo.dispose();
      document.body.style.cursor = 'auto';
    };
  }, [chevronGeo, rimGeo]);

  if (mode !== 'walk') return null;

  const currentNode = WALKTHROUGH_BY_ID[activeSpotId];
  if (!currentNode) return null;

  return (
    <group>
      {currentNode.connections.map((conn) => {
        const targetNode = WALKTHROUGH_BY_ID[conn.targetId];
        if (!targetNode) return null;
        return (
          <DirectionalArrow
            key={`${currentNode.id}-${conn.targetId}`}
            origin={currentNode}
            target={targetNode}
            connection={conn}
            chevronGeo={chevronGeo}
            rimGeo={rimGeo}
            glow={glow}
            onNavigate={(id) => goToSpot(id, true)}
            onHover={setHoveredWalkLabel}
          />
        );
      })}
    </group>
  );
}
