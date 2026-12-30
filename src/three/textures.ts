import * as THREE from 'three';

/**
 * Generates a rich velvety crimson red rose petal albedo texture
 * with deep garnet basal claw, ruby mid-blade, luminous scarlet backlit tip,
 * and delicate dark-wine botanical veins.
 */
export function createPetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#4f0717');
  grad.addColorStop(0.22, '#8e1129');
  grad.addColorStop(0.62, '#c21e3a');
  grad.addColorStop(0.90, '#dc425b');
  grad.addColorStop(1.0, '#e86176');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Deep velvet heart radiating from base
  const heartGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.94,
    2,
    size * 0.5,
    size * 0.88,
    size * 0.44,
  );
  heartGrad.addColorStop(0, 'rgba(60, 4, 16, 0.72)');
  heartGrad.addColorStop(0.55, 'rgba(116, 12, 32, 0.28)');
  heartGrad.addColorStop(1, 'rgba(194, 30, 58, 0)');
  ctx.fillStyle = heartGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine dark-crimson botanical veins fanning toward the outer lip
  const cx = size * 0.5;
  const by = size * 0.96;
  const veinSpecs = [
    { spread: 0, reach: 0.78, width: 2.0, alpha: 0.34 },
    { spread: -0.22, reach: 0.72, width: 1.4, alpha: 0.26 },
    { spread: 0.22, reach: 0.72, width: 1.4, alpha: 0.26 },
    { spread: -0.44, reach: 0.62, width: 1.1, alpha: 0.20 },
    { spread: 0.44, reach: 0.62, width: 1.1, alpha: 0.20 },
    { spread: -0.62, reach: 0.48, width: 0.9, alpha: 0.14 },
    { spread: 0.62, reach: 0.48, width: 0.9, alpha: 0.14 },
  ];

  ctx.lineCap = 'round';
  for (const v of veinSpecs) {
    ctx.strokeStyle = `rgba(68, 6, 18, ${v.alpha})`;
    ctx.lineWidth = v.width;
    ctx.beginPath();
    ctx.moveTo(cx, by);
    const tipX = cx + v.spread * size * 0.48;
    const tipY = size * (1 - v.reach);
    const ctrlX = cx + v.spread * size * 0.20;
    const ctrlY = size * (1 - v.reach * 0.48);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();
  }

  // Soft silky velvet sheen highlight
  const sheen = ctx.createRadialGradient(
    size * 0.54,
    size * 0.36,
    6,
    size * 0.54,
    size * 0.36,
    size * 0.40,
  );
  sheen.addColorStop(0, 'rgba(255, 198, 208, 0.26)');
  sheen.addColorStop(1, 'rgba(255, 198, 208, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export interface LabelStyleOptions {
  brand?: string;
  title?: string;
  subtitle?: string;
  bg?: string;
  textColor?: string;
  accentColor?: string;
  borderColor?: string;
}

/**
 * Generates an ultra-luxury embossed cotton-paper perfume front label texture.
 * Defaults to the house flagship branding: "Rodney Jácobs" with "Yours truly" underneath.
 */
export function createPerfumeLabelTexture(
  maxAnisotropy: number,
  opts: LabelStyleOptions = {},
): THREE.CanvasTexture {
  const {
    brand = 'Rodney Jácobs',
    title = 'Yours truly',
    subtitle = 'EXTRAIT DE PARFUM',
    bg = '#fdf9f8',
    textColor = '#231618',
    accentColor = '#8e1b30',
    borderColor = 'rgba(186, 134, 120, 0.72)',
  } = opts;

  const w = 640;
  const h = 420;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich cotton paper surface
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven paper grain highlight gradient
  const sheen = ctx.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.04)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Fine double architectural hairline frame
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  ctx.strokeStyle = borderColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.globalAlpha = 1;

  // Minimalist diamond crest ornament at top center
  ctx.save();
  ctx.translate(w / 2, 86);
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 10);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Luxury primary house wordmark: "Rodney Jácobs"
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(brand, w / 2, 178);

  // Tinier, intimate italic sub-brand line: "Yours truly"
  ctx.fillStyle = accentColor;
  ctx.font = 'italic 400 34px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(title, w / 2, 236);

  // Delicate hairline divider
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 68, 286);
  ctx.lineTo(w / 2 + 68, 286);
  ctx.stroke();

  // Quiet concentration footer line
  ctx.fillStyle = textColor;
  ctx.globalAlpha = 0.62;
  ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, w / 2, 326);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable marbled liquid swirl texture that scrolls & rotates smoothly
 * inside the transparent glass flacon so the crimson fragrance looks alive and luminous.
 */
export function createLiquidSwirlTexture(
  baseHex: string,
  highlightHex: string,
  deepHex: string,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Layered flowing silk ribbons simulating internal caustic swirl
  for (let i = 0; i < 16; i++) {
    const isLight = i % 2 === 0;
    const yBase = (i / 16) * size;
    const amp = 26 + (i % 4) * 14;
    const grad = ctx.createLinearGradient(0, yBase - 40, 0, yBase + 40);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, isLight ? highlightHex : deepHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.strokeStyle = grad;
    ctx.globalAlpha = isLight ? 0.36 : 0.42;
    ctx.lineWidth = 28 + (i % 3) * 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 0; x <= size; x += 24) {
      const t = (x / size) * Math.PI * 2;
      const y =
        yBase +
        Math.sin(t + i * 0.7) * amp +
        Math.cos(t * 2 - i * 0.45) * (amp * 0.35);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Soft radiant luminous eddies
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 173) % size);
    const cy = ((i * 251) % size);
    const r = 70 + (i % 3) * 38;
    const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    rg.addColorStop(0, highlightHex);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a delicate soft radial studio contact shadow texture.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.48,
  );
  g.addColorStop(0.0, 'rgba(84, 30, 42, 0.44)');
  g.addColorStop(0.32, 'rgba(116, 56, 70, 0.22)');
  g.addColorStop(0.68, 'rgba(154, 108, 120, 0.07)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
