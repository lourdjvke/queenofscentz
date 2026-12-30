import * as THREE from 'three';
import type { PerfumeProduct } from '../data/perfumes';
import {
  buildStyledBottleInstance,
  loadNormalizedBottleTemplate,
  type BuiltBottleResult,
} from './perfumeGeometryUtils';
import { createEngravingMaps, createLiquidSwirlTexture } from './textures';

export interface BottleBounds {
  bodyR: number;
  bodyTopY: number;
  collarR: number;
  capR: number;
  capBotY: number;
  capTopY: number;
}

/**
 * Helper to create a direct-to-glass recessed ENGRAVING overlay placed flush on the front face
 * of any sculptural bottle — zero paper sticker rectangle, real bump/roughness carved grooves!
 */
export function resolveEngravingStyle(product: PerfumeProduct) {
  const c = new THREE.Color(product.finish.glassColor);
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  const isDarkBottle = lum < 0.42;

  const inkColor =
    product.slug === 'yours-truly'
      ? '#f0d3c3' // warm rose-gold foil etched in ruby crystal
      : product.slug === 'morticia'
        ? '#d8dde6' // antique cathedral silver etched in noir obsidian
        : product.slug === 'perfect-for-you'
          ? '#e2c99e' // brushed champagne gold etched in pure matte black
          : product.slug === 'cedre-noir'
            ? '#d5dfd9' // satin pewter etched in deep emerald
            : product.slug === 'ambre-velours'
              ? '#f1d59e' // molten gold etched in bronze amphora
              : isDarkBottle
                ? '#e8d7bc'
                : '#231619';

  const accentColor =
    product.slug === 'morticia'
      ? '#d83a56'
      : product.slug === 'soleil-neroli' || product.slug === 'pivoine-blanche'
        ? '#8e1b30'
        : inkColor;

  const borderColor = isDarkBottle
    ? `${inkColor}B3`
    : 'rgba(42, 26, 30, 0.52)';

  return { isDarkBottle, inkColor, accentColor, borderColor };
}

