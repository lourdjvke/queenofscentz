import * as THREE from 'three';
import type { PerfumeEnvironmentConfig } from '../data/perfumes';
import { createSculptedPetalGeometry } from './petalGeometry';
import { createPetalTexture } from './textures';

export interface EnvironmentRig {
  group: THREE.Group;
  update: (simTime: number, dt: number) => void;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Generates an organic dark crimson glossy blood-pool shape placed behind & around
 * Morticia's volcanic rock slab — dramatically revealed when zooming out!
 */
function buildBloodPool(
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
): (t: number) => void {
  // 1. Thick glossy deep-crimson blood drips cascading over the volcanic rock slab edge
  const dripMat = new THREE.MeshStandardMaterial({
    color: 0x720512,
    roughness: 0.34,
    metalness: 0.0,
    emissive: 0x3f020a,
    emissiveIntensity: 0.72,
    envMapIntensity: 0.14,
    side: THREE.DoubleSide,
  });
  disposables.push(dripMat);

  const dripSpecs = [
    { x: 0.85, y: -0.02, z: 0.84, h: 0.58, r: 0.06 },
    { x: 0.62, y: -0.02, z: 0.90, h: 0.42, r: 0.045 },
    { x: 1.06, y: -0.02, z: 0.72, h: 0.68, r: 0.055 },
    { x: -0.78, y: -0.02, z: 0.88, h: 0.36, r: 0.04 },
    { x: 1.24, y: -0.02, z: 0.25, h: 0.52, r: 0.06 },
    { x: 1.18, y: -0.02, z: -0.35, h: 0.72, r: 0.075 },
    { x: -1.16, y: -0.02, z: -0.45, h: 0.48, r: 0.05 },
  ];

  for (const sp of dripSpecs) {
    const geo = new THREE.CylinderGeometry(sp.r * 1.15, sp.r * 0.48, sp.h, 10);
    const mesh = new THREE.Mesh(geo, dripMat);
    mesh.position.set(sp.x, sp.y - sp.h * 0.46, sp.z);
    group.add(mesh);
    disposables.push(geo);

    // Droplet bead at bottom of streak
    const tipGeo = new THREE.SphereGeometry(sp.r * 0.68, 10, 8);
    const tip = new THREE.Mesh(tipGeo, dripMat);
    tip.position.set(sp.x, sp.y - sp.h * 0.95, sp.z);
    tip.scale.set(1, 1.35, 1);
    group.add(tip);
    disposables.push(tipGeo);
  }

  // Glossy blood stain crusted across the right & rear top lip of the rock
  const lipShape = new THREE.Shape();
  lipShape.moveTo(0.25, -0.15);
  lipShape.bezierCurveTo(0.75, -0.9, 1.38, -0.75, 1.32, 0.05);
  lipShape.bezierCurveTo(1.25, 0.85, 0.55, 0.95, 0.25, 0.42);
  lipShape.quadraticCurveTo(0.55, 0.1, 0.25, -0.15);

  const lipGeo = new THREE.ShapeGeometry(lipShape, 24);
  lipGeo.rotateX(-Math.PI / 2);
  const lipMesh = new THREE.Mesh(lipGeo, dripMat);
  lipMesh.position.y = 0.012;
  group.add(lipMesh);
  disposables.push(lipGeo);

  // 2. Vast deep dark-crimson pool of blood spreading behind & beneath the rock!
  const poolShape = new THREE.Shape();
  const lobes = 22;
  for (let i = 0; i <= lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const r =
      2.65 +
      Math.sin(a * 3.0 + 0.5) * 0.72 +
      Math.cos(a * 5.0 - 0.8) * 0.42;
    const x = Math.cos(a) * r * 1.18;
    const y = Math.sin(a) * r * 0.92 + 0.85;
    if (i === 0) poolShape.moveTo(x, y);
    else poolShape.lineTo(x, y);
  }
  const poolGeo = new THREE.ShapeGeometry(poolShape, 48);
  poolGeo.rotateX(-Math.PI / 2);

  // Low envMapIntensity prevents white studio ceiling reflection from washing blood to white!
  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x5f030f,
    roughness: 0.28,
    metalness: 0.0,
    emissive: 0x4a020c,
    emissiveIntensity: 0.82,
    envMapIntensity: 0.10,
    side: THREE.DoubleSide,
  });
  const poolMesh = new THREE.Mesh(poolGeo, poolMat);
  poolMesh.position.set(0.25, -1.42, -1.65);
  group.add(poolMesh);
  disposables.push(poolGeo, poolMat);

  // Subtle concentric dark crimson shimmer ring expanding slowly across the rear blood pool
  const ringGeo = new THREE.RingGeometry(0.95, 1.06, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xc2142f,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.set(0.55, -1.40, -2.55);
  group.add(ring);
  disposables.push(ringGeo, ringMat);

  // Backlit crimson ember/ash motes floating lazily above the pool
  const moteCount = 48;
  const moteGeo = new THREE.SphereGeometry(0.028, 6, 5);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xc91a34,
    transparent: true,
    opacity: 0.65,
  });
  const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  const moteSeeds = Array.from({ length: moteCount }, () => ({
    x: (Math.random() - 0.5) * 6.5,
    y: -1.1 + Math.random() * 4.4,
    z: -3.2 + Math.random() * 4.5,
    sp: 0.3 + Math.random() * 0.55,
    ph: Math.random() * Math.PI * 2,
  }));
  group.add(motes);
  disposables.push(moteGeo, moteMat);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();

  return (t: number) => {
    const rp = (t * 0.22) % 1;
    ring.scale.setScalar(0.55 + rp * 2.1);
    ringMat.opacity = (1 - rp) * 0.26;

    for (let i = 0; i < moteCount; i++) {
      const s = moteSeeds[i];
      const y = -1.0 + (((s.y + 1.0) + t * s.sp * 0.35) % 4.5);
      const x = s.x + Math.sin(t * 0.7 + s.ph) * 0.28;
      v.set(x, y, s.z);
      sc.setScalar(0.65 + Math.sin(t * 1.6 + s.ph) * 0.35);
      m4.compose(v, q, sc);
      motes.setMatrixAt(i, m4);
    }
    motes.instanceMatrix.needsUpdate = true;
  };
}

