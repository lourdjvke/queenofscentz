import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { PerfumeProduct } from '../data/perfumes';
import { createEngravingMaps, createLiquidSwirlTexture } from './textures';

// Scaled GLB bottle metrics (with sleek refined smaller cap!)
export const BOTTLE_SCALE = 21.0;
export const CAP_ANCHOR_Y = 0.1005; // exact top of gold collar in raw GLB meters
export const CAP_SCALE_XZ = 0.68; // slimmer, refined luxury parfum stopper width
export const CAP_SCALE_Y = 0.62; // shorter, sleeker luxury proportion

export const BOTTLE_BODY_R = 0.037 * BOTTLE_SCALE; // ~0.777
export const BOTTLE_BODY_TOP_Y = 0.088 * BOTTLE_SCALE; // ~1.848
export const BOTTLE_COLLAR_R = 0.013 * BOTTLE_SCALE; // ~0.273
export const BOTTLE_CAP_R = 0.028 * CAP_SCALE_XZ * BOTTLE_SCALE; // ~0.400
export const BOTTLE_CAP_BOT_Y = CAP_ANCHOR_Y * BOTTLE_SCALE; // ~2.110
export const BOTTLE_CAP_TOP_Y =
  (CAP_ANCHOR_Y + (0.162 - CAP_ANCHOR_Y) * CAP_SCALE_Y) * BOTTLE_SCALE; // ~2.911

let cachedBaseScenePromise: Promise<THREE.Group> | null = null;

/**
 * Loads `/models/faceted-perfume-bottle.glb` exactly once, shrinks the oversized
 * `Glass_Crystal` stopper cleanly around its collar seat so it looks sleek and
 * haute-parfumerie proportioned, and caches the normalized template for cloning.
 */
export function loadNormalizedBottleTemplate(): Promise<THREE.Group> {
  if (!cachedBaseScenePromise) {
    cachedBaseScenePromise = new Promise<THREE.Group>((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.load(
        '/models/faceted-perfume-bottle.glb',
        (gltf) => {
          const root = gltf.scene;
          root.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) return;
            const mat = child.material as THREE.MeshStandardMaterial;
            if (mat?.name === 'Glass_Crystal') {
              // Clone geometry before scaling so vertices stay strictly anchored at collar seat
              const geo = child.geometry.clone();
              const pos = geo.attributes.position as THREE.BufferAttribute;
              for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i);
                const y = pos.getY(i);
                const z = pos.getZ(i);
                pos.setXYZ(
                  i,
                  x * CAP_SCALE_XZ,
                  CAP_ANCHOR_Y + (y - CAP_ANCHOR_Y) * CAP_SCALE_Y,
                  z * CAP_SCALE_XZ,
                );
              }
              pos.needsUpdate = true;
              geo.computeVertexNormals();
              geo.computeBoundingBox();
              geo.computeBoundingSphere();
              child.geometry = geo;
            }
          });
          resolve(root);
        },
        undefined,
        (err) => {
          cachedBaseScenePromise = null;
          reject(err);
        },
      );
    });
  }
  return cachedBaseScenePromise;
}