function createBottleLabel(
  product: PerfumeProduct,
  maxAnisotropy: number,
  width: number,
  height: number,
  posY: number,
  posZ: number,
  curvedRadius?: number,
): {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const style = resolveEngravingStyle(product);
  const maps = createEngravingMaps(maxAnisotropy, {
    brand: product.brand,
    title: product.name,
    subtitle: product.concentration.toUpperCase(),
    inkColor: style.inkColor,
    accentColor: style.accentColor,
    borderColor: style.borderColor,
    isDarkBottle: style.isDarkBottle,
  });
  disposables.push(maps.colorMap, maps.bumpMap, maps.roughnessMap);

  // Give engraved typography generous breathing room directly on the glass
  const wEngraved = width * 1.18;
  const hEngraved = height * 1.18;

  let geo: THREE.BufferGeometry;
  if (curvedRadius) {
    const thetaLen = wEngraved / curvedRadius;
    geo = new THREE.CylinderGeometry(
      curvedRadius + 0.004,
      curvedRadius + 0.004,
      hEngraved,
      24,
      1,
      true,
      -thetaLen / 2,
      thetaLen,
    );
  } else {
    geo = new THREE.PlaneGeometry(wEngraved, hEngraved);
  }
  disposables.push(geo);

  const mat = new THREE.MeshStandardMaterial({
    map: maps.colorMap,
    bumpMap: maps.bumpMap,
    bumpScale: 0.042, // dark grooves recessed inward + bright chamfer lip catches studio light
    roughnessMap: maps.roughnessMap,
    roughness: 0.34,
    metalness: style.isDarkBottle ? 0.78 : 0.16,
    transparent: true,
    alphaTest: 0.06,
    depthWrite: false,
    envMapIntensity: style.isDarkBottle ? 1.85 : 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(mat);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, posY, curvedRadius ? 0 : posZ + 0.004);
  mesh.renderOrder = 6;
  return { mesh, material: mat, disposables };
}

function makeSwirlMat(
  product: PerfumeProduct,
  enableSwirl: boolean,
  disposables: Array<{ dispose: () => void }>,
): { mat: THREE.MeshPhysicalMaterial; swirlTex: THREE.CanvasTexture | null } {
  const f = product.finish;
  let swirlTex: THREE.CanvasTexture | null = null;
  if (enableSwirl) {
    const baseHex = `#${new THREE.Color(f.liquidColor).getHexString()}`;
    const hiColor = new THREE.Color(f.liquidColor).lerp(
      new THREE.Color(0xffffff),
      0.38,
    );
    const deepColor = new THREE.Color(f.liquidColor).lerp(
      new THREE.Color(0x000000),
      0.48,
    );
    swirlTex = createLiquidSwirlTexture(
      baseHex,
      `#${hiColor.getHexString()}`,
      `#${deepColor.getHexString()}`,
    );
    disposables.push(swirlTex);
  }

  const mat = new THREE.MeshPhysicalMaterial({
    color: swirlTex ? 0xffffff : f.liquidColor,
    map: swirlTex ?? undefined,
    emissive: f.liquidEmissive,
    emissiveMap: swirlTex ?? undefined,
    emissiveIntensity: 0.44,
    roughness: 0.055,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: f.liquidOpacity,
    envMapIntensity: 1.55,
  });
  disposables.push(mat);
  return { mat, swirlTex };
}

function makeGlassMat(
  product: PerfumeProduct,
  disposables: Array<{ dispose: () => void }>,
): THREE.Material {
  const f = product.finish;
  if (f.matte) {
    // True velvety matte finish: zero clearcoat, zero mirror reflection, rich solid black/color
    const mat = new THREE.MeshStandardMaterial({
      color: f.glassColor,
      roughness: f.glassRoughness ?? 0.94,
      metalness: 0.0,
      envMapIntensity: 0.04,
      side: THREE.FrontSide,
    });
    disposables.push(mat);
    return mat;
  }

  const isOpaque = f.glassOpacity >= 0.98;
  const mat = new THREE.MeshPhysicalMaterial({
    color: f.glassColor,
    roughness: f.glassRoughness ?? 0.16,
    metalness: f.glassMetalness ?? 0.06,
    clearcoat: isOpaque ? 0.65 : 1.0,
    clearcoatRoughness: 0.08,
    ior: 1.56,
    reflectivity: 0.85,
    transparent: !isOpaque,
    opacity: f.glassOpacity,
    envMapIntensity: isOpaque ? 0.85 : 1.95,
    depthWrite: isOpaque || f.glassOpacity > 0.78,
    side: THREE.FrontSide,
  });
  disposables.push(mat);
  return mat;
}

function makeMetalMat(
  product: PerfumeProduct,
  disposables: Array<{ dispose: () => void }>,
): THREE.MeshStandardMaterial {
  const f = product.finish;
  const mat = new THREE.MeshStandardMaterial({
    color: f.collarColor,
    metalness: f.collarMetalness,
    roughness: f.collarRoughness,
    envMapIntensity: f.matte && f.collarMetalness < 0.2 ? 0.10 : 1.65,
  });
  disposables.push(mat);
  return mat;
}

function makeCapMat(
  product: PerfumeProduct,
  disposables: Array<{ dispose: () => void }>,
): THREE.Material {
  const f = product.finish;
  if (f.matte) {
    const mat = new THREE.MeshStandardMaterial({
      color: f.capColor,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.05,
    });
    disposables.push(mat);
    return mat;
  }

  const mat = new THREE.MeshPhysicalMaterial({
    color: f.capColor,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.04,
    ior: 1.6,
    transparent: f.capOpacity < 0.98,
    opacity: f.capOpacity,
    envMapIntensity: 1.4,
  });
  disposables.push(mat);
  return mat;
}

/**
 * Morticia Addams — Gothic Haute-Parfumerie Flacon:
 * Corseted hourglass obsidian vessel, blood-garnet glowing liquid,
 * thorny wrought-iron/antique-silver neck wreath, cathedral spire stopper
 * crowned with a crimson teardrop ruby.
 */
function buildMorticiaFlacon(
  product: PerfumeProduct,
  maxAniso: number,
  enableSwirl: boolean,
): BuiltBottleResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const glassMat = makeGlassMat(product, disposables);
  const { mat: liquidMat, swirlTex } = makeSwirlMat(product, enableSwirl, disposables);
  const metalMat = makeMetalMat(product, disposables);
  const capMat = makeCapMat(product, disposables);

  // Corseted hourglass outer silhouette
  const outerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.62, 0.0),
    new THREE.Vector2(0.66, 0.10),
    new THREE.Vector2(0.56, 0.24),
    new THREE.Vector2(0.68, 0.64),
    new THREE.Vector2(0.62, 1.02),
    new THREE.Vector2(0.42, 1.38), // slender corseted waist
    new THREE.Vector2(0.56, 1.72), // regal flared shoulder
    new THREE.Vector2(0.52, 1.94),
    new THREE.Vector2(0.24, 2.06),
    new THREE.Vector2(0.22, 2.18),
  ];
  const outerGeo = new THREE.LatheGeometry(outerPts, 28);
  const outerMesh = new THREE.Mesh(outerGeo, glassMat);
  outerMesh.renderOrder = 3;
  group.add(outerMesh);
  disposables.push(outerGeo);

  // Glowing blood-garnet inner elixir matching hourglass contour
  const innerPts = [
    new THREE.Vector2(0.0, 0.16),
    new THREE.Vector2(0.50, 0.18),
    new THREE.Vector2(0.58, 0.62),
    new THREE.Vector2(0.53, 1.00),
    new THREE.Vector2(0.36, 1.38),
    new THREE.Vector2(0.48, 1.66),
    new THREE.Vector2(0.40, 1.74),
    new THREE.Vector2(0.0, 1.74),
  ];
  const innerGeo = new THREE.LatheGeometry(innerPts, 24);
  const innerMesh = new THREE.Mesh(innerGeo, liquidMat);
  innerMesh.renderOrder = 1;
  group.add(innerMesh);
  disposables.push(innerGeo);

  // Heavy obsidian pedestal foot ring
  const footGeo = new THREE.CylinderGeometry(0.64, 0.70, 0.11, 24);
  const footMesh = new THREE.Mesh(footGeo, metalMat);
  footMesh.position.y = 0.055;
  footMesh.renderOrder = 2;
  group.add(footMesh);
  disposables.push(footGeo);

  // Sculpted antique-silver gothic collar
  const collarGeo = new THREE.CylinderGeometry(0.23, 0.25, 0.24, 20);
  const collarMesh = new THREE.Mesh(collarGeo, metalMat);
  collarMesh.position.y = 2.16;
  collarMesh.renderOrder = 2;
  group.add(collarMesh);
  disposables.push(collarGeo);

  // Thorny rose-stem rings wrapping the neck (nod to Morticia snipping the rose buds!)
  const ringGeo = new THREE.TorusGeometry(0.29, 0.024, 10, 28);
  const ring1 = new THREE.Mesh(ringGeo, metalMat);
  ring1.position.y = 2.11;
  ring1.rotation.set(Math.PI / 2 + 0.16, 0, 0.12);
  group.add(ring1);
  const ring2 = new THREE.Mesh(ringGeo, metalMat);
  ring2.position.y = 2.19;
  ring2.rotation.set(Math.PI / 2 - 0.14, 0, -0.18);
  group.add(ring2);
  disposables.push(ringGeo);

  // Sculpted gothic thorns ringing the collar
  const thornGeo = new THREE.ConeGeometry(0.032, 0.15, 6);
  disposables.push(thornGeo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const thorn = new THREE.Mesh(thornGeo, metalMat);
    thorn.position.set(
      Math.cos(a) * 0.31,
      2.13 + (i % 2) * 0.06,
      Math.sin(a) * 0.31,
    );
    thorn.rotation.z = -Math.cos(a) * 1.15;
    thorn.rotation.x = Math.sin(a) * 1.15;
    group.add(thorn);
  }

  // Stepped gothic cathedral spire stopper
  const capPts = [
    new THREE.Vector2(0.0, 2.28),
    new THREE.Vector2(0.28, 2.28),
    new THREE.Vector2(0.32, 2.38),
    new THREE.Vector2(0.22, 2.58),
    new THREE.Vector2(0.14, 2.86),
    new THREE.Vector2(0.07, 3.04),
    new THREE.Vector2(0.0, 3.04),
  ];
  const capGeo = new THREE.LatheGeometry(capPts, 8);
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.renderOrder = 2;
  group.add(capMesh);
  disposables.push(capGeo);

  // Blood-ruby teardrop jewel crowning the cathedral spire
  const jewelGeo = new THREE.OctahedronGeometry(0.115, 0);
  jewelGeo.scale(0.85, 1.35, 0.85);
  const jewelMat = new THREE.MeshPhysicalMaterial({
    color: 0xc21432,
    emissive: 0x8a091f,
    emissiveIntensity: 0.55,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    ior: 1.77,
    envMapIntensity: 2.2,
  });
  const jewelMesh = new THREE.Mesh(jewelGeo, jewelMat);
  jewelMesh.position.y = 3.16;
  jewelMesh.renderOrder = 4;
  group.add(jewelMesh);
  disposables.push(jewelGeo, jewelMat);

  // Embossed curved noir-velvet label sitting snugly on the hourglass waist
  const lbl = createBottleLabel(product, maxAniso, 0.56, 0.36, 0.86, 0, 0.66);
  group.add(lbl.mesh);
  disposables.push(...lbl.disposables);

  return { group, swirlTexture: swirlTex, labelMaterial: lbl.material, disposables };
}

