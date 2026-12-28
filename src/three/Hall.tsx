import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  AC_VENTS,
  AISLE_XS,
  DOORS,
  PILLARS,
  ROW_LETTERS,
  SPEAKERS,
  WALK_SPOTS,
  rowFloorY,
  rowZ,
} from "../../shared/hall.ts";
import { seeded, signTexture } from "./textures.ts";
import { useStore } from "../store.ts";

const HALL_HALF_W = 8.5;
const HALL_HEIGHT = 10;
const HALL_FRONT_Z = -0.6;
const HALL_BACK_Z = 22.0;
const HALL_DEPTH = HALL_BACK_Z - HALL_FRONT_Z;
const HALL_CENTER_Z = (HALL_FRONT_Z + HALL_BACK_Z) / 2;

const BAYS = [3.5, 7.5, 11.5, 15.5, 19.5];

function curtainGeometry() {
  const geo = new THREE.PlaneGeometry(1.5, HALL_HEIGHT - 0.5, 90, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, Math.sin(x * 22) * 0.1 + Math.sin(x * 48) * 0.025);
  }
  geo.computeVertexNormals();
  return geo;
}

function Slats({ wood }: { wood: THREE.Texture }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const matrices = useMemo(() => {
    const list: THREE.Matrix4[] = [];
    for (const side of [-1, 1]) {
      for (const bay of BAYS) {
        for (let i = 0; i < 6; i++) {
          // Leave clear openings on the left wall near the front (z=5.8) and rear (z=19.2) doors
          const z = bay - 1.4 + i * 0.14;
          if (side === -1 && (Math.abs(z - DOORS.front.z) < 1.3 || Math.abs(z - DOORS.rear.z) < 1.3)) {
            continue;
          }
          list.push(
            new THREE.Matrix4().makeTranslation(
              side * (HALL_HALF_W - 0.08),
              HALL_HEIGHT / 2,
              z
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
      <boxGeometry args={[0.1, HALL_HEIGHT, 0.06]} />
      <meshStandardMaterial map={wood} roughness={0.5} />
    </instancedMesh>
  );
}

function Sconce({ side, z, glow }: { side: number; z: number; glow: THREE.Texture }) {
  const x = side * (HALL_HALF_W - 0.22);
  return (
    <group position={[x, 4.6, z]} rotation={[0, -side * (Math.PI / 2), 0]}>
      <mesh>
        <cylinderGeometry args={[0.08, 0.08, 0.45, 20]} />
        <meshStandardMaterial color="#c79a63" metalness={1} roughness={0.28} />
      </mesh>
      {[0.23, -0.23].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.015, 20]} />
          <meshBasicMaterial color={[2.4, 1.5, 0.85]} toneMapped={false} />
        </mesh>
      ))}
      {[0.9, -0.9].map((y) => (
        <mesh key={y} position={[0, y, -0.05]}>
          <planeGeometry args={[1.6, 3.0]} />
          <meshBasicMaterial
            map={glow}
            color="#ff9a4d"
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function WalkSpotMarkers() {
  const cameraMode = useStore((s) => s.cameraMode);
  const activeWalkSpotId = useStore((s) => s.activeWalkSpotId);
  const setWalkSpot = useStore((s) => s.setWalkSpot);

  if (cameraMode !== "walk") return null;

  return (
    <group>
      {WALK_SPOTS.map((spot) => {
        const active = spot.id === activeWalkSpotId;
        return (
          <group
            key={spot.id}
            position={[spot.position.x, spot.position.y + 0.04, spot.position.z]}
            onClick={(e) => {
              e.stopPropagation();
              setWalkSpot(spot.id);
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.32, 0.52, 28]} />
              <meshBasicMaterial
                color={active ? "#f5b942" : "#38bdf8"}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
              <circleGeometry args={[0.3, 24]} />
              <meshBasicMaterial
                color={active ? "#f5b942" : "#38bdf8"}
                transparent
                opacity={active ? 0.55 : 0.3}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function Hall({
  fabric,
  carpet,
  wood,
  glow,
}: {
  fabric: THREE.Texture;
  carpet: THREE.Texture;
  wood: THREE.Texture;
  glow: THREE.Texture;
}) {
  const panelGeo = useMemo(() => new RoundedBoxGeometry(0.12, 2.3, 2.1, 3, 0.05), []);
  const curtainGeo = useMemo(curtainGeometry, []);
  const exitSign = useMemo(() => signTexture("EXIT", "#04552f", "#dcffe9"), []);
  const foodSign = useMemo(() => signTexture("FOOD & DRINKS", "#4c1322", "#ffe8c8"), []);
  const liftSign = useMemo(() => signTexture("LIFT • STEP-FREE", "#1d2a48", "#e0f2fe"), []);

  const starsGeo = useMemo(() => {
    const rand = seeded(33);
    const points: number[] = [];
    for (let i = 0; i < 240; i++) {
      points.push(
        (rand() - 0.5) * 14,
        HALL_HEIGHT - 0.15,
        3 + rand() * 16.5
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      panelGeo.dispose();
      curtainGeo.dispose();
      exitSign.dispose();
      foodSign.dispose();
      liftSign.dispose();
      starsGeo.dispose();
    };
  }, [panelGeo, curtainGeo, exitSign, foodSign, liftSign, starsGeo]);

  return (
    <group>
      {/* Main hall ground floor */}
      <mesh
        position={[0, 0, HALL_CENTER_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[HALL_HALF_W * 2, HALL_DEPTH]} />
        <meshStandardMaterial map={carpet} roughness={0.95} />
      </mesh>

      {/* Tiered rows A..J */}
      {ROW_LETTERS.map((row, i) => {
        const y = rowFloorY(i);
        const zStart = rowZ(i) - 0.6;
        const depth = i === ROW_LETTERS.length - 1 ? HALL_BACK_Z - zStart : 1.2;
        return (
          <group key={row}>
            {y > 0 && (
              <mesh
                position={[0, y / 2, zStart + depth / 2]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[HALL_HALF_W * 2, y, depth]} />
                <meshStandardMaterial map={carpet} roughness={0.95} />
              </mesh>
            )}
            {/* Aisle step LED strips */}
            {i > 0 &&
              AISLE_XS.map((ax) => (
                <group key={`${row}-${ax}`} position={[ax, y + 0.01, zStart + 0.04]}>
                  <mesh>
                    <boxGeometry args={[1.05, 0.016, 0.04]} />
                    <meshBasicMaterial color={[0.05, 0.45, 1.0]} toneMapped={false} />
                  </mesh>
                  <mesh position={[0, 0.01, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[1.6, 0.6]} />
                    <meshBasicMaterial
                      map={glow}
                      color="#1689e0"
                      transparent
                      opacity={0.38}
                      blending={THREE.AdditiveBlending}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              ))}
          </group>
        );
      })}

      {/* Stage under the screen */}
      <mesh position={[0, 0.3, 0.8]} castShadow receiveShadow>
        <boxGeometry args={[HALL_HALF_W * 2, 0.6, 2.2]} />
        <meshStandardMaterial color="#120e13" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.58, 1.91]}>
        <boxGeometry args={[HALL_HALF_W * 2, 0.06, 0.05]} />
        <meshStandardMaterial map={wood} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.52, 1.92]}>
        <boxGeometry args={[HALL_HALF_W * 2 - 0.4, 0.015, 0.02]} />
        <meshBasicMaterial color={[1, 0.52, 0.2]} toneMapped={false} />
      </mesh>

      {/* Velvet curtains framing the 14m screen */}
      {[-1, 1].map((side) => (
        <mesh
          key={`curtain-${side}`}
          geometry={curtainGeo}
          position={[side * 7.65, HALL_HEIGHT / 2, 0.35]}
        >
          <meshPhysicalMaterial
            color="#6d1024"
            roughness={0.85}
            sheen={1}
            sheenColor="#c94a5f"
            sheenRoughness={0.5}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Side walls, acoustic panels, sconces */}
      {[-1, 1].map((side) => (
        <group key={`wall-${side}`}>
          <mesh
            position={[side * (HALL_HALF_W + 0.12), HALL_HEIGHT / 2, HALL_CENTER_Z]}
            receiveShadow
          >
            <boxGeometry args={[0.24, HALL_HEIGHT, HALL_DEPTH]} />
            <meshStandardMaterial color="#1a141d" roughness={0.95} />
          </mesh>
          {BAYS.map((z) => (
            <group key={`bay-${side}-${z}`}>
              {[2.1, 4.9, 7.6].map((y) => (
                <mesh
                  key={y}
                  geometry={panelGeo}
                  position={[side * (HALL_HALF_W - 0.05), y, z]}
                  receiveShadow
                >
                  <meshStandardMaterial
                    color="#3a2531"
                    roughness={0.95}
                    bumpMap={fabric}
                    bumpScale={0.5}
                  />
                </mesh>
              ))}
              <Sconce side={side} z={z} glow={glow} />
            </group>
          ))}
        </group>
      ))}
      <Slats wood={wood} />

      {/* Front and back walls */}
      <mesh position={[0, HALL_HEIGHT / 2, HALL_FRONT_Z]}>
        <planeGeometry args={[HALL_HALF_W * 2, HALL_HEIGHT]} />
        <meshStandardMaterial color="#09070c" roughness={1} />
      </mesh>
      <mesh
        position={[0, HALL_HEIGHT / 2, HALL_BACK_Z]}
        rotation={[0, Math.PI, 0]}
        receiveShadow
      >
        <planeGeometry args={[HALL_HALF_W * 2, HALL_HEIGHT]} />
        <meshStandardMaterial color="#271a23" roughness={0.95} />
      </mesh>

      {/* Ceiling & star lights */}
      <mesh position={[0, HALL_HEIGHT, HALL_CENTER_Z]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALL_HALF_W * 2, HALL_DEPTH]} />
        <meshStandardMaterial color="#140f17" roughness={0.95} />
      </mesh>
      <points geometry={starsGeo}>
        <pointsMaterial color="#dfe8ff" size={0.045} sizeAttenuation toneMapped={false} />
      </points>

      {/* Two structural pillars at D2 and D13 (exact PRD coords, radius 0.3, floor to ceiling) */}
      {PILLARS.map((p) => (
        <group key={p.id} position={[p.x, HALL_HEIGHT / 2, p.z]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[p.radius, p.radius, HALL_HEIGHT, 24]} />
            <meshStandardMaterial color="#2c2229" roughness={0.75} metalness={0.15} />
          </mesh>
          <mesh position={[0, -HALL_HEIGHT / 2 + 1.1, 0]}>
            <cylinderGeometry args={[p.radius + 0.02, p.radius + 0.02, 0.14, 24]} />
            <meshStandardMaterial color="#c79a63" metalness={0.85} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Front & Rear doors on left wall (x = -8.5) with glowing EXIT signs */}
      {[DOORS.front, DOORS.rear].map((door, idx) => (
        <group key={`door-${idx}`} position={[door.x + 0.12, door.y, door.z]}>
          {/* Dark doorway recess */}
          <mesh position={[-0.08, 1.25, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.7, 2.5]} />
            <meshStandardMaterial color="#0b080e" roughness={0.9} />
          </mesh>
          {/* Glowing EXIT sign above doorway */}
          <mesh position={[0.04, 2.85, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.9, 0.34]} />
            <meshBasicMaterial map={exitSign} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Speakers at exact PRD positions */}
      {SPEAKERS.map((sp, i) => (
        <mesh key={`speaker-${i}`} position={[sp.x, sp.y, sp.z]}>
          <boxGeometry args={[0.35, 0.65, 0.4]} />
          <meshStandardMaterial color="#0e0d12" roughness={0.6} />
        </mesh>
      ))}

      {/* AC vents at exact PRD positions */}
      {AC_VENTS.map((v, i) => (
        <mesh key={`vent-${i}`} position={[v.x, v.y, v.z]}>
          <boxGeometry args={[1.8, 0.14, 0.6]} />
          <meshStandardMaterial color="#2b303a" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}

      {/* Balcony floor (y = 6.6, z = 19.5..22) */}
      <group>
        <mesh position={[0, 6.5, 20.75]} castShadow receiveShadow>
          <boxGeometry args={[HALL_HALF_W * 2, 0.2, 2.5]} />
          <meshStandardMaterial color="#251a24" roughness={0.9} />
        </mesh>
        {/* Balcony railing */}
        <mesh position={[0, 7.1, 19.55]}>
          <boxGeometry args={[HALL_HALF_W * 2, 1.0, 0.12]} />
          <meshStandardMaterial color="#3c2632" roughness={0.8} />
        </mesh>
        <mesh position={[0, 7.62, 19.55]}>
          <boxGeometry args={[HALL_HALF_W * 2, 0.08, 0.16]} />
          <meshStandardMaterial color="#c79a63" metalness={0.85} roughness={0.3} />
        </mesh>
      </group>

      {/* Lobby (x from -20 to -8.5) with concessions counter and lift */}
      <group>
        {/* Lobby floor */}
        <mesh position={[-14.25, 0, HALL_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[11.5, HALL_DEPTH]} />
          <meshStandardMaterial color="#1f1822" roughness={0.85} />
        </mesh>
        {/* Lobby ceiling */}
        <mesh position={[-14.25, HALL_HEIGHT, HALL_CENTER_Z]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[11.5, HALL_DEPTH]} />
          <meshStandardMaterial color="#120e15" roughness={0.95} />
        </mesh>
        {/* Outer left lobby wall (x = -20) */}
        <mesh position={[-20, HALL_HEIGHT / 2, HALL_CENTER_Z]}>
          <boxGeometry args={[0.25, HALL_HEIGHT, HALL_DEPTH]} />
          <meshStandardMaterial color="#211824" roughness={0.9} />
        </mesh>
        {/* Front & back lobby walls */}
        <mesh position={[-14.25, HALL_HEIGHT / 2, HALL_FRONT_Z]}>
          <boxGeometry args={[11.5, HALL_HEIGHT, 0.25]} />
          <meshStandardMaterial color="#211824" roughness={0.9} />
        </mesh>
        <mesh position={[-14.25, HALL_HEIGHT / 2, HALL_BACK_Z]}>
          <boxGeometry args={[11.5, HALL_HEIGHT, 0.25]} />
          <meshStandardMaterial color="#211824" roughness={0.9} />
        </mesh>

        {/* Food counter near (-15, 0, 2.5) facing z=5 */}
        <group position={[-15, 0, 2.0]}>
          <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.6, 1.1, 1.2]} />
            <meshStandardMaterial map={wood} roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <boxGeometry args={[4.8, 0.08, 1.35]} />
            <meshStandardMaterial color="#c79a63" roughness={0.35} metalness={0.6} />
          </mesh>
          <mesh position={[0, 2.6, -0.4]}>
            <planeGeometry args={[2.6, 0.85]} />
            <meshBasicMaterial map={foodSign} toneMapped={false} />
          </mesh>
        </group>

        {/* Lift shaft near (-12, 0..10, 21.2) connecting ground, rear exit (y=3.15), balcony (y=6.6) */}
        <group position={[-12, 0, 21.1]}>
          <mesh position={[0, HALL_HEIGHT / 2, 0]}>
            <boxGeometry args={[2.4, HALL_HEIGHT, 1.4]} />
            <meshStandardMaterial color="#262936" roughness={0.45} metalness={0.5} />
          </mesh>
          {/* Lift doors on ground and rear exit landing */}
          {[0, 3.15, 6.6].map((ly) => (
            <mesh key={`liftdoor-${ly}`} position={[0, ly + 1.15, -0.72]}>
              <planeGeometry args={[1.3, 2.2]} />
              <meshStandardMaterial color="#8fa0b5" metalness={0.8} roughness={0.25} />
            </mesh>
          ))}
          <mesh position={[0, 2.65, -0.74]}>
            <planeGeometry args={[2.0, 0.55]} />
            <meshBasicMaterial map={liftSign} toneMapped={false} />
          </mesh>
        </group>

        {/* Elevated landing outside rear exit (y=3.15) */}
        <mesh position={[-11, 3.05, 19.2]} receiveShadow>
          <boxGeometry args={[5.2, 0.2, 3.2]} />
          <meshStandardMaterial color="#2a202c" roughness={0.9} />
        </mesh>

        {/* Warm lobby lights */}
        <pointLight position={[-15, 4.5, 6]} intensity={25} distance={16} color="#ffd4a8" />
        <pointLight position={[-13, 4.5, 17]} intensity={25} distance={16} color="#ffd4a8" />
      </group>

      {/* Glowing walkthrough floor spots */}
      <WalkSpotMarkers />
    </group>
  );
}