/**
 * Generates an instanced field of curving 3D grass blades encircling the rock slab,
 * bending dramatically left & right in rolling spontaneous wind gusts so blades
 * visually brush against the bottle flanks!
 */
function buildWindyGrassMeadow(
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  palette: [number, number, number],
  bladeHeightScale: number,
  bladeCount = 860,
): (t: number) => void {
  // Subtle rounded mossy meadow ground disc seated beneath the rock slab
  const turfGeo = new THREE.CylinderGeometry(5.8, 6.2, 0.25, 42);
  const turfMat = new THREE.MeshStandardMaterial({
    color: palette[0],
    roughness: 0.96,
    metalness: 0.0,
  });
  const turf = new THREE.Mesh(turfGeo, turfMat);
  turf.position.y = -1.48;
  group.add(turf);
  disposables.push(turfGeo, turfMat);

  // Curved tapering 3D grass blade geometry pivoted at root (y = 0)
  const bladeGeo = new THREE.BufferGeometry();
  const segs = 4;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const baseW = 0.055;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const w = baseW * (1 - f * 0.92);
    const y = f * 1.85 * bladeHeightScale;
    const curveZ = f * f * 0.26;
    verts.push(-w, y, curveZ, w, y, curveZ);
    uvs.push(0, f, 1, f);
    if (i < segs) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bladeGeo.setIndex(indices);
  bladeGeo.computeVertexNormals();

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
  mesh.frustumCulled = false;

  const seeds = Array.from({ length: bladeCount }, (_, i) => {
    // Cluster inner taller ring close around the bottle/rock so grass brushes against it!
    const innerRing = i < bladeCount * 0.28;
    const ang = Math.random() * Math.PI * 2;
    const r = innerRing
      ? 0.95 + Math.random() * 0.92
      : 1.55 + Math.pow(Math.random(), 0.85) * 3.85;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const y = innerRing ? -0.45 + Math.random() * 0.35 : -1.38;
    const h = innerRing ? 0.72 + Math.random() * 0.52 : 0.65 + Math.random() * 0.85;
    const yaw = Math.random() * Math.PI * 2;
    const phase = Math.random() * Math.PI * 2;
    const tintHex = palette[i % palette.length];
    mesh.setColorAt(i, new THREE.Color(tintHex));
    return { x, y, z, h, yaw, phase };
  });
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  group.add(mesh);
  disposables.push(bladeGeo, bladeMat);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler(0, 0, 0, 'YXZ');
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();

  return (t: number) => {
    // Strong rolling spontaneous breeze sweeping across the whole field!
    const macroGust =
      Math.sin(t * 0.82) * 0.55 + Math.sin(t * 1.9 + 1.2) * 0.28;

    for (let i = 0; i < bladeCount; i++) {
      const s = seeds[i];
      const wave =
        Math.sin(t * 2.15 + s.x * 0.75 + s.z * 0.45 + s.phase * 0.35) * 0.28;
      const swayZ = macroGust * 0.56 + wave;
      const swayX = Math.cos(t * 1.45 + s.phase) * 0.14;
      eu.set(swayX, s.yaw, swayZ);
      q.setFromEuler(eu);
      v.set(s.x, s.y, s.z);
      sc.set(1.0, s.h, 1.0);
      m4.compose(v, q, sc);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/**
 * Adds 3 delicate animated 3D butterflies gliding & flapping gracefully around the bottle & meadow.
 */
function buildButterflies(
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
): (t: number) => void {
  // Sculpted upper+lower wing silhouette
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.16, 0.24, 0.36, 0.22, 0.30, 0.02);
  wingShape.bezierCurveTo(0.24, -0.06, 0.28, -0.22, 0.14, -0.22);
  wingShape.bezierCurveTo(0.05, -0.20, 0.02, -0.08, 0, 0);
  const wingGeo = new THREE.ShapeGeometry(wingShape, 12);
  disposables.push(wingGeo);

  const colors = [0xe89ab0, 0xf6efe9, 0xd46a87];
  const bodyGeo = new THREE.CylinderGeometry(0.014, 0.01, 0.22, 6);
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x261d20, roughness: 0.7 });
  disposables.push(bodyGeo, bodyMat);

  const flies = colors.map((hex, i) => {
    const root = new THREE.Group();
    const wMat = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.55,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    disposables.push(wMat);

    const rightWing = new THREE.Mesh(wingGeo, wMat);
    const leftWing = new THREE.Mesh(wingGeo, wMat);
    leftWing.scale.x = -1;
    const body = new THREE.Mesh(bodyGeo, bodyMat);

    root.add(rightWing, leftWing, body);
    root.scale.setScalar(0.88 + i * 0.14);
    group.add(root);

    return {
      root,
      rightWing,
      leftWing,
      radiusX: 1.55 + i * 0.72,
      radiusZ: 1.15 + i * 0.48,
      baseY: 0.95 + i * 0.62,
      speed: 0.52 + i * 0.14,
      flapFreq: 12.5 + i * 1.8,
      phase: i * 2.15,
    };
  });

  return (t: number) => {
    for (const f of flies) {
      const a = t * f.speed + f.phase;
      const x = Math.sin(a) * f.radiusX;
      const z = Math.sin(a * 2.0) * f.radiusZ * 0.55;
      const y = f.baseY + Math.sin(t * 2.2 + f.phase) * 0.34;
      const nextA = a + 0.08;
      const nx = Math.sin(nextA) * f.radiusX;
      const nz = Math.sin(nextA * 2.0) * f.radiusZ * 0.55;

      f.root.position.set(x, y, z);
      f.root.lookAt(nx, y, nz);

      const flap = Math.sin(t * f.flapFreq + f.phase) * 0.92;
      f.rightWing.rotation.y = flap;
      f.leftWing.rotation.y = -flap;
    }
  };
}

