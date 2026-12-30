import * as THREE from 'three';

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fbm3(x: number, y: number, z: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < 4; i++) {
    const xi = Math.floor(x * freq);
    const yi = Math.floor(y * freq);
    const zi = Math.floor(z * freq);
    const xf = x * freq - xi;
    const yf = y * freq - yi;
    const zf = z * freq - zi;
    const u = xf * xf * (3 - 2 * xf);
    const w = yf * yf * (3 - 2 * yf);
    const t = zf * zf * (3 - 2 * zf);

    const n000 = hash3(xi, yi, zi);
    const n100 = hash3(xi + 1, yi, zi);
    const n010 = hash3(xi, yi + 1, zi);
    const n110 = hash3(xi + 1, yi + 1, zi);
    const n001 = hash3(xi, yi, zi + 1);
    const n101 = hash3(xi + 1, yi, zi + 1);
    const n011 = hash3(xi, yi + 1, zi + 1);
    const n111 = hash3(xi + 1, yi + 1, zi + 1);

    const nx00 = n000 + (n100 - n000) * u;
    const nx10 = n010 + (n110 - n010) * u;
    const nx01 = n001 + (n101 - n001) * u;
    const nx11 = n011 + (n111 - n011) * u;
    const nxy0 = nx00 + (nx10 - nx00) * w;
    const nxy1 = nx01 + (nx11 - nx01) * w;
    v += (nxy0 + (nxy1 - nxy0) * t) * amp;

    freq *= 2.04;
    amp *= 0.48;
  }
  return v;
}

/**
 * Generates crisp porous basalt stone albedo & bump textures for the sculptural rock pedestal.
 */
function createBasaltTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const aCtx = albedo.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bCtx = bump.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = fbm3(x * 0.018, y * 0.018, 1.4);
      const n2 = fbm3(x * 0.06, y * 0.06, 7.2);
      const grain = (hash3(x * 0.9, y * 0.9, 3.1) - 0.5) * 26;
      const base = Math.max(42, Math.min(185, Math.round(78 + n1 * 72 + n2 * 30 + grain)));

      const i = (y * size + x) * 4;
      aImg.data[i] = base;
      aImg.data[i + 1] = base - 1;
      aImg.data[i + 2] = base - 2;
      aImg.data[i + 3] = 255;

      const bVal = Math.max(0, Math.min(255, Math.round(n1 * 170 + n2 * 85 + grain * 0.7)));
      bImg.data[i] = bVal;
      bImg.data[i + 1] = bVal;
      bImg.data[i + 2] = bVal;
      bImg.data[i + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export interface RockPedestalResult {
  group: THREE.Group;
  /** Exact Y height of the flat top plateau where the bottle sits flush */
  topY: number;
  disposables: Array<{ dispose: () => void }>;
}

export interface RockPedestalOptions {
  toneHex?: string;
  crimsonRight?: number;
}

/**
 * Builds the exact sculptural fractured basalt rock pedestal from the reference Camera screen:
 * a flat-topped rough slab resting on layered volcanic stones, tinted per fragrance environment.
 */
export function createBasaltRockPedestal(
  options?: RockPedestalOptions,
): RockPedestalResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const { map, bumpMap } = createBasaltTextures();
  disposables.push(map, bumpMap);

  const baseTone = new THREE.Color(options?.toneHex ?? '#9a9a9a');
  const crimsonRight = options?.crimsonRight ?? 1.0;

  const stoneMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.08,
    roughness: 0.90,
    metalness: 0.04,
    vertexColors: true,
    flatShading: true,
  });
  disposables.push(stoneMat);

  // Main upper flat-topped basalt slab (bottle sits flush at y = 0 in pedestal local space,
  // slab spans y from -0.82 up to 0.0!)
  const topSlabGeo = new THREE.BoxGeometry(2.65, 0.84, 1.95, 22, 10, 16);
  const pos = topSlabGeo.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i); // [-0.42, 0.42]
    let z = pos.getZ(i);

    const n = fbm3(x * 1.45 + 3.1, y * 1.85 + 1.2, z * 1.45 + 5.7) - 0.5;
    const fine = fbm3(x * 4.2, y * 4.2, z * 4.2) - 0.5;

    // Keep center top plateau stable & nearly flat so bottle rests solidly on stone
    const distFromCenter = Math.hypot(x * 0.85, z * 0.95);
    const isTopFace = y > 0.36;

    if (isTopFace) {
      const edgeMask = Math.max(0, Math.min(1, (distFromCenter - 0.62) / 0.58));
      y += (n * 0.14 + fine * 0.05) * edgeMask;
      // Subtle chipped front/side brow
      x += n * 0.12 * edgeMask;
      z += n * 0.11 * edgeMask;
    } else {
      x += n * 0.42 + fine * 0.10;
      z += n * 0.36 + fine * 0.09;
      y += (n * 0.18 + fine * 0.05) * (y < -0.2 ? 1.2 : 0.7);
    }

    // Taper slightly outward down toward base like cleaved granite
    const slope = (0.42 - y) * 0.22;
    x *= 1 + slope * 0.32;
    z *= 1 + slope * 0.25;

    pos.setXYZ(i, x, y - 0.42, z);

    // Environment-matched vertex coloring (gray+red flank for monolith/Morticia, natural stone for meadows)
    const rightMask = Math.max(0, Math.min(1, (x - 0.35) / 0.95)) * crimsonRight;
    const crevice = Math.max(0.45, Math.min(1.18, 0.85 + n * 0.45));
    const r = (baseTone.r * 1.15 + rightMask * 0.42) * crevice;
    const g = (baseTone.g * 1.14 - rightMask * 0.42) * crevice;
    const b = (baseTone.b * 1.13 - rightMask * 0.38) * crevice;
    colors.push(r, g, b);
  }

  topSlabGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const crispGeo = topSlabGeo.toNonIndexed();
  crispGeo.computeVertexNormals();
  topSlabGeo.dispose();

  const slabMesh = new THREE.Mesh(crispGeo, stoneMat);
  slabMesh.receiveShadow = true;
  slabMesh.castShadow = true;
  group.add(slabMesh);
  disposables.push(crispGeo);

  // Lower secondary jagged rock bed anchoring the composition below the main slab
  const lowerSpecs = [
    { w: 2.1, h: 0.78, d: 1.8, x: -0.95, y: -1.10, z: -0.15, ry: 0.22, redTint: 0.0 },
    { w: 2.2, h: 0.85, d: 1.75, x: 0.92, y: -1.14, z: 0.12, ry: -0.28, redTint: 0.55 },
    { w: 1.65, h: 0.56, d: 1.4, x: 0.1, y: -1.25, z: 0.48, ry: 0.42, redTint: 0.18 },
  ];

  for (let s = 0; s < lowerSpecs.length; s++) {
    const sp = lowerSpecs[s];
    const g = new THREE.BoxGeometry(sp.w, sp.h, sp.d, 10, 6, 8);
    const gp = g.attributes.position as THREE.BufferAttribute;
    const gCols: number[] = [];
    for (let i = 0; i < gp.count; i++) {
      let x = gp.getX(i);
      let y = gp.getY(i);
      let z = gp.getZ(i);
      const n = fbm3(x * 1.9 + s * 4.7, y * 2.2, z * 1.9 + s * 2.3) - 0.5;
      x += n * 0.34;
      y += n * 0.22;
      z += n * 0.32;
      gp.setXYZ(i, x, y, z);

      const rm = Math.max(0, Math.min(1, (sp.redTint + (x > 0.2 ? 0.2 : 0)) * crimsonRight));
      const shade = 0.56 + (n + 0.5) * 0.36;
      gCols.push(
        (baseTone.r * 0.95 + rm * 0.48) * shade,
        (baseTone.g * 0.94 - rm * 0.35) * shade,
        (baseTone.b * 0.94 - rm * 0.32) * shade,
      );
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(gCols, 3));
    const fg = g.toNonIndexed();
    fg.computeVertexNormals();
    g.dispose();

    const m = new THREE.Mesh(fg, stoneMat);
    m.position.set(sp.x, sp.y, sp.z);
    m.rotation.y = sp.ry;
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
    disposables.push(fg);
  }

  return { group, topY: 0, disposables };
}
