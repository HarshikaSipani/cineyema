import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useVenueStore } from '../store';
import {
  createConcreteTexture,
  createExitSignTexture,
  createParkingPlazaTexture,
  createWoodTexture,
} from './textures';

function buildCurvedRiserGeo(
  innerR: number,
  outerR: number,
  height: number,
  startDeg: number,
  endDeg: number
) {
  const shape = new THREE.Shape();
  const segs = 36;
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;

  for (let i = 0; i <= segs; i++) {
    const a = startRad + (i / segs) * (endRad - startRad);
    const x = Math.sin(a) * outerR;
    const y = -Math.cos(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = startRad + (i / segs) * (endRad - startRad);
    const x = Math.sin(a) * innerR;
    const y = -Math.cos(a) * innerR;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** D-shaped semicircular elevated VIP DECK directly behind ARR Fanpit */
function buildVipDeckGeo() {
  const shape = new THREE.Shape();
  const halfW = 6.2;
  const straightZ = 0; // local z = 0 maps to world z = 5.0
  shape.moveTo(-halfW, -straightZ);
  shape.lineTo(halfW, -straightZ);
  // Semicircular arc curving toward +Z (negative Y in 2D shape before -PI/2 X rotation)
  const segs = 32;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI; // 0 (right) -> PI (left)
    const x = Math.cos(a) * halfW;
    const y = -Math.sin(a) * 5.0;
    shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.22, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makeFloorZoneTexture(
  title: string,
  subtitle: string,
  accentColor: string,
  bgTint: string
) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgTint;
  ctx.fillRect(0, 0, 768, 512);

  // Subtle architectural floor border
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 740, 484);

  // Subtle inner dashed standing zone markings
  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 696, 440);
  ctx.setLineDash([]);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 384, 345);

  ctx.fillStyle = 'rgba(255,255,255,0.46)';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 384, 400);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeConcessionsMenuTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#11141c';
  ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = '#c89a4d';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 752, 176);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8efe0';
  ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CONCESSIONS · BAR', 384, 72);
  ctx.fillStyle = '#d4b88c';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CRAFT DRINKS  ·  ESPRESSO  ·  ARTISAN SNACKS', 384, 132);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Grand Concert Arena Architecture matching the uploaded Floor Plan:
 * - OPEN STANDING VIP FANPIT (wrapping around the T-catwalk, ZERO seats)
 * - OPEN STANDING ARR FANPIT (behind VIP Fanpit, ZERO seats)
 * - Raised D-shaped VIP DECK directly behind ARR Fanpit
 * - Flanking VIP LOUNGE (West) & VIP FAMILY LOUNGE (East)
 * - 4-tier U-shaped stands: E (West), D (SW), C (Rear), B (SE), PLATINUM & A-RIGHT / A-LEFT
 *   with the signature East Entry Vomitory Tunnel between A-RIGHT and A-LEFT
 * - West Concourse Lobby & Food Counter + Upper Sky Balcony (View Only)
 */