/**
 * Adds gently drifting & settled 3D crimson rose petals encircling the Yours Truly slab.
 */
function buildRosePetalHalo(
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
): (t: number) => void {
  const geo = createSculptedPetalGeometry();
  const tex = createPetalTexture(4);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const count = 90;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const tints = [0xdc2640, 0xb91630, 0x9a0e26, 0xe6455d];

  const seeds = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, new THREE.Color(tints[i % tints.length]));
    const settled = i < 48;
    const ang = Math.random() * Math.PI * 2;
    const r = settled ? 1.15 + Math.random() * 2.8 : 0.8 + Math.random() * 3.4;
    return {
      settled,
      x: Math.cos(ang) * r,
      y: settled ? -1.33 + Math.random() * 0.04 : 0.2 + Math.random() * 4.2,
      z: Math.sin(ang) * r,
      s: 0.14 + Math.random() * 0.14,
      rx: settled ? (Math.random() - 0.5) * 0.2 : Math.random() * Math.PI,
      ry: Math.random() * Math.PI * 2,
      rz: settled ? (Math.random() - 0.5) * 0.2 : Math.random() * Math.PI,
      sp: 0.35 + Math.random() * 0.45,
      ph: Math.random() * Math.PI * 2,
    };
  });
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  group.add(mesh);
  disposables.push(geo, tex, mat);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler(0, 0, 0, 'YXZ');
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();

  return (t: number) => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      if (s.settled) {
        eu.set(s.rx, s.ry, s.rz);
        v.set(s.x, s.y, s.z);
      } else {
        const y = -1.2 + (((s.y + 1.2) - t * s.sp * 0.55) % 5.4 + 5.4) % 5.4;
        const x = s.x + Math.sin(t * 1.1 + s.ph) * 0.55;
        const z = s.z + Math.cos(t * 0.9 + s.ph) * 0.42;
        eu.set(s.rx + t * 0.7, s.ry + t * 0.9, s.rz + t * 0.5);
        v.set(x, y, z);
      }
      q.setFromEuler(eu);
      sc.setScalar(s.s);
      m4.compose(v, q, sc);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/**
 * Adds scattered stone rubble chips behind the main monolith slab (visible when zooming out).
 */