/**
 * Nocturne Oud — Architectural Beveled Monolith Block (Baccarat / Tom Ford Private Blend inspired)
 */
function buildMonolithFlacon(
  product: PerfumeProduct,
  maxAniso: number,
  enableSwirl: boolean,
): BuiltBottleResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const glassMat = makeGlassMat(product, disposables);
  const { mat: liquidMat, swirlTex } = makeSwirlMat(product, enableSwirl, disposables);
  const metalMat = makeMetalMat(product, disposables);
  const capMat = makeCapMat(product, disposables);

  // Crisp beveled square-rectangle body via ExtrudeGeometry
  const makeRoundedRect = (w: number, d: number, r: number) => {
    const s = new THREE.Shape();
    const hw = w / 2;
    const hd = d / 2;
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r);
    s.quadraticCurveTo(hw, hd, hw - r, hd);
    s.lineTo(-hw + r, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - r);
    s.lineTo(-hw, -hd + r);
    s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    return s;
  };

  const bodyGeo = new THREE.ExtrudeGeometry(makeRoundedRect(1.26, 0.72, 0.10), {
    depth: 1.84,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 4,
  });
  bodyGeo.rotateX(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, glassMat);
  bodyMesh.position.y = 0.06;
  bodyMesh.renderOrder = 3;
  group.add(bodyMesh);
  disposables.push(bodyGeo);

  // Heavy liquid core sitting above thick crystal base ("shiv")
  const liqGeo = new THREE.ExtrudeGeometry(makeRoundedRect(1.06, 0.56, 0.06), {
    depth: 1.48,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  liqGeo.rotateX(-Math.PI / 2);
  const liqMesh = new THREE.Mesh(liqGeo, liquidMat);
  liqMesh.position.y = 0.24;
  liqMesh.renderOrder = 1;
  group.add(liqMesh);
  disposables.push(liqGeo);

  // Stepped brushed metallic neck collar
  const collarGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.20, 28);
  const collarMesh = new THREE.Mesh(collarGeo, metalMat);
  collarMesh.position.y = 2.04;
  collarMesh.renderOrder = 2;
  group.add(collarMesh);
  disposables.push(collarGeo);

  // Heavy architectural fluted cylindrical cap
  const capGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.76, 18);
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = 2.52;
  capMesh.renderOrder = 2;
  group.add(capMesh);
  disposables.push(capGeo);

  // Fine metallic cap rim band
  const bandGeo = new THREE.CylinderGeometry(0.328, 0.328, 0.045, 24);
  const bandMesh = new THREE.Mesh(bandGeo, metalMat);
  bandMesh.position.y = 2.16;
  bandMesh.renderOrder = 3;
  group.add(bandMesh);
  disposables.push(bandGeo);

  const lbl = createBottleLabel(product, maxAniso, 0.86, 0.56, 1.05, 0.42);
  group.add(lbl.mesh);
  disposables.push(...lbl.disposables);

  return { group, swirlTexture: swirlTex, labelMaterial: lbl.material, disposables };
}

