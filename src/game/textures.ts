import * as THREE from 'three';

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function heightBufferToNormalTexture(
  height: Float32Array,
  size: number,
  strength: number,
  repeat: number,
  anisotropy: number
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dX = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dY = (height[yp * size + x] - height[ym * size + x]) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  stoneAlbedo: THREE.CanvasTexture;
  stoneNormal: THREE.DataTexture;
  stoneRoughness: THREE.CanvasTexture;
  steelAlbedo: THREE.CanvasTexture;
  steelNormal: THREE.DataTexture;
  steelRoughness: THREE.CanvasTexture;
  chainmailAlbedo: THREE.CanvasTexture;
  chainmailNormal: THREE.DataTexture;
  clothAlbedo: THREE.CanvasTexture;
  clothNormal: THREE.DataTexture;
  contactShadow: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
  mistSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const size = 512;

  // 1. Wet Moonlit Cobblestones (Albedo + True Normal Map + Puddle Roughness Map)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightBuf = new Float32Array(size * size);

  // Dark damp mortar base
  aCtx.fillStyle = '#090b10';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#383838'; // glossy wet mortar
  rCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 7;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);

    for (let c = -1; c <= cols; c++) {
      const seed = hash2d(c + 13, r + 29);
      const seed2 = hash2d(c * 3.1, r * 5.7);
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;

      // Natural dark granite / basalt tones with subtle moss/warmth
      const base = Math.floor(24 + seed * 22);
      const rCol = Math.floor(base + (seed2 > 0.7 ? 5 : 0));
      const gCol = Math.floor(base + 2 + (seed2 < 0.2 ? 6 : 0));
      const bCol = Math.floor(base * 1.15 + 4);
      aCtx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 7);
      aCtx.fill();

      // Subtle bevel edge highlight on cobblestone
      aCtx.strokeStyle = 'rgba(130, 150, 185, 0.08)';
      aCtx.lineWidth = 2;
      aCtx.stroke();

      // Wet rain puddles vs drier matte basalt
      const isPuddle = hash2d(c + 47, r + 83) > 0.52;
      const rVal = isPuddle ? Math.floor(18 + seed * 36) : Math.floor(135 + seed * 65);
      rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rCtx.beginPath();
      rCtx.roundRect(x, y, w, h, 7);
      rCtx.fill();

      // Populate heightfield for beveled stone blocks
      const x0 = Math.max(0, Math.floor(x));
      const x1 = Math.min(size - 1, Math.floor(x + w));
      const y0 = Math.max(0, Math.floor(y));
      const y1 = Math.min(size - 1, Math.floor(y + h));
      const stoneH = 0.65 + seed * 0.35;
      for (let py = y0; py <= y1; py++) {
        const edgeY = Math.min(py - y0, y1 - py) / 6;
        for (let px = x0; px <= x1; px++) {
          const edgeX = Math.min(px - x0, x1 - px) / 6;
          const bevel = Math.min(1, Math.min(edgeX, edgeY));
          heightBuf[py * size + px] = stoneH * bevel;
        }
      }
    }
  }

  // Micro-pitting & grit noise across heightfield & albedo
  for (let i = 0; i < size * size; i++) {
    const px = i % size;
    const py = Math.floor(i / size);
    const grain = hash2d(px * 0.37, py * 0.41);
    heightBuf[i] += (grain - 0.5) * 0.14;
  }

  for (let i = 0; i < 6500; i++) {
    const px = hash2d(i, 1.3) * size;
    const py = hash2d(i, 2.7) * size;
    const s = 1 + hash2d(i, 5.1) * 2.4;
    aCtx.fillStyle = hash2d(i, 9.7) > 0.5 ? 'rgba(4,6,10,0.34)' : 'rgba(140,160,195,0.06)';
    aCtx.fillRect(px, py, s, s);
  }

  const stoneAlbedo = new THREE.CanvasTexture(albedoCanvas);
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.wrapS = THREE.RepeatWrapping;
  stoneAlbedo.wrapT = THREE.RepeatWrapping;
  stoneAlbedo.repeat.set(9, 9);
  stoneAlbedo.anisotropy = maxAnisotropy;

  const stoneRoughness = new THREE.CanvasTexture(roughCanvas);
  stoneRoughness.wrapS = THREE.RepeatWrapping;
  stoneRoughness.wrapT = THREE.RepeatWrapping;
  stoneRoughness.repeat.set(9, 9);
  stoneRoughness.anisotropy = maxAnisotropy;

  const stoneNormal = heightBufferToNormalTexture(heightBuf, size, 3.6, 9, maxAnisotropy);

  // 2. Battle-Scarred Forged Steel (Albedo + Normal + Roughness)
  const stSize = 256;
  const stAlbedoC = document.createElement('canvas');
  stAlbedoC.width = stSize;
  stAlbedoC.height = stSize;
  const saCtx = stAlbedoC.getContext('2d')!;

  const stRoughC = document.createElement('canvas');
  stRoughC.width = stSize;
  stRoughC.height = stSize;
  const srCtx = stRoughC.getContext('2d')!;

  const stHeight = new Float32Array(stSize * stSize);

  saCtx.fillStyle = '#aeb7c4';
  saCtx.fillRect(0, 0, stSize, stSize);
  srCtx.fillStyle = '#484848'; // ~0.28 roughness
  srCtx.fillRect(0, 0, stSize, stSize);

  // Brushed directional grain
  for (let y = 0; y < stSize; y++) {
    const v = Math.floor(155 + hash2d(y, 1.9) * 35);
    saCtx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    saCtx.fillRect(0, y, stSize, 1);
    const rv = Math.floor(55 + hash2d(y, 6.2) * 38);
    srCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    srCtx.fillRect(0, y, stSize, 1);
  }

  // Hammered dimples & blade scratches
  for (let i = 0; i < 160; i++) {
    const x1 = hash2d(i, 4.1) * stSize;
    const y1 = hash2d(i, 8.7) * stSize;
    const len = 12 + hash2d(i, 12.3) * 44;
    const ang = (hash2d(i, 19.4) - 0.5) * 1.6;
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;

    saCtx.strokeStyle = i % 3 === 0 ? 'rgba(235,245,255,0.28)' : 'rgba(20,25,35,0.25)';
    saCtx.lineWidth = 1;
    saCtx.beginPath();
    saCtx.moveTo(x1, y1);
    saCtx.lineTo(x2, y2);
    saCtx.stroke();

    srCtx.strokeStyle = 'rgba(25,25,25,0.5)';
    srCtx.beginPath();
    srCtx.moveTo(x1, y1);
    srCtx.lineTo(x2, y2);
    srCtx.stroke();
  }

  for (let y = 0; y < stSize; y++) {
    for (let x = 0; x < stSize; x++) {
      const hammer = Math.sin(x * 0.22) * Math.cos(y * 0.22) * 0.08;
      const micro = (hash2d(x * 0.8, y * 0.2) - 0.5) * 0.12;
      stHeight[y * stSize + x] = 0.5 + hammer + micro;
    }
  }

  const steelAlbedo = new THREE.CanvasTexture(stAlbedoC);
  steelAlbedo.colorSpace = THREE.SRGBColorSpace;
  steelAlbedo.wrapS = THREE.RepeatWrapping;
  steelAlbedo.wrapT = THREE.RepeatWrapping;

  const steelRoughness = new THREE.CanvasTexture(stRoughC);
  steelRoughness.wrapS = THREE.RepeatWrapping;
  steelRoughness.wrapT = THREE.RepeatWrapping;

  const steelNormal = heightBufferToNormalTexture(stHeight, stSize, 2.2, 2, maxAnisotropy);

  // 3. Riveted Chainmail Weave (Albedo + Normal)
  const cmSize = 256;
  const cmCanvas = document.createElement('canvas');
  cmCanvas.width = cmSize;
  cmCanvas.height = cmSize;
  const cmCtx = cmCanvas.getContext('2d')!;
  const cmHeight = new Float32Array(cmSize * cmSize);

  cmCtx.fillStyle = '#181c24';
  cmCtx.fillRect(0, 0, cmSize, cmSize);

  const ringStep = 16;
  for (let ry = 0; ry < cmSize + ringStep; ry += ringStep / 2) {
    const shift = ((ry / (ringStep / 2)) % 2) * (ringStep / 2);
    for (let rx = 0; rx < cmSize + ringStep; rx += ringStep) {
      const cx = rx + shift;
      const cy = ry;
      cmCtx.strokeStyle = '#6c7789';
      cmCtx.lineWidth = 3;
      cmCtx.beginPath();
      cmCtx.arc(cx, cy, 6.2, 0, Math.PI * 2);
      cmCtx.stroke();
    }
  }

  for (let y = 0; y < cmSize; y++) {
    for (let x = 0; x < cmSize; x++) {
      const row = Math.floor(y / 8);
      const lx = (x + (row % 2) * 8) % 16;
      const ly = y % 16;
      const d = Math.hypot(lx - 8, ly - 8);
      cmHeight[y * cmSize + x] = Math.max(0, 1 - Math.abs(d - 5.5) / 3.0);
    }
  }

  const chainmailAlbedo = new THREE.CanvasTexture(cmCanvas);
  chainmailAlbedo.colorSpace = THREE.SRGBColorSpace;
  chainmailAlbedo.wrapS = THREE.RepeatWrapping;
  chainmailAlbedo.wrapT = THREE.RepeatWrapping;
  chainmailAlbedo.repeat.set(4, 4);

  const chainmailNormal = heightBufferToNormalTexture(cmHeight, cmSize, 3.0, 4, maxAnisotropy);

  // 4. Heavy Woven Cloak Cloth (Albedo + Normal)
  const clSize = 256;
  const clCanvas = document.createElement('canvas');
  clCanvas.width = clSize;
  clCanvas.height = clSize;
  const clCtx = clCanvas.getContext('2d')!;
  const clHeight = new Float32Array(clSize * clSize);

  const clGrad = clCtx.createLinearGradient(0, 0, 0, clSize);
  clGrad.addColorStop(0, '#ffffff');
  clGrad.addColorStop(0.7, '#d8d2ce');
  clGrad.addColorStop(1, '#58504d'); // weathered hem grime
  clCtx.fillStyle = clGrad;
  clCtx.fillRect(0, 0, clSize, clSize);

  for (let y = 0; y < clSize; y += 3) {
    clCtx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    clCtx.fillRect(0, y, clSize, 1);
  }
  for (let x = 0; x < clSize; x += 3) {
    clCtx.fillStyle = x % 6 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    clCtx.fillRect(x, 0, 1, clSize);
  }
  for (let y = 0; y < clSize; y++) {
    for (let x = 0; x < clSize; x++) {
      clHeight[y * clSize + x] =
        0.5 + Math.sin(x * 1.4) * 0.18 + Math.sin(y * 1.4) * 0.18 + (hash2d(x, y) - 0.5) * 0.08;
    }
  }

  const clothAlbedo = new THREE.CanvasTexture(clCanvas);
  clothAlbedo.colorSpace = THREE.SRGBColorSpace;
  const clothNormal = heightBufferToNormalTexture(clHeight, clSize, 1.8, 3, maxAnisotropy);

  // 5. Soft Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.44)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // 6. Crisp Radial Spark Sprite
  const sparkCanvas = document.createElement('canvas');
  sparkCanvas.width = 64;
  sparkCanvas.height = 64;
  const spCtx = sparkCanvas.getContext('2d')!;
  const spGrad = spCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
  spGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  spGrad.addColorStop(0.25, 'rgba(255, 224, 150, 0.94)');
  spGrad.addColorStop(0.6, 'rgba(255, 115, 32, 0.45)');
  spGrad.addColorStop(1, 'rgba(255, 60, 0, 0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 64, 64);
  const sparkSprite = new THREE.CanvasTexture(sparkCanvas);
  sparkSprite.colorSpace = THREE.SRGBColorSpace;

  // 7. Nocturnal Ground Mist Sprite
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 128;
  mistCanvas.height = 128;
  const mCtx = mistCanvas.getContext('2d')!;
  const mGrad = mCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  mGrad.addColorStop(0, 'rgba(155, 185, 230, 0.22)');
  mGrad.addColorStop(0.55, 'rgba(105, 130, 175, 0.08)');
  mGrad.addColorStop(1, 'rgba(60, 80, 120, 0)');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 128, 128);
  const mistSprite = new THREE.CanvasTexture(mistCanvas);
  mistSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    stoneAlbedo,
    stoneNormal,
    stoneRoughness,
    steelAlbedo,
    steelNormal,
    steelRoughness,
    chainmailAlbedo,
    chainmailNormal,
    clothAlbedo,
    clothNormal,
    contactShadow,
    sparkSprite,
    mistSprite,
    dispose: () => {
      stoneAlbedo.dispose();
      stoneNormal.dispose();
      stoneRoughness.dispose();
      steelAlbedo.dispose();
      steelNormal.dispose();
      steelRoughness.dispose();
      chainmailAlbedo.dispose();
      chainmailNormal.dispose();
      clothAlbedo.dispose();
      clothNormal.dispose();
      contactShadow.dispose();
      sparkSprite.dispose();
      mistSprite.dispose();
    },
  };
}