function buildMonolithRubble(
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  toneHex: string,
): void {
  const geo = new THREE.DodecahedronGeometry(0.28, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: toneHex,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  disposables.push(geo, mat);

  const count = 18;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const r = 1.9 + Math.random() * 2.4;
    v.set(Math.cos(a) * r, -1.32 + Math.random() * 0.14, Math.sin(a) * r - 0.5);
    eu.set(Math.random() * 2, Math.random() * 3, Math.random() * 2);
    q.setFromEuler(eu);
    sc.set(0.6 + Math.random() * 1.1, 0.35 + Math.random() * 0.45, 0.6 + Math.random() * 1.0);
    m4.compose(v, q, sc);
    mesh.setMatrixAt(i, m4);
  }
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
}

/**
 * Builds drifting ambient specks (amber desert dust or bright citrus blossom motes).
 */
function buildAmbientMotes(
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  colorHex: number,
  count = 44,
): (t: number) => void {
  const geo = new THREE.SphereGeometry(0.026, 6, 5);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.55,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const seeds = Array.from({ length: count }, () => ({
    x: (Math.random() - 0.5) * 6.5,
    y: -0.9 + Math.random() * 4.5,
    z: (Math.random() - 0.5) * 5.0,
    sp: 0.25 + Math.random() * 0.4,
    ph: Math.random() * Math.PI * 2,
  }));
  group.add(mesh);
  disposables.push(geo, mat);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();

  return (t: number) => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      v.set(
        s.x + Math.sin(t * s.sp + s.ph) * 0.65,
        s.y + Math.cos(t * s.sp * 0.8 + s.ph) * 0.32,
        s.z,
      );
      sc.setScalar(0.75 + Math.sin(t * 2 + s.ph) * 0.28);
      m4.compose(v, q, sc);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

export function createEnvironmentForProduct(
  env: PerfumeEnvironmentConfig,
): EnvironmentRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const updaters: Array<(t: number) => void> = [];

  if (env.type === 'blood-pool-rock') {
    updaters.push(buildBloodPool(group, disposables));
  } else if (env.type === 'windy-grass-butterflies') {
    updaters.push(
      buildWindyGrassMeadow(
        group,
        disposables,
        [0x537041, 0x67884e, 0x7ea15b],
        0.92,
      ),
    );
    updaters.push(buildButterflies(group, disposables));
  } else if (env.type === 'windy-grass') {
    updaters.push(
      buildWindyGrassMeadow(
        group,
        disposables,
        [0x658246, 0x7f9f52, 0x99b864],
        0.98,
      ),
    );
    updaters.push(buildAmbientMotes(group, disposables, 0xfbf5d4, 36));
  } else if (env.type === 'forest-grass') {
    updaters.push(
      buildWindyGrassMeadow(
        group,
        disposables,
        [0x23382c, 0x2f4d3b, 0x3e664f],
        1.08,
      ),
    );
  } else if (env.type === 'rose-petals') {
    updaters.push(buildRosePetalHalo(group, disposables));
  } else if (env.type === 'desert-slate') {
    buildMonolithRubble(group, disposables, env.pedestalTone);
    updaters.push(buildAmbientMotes(group, disposables, 0xd49c54, 48));
  } else {
    buildMonolithRubble(group, disposables, '#626262');
  }

  return {
    group,
    disposables,
    update: (simTime: number) => {
      for (const fn of updaters) fn(simTime);
    },
  };
}
