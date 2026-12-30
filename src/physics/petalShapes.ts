import type { PetalPalette, PetalShapeTemplate, Vec3 } from './types';

function buildSculptedPetal(opts: {
  id: string;
  width: number;
  length: number;
  notchDepth: number;
  notchWidth: number;
  bellyOffset: number;
  asymmetry: number;
  cup: number;
  arch: number;
  twist: number;
  tipPointiness: number;
  segments?: number;
  veinCount?: number;
}): PetalShapeTemplate {
  const {
    id,
    width,
    length,
    notchDepth,
    notchWidth,
    bellyOffset,
    asymmetry,
    cup,
    arch,
    twist,
    tipPointiness,
    segments = 18,
    veinCount = 5,
  } = opts;

  const surfaceZ = (x: number, y: number): number => {
    const nx = x / (width * 0.5 || 1);
    const ny = y / (length * 0.5 || 1);
    return (
      cup * nx * nx +
      arch * ny * ny -
      0.06 * Math.exp(-(nx * nx) * 5.0) * (1 - ny * 0.35) +
      twist * nx * ny
    );
  };

  const outline: Vec3[] = [];
  const halfSteps = Math.floor(segments / 2);

  for (let i = 0; i <= halfSteps; i++) {
    const u = i / halfSteps;
    const yNorm = -0.5 + u * 1.0;
    const env = Math.pow(Math.sin(Math.pow(u, 0.72 + bellyOffset * 0.25) * Math.PI * 0.88), 0.78);
    const lobeBulge = Math.sin(u * Math.PI) * 0.16 + Math.pow(u, tipPointiness) * 0.26 * (1 - u);
    const xRaw = width * 0.5 * (env * 0.96 + lobeBulge);
    const sway = asymmetry * Math.sin(u * Math.PI) * width * 0.22;
    const x = Math.max(0.015 * width, xRaw) + sway;
    const y = yNorm * length;
    outline.push({ x, y, z: surfaceZ(x, y) });
  }

  if (notchDepth > 0.005) {
    const nrX = width * notchWidth * 0.45 + asymmetry * width * 0.08;
    const nrY = length * (0.5 - notchDepth * 0.18);
    outline.push({ x: nrX, y: nrY, z: surfaceZ(nrX, nrY) });

    const ncX = asymmetry * width * 0.05;
    const ncY = length * (0.5 - notchDepth);
    outline.push({ x: ncX, y: ncY, z: surfaceZ(ncX, ncY) });

    const nlX = -width * notchWidth * 0.45 + asymmetry * width * 0.08;
    const nlY = length * (0.5 - notchDepth * 0.18);
    outline.push({ x: nlX, y: nlY, z: surfaceZ(nlX, nlY) });
  }

  for (let i = halfSteps; i >= 0; i--) {
    const u = i / halfSteps;
    const yNorm = -0.5 + u * 1.0;
    const env = Math.pow(Math.sin(Math.pow(u, 0.72 + bellyOffset * 0.25) * Math.PI * 0.88), 0.78);
    const lobeBulge = Math.sin(u * Math.PI) * 0.16 + Math.pow(u, tipPointiness) * 0.26 * (1 - u);
    const xRaw = width * 0.5 * (env * 0.96 + lobeBulge);
    const sway = asymmetry * Math.sin(u * Math.PI) * width * 0.22;
    const x = -Math.max(0.015 * width, xRaw) * (1 - asymmetry * 0.08) + sway;
    const y = yNorm * length;
    outline.push({ x, y, z: surfaceZ(x, y) });
  }

  const veins: PetalShapeTemplate['veins'] = [];
  const halfVein = Math.floor(veinCount / 2);
  for (let v = -halfVein; v <= halfVein; v++) {
    const spread = halfVein > 0 ? v / halfVein : 0;
    const isCenter = v === 0;
    const veinLen = isCenter ? 0.78 - notchDepth * 0.9 : 0.72 - Math.abs(spread) * 0.14;
    const pts: Vec3[] = [];
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const y = (-0.44 + f * veinLen * 0.92) * length;
      const flare = Math.pow(f, 0.85) * spread * width * 0.34;
      const sway = asymmetry * Math.sin(f * Math.PI) * width * 0.14;
      const x = flare + sway;
      pts.push({ x, y, z: surfaceZ(x, y) });
    }
    veins.push({
      points: pts,
      weight: isCenter ? 0.75 : 0.45,
    });
  }

  const basePoint: Vec3 = { x: 0, y: -0.49 * length, z: surfaceZ(0, -0.49 * length) };
  const tipPoint: Vec3 = {
    x: asymmetry * width * 0.06,
    y: (0.5 - notchDepth * 0.35) * length,
    z: surfaceZ(asymmetry * width * 0.06, (0.5 - notchDepth * 0.35) * length),
  };

  return {
    id,
    outline,
    veins,
    basePoint,
    tipPoint,
    aspectRatio: length / width,
  };
}