export function HallArchitecture({ glow }: { glow: THREE.Texture }) {
  const mode = useVenueStore((s) => s.mode);
  const hoveredFanpitId = useVenueStore((s) => s.hoveredFanpitId);
  const fanpitPasses = useVenueStore((s) => s.fanpitPasses);
  const enterFanpitView = useVenueStore((s) => s.enterFanpitView);
  const setHoveredFanpit = useVenueStore((s) => s.setHoveredFanpit);
  const isEnclosed = mode !== 'orbit';

  const textures = useMemo(() => {
    const concrete = createConcreteTexture();
    const wood = createWoodTexture();
    const plaza = createParkingPlazaTexture();
    const exitSign = createExitSignTexture();
    const menuSign = makeConcessionsMenuTexture();
    const vipPitTex = makeFloorZoneTexture(
      'VIP FANPIT',
      'STANDING · ACCESSIBLE · CLICK TO SELECT',
      'rgba(224, 178, 96, 0.55)',
      '#171922'
    );
    const arrPitTex = makeFloorZoneTexture(
      'ARR FANPIT',
      'OPEN STANDING FLOOR · CLICK TO SELECT',
      'rgba(180, 190, 212, 0.42)',
      '#141720'
    );
    return { concrete, wood, plaza, exitSign, menuSign, vipPitTex, arrPitTex };
  }, []);

  const geometries = useMemo(() => {
    const vipDeck = buildVipDeckGeo();

    // 4 Concentric curved stand risers for D (-86°..-32°), C (-30°..+30°), B (+32°..+86°)
    const bands = [
      { innerR: 11.1, outerR: 13.5, h: 2.65 },
      { innerR: 13.7, outerR: 16.1, h: 3.95 },
      { innerR: 16.3, outerR: 18.7, h: 5.25 },
      { innerR: 18.9, outerR: 21.8, h: 6.55 },
    ];

    const curvedStands: Array<{ geo: THREE.BufferGeometry; bandIdx: number }> = [];
    bands.forEach((b, idx) => {
      curvedStands.push({ geo: buildCurvedRiserGeo(b.innerR, b.outerR, b.h, -86, -32), bandIdx: idx });
      curvedStands.push({ geo: buildCurvedRiserGeo(b.innerR, b.outerR, b.h, -30, 30), bandIdx: idx });
      curvedStands.push({ geo: buildCurvedRiserGeo(b.innerR, b.outerR, b.h, 32, 86), bandIdx: idx });
    });

    // Continuous glowing white LED horseshoe bowl rim tracing the outer upper edge (y=7.0)
    const rimPts: THREE.Vector3[] = [];
    const rimY = 6.95;
    const sideX = 21.6;
    const centerZ = 4.5;
    for (let i = 0; i <= 14; i++) {
      const z = -14.8 + (i / 14) * (centerZ + 14.8);
      rimPts.push(new THREE.Vector3(-sideX, rimY, z));
    }
    for (let i = 1; i <= 36; i++) {
      const a = -Math.PI / 2 + (i / 36) * Math.PI;
      rimPts.push(new THREE.Vector3(Math.sin(a) * sideX, rimY, centerZ + Math.cos(a) * sideX));
    }
    for (let i = 1; i <= 14; i++) {
      const z = centerZ - (i / 14) * (centerZ + 14.8);
      rimPts.push(new THREE.Vector3(sideX, rimY, z));
    }
    const rimRibbon = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), 96, 0.14, 8, false);

    // Upper Sky Balcony (View Only, y = 9.8) high above Stand C
    const skyBalcony = buildCurvedRiserGeo(19.0, 23.2, 0.55, -42, 42);
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = ((-42 + (i / 24) * 84) * Math.PI) / 180;
      railPts.push(new THREE.Vector3(Math.sin(a) * 19.15, 10.82, centerZ + Math.cos(a) * 19.15));
    }
    const skyBalconyRail = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(railPts),
      32,
      0.055,
      8,
      false
    );

    return { vipDeck, curvedStands, rimRibbon, skyBalcony, skyBalconyRail };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
      geometries.vipDeck.dispose();
      geometries.curvedStands.forEach((c) => c.geo.dispose());
      geometries.rimRibbon.dispose();
      geometries.skyBalcony.dispose();
      geometries.skyBalconyRail.dispose();
    };
  }, [textures, geometries]);

  const sideBandSpecs = [
    { absX: 12.25, w: 2.35, h: 2.65 },
    { absX: 14.85, w: 2.35, h: 3.95 },
    { absX: 17.45, w: 2.35, h: 5.25 },
    { absX: 20.15, w: 2.75, h: 6.55 },
  ];

  return (
    <group>
      {/* ===================== NIGHTTIME EXTERIOR CUTAWAY ARENA SHELL & PLAZA (Orbit) ===================== */}
      {!isEnclosed && (
        <group>
          <mesh position={[0, -0.35, 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[180, 160]} />
            <meshStandardMaterial map={textures.plaza} color="#282d38" roughness={0.92} />
          </mesh>

          <mesh position={[-33.5, -0.28, 8]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.24, 56]} />
            <meshBasicMaterial color={[1.6, 1.6, 1.7]} toneMapped={false} />
          </mesh>

          {/* Matte Slate-Navy Architectural Cutaway Exterior Roof Wings */}
          <mesh position={[0, 7.6, -24.5]} castShadow receiveShadow>
            <boxGeometry args={[58, 15.6, 9.5]} />
            <meshStandardMaterial color="#171f2e" roughness={0.78} metalness={0.22} />
          </mesh>
          <mesh position={[28.5, 7.2, 4.0]} castShadow receiveShadow>
            <boxGeometry args={[10.5, 14.8, 52.0]} />
            <meshStandardMaterial color="#171f2e" roughness={0.78} metalness={0.22} />
          </mesh>
          <mesh position={[20.5, 6.8, 30.0]} castShadow receiveShadow>
            <boxGeometry args={[24.0, 14.0, 8.5]} />
            <meshStandardMaterial color="#171f2e" roughness={0.78} metalness={0.22} />
          </mesh>

          {[-20, -10, 0, 10, 20, 30].map((pz, i) => (
            <group key={`tree-${i}`} position={[-37.5, 0, pz]}>
              <mesh position={[0, 2.2, 0]}>
                <cylinderGeometry args={[0.16, 0.24, 4.4, 8]} />
                <meshStandardMaterial color="#1b1a18" roughness={0.95} />
              </mesh>
              <mesh position={[0, 4.5, 0]}>
                <dodecahedronGeometry args={[1.6, 0]} />
                <meshStandardMaterial color="#162118" roughness={0.9} />
              </mesh>
            </group>
          ))}

          {[-14, 4, 22].map((lz, i) => (
            <pointLight
              key={`pl-${i}`}
              position={[-35, 6.5, lz]}
              color="#ffd699"
              intensity={22}
              distance={20}
              decay={1.8}
            />
          ))}
        </group>
      )}

      {/* ===================== MAIN ARENA CONCRETE FLOOR & OPEN STANDING FANPITS ===================== */}
      <mesh position={[0, -0.08, -2.0]} receiveShadow>
        <boxGeometry args={[46, 0.16, 44]} />
        <meshStandardMaterial map={textures.concrete} color="#242934" roughness={0.8} />
      </mesh>

      {/* VIP FANPIT — OPEN STANDING AREA (ZERO SEATS — Directly clickable to select/preview!) */}
      <group position={[0, 0.012, -9.0]}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          onPointerOver={(e) => {
            if (mode === 'walk') return;
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            setHoveredFanpit('vip-fanpit');
          }}
          onPointerOut={() => {
            if (mode === 'walk') return;
            document.body.style.cursor = 'auto';
            setHoveredFanpit(null);
          }}
          onClick={(e) => {
            if (mode === 'walk') return;
            e.stopPropagation();
            if (e.delta > 8) return;
            enterFanpitView('vip-fanpit');
          }}
        >
          <planeGeometry args={[13.4, 9.2]} />
          <meshStandardMaterial
            map={textures.vipPitTex}
            color={
              fanpitPasses['vip-fanpit'] > 0
                ? '#6fd9a0'
                : hoveredFanpitId === 'vip-fanpit'
                  ? '#f2d9a8'
                  : '#c8cdd8'
            }
            emissive={
              fanpitPasses['vip-fanpit'] > 0
                ? '#154d30'
                : hoveredFanpitId === 'vip-fanpit'
                  ? '#45341b'
                  : '#000000'
            }
            emissiveIntensity={0.45}
            roughness={0.8}
            metalness={0.08}
          />
        </mesh>
        {/* Sleek Low Concert Steel Crowd Barricade separating VIP Fanpit & ARR Fanpit */}
        <mesh position={[0, 0.52, 4.7]}>
          <boxGeometry args={[13.4, 1.04, 0.14]} />
          <meshStandardMaterial color="#181b24" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.05, 4.7]}>
          <boxGeometry args={[13.4, 0.035, 0.16]} />
          <meshBasicMaterial color={[1.5, 1.25, 0.85]} toneMapped={false} />
        </mesh>
      </group>

      {/* ARR FANPIT — OPEN STANDING AREA (ZERO SEATS — Directly clickable to select/preview!) */}
      <group position={[0, 0.012, 0.4]}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          onPointerOver={(e) => {
            if (mode === 'walk') return;
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            setHoveredFanpit('arr-fanpit');
          }}
          onPointerOut={() => {
            if (mode === 'walk') return;
            document.body.style.cursor = 'auto';
            setHoveredFanpit(null);
          }}
          onClick={(e) => {
            if (mode === 'walk') return;
            e.stopPropagation();
            if (e.delta > 8) return;
            enterFanpitView('arr-fanpit');
          }}
        >
          <planeGeometry args={[13.4, 7.6]} />
          <meshStandardMaterial
            map={textures.arrPitTex}
            color={
              fanpitPasses['arr-fanpit'] > 0
                ? '#6fd9a0'
                : hoveredFanpitId === 'arr-fanpit'
                  ? '#e6ecf5'
                  : '#bcc3d1'
            }
            emissive={
              fanpitPasses['arr-fanpit'] > 0
                ? '#154d30'
                : hoveredFanpitId === 'arr-fanpit'
                  ? '#242b38'
                  : '#000000'
            }
            emissiveIntensity={0.45}
            roughness={0.8}
            metalness={0.08}
          />
        </mesh>
        {/* Rear crowd barricade before VIP Deck */}
        <mesh position={[0, 0.52, 3.95]}>
          <boxGeometry args={[13.4, 1.04, 0.14]} />
          <meshStandardMaterial color="#181b24" metalness={0.75} roughness={0.35} />
        </mesh>
      </group>

      {/* ===================== RAISED D-SHAPED VIP DECK (Center Behind ARR Fanpit) ===================== */}
      <group position={[0, 0, 5.0]}>
        <mesh geometry={geometries.vipDeck} castShadow receiveShadow>
          <meshStandardMaterial map={textures.concrete} color="#282b36" roughness={0.72} />
        </mesh>
        {/* Stepped inner VIP Deck risers for Rows B, C & D */}
        <mesh position={[0, 1.38, 1.65]} castShadow receiveShadow>
          <boxGeometry args={[9.2, 0.34, 0.94]} />
          <meshStandardMaterial color="#232632" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.7, 2.58]} castShadow receiveShadow>
          <boxGeometry args={[7.8, 0.34, 0.94]} />
          <meshStandardMaterial color="#20232e" roughness={0.75} />
        </mesh>
        <mesh position={[0, 2.02, 3.5]} castShadow receiveShadow>
          <boxGeometry args={[6.4, 0.34, 0.94]} />
          <meshStandardMaterial color="#1d202b" roughness={0.75} />
        </mesh>
        {/* Front Smoked Glass & Gold VIP Deck Guardrail */}
        <mesh position={[0, 1.65, 0.05]}>
          <boxGeometry args={[12.2, 0.85, 0.05]} />
          <meshStandardMaterial color="#d4e4ff" transparent opacity={0.18} roughness={0.1} />
        </mesh>
        <mesh position={[0, 2.08, 0.05]}>
          <boxGeometry args={[12.3, 0.05, 0.08]} />
          <meshStandardMaterial color="#e0b566" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[0, 1.24, 0.02]}>
          <boxGeometry args={[12.2, 0.04, 0.04]} />
          <meshBasicMaterial color={[2.2, 1.7, 0.95]} toneMapped={false} />
        </mesh>
      </group>

      {/* ===================== FLANKING VIP LOUNGE (West) & VIP FAMILY LOUNGE (East) ===================== */}
      {[-1, 1].map((side) => (
        <group key={`side-vip-${side}`} position={[side * 9.3, 0, -3.8]}>
          {/* Raised Lounge Deck */}
          <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.7, 1.16, 14.2]} />
            <meshStandardMaterial map={textures.concrete} color="#282634" roughness={0.72} />
          </mesh>
          {/* Second Row Riser */}
          <mesh position={[side * 0.55, 1.38, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.35, 0.44, 14.0]} />
            <meshStandardMaterial color="#242230" roughness={0.74} />
          </mesh>
          {/* Smoked Glass Front Balustrade facing Fanpits */}
          <mesh position={[-side * 1.32, 1.58, 0]}>
            <boxGeometry args={[0.05, 0.84, 14.0]} />
            <meshStandardMaterial color="#d4e4ff" transparent opacity={0.18} roughness={0.1} />
          </mesh>
          <mesh position={[-side * 1.32, 2.0, 0]}>
            <boxGeometry args={[0.08, 0.05, 14.1]} />
            <meshStandardMaterial color="#e0b566" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Warm Lounge Cove Glow */}
          <pointLight
            position={[0, 3.4, 0]}
            color="#ffd191"
            intensity={14}
            distance={12}
            decay={1.8}
          />
        </group>
      ))}

      {/* ===================== STAND E (West Straight 4 Tiers) ===================== */}
      {sideBandSpecs.map((b, idx) => (
        <mesh
          key={`stand-e-${idx}`}
          position={[-b.absX, b.h / 2, -7.6]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[b.w, b.h, 13.8]} />
          <meshStandardMaterial map={textures.concrete} color="#2b303c" roughness={0.82} />
        </mesh>
      ))}

      {/* ===================== PLATINUM (East Inner) + A-RIGHT & A-LEFT (Split by East Entry Tunnel!) ===================== */}
      {/* Platinum inner straight stand (continuous) */}
      <mesh position={[12.25, 2.65 / 2, -6.9]} castShadow receiveShadow>
        <boxGeometry args={[2.35, 2.65, 15.2]} />
        <meshStandardMaterial map={textures.concrete} color="#2b303c" roughness={0.82} />
      </mesh>
      {/* East Outer 3 Bands split into A-RIGHT (z=-14.2..-7.8) and A-LEFT (z=-4.8..+1.4) */}
      {sideBandSpecs.slice(1).map((b, idx) => (
        <group key={`stand-a-${idx}`}>
          {/* A-RIGHT */}
          <mesh position={[b.absX, b.h / 2, -11.0]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, 6.4]} />
            <meshStandardMaterial map={textures.concrete} color="#2b303c" roughness={0.82} />
          </mesh>
          {/* A-LEFT */}
          <mesh position={[b.absX, b.h / 2, -1.7]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, 6.2]} />
            <meshStandardMaterial map={textures.concrete} color="#2b303c" roughness={0.82} />
          </mesh>
        </group>
      ))}
      {/* East Entry & Exit Vomitory Tunnel Deck (between A-RIGHT and A-LEFT at z = -6.2) */}
      <mesh position={[17.8, 2.75, -6.2]} receiveShadow>
        <boxGeometry args={[8.5, 0.25, 3.0]} />
        <meshStandardMaterial color="#1f232e" roughness={0.75} />
      </mesh>

      {/* ===================== CURVED U-BOWL STANDS: D (SW), C (Rear), B (SE) ===================== */}
      <group position={[0, 0, 4.5]}>
        {geometries.curvedStands.map((cs, idx) => (
          <mesh key={`cs-${idx}`} geometry={cs.geo} castShadow receiveShadow>
            <meshStandardMaterial map={textures.concrete} color="#2b303c" roughness={0.82} />
          </mesh>
        ))}
      </group>

      {/* Ice-Blue Illuminated Radial Stair Lights along the Bowl Aisles (cineverse craft) */}
      {[-1, 1].map((side) =>
        [0, 1, 2, 3].map((bIdx) => {
          const x = side * (11.1 + bIdx * 2.6);
          const y = 2.1 + bIdx * 1.3;
          return (
            <group key={`st-${side}-${bIdx}`} position={[x, y + 0.02, -0.4]}>
              <mesh>
                <boxGeometry args={[0.04, 0.02, 0.9]} />
                <meshBasicMaterial color={[0.2, 0.65, 1.4]} toneMapped={false} />
              </mesh>
              <mesh position={[side * 0.14, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.6, 1.2]} />
                <meshBasicMaterial
                  map={glow}
                  color="#3b9eff"
                  transparent
                  opacity={0.25}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
            </group>
          );
        })
      )}

      {/* ===================== CONTINUOUS CRISP WHITE LED BOWL RIM RIBBON ===================== */}
      <mesh geometry={geometries.rimRibbon}>
        <meshBasicMaterial color={[2.1, 2.15, 2.25]} toneMapped={false} />
      </mesh>

      {/* ===================== WEST GRAND CONCOURSE LOBBY & FOOD COUNTER ===================== */}
      <group>
        {/* Polished dark terrazzo West Lobby floor (cleanly clear of Stand E outer edge at x=-21.5) */}
        <mesh position={[-26.2, -0.08, -7.5]} receiveShadow>
          <boxGeometry args={[9.2, 0.16, 28.0]} />
          <meshStandardMaterial color="#1d212c" roughness={0.35} metalness={0.22} />
        </mesh>

        {/* Warm Concessions & Food Counter at North-West Lobby (x=-25.8, z=-16.8) */}
        <group position={[-25.8, 0, -16.8]}>
          <mesh position={[0, 0.55, 0.6]}>
            <boxGeometry args={[5.4, 1.1, 0.9]} />
            <meshStandardMaterial map={textures.wood} color="#785236" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.12, 0.62]}>
            <boxGeometry args={[5.6, 0.08, 1.05]} />
            <meshStandardMaterial color="#e0d8cc" roughness={0.24} />
          </mesh>
          <mesh position={[0, 1.04, 1.12]}>
            <boxGeometry args={[5.2, 0.035, 0.03]} />
            <meshBasicMaterial color={[2.3, 1.65, 0.95]} toneMapped={false} />
          </mesh>
          {/* Illuminated Menu Board */}
          <mesh position={[0, 2.85, -0.5]}>
            <planeGeometry args={[4.4, 1.1]} />
            <meshBasicMaterial map={textures.menuSign} />
          </mesh>
          {/* Bar Stools */}
          {[-1.7, -0.55, 0.55, 1.7].map((bx, i) => (
            <group key={`lb-stool-${i}`} position={[bx, 0, 1.65]}>
              <mesh position={[0, 0.36, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 0.72, 8]} />
                <meshStandardMaterial color="#c8ceda" metalness={0.85} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.74, 0]}>
                <cylinderGeometry args={[0.2, 0.18, 0.08, 14]} />
                <meshStandardMaterial color="#3c2620" roughness={0.55} />
              </mesh>
            </group>
          ))}
          <pointLight position={[0, 2.8, 1.2]} color="#ffd59c" intensity={18} distance={14} decay={1.7} />
        </group>

        <pointLight position={[-25.8, 4.5, -2.0]} color="#ffd9a0" intensity={14} distance={16} decay={1.7} />
      </group>

      {/* Illuminated Green EXIT Signs at Front Exit & East Exit Tunnel */}
      <group position={[-10.2, 3.2, -16.8]} rotation={[0, Math.PI / 6, 0]}>
        <mesh>
          <planeGeometry args={[1.2, 0.45]} />
          <meshBasicMaterial map={textures.exitSign} />
        </mesh>
      </group>
      <group position={[18.8, 5.8, -6.2]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <planeGeometry args={[1.2, 0.45]} />
          <meshBasicMaterial map={textures.exitSign} />
        </mesh>
      </group>

      {/* ===================== UPPER SKY BALCONY (VIEW ONLY, y = 9.8) ===================== */}
      <group position={[0, 9.8, 4.5]}>
        <mesh geometry={geometries.skyBalcony} position={[0, -0.55, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#1d222e" roughness={0.75} metalness={0.2} />
        </mesh>
        {[-0.55, -0.28, 0, 0.28, 0.55].map((ang, i) => (
          <mesh key={i} position={[Math.sin(ang) * 19.8, -0.58, Math.cos(ang) * 19.8]}>
            <cylinderGeometry args={[0.16, 0.16, 0.05, 12]} />
            <meshBasicMaterial color={[2.2, 1.7, 1.1]} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh geometry={geometries.skyBalconyRail}>
        <meshStandardMaterial color="#d4dbe8" metalness={0.88} roughness={0.2} />
      </mesh>

      {/* ===================== CLOSED ARENA ACOUSTIC ROOF (Walk & Seat View) ===================== */}
      {isEnclosed && (
        <group>
          <mesh position={[0, 16.0, 1.0]}>
            <boxGeometry args={[62, 0.4, 58]} />
            <meshStandardMaterial color="#0b0d14" roughness={0.95} />
          </mesh>
          <mesh position={[0, 8, -20.8]}>
            <boxGeometry args={[56, 16, 0.5]} />
            <meshStandardMaterial color="#0a0c12" roughness={0.92} />
          </mesh>
          {[-8, 0, 8, 16].map((cz, idx) => (
            <group key={`cat-${idx}`} position={[0, 14.6, cz]}>
              <mesh>
                <boxGeometry args={[42, 0.38, 0.65]} />
                <meshStandardMaterial color="#191d28" metalness={0.8} roughness={0.35} />
              </mesh>
              {[-14, -7, 0, 7, 14].map((lx, i) => (
                <mesh key={i} position={[lx, -0.22, 0]}>
                  <sphereGeometry args={[0.09, 8, 8]} />
                  <meshBasicMaterial color={[2.0, 1.6, 1.1]} toneMapped={false} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      )}
    </group>
  );
}
