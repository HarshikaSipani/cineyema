import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Grand Concert Arena Stage with the iconic T-Shaped Catwalk Runway
 * extending directly into the open standing VIP Fanpit!
 */
export function ConcertStage({ glow }: { glow: THREE.Texture }) {
  const beamsRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!beamsRef.current) return;
    const t = clock.elapsedTime;
    beamsRef.current.children.forEach((child, idx) => {
      child.rotation.z = Math.sin(t * 0.28 + idx * 1.15) * 0.08;
    });
  });

  const beams = [
    { x: -6.8, color: '#9c66ff', tilt: 0.22 },
    { x: -3.4, color: '#ff9648', tilt: 0.16 },
    { x: 0, color: '#ffd594', tilt: 0.14 },
    { x: 3.4, color: '#ff9648', tilt: 0.16 },
    { x: 6.8, color: '#4f86ff', tilt: 0.22 },
  ];

  return (
    <group position={[0, 0, -16.4]}>
      {/* Main Elevated Concert Stage Deck (16.4m wide x 6.4m deep, y=0..1.45) */}
      <mesh position={[0, 0.725, 0]} castShadow receiveShadow>
        <boxGeometry args={[16.4, 1.45, 6.4]} />
        <meshStandardMaterial color="#12141c" roughness={0.34} metalness={0.38} />
      </mesh>
      <mesh position={[0, 1.46, 0.1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[16.0, 6.0]} />
        <meshStandardMaterial color="#181a24" roughness={0.22} metalness={0.55} />
      </mesh>

      {/* ===================== T-SHAPED RUNWAY CATWALK INTO VIP FANPIT ===================== */}
      {/* Runway Stem (z local = +3.2 to +6.9 => world z = -13.2 to -9.5) */}
      <mesh position={[0, 0.725, 5.05]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 1.45, 3.8]} />
        <meshStandardMaterial color="#14161f" roughness={0.28} metalness={0.45} />
      </mesh>
      {/* Glowing runway side LED rails */}
      {[-1.06, 1.06].map((rx, i) => (
        <mesh key={`rw-${i}`} position={[rx, 1.46, 5.05]}>
          <boxGeometry args={[0.045, 0.045, 3.7]} />
          <meshBasicMaterial color={[2.3, 1.65, 0.85]} toneMapped={false} />
        </mesh>
      ))}

      {/* B-Stage Square / Rounded Tip Platform inside VIP Fanpit (world z = -9.5 to -6.5) */}
      <mesh position={[0, 0.725, 8.2]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 1.45, 3.0]} />
        <meshStandardMaterial color="#151822" roughness={0.24} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.465, 8.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.1, 2.7]} />
        <meshStandardMaterial color="#1c1f2d" roughness={0.2} metalness={0.58} />
      </mesh>

      {/* Glowing perimeter edge frame around the B-Stage tip */}
      <mesh position={[0, 1.47, 9.71]}>
        <boxGeometry args={[4.44, 0.05, 0.05]} />
        <meshBasicMaterial color={[2.4, 1.7, 0.9]} toneMapped={false} />
      </mesh>
      {[-2.21, 2.21].map((bx, i) => (
        <mesh key={`be-${i}`} position={[bx, 1.47, 8.2]}>
          <boxGeometry args={[0.05, 0.05, 3.04]} />
          <meshBasicMaterial color={[2.4, 1.7, 0.9]} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 1.48, 8.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.8, 4.4]} />
        <meshBasicMaterial
          map={glow}
          color="#b580ff"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* B-Stage Lead Performer Mic Stand right at the catwalk tip */}
      <group position={[0, 1.47, 8.85]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.19, 0.21, 0.04, 16]} />
          <meshStandardMaterial color="#191c26" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.82, 0]}>
          <cylinderGeometry args={[0.015, 0.018, 1.6, 8]} />
          <meshStandardMaterial color="#dce2ed" metalness={0.92} roughness={0.18} />
        </mesh>
        <mesh position={[0, 1.64, 0.06]} rotation={[0.38, 0, 0]}>
          <capsuleGeometry args={[0.035, 0.075, 6, 12]} />
          <meshStandardMaterial color="#e8edf5" metalness={0.9} roughness={0.18} />
        </mesh>
      </group>

      {/* Main Stage Glowing Front Edge Strips */}
      {[-4.6, 4.6].map((sx, i) => (
        <mesh key={`fe-${i}`} position={[sx, 1.48, 3.2]}>
          <boxGeometry args={[7.1, 0.045, 0.06]} />
          <meshBasicMaterial color={[2.2, 1.45, 0.75]} toneMapped={false} />
        </mesh>
      ))}

      {/* Soft additive wash pool on main stage deck */}
      <mesh position={[0, 1.48, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 5.4]} />
        <meshBasicMaterial
          map={glow}
          color="#ff9955"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Multi-level Band Backline Riser */}
      <mesh position={[0, 1.72, -1.65]} castShadow receiveShadow>
        <boxGeometry args={[11.2, 0.52, 2.2]} />
        <meshStandardMaterial color="#181b25" roughness={0.4} metalness={0.35} />
      </mesh>

      {/* Grand Piano (Stage Left) */}
      <group position={[-4.2, 1.47, 0.7]} rotation={[0, 0.38, 0]}>
        <mesh position={[0, 0.74, 0]} castShadow>
          <boxGeometry args={[1.65, 0.26, 2.15]} />
          <meshStandardMaterial color="#090a0f" roughness={0.12} metalness={0.82} />
        </mesh>
        <mesh position={[0.18, 1.18, -0.15]} rotation={[0, 0, -0.4]}>
          <boxGeometry args={[1.55, 0.04, 1.95]} />
          <meshStandardMaterial color="#0e1017" roughness={0.1} metalness={0.85} />
        </mesh>
        <mesh position={[0, 0.74, 1.09]}>
          <boxGeometry args={[1.3, 0.06, 0.14]} />
          <meshStandardMaterial color="#f5f0e6" roughness={0.25} />
        </mesh>
        {[
          [-0.64, 0.33, 0.86],
          [0.64, 0.33, 0.86],
          [0, 0.33, -0.86],
        ].map(([lx, ly, lz], i) => (
          <mesh key={i} position={[lx, ly, lz]}>
            <cylinderGeometry args={[0.045, 0.032, 0.66, 10]} />
            <meshStandardMaterial color="#0d0e14" metalness={0.7} roughness={0.25} />
          </mesh>
        ))}
      </group>

      {/* Drum Kit & Percussion Riser (Stage Right) */}
      <group position={[3.9, 1.98, -1.55]}>
        <mesh position={[0, 0.42, 0.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.4, 0.4, 0.5, 18]} />
          <meshStandardMaterial color="#252a3a" roughness={0.28} metalness={0.65} />
        </mesh>
        {[-0.75, 0.75].map((cx, i) => (
          <group key={i} position={[cx, 0.65, 0.2]}>
            <mesh position={[0, 0.28, 0]} rotation={[0.14, 0, i === 0 ? 0.14 : -0.14]}>
              <cylinderGeometry args={[0.28, 0.28, 0.015, 16]} />
              <meshStandardMaterial color="#e3b85e" metalness={0.94} roughness={0.16} />
            </mesh>
            <mesh position={[0, -0.15, 0]}>
              <cylinderGeometry args={[0.014, 0.016, 0.85, 8]} />
              <meshStandardMaterial color="#aeb5c2" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Wedge Monitors */}
      {[-5.5, -2.8, 2.8, 5.5].map((mx, i) => (
        <mesh key={i} position={[mx, 1.6, 2.8]} rotation={[-0.45, 0, 0]}>
          <boxGeometry args={[0.7, 0.26, 0.38]} />
          <meshStandardMaterial color="#14161e" roughness={0.6} metalness={0.35} />
        </mesh>
      ))}

      {/* Towering Curved Line-Array Concert PA Speaker Hangs */}
      {[-8.8, 8.8].map((sx, sideIdx) => (
        <group key={sideIdx} position={[sx, 6.4, 2.0]} rotation={[0, sideIdx === 0 ? 0.2 : -0.2, 0]}>
          <mesh position={[0, 2.8, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 4.4, 8]} />
            <meshStandardMaterial color="#2a2e3b" metalness={0.85} roughness={0.28} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => (
            <mesh
              key={c}
              position={[0, 1.0 - c * 0.34, c * 0.05]}
              rotation={[0.065 * c, 0, 0]}
              castShadow
            >
              <boxGeometry args={[1.1, 0.28, 0.65]} />
              <meshStandardMaterial color="#161922" roughness={0.48} metalness={0.52} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Overhead Steel Concert Lighting Truss & Volumetric Beams */}
      <group position={[0, 9.25, 2.6]}>
        <mesh>
          <boxGeometry args={[18.8, 0.4, 0.42]} />
          <meshStandardMaterial color="#1e222e" metalness={0.85} roughness={0.28} />
        </mesh>
        {[-7.5, -2.5, 2.5, 7.5].map((rx, i) => (
          <mesh key={i} position={[rx, 2.2, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 4.4, 8]} />
            <meshStandardMaterial color="#272b38" metalness={0.85} roughness={0.3} />
          </mesh>
        ))}

        {Array.from({ length: 15 }, (_, i) => -7 + i).map((lx, idx) => (
          <mesh key={`pin-${idx}`} position={[lx, -0.24, 0.16]}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshBasicMaterial color={[2.5, 1.9, 1.2]} toneMapped={false} />
          </mesh>
        ))}

        <group ref={beamsRef}>
          {beams.map((b, idx) => (
            <group key={idx} position={[b.x, -0.32, 0]} rotation={[b.tilt, 0, 0]}>
              <mesh>
                <cylinderGeometry args={[0.16, 0.22, 0.36, 12]} />
                <meshStandardMaterial color="#161922" metalness={0.85} roughness={0.3} />
              </mesh>
              <mesh position={[0, -0.2, 0]}>
                <circleGeometry args={[0.16, 14]} />
                <meshBasicMaterial color={b.color} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, -4.4, 0]}>
                <coneGeometry args={[2.0, 8.6, 24, 1, true]} />
                <meshBasicMaterial
                  color={b.color}
                  transparent
                  opacity={0.045}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