/**
 * Ambre Velours — Guerlain / Belle-Époque Fluted Amphora Flacon
 */
function buildAmphoraFlacon(
  product: PerfumeProduct,
  maxAniso: number,
  enableSwirl: boolean,
): BuiltBottleResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const glassMat = makeGlassMat(product, disposables);
  const { mat: liquidMat, swirlTex } = makeSwirlMat(product, enableSwirl, disposables);
  const metalMat = makeMetalMat(product, disposables);
  const capMat = makeCapMat(product, disposables);

  const outerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.62, 0.14),
    new THREE.Vector2(0.52, 0.24),
    new THREE.Vector2(0.84, 0.72), // sweeping fan curve
    new THREE.Vector2(0.88, 1.08),
    new THREE.Vector2(0.72, 1.48),
    new THREE.Vector2(0.46, 1.72),
    new THREE.Vector2(0.24, 1.84),
    new THREE.Vector2(0.24, 1.98),
  ];
  const outerGeo = new THREE.LatheGeometry(outerPts, 28);
  outerGeo.scale(1.0, 1.0, 0.72);
  const outerMesh = new THREE.Mesh(outerGeo, glassMat);
  outerMesh.renderOrder = 3;
  group.add(outerMesh);
  disposables.push(outerGeo);

  const innerPts = [
    new THREE.Vector2(0.0, 0.22),
    new THREE.Vector2(0.48, 0.26),
    new THREE.Vector2(0.74, 0.74),
    new THREE.Vector2(0.76, 1.08),
    new THREE.Vector2(0.60, 1.42),
    new THREE.Vector2(0.0, 1.48),
  ];
  const innerGeo = new THREE.LatheGeometry(innerPts, 24);
  innerGeo.scale(1.0, 1.0, 0.68);
  const innerMesh = new THREE.Mesh(innerGeo, liquidMat);
  innerMesh.renderOrder = 1;
  group.add(innerMesh);
  disposables.push(innerGeo);

  const collarGeo = new THREE.CylinderGeometry(0.25, 0.28, 0.22, 24);
  const collarMesh = new THREE.Mesh(collarGeo, metalMat);
  collarMesh.position.y = 2.02;
  group.add(collarMesh);
  disposables.push(collarGeo);

  // Faceted teardrop crown stopper
  const capPts = [
    new THREE.Vector2(0.0, 2.13),
    new THREE.Vector2(0.22, 2.13),
    new THREE.Vector2(0.36, 2.38),
    new THREE.Vector2(0.28, 2.66),
    new THREE.Vector2(0.0, 2.78),
  ];
  const capGeo = new THREE.LatheGeometry(capPts, 10);
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.renderOrder = 2;
  group.add(capMesh);
  disposables.push(capGeo);

  const lbl = createBottleLabel(product, maxAniso, 0.68, 0.44, 0.98, 0.65);
  group.add(lbl.mesh);
  disposables.push(...lbl.disposables);

  return { group, swirlTexture: swirlTex, labelMaterial: lbl.material, disposables };
}