/**
 * 5 velvety red rose petal morphologies (broader rounded curves, soft delicate dip/cupping)
 */
export const PETAL_SHAPES: PetalShapeTemplate[] = [
  buildSculptedPetal({
    id: 'rose-classic',
    width: 1.08,
    length: 1.18,
    notchDepth: 0.08,
    notchWidth: 0.36,
    bellyOffset: -0.04,
    asymmetry: 0.06,
    cup: 0.24,
    arch: -0.16,
    twist: 0.06,
    tipPointiness: 1.2,
    segments: 18,
    veinCount: 5,
  }),
  buildSculptedPetal({
    id: 'rose-cupped',
    width: 1.0,
    length: 1.24,
    notchDepth: 0.06,
    notchWidth: 0.30,
    bellyOffset: -0.14,
    asymmetry: -0.09,
    cup: 0.32,
    arch: -0.20,
    twist: -0.10,
    tipPointiness: 1.35,
    segments: 18,
    veinCount: 5,
  }),
  buildSculptedPetal({
    id: 'rose-broad',
    width: 1.18,
    length: 1.12,
    notchDepth: 0.05,
    notchWidth: 0.38,
    bellyOffset: 0.04,
    asymmetry: 0.04,
    cup: 0.18,
    arch: -0.12,
    twist: 0.04,
    tipPointiness: 1.1,
    segments: 18,
    veinCount: 5,
  }),
  buildSculptedPetal({
    id: 'rose-curled',
    width: 0.94,
    length: 1.26,
    notchDepth: 0.07,
    notchWidth: 0.28,
    bellyOffset: -0.06,
    asymmetry: 0.15,
    cup: 0.28,
    arch: -0.24,
    twist: 0.14,
    tipPointiness: 1.3,
    segments: 18,
    veinCount: 5,
  }),
  buildSculptedPetal({
    id: 'rose-round',
    width: 1.1,
    length: 1.04,
    notchDepth: 0.02,
    notchWidth: 0.24,
    bellyOffset: 0.08,
    asymmetry: -0.05,
    cup: 0.22,
    arch: -0.14,
    twist: -0.05,
    tipPointiness: 1.0,
    segments: 16,
    veinCount: 3,
  }),
];

/**
 * Curated velvety crimson & ruby red rose petal palettes calibrated for pure white backgrounds.
 * Deep wine/garnet basal hearts graduate smoothly into luminous scarlet-red velvet blades.
 */
export const PETAL_PALETTES: PetalPalette[] = [
  // 0: Classic American Beauty Crimson
  {
    base: [104, 10, 28],
    mid: [178, 22, 48],
    tip: [222, 62, 82],
    backMid: [158, 42, 64],
    vein: [86, 8, 22],
    edge: [198, 48, 70],
  },
  // 1: Deep Velvet Ruby
  {
    base: [82, 8, 24],
    mid: [152, 18, 42],
    tip: [204, 48, 68],
    backMid: [138, 34, 56],
    vein: [68, 6, 18],
    edge: [176, 38, 58],
  },
  // 2: Scarlet Damask Rose
  {
    base: [122, 14, 34],
    mid: [198, 32, 58],
    tip: [234, 86, 104],
    backMid: [182, 58, 78],
    vein: [102, 10, 26],
    edge: [212, 66, 84],
  },
  // 3: Bordeaux Wine Heart
  {
    base: [68, 6, 20],
    mid: [134, 14, 38],
    tip: [188, 40, 62],
    backMid: [122, 28, 50],
    vein: [54, 4, 16],
    edge: [162, 32, 52],
  },
  // 4: Luminous Carmine Edge
  {
    base: [138, 18, 40],
    mid: [208, 46, 72],
    tip: [240, 106, 122],
    backMid: [196, 72, 92],
    vein: [118, 14, 32],
    edge: [222, 78, 98],
  },
];