export interface BuiltBottleResult {
  group: THREE.Group;
  swirlTexture: THREE.CanvasTexture | null;
  labelMaterial: THREE.MeshStandardMaterial | null;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Clones the normalized GLB template and applies a fragrance's exact luxury PBR
 * finishes (faceted crystal glass, glowing swirled liquid, metallic collar, custom label).
 */
export function buildStyledBottleInstance(
  template: THREE.Group,
  product: PerfumeProduct,
  maxAnisotropy: number,
  options?: { isSoftwareGl?: boolean; enableSwirl?: boolean },
): BuiltBottleResult {
  const isSoftwareGl = options?.isSoftwareGl ?? false;
  const enableSwirl = options?.enableSwirl ?? true;
  const finish = product.finish;
  const disposables: Array<{ dispose: () => void }> = [];

  const root = template.clone(true);
  root.scale.setScalar(BOTTLE_SCALE);

  const c = new THREE.Color(finish.glassColor);
  const isDarkBottle = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b < 0.42;
  const inkColor = product.slug === 'yours-truly' ? '#f4d9c8' : isDarkBottle ? '#e8d7bc' : '#231619';
  const engravingMaps = createEngravingMaps(maxAnisotropy, {
    brand: product.brand,
    title: product.name,
    subtitle: product.concentration.toUpperCase(),
    inkColor,
    accentColor: inkColor,
    borderColor: isDarkBottle ? 'rgba(244, 217, 200, 0.72)' : 'rgba(35, 22, 25, 0.5)',
    isDarkBottle,
  });
  disposables.push(
    engravingMaps.colorMap,
    engravingMaps.bumpMap,
    engravingMaps.roughnessMap,
  );

  let swirlTexture: THREE.CanvasTexture | null = null;
  if (enableSwirl) {
    const baseHex = `#${new THREE.Color(finish.liquidColor).getHexString()}`;
    const hiColor = new THREE.Color(finish.liquidColor).lerp(
      new THREE.Color(0xffffff),
      0.42,
    );
    const deepColor = new THREE.Color(finish.liquidColor).lerp(
      new THREE.Color(0x000000),
      0.45,
    );
    swirlTexture = createLiquidSwirlTexture(
      baseHex,
      `#${hiColor.getHexString()}`,
      `#${deepColor.getHexString()}`,
    );
    disposables.push(swirlTexture);
  }

  let labelMaterial: THREE.MeshStandardMaterial | null = null;

  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = !isSoftwareGl;
    child.receiveShadow = !isSoftwareGl;

    const srcMat = child.material as THREE.MeshStandardMaterial;
    const name = srcMat?.name || '';

    if (name === 'Glass') {
      const isOpaque = finish.glassOpacity >= 0.98;
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: finish.glassColor,
        roughness: finish.glassRoughness ?? 0.14,
        metalness: finish.glassMetalness ?? 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        ior: 1.56,
        reflectivity: 1.0,
        transparent: !isOpaque,
        opacity: finish.glassOpacity,
        envMapIntensity: 2.15,
        depthWrite: isOpaque || finish.glassOpacity > 0.78,
        side: THREE.FrontSide,
      });
      child.material = glassMat;
      child.renderOrder = 3;
      disposables.push(glassMat);
    } else if (name === 'Perfume_Amber') {
      const liquidMat = new THREE.MeshPhysicalMaterial({
        color: swirlTexture ? 0xffffff : finish.liquidColor,
        map: swirlTexture ?? undefined,
        emissive: finish.liquidEmissive,
        emissiveMap: swirlTexture ?? undefined,
        emissiveIntensity: 0.42,
        roughness: 0.055,
        metalness: 0.04,
        clearcoat: 0.95,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: finish.liquidOpacity,
        envMapIntensity: 1.55,
      });
      child.material = liquidMat;
      child.renderOrder = 1;
      disposables.push(liquidMat);
    } else if (name === 'Glass_Crystal') {
      const capMat = new THREE.MeshPhysicalMaterial({
        color: finish.capColor,
        roughness: 0.055,
        metalness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        ior: 1.62,
        transparent: finish.capOpacity < 0.98,
        opacity: finish.capOpacity,
        envMapIntensity: 2.0,
      });
      child.material = capMat;
      child.renderOrder = 2;
      disposables.push(capMat);
    } else if (name === 'Gold') {
      const collarMat = new THREE.MeshStandardMaterial({
        color: finish.collarColor,
        metalness: finish.collarMetalness,
        roughness: finish.collarRoughness,
        envMapIntensity: 1.85,
      });
      child.material = collarMat;
      child.renderOrder = 2;
      disposables.push(collarMat);
    } else if (name === 'Label_Perfume') {
      labelMaterial = new THREE.MeshStandardMaterial({
        map: engravingMaps.colorMap,
        bumpMap: engravingMaps.bumpMap,
        bumpScale: 0.045,
        roughnessMap: engravingMaps.roughnessMap,
        roughness: 0.28,
        metalness: 0.85,
        transparent: true,
        alphaTest: 0.05,
        depthWrite: false,
        envMapIntensity: 2.0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      child.material = labelMaterial;
      child.renderOrder = 6;
      disposables.push(labelMaterial);
    } else if (name === 'Label_Back') {
      // Hide cheap opaque paper sticker on the back of the crystal flacon
      child.visible = false;
    }
  });

  // Ground bottom-center strictly at (0, 0, 0)
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -box.min.y, -center.z);

  return { group: root, swirlTexture, labelMaterial, disposables };
}