/**
 * Soleil Néroli — Byredo Minimalist Scandinavian Heavy Cylindrical Flask
 */
function buildMinimalCylinderFlacon(
  product: PerfumeProduct,
  maxAniso: number,
  enableSwirl: boolean,
): BuiltBottleResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const glassMat = makeGlassMat(product, disposables);
  const { mat: liquidMat, swirlTex } = makeSwirlMat(product, enableSwirl, disposables);
  const metalMat = makeMetalMat(product, disposables);
  const capMat = makeCapMat(product, disposables);

  const outerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.72, 0.0),
    new THREE.Vector2(0.78, 0.08),
    new THREE.Vector2(0.78, 1.38),
    new THREE.Vector2(0.72, 1.58),
    new THREE.Vector2(0.46, 1.72),
    new THREE.Vector2(0.26, 1.78),
    new THREE.Vector2(0.26, 1.94),
  ];
  const outerGeo = new THREE.LatheGeometry(outerPts, 36);
  const outerMesh = new THREE.Mesh(outerGeo, glassMat);
  outerMesh.renderOrder = 3;
  group.add(outerMesh);
  disposables.push(outerGeo);

  const liqGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.24, 32);
  const liqMesh = new THREE.Mesh(liqGeo, liquidMat);
  liqMesh.position.y = 0.80;
  liqMesh.renderOrder = 1;
  group.add(liqMesh);
  disposables.push(liqGeo);

  const collarGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.16, 28);
  const collarMesh = new THREE.Mesh(collarGeo, metalMat);
  collarMesh.position.y = 1.88;
  group.add(collarMesh);
  disposables.push(collarGeo);

  // Signature stark oversized matte dome cap
  const capPts = [
    new THREE.Vector2(0.0, 1.94),
    new THREE.Vector2(0.42, 1.94),
    new THREE.Vector2(0.42, 2.38),
    new THREE.Vector2(0.38, 2.54),
    new THREE.Vector2(0.22, 2.66),
    new THREE.Vector2(0.0, 2.68),
  ];
  const capGeo = new THREE.LatheGeometry(capPts, 32);
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.renderOrder = 2;
  group.add(capMesh);
  disposables.push(capGeo);

  const lbl = createBottleLabel(product, maxAniso, 0.82, 0.56, 0.84, 0, 0.79);
  group.add(lbl.mesh);
  disposables.push(...lbl.disposables);

  return { group, swirlTexture: swirlTex, labelMaterial: lbl.material, disposables };
}

