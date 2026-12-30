import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PerfumeProduct } from '../data/perfumes';
import { buildProductBottle3D } from './bottleModels';
import { createContactShadowTexture } from './textures';

export type SnapshotAngle = 'front' | 'hero-34' | 'profile' | 'macro-cap' | 'dramatic';

const cache = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedEnv: THREE.Texture | null = null;

function getSharedRenderer(): THREE.WebGLRenderer {
  if (!sharedRenderer) {
    sharedRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    sharedRenderer.setSize(420, 500, false);
    sharedRenderer.setPixelRatio(1);
    sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
    sharedRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    sharedRenderer.toneMappingExposure = 1.18;

    const pmrem = new THREE.PMREMGenerator(sharedRenderer);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    sharedEnv = envTarget.texture;
    room.dispose();
    pmrem.dispose();
  }
  return sharedRenderer;
}

/**
 * Renders crisp studio photographs directly from each perfume's unique 3D bottle model
 * (downloaded faceted GLB for Yours truly, sculpted obsidian thorny hourglass for Morticia,
 * beveled monolith, fluted amphora, Scandinavian cylinder, teardrop, and octagonal decanter).
 */
export async function renderBottleSnapshot(
  product: PerfumeProduct,
  angle: SnapshotAngle = 'front',
): Promise<string> {
  const key = `${product.slug}::${product.bottleShape}::${angle}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const renderer = getSharedRenderer();
  const scene = new THREE.Scene();

  if (angle === 'dramatic') {
    scene.background = new THREE.Color('#141114');
  } else {
    scene.background = null;
  }

  scene.environment = sharedEnv;

  const hemi = new THREE.HemisphereLight(
    angle === 'dramatic' ? 0xffeef0 : 0xffffff,
    angle === 'dramatic' ? 0x2e0e14 : 0xede3e6,
    angle === 'dramatic' ? 0.9 : 1.5,
  );
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, angle === 'dramatic' ? 2.5 : 2.15);
  keyLight.position.set(-3.5, 6.2, 5.2);
  scene.add(keyLight);

  const rimColor = new THREE.Color(product.finish.backdropAccent).getHex();
  const rimLight = new THREE.DirectionalLight(
    angle === 'dramatic' ? rimColor : 0xfff5f7,
    angle === 'dramatic' ? 4.4 : 1.75,
  );
  rimLight.position.set(3.8, 3.0, -2.5);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xffffff, 0.95);
  fillLight.position.set(3.5, 1.5, 4.2);
  scene.add(fillLight);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(2.8, 2.8);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: angle === 'dramatic' ? 0.58 : 0.0,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.004;
  if (angle === 'dramatic') {
    scene.add(shadow);
  }

  const built = await buildProductBottle3D(product, 4, {
    isSoftwareGl: true,
    enableSwirl: true,
  });
  scene.add(built.group);

  const camera = new THREE.PerspectiveCamera(32, 420 / 500, 0.1, 40);
  if (angle === 'front') {
    built.group.rotation.y = 0.16;
    camera.position.set(0, 1.65, 6.4);
    camera.lookAt(0, 1.42, 0);
  } else if (angle === 'hero-34') {
    built.group.rotation.y = -0.52;
    camera.position.set(0, 2.05, 6.1);
    camera.lookAt(0, 1.40, 0);
  } else if (angle === 'profile') {
    built.group.rotation.y = 0.92;
    camera.position.set(0, 1.55, 5.9);
    camera.lookAt(0, 1.40, 0);
  } else if (angle === 'macro-cap') {
    built.group.rotation.y = -0.28;
    camera.position.set(0.35, 2.75, 4.2);
    camera.lookAt(0, 2.15, 0);
  } else {
    built.group.rotation.y = -0.32;
    camera.position.set(0.25, 1.52, 5.6);
    camera.lookAt(0, 1.42, 0);
  }

  renderer.setClearColor(0x000000, angle === 'dramatic' ? 1 : 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');

  for (const d of built.disposables) d.dispose();
  shadowTex.dispose();
  shadowGeo.dispose();
  shadowMat.dispose();

  cache.set(key, url);
  return url;
}
