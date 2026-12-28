import * as THREE from "three";

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d")! };
}

export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function fabricTexture(): THREE.CanvasTexture {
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

export function carpetTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = seeded(21);
  ctx.fillStyle = "#261c2a";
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
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.16)";
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 9);
  t.anisotropy = 4;
  return t;
}

export function woodTexture(): THREE.CanvasTexture {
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

export function glowTexture(): THREE.CanvasTexture {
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

export function signTexture(text: string, bg = "#04552f", fg = "#dcffe9"): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 96);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = fg;
  ctx.font = "bold 46px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Draws a gentle, non-flashing looping animation of "Raat Ki Rail" (a night train)
 * with a clean subtitle bar. Called at ~15 fps into a CanvasTexture.
 */
export function drawNightTrainFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  showSubtitles: boolean
) {
  // Night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, "#090c1c");
  sky.addColorStop(0.55, "#192040");
  sky.addColorStop(1, "#3b2c4a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft moon
  const moonX = w * 0.78;
  const moonY = h * 0.24;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 85);
  moonGlow.addColorStop(0, "rgba(255, 244, 214, 0.95)");
  moonGlow.addColorStop(0.35, "rgba(255, 215, 165, 0.35)");
  moonGlow.addColorStop(1, "rgba(255, 215, 165, 0)");
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 85, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff7de";
  ctx.beginPath();
  ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
  ctx.fill();

  // Gentle static stars
  ctx.fillStyle = "rgba(235, 240, 255, 0.75)";
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197 + 41) % w);
    const sy = ((i * 89 + 19) % Math.floor(h * 0.45));
    const r = (i % 3 === 0) ? 1.8 : 1.1;
    ctx.fillRect(sx, sy, r, r);
  }

  // Distant hills drifting gently
  const drift = (timeSec * 14) % w;
  ctx.fillStyle = "#16172d";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  for (let x = 0; x <= w; x += 32) {
    const worldX = x + drift * 0.35;
    const hillY = h * 0.56 + Math.sin(worldX * 0.008) * 28 + Math.cos(worldX * 0.017) * 14;
    ctx.lineTo(x, hillY);
  }
  ctx.lineTo(w, h * 0.75);
  ctx.lineTo(0, h * 0.75);
  ctx.closePath();
  ctx.fill();

  // Bridge & tracks
  const trackY = h * 0.68;
  ctx.fillStyle = "#0e0c18";
  ctx.fillRect(0, trackY, w, h - trackY);

  // Bridge arches
  ctx.fillStyle = "#1c182a";
  const archSpan = 96;
  const archOffset = (timeSec * 28) % archSpan;
  for (let x = -archSpan; x < w + archSpan; x += archSpan) {
    const ax = x - archOffset;
    ctx.fillRect(ax, trackY + 6, 18, h - trackY);
  }

  // Night train gliding across the bridge
  const trainLen = 540;
  const trainX = ((timeSec * 72) % (w + trainLen + 160)) - trainLen;
  const carW = 110;
  const carH = 38;
  const carY = trackY - carH - 4;

  // Headlight beam
  const beamX = trainX + trainLen;
  const beam = ctx.createLinearGradient(beamX, carY + 20, beamX + 180, carY + 34);
  beam.addColorStop(0, "rgba(255, 232, 165, 0.55)");
  beam.addColorStop(1, "rgba(255, 232, 165, 0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(beamX, carY + 12);
  ctx.lineTo(beamX + 180, carY - 8);
  ctx.lineTo(beamX + 180, carY + 42);
  ctx.lineTo(beamX, carY + 26);
  ctx.closePath();
  ctx.fill();

  // 4 passenger cars + locomotive
  for (let c = 0; c < 4; c++) {
    const cx = trainX + c * (carW + 8);
    ctx.fillStyle = "#261b2e";
    ctx.fillRect(cx, carY, carW, carH);
    ctx.fillStyle = "#3f2b46";
    ctx.fillRect(cx, carY, carW, 5);
    // Warm lit windows
    ctx.fillStyle = "#ffcb77";
    for (let wi = 0; wi < 5; wi++) {
      ctx.fillRect(cx + 10 + wi * 19, carY + 11, 13, 12);
    }
  }
  // Locomotive
  const locoX = trainX + 4 * (carW + 8);
  ctx.fillStyle = "#5c1a2e";
  ctx.fillRect(locoX, carY - 3, 66, carH + 3);
  ctx.fillStyle = "#ffd98c";
  ctx.fillRect(locoX + 44, carY + 8, 16, 12);

  // Subtle title watermark top-left
  ctx.fillStyle = "rgba(255, 236, 210, 0.65)";
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("RAAT KI RAIL", 24, 34);

  // Sample subtitle at bottom
  if (showSubtitles) {
    const subtitles = [
      "The midnight express leaves platform four.",
      "Every window holds a quiet story tonight.",
      "Next stop: the coast before sunrise.",
    ];
    const subIdx = Math.floor(timeSec / 4.5) % subtitles.length;
    const text = subtitles[subIdx];
    ctx.font = "600 22px system-ui, sans-serif";
    const metrics = ctx.measureText(text);
    const padX = 20;
    const boxW = metrics.width + padX * 2;
    const boxH = 38;
    const bx = (w - boxW) / 2;
    const by = h - 58;
    ctx.fillStyle = "rgba(6, 5, 10, 0.78)";
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.fillStyle = "#fff7e6";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, by + boxH / 2 + 1);
  }
}