/**
 * Pivoine Blanche — Romantic Teardrop Boudoir Bottle with Pearl Stopper
 */
function buildTeardropFlacon(
  product: PerfumeProduct,
  maxAniso: number,
  enableSwirl: boolean,
): BuiltBottleResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const glassMat = makeGlassMat(product, disposables);
  const { mat: liquidMat, swirlTex } = makeSwirlMat(product, enableSwirl, disposables);
  const metalMat = makeMetalMat(product, disposables);
  const capMat = makeCapMat(product, disposables);

  const outerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.48, 0.0),
    new THREE.Vector2(0.76, 0.36),
    new THREE.Vector2(0.82, 0.78),
    new THREE.Vector2(0.68, 1.24),
    new THREE.Vector2(0.38, 1.62),
    new THREE.Vector2(0.22, 1.84),
    new THREE.Vector2(0.22, 2.02),
  ];
  const outerGeo = new THREE.LatheGeometry(outerPts, 32);
  const outerMesh = new THREE.Mesh(outerGeo, glassMat);
  outerMesh.renderOrder = 3;
  group.add(outerMesh);
  disposables.push(outerGeo);

  const innerPts = [
    new THREE.Vector2(0.0, 0.16),
    new THREE.Vector2(0.44, 0.20),
    new THREE.Vector2(0.68, 0.48),
    new THREE.Vector2(0.72, 0.80),
    new THREE.Vector2(0.56, 1.18),
    new THREE.Vector2(0.0, 1.28),
  ];
  const innerGeo = new THREE.LatheGeometry(innerPts, 28);
  const innerMesh = new THREE.Mesh(innerGeo, liquidMat);
  innerMesh.renderOrder = 1;
  group.add(innerMesh);
  disposables.push(innerGeo);

  const collarGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.18, 24);
  const collarMesh = new THREE.Mesh(collarGeo, metalMat);
  collarMesh.position.y = 1.98;
  group.add(collarMesh);
  disposables.push(collarGeo);

  // Delicate rose-gold ring bow accent
  const bowGeo = new THREE.TorusGeometry(0.16, 0.022, 10, 20);
  const bowL = new THREE.Mesh(bowGeo, metalMat);
  bowL.position.set(-0.14, 1.96, 0.24);
  bowL.rotation.set(0.25, 0.4, 0.2);
  group.add(bowL);
  const bowR = new THREE.Mesh(bowGeo, metalMat);
  bowR.position.set(0.14, 1.96, 0.24);
  bowR.rotation.set(0.25, -0.4, -0.2);
  group.add(bowR);
  disposables.push(bowGeo);

  // Spherical crystal pearl stopper
  const capGeo = new THREE.SphereGeometry(0.32, 24, 24);
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = 2.38;
  capMesh.renderOrder = 2;
  group.add(capMesh);
  disposables.push(capGeo);

  const lbl = createBottleLabel(product, maxAniso, 0.68, 0.44, 0.78, 0, 0.83);
  group.add(lbl.mesh);
  disposables.push(...lbl.disposables);

  return { group, swirlTexture: swirlTex, labelMaterial: lbl.material, disposables };
}

