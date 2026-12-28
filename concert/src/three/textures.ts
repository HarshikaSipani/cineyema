import * as THREE from 'three';

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d')! };
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Woven upholstery bump texture for sculpted physical seat sheen (cineverse technique) */
export function createFabricTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  const image = ctx.createImageData(256, 256);
  const rand = seeded(7);
  for (let i = 0; i < 256 * 256; i++) {
    const x = i % 256;
    const y = Math.floor(i / 256);
    const weave = ((x >> 1) + (y >> 1)) % 2 ? 22 : -22;
    const v = 168 + weave + (rand() - 0.5) * 65;
    image.data.set([v, v, v, 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

/** Soft radial glow map for additive light halos & step pools (cineverse technique) */
export function createGlowTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.09)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

/** Rich walnut wood grain for VIP suite counters & lounge trims */
export function createWoodTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(128, 512);
  const rand = seeded(99);
  ctx.fillStyle = '#6c472c';
  ctx.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(30,15,6,0.28)' : 'rgba(215,155,95,0.18)';
    ctx.lineWidth = 0.6 + rand() * 1.6;
    const x = rand() * 128;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + rand() * 10 - 5, 170, x + rand() * 10 - 5, 340, x, 512);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Architectural poured concrete texture for arena bowl tiers & aisles */
export function createConcreteTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = seeded(41);
  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural formwork joints
  ctx.strokeStyle = 'rgba(10, 12, 18, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
  }

  for (let i = 0; i < 12000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  t.anisotropy = 8;
  return t;
}

/** Realistic nighttime arena parking & landscaped plaza (Acrisure Arena aerial vibe!) */
export function createParkingPlazaTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = seeded(17);

  ctx.fillStyle = '#11141b';
  ctx.fillRect(0, 0, 512, 512);

  // Asphalt micro-speckle
  for (let i = 0; i < 8000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Crisp subtle parking bay markings & drive lanes
  ctx.strokeStyle = 'rgba(205, 195, 175, 0.14)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    const baseY = 36 + row * 128;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.lineTo(512, baseY);
    ctx.stroke();

    for (let x = 16; x < 512; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, baseY - 26);
      ctx.lineTo(x, baseY + 26);
      ctx.stroke();
    }
  }

  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  t.anisotropy = 8;
  return t;
}

export function createExitSignTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 96);
  ctx.fillStyle = '#054d2b';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#3ef095';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#e2ffef';
  ctx.font = 'bold 56px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 128, 50);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createMarqueeTexture(text: string): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(1024, 128);
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#f5f2eb';
  ctx.font = '600 42px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 66);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
