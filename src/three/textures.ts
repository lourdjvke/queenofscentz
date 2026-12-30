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

export interface EngravingOptions {
  brand?: string;
  title?: string;
  subtitle?: string;
  /** Foil/etched inlay color that sits inside the carved glass grooves */
  inkColor?: string;
  accentColor?: string;
  /** Optional subtle hairline border/crest color */
  borderColor?: string;
  /** Contrast polarity for dark matte vs pale ceramic/crystal vessels */
  isDarkBottle?: boolean;
}

export interface EngravingMaps {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates haute-parfumerie direct-to-glass ENGRAVING maps — zero opaque sticker box!
 * - `colorMap`: transparent PNG containing only crisp metallic/frosted lettering & hairline crest.
 * - `bumpMap`: deep recessed negative relief grooves (neutral mid-gray surround = flush surface,
 *   dark strokes = carved inward into the flacon, faint bright rim = machined bevel lip).
 * - `roughnessMap`: low roughness around transparent surround, higher satin-etched roughness inside
 *   the carved letterforms so studio specular light glints dramatically across the engraving.
 */
export function createEngravingMaps(
  maxAnisotropy: number,
  opts: EngravingOptions = {},
): EngravingMaps {
  const {
    brand = 'Queen of Scentz',
    title = 'Yours truly',
    subtitle = 'EXTRAIT DE PARFUM',
    inkColor,
    accentColor,
    borderColor,
    isDarkBottle = true,
  } = opts;

  const primaryInk = inkColor ?? (isDarkBottle ? '#e8d7bc' : '#24191c');
  const secondaryInk = accentColor ?? (isDarkBottle ? '#d8b794' : '#7b1a2d');
  const crestInk = borderColor ?? (isDarkBottle ? 'rgba(232, 215, 188, 0.72)' : 'rgba(60, 42, 46, 0.55)');

  const w = 896;
  const h = 560;

  // Shared typography & ornament drawing routine parameterized per map
  const drawEngraving = (
    ctx: CanvasRenderingContext2D,
    mode: 'color' | 'bump' | 'rough',
  ) => {
    const strokeMain =
      mode === 'color'
        ? primaryInk
        : mode === 'bump'
          ? '#181818' // deeply carved inward groove
          : '#d8d8d8'; // frosted micro-etched roughness inside engraving
    const strokeSub =
      mode === 'color'
        ? secondaryInk
        : mode === 'bump'
          ? '#242424'
          : '#c6c6c6';
    const strokeLine =
      mode === 'color'
        ? crestInk
        : mode === 'bump'
          ? '#323232'
          : '#bcbcbc';

    // Subtle carved chamfer rim around letters for bump realism (light catches groove edges!)
    if (mode === 'bump') {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#b4b4b4';
      ctx.lineWidth = 4;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 78px "Cormorant Garamond", Georgia, serif';
      ctx.strokeText(brand, w / 2, 214);
      ctx.font = 'italic 500 48px "Cormorant Garamond", Georgia, serif';
      ctx.strokeText(title, w / 2, 294);
      ctx.restore();
    }

    // Minimal etched architectural corner ticks (NO solid box sticker!)
    ctx.strokeStyle = strokeLine;
    ctx.lineWidth = mode === 'bump' ? 3.5 : 2.2;
    const tx0 = 132;
    const tx1 = w - 132;
    const ty0 = 96;
    const ty1 = h - 96;
    const tick = 26;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(tx0, ty0 + tick);
    ctx.lineTo(tx0, ty0);
    ctx.lineTo(tx0 + tick, ty0);
    // Top-right
    ctx.moveTo(tx1 - tick, ty0);
    ctx.lineTo(tx1, ty0);
    ctx.lineTo(tx1, ty0 + tick);
    // Bottom-left
    ctx.moveTo(tx0, ty1 - tick);
    ctx.lineTo(tx0, ty1);
    ctx.lineTo(tx0 + tick, ty1);
    // Bottom-right
    ctx.moveTo(tx1 - tick, ty1);
    ctx.lineTo(tx1, ty1);
    ctx.lineTo(tx1, ty1 - tick);
    ctx.stroke();

    // Engraved diamond house crest + flanking hairlines at top center
    ctx.save();
    ctx.translate(w / 2, 134);
    ctx.strokeStyle = strokeLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-78, 0);
    ctx.lineTo(-22, 0);
    ctx.moveTo(22, 0);
    ctx.lineTo(78, 0);
    ctx.stroke();

    ctx.fillStyle = strokeSub;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Primary house engraving: "Queen of Scentz"
    ctx.fillStyle = strokeMain;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 78px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(brand, w / 2, 214);

    // Subtle dark-tinted micro-drop shadow strictly inside colorMap for recessed depth feel
    if (mode === 'color') {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = isDarkBottle ? '#000000' : '#ffffff';
      ctx.fillText(brand, w / 2 + 1.5, 216.5);
      ctx.restore();
      ctx.fillStyle = strokeMain;
      ctx.fillText(brand, w / 2, 214);
    }

    // Fragrance title engraved beneath in crisp italic serif
    ctx.fillStyle = strokeSub;
    ctx.font = 'italic 500 48px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(title, w / 2, 294);

    // Delicate centered engraved hairline divider
    ctx.strokeStyle = strokeLine;
    ctx.lineWidth = mode === 'bump' ? 3 : 1.8;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 96, 354);
    ctx.lineTo(w / 2 + 96, 354);
    ctx.stroke();

    // Concentration footer line
    ctx.fillStyle = strokeMain;
    ctx.globalAlpha = mode === 'color' ? 0.88 : 1.0;
    ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, w / 2, 404);
    ctx.globalAlpha = 1;
  };

  // 1. Color map (strictly transparent outside carved strokes)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, w, h);
  drawEngraving(cCtx, 'color');

  // 2. Bump map (mid-gray = flush glass, dark = recessed groove)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  drawEngraving(bCtx, 'bump');

  // 3. Roughness map (dark = glossy glass, bright = frosted etched groove)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#202020';
  rCtx.fillRect(0, 0, w, h);
  drawEngraving(rCtx, 'rough');

  const aniso = Math.min(8, maxAnisotropy);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = aniso;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = aniso;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = aniso;
  roughnessMap.needsUpdate = true;

  return { colorMap, bumpMap, roughnessMap };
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