/**
 * Cèdre Noir — Cut-Glass Octagonal Apothecary Decanter
 */
function buildOctagonFlacon(
  product: PerfumeProduct,
  maxAniso: number,
  enableSwirl: boolean,
): BuiltBottleResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const glassMat = makeGlassMat(product, disposables);
  const { mat: liquidMat, swirlTex } = makeSwirlMat(product, enableSwirl, disposables);
  const metalMat = makeMetalMat(product, disposables);
  const capMat = makeCapMat(product, disposables);

  const bodyPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.76, 0.0),
    new THREE.Vector2(0.84, 0.14),
    new THREE.Vector2(0.84, 1.48),
    new THREE.Vector2(0.66, 1.80),
    new THREE.Vector2(0.26, 1.96),
    new THREE.Vector2(0.26, 2.08),
  ];
  const outerGeo = new THREE.LatheGeometry(bodyPts, 8);
  outerGeo.rotateY(Math.PI / 8);
  const outerMesh = new THREE.Mesh(outerGeo, glassMat);
  outerMesh.renderOrder = 3;
  group.add(outerMesh);
  disposables.push(outerGeo);

  const liqGeo = new THREE.CylinderGeometry(0.70, 0.70, 1.32, 8);
  liqGeo.rotateY(Math.PI / 8);
  const liqMesh = new THREE.Mesh(liqGeo, liquidMat);
  liqMesh.position.y = 0.84;
  liqMesh.renderOrder = 1;
  group.add(liqMesh);
  disposables.push(liqGeo);

  const collarGeo = new THREE.CylinderGeometry(0.26, 0.28, 0.20, 8);
  collarGeo.rotateY(Math.PI / 8);
  const collarMesh = new THREE.Mesh(collarGeo, metalMat);
  collarMesh.position.y = 2.06;
  group.add(collarMesh);
  disposables.push(collarGeo);

  const capGeo = new THREE.CylinderGeometry(0.42, 0.36, 0.56, 8);
  capGeo.rotateY(Math.PI / 8);
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = 2.44;
  capMesh.renderOrder = 2;
  group.add(capMesh);
  disposables.push(capGeo);

  const lbl = createBottleLabel(product, maxAniso, 0.56, 0.42, 0.92, 0.79);
  group.add(lbl.mesh);
  disposables.push(...lbl.disposables);

  return { group, swirlTexture: swirlTex, labelMaterial: lbl.material, disposables };
}

/**
 * Builds the exact 3D bottle model for any Queen of Scentz fragrance —
 * using the downloaded faceted GLB for flagship "Yours truly" and bespoke
 * multi-part sculpted luxury silhouettes for every other edition including Morticia.
 */
export async function buildProductBottle3D(
  product: PerfumeProduct,
  maxAnisotropy: number,
  options?: { isSoftwareGl?: boolean; enableSwirl?: boolean },
): Promise<BuiltBottleResult> {
  const enableSwirl = options?.enableSwirl ?? true;

  switch (product.bottleShape) {
    case 'morticia':
      return buildMorticiaFlacon(product, maxAnisotropy, enableSwirl);
    case 'monolith':
      return buildMonolithFlacon(product, maxAnisotropy, enableSwirl);
    case 'amphora':
      return buildAmphoraFlacon(product, maxAnisotropy, enableSwirl);
    case 'minimal-cylinder':
      return buildMinimalCylinderFlacon(product, maxAnisotropy, enableSwirl);
    case 'teardrop':
      return buildTeardropFlacon(product, maxAnisotropy, enableSwirl);
    case 'octagon':
      return buildOctagonFlacon(product, maxAnisotropy, enableSwirl);
    case 'faceted-glb':
    default: {
      const template = await loadNormalizedBottleTemplate();
      return buildStyledBottleInstance(template, product, maxAnisotropy, options);
    }
  }
}
