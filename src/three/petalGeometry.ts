import * as THREE from 'three';

/**
 * Builds a smooth parametric 3D curved sakura petal mesh:
 * - Authentic heart-teardrop outline with a delicate notch cleft at the tip
 * - Smooth interior grid (no flat diagonal fan artifacts)
 * - Parabolic dish cupping + gentle longitudinal arch + subtle organic twist
 * - Oriented horizontally flat in XZ plane (normal pointing +Y skyward)
 */
export function createSculptedPetalGeometry(): THREE.BufferGeometry {
  const segU = 8; // across width (-1..1)
  const segV = 9; // base claw (0) -> notched tip (1)

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base claw, 1 = outer tip edge
    // Smooth organic teardrop envelope peaking gracefully around v=0.62
    const widthEnv =
      Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI * 0.90), 0.72) * 0.48;
    // Slight broadening toward the upper twin lobes
    const lobeFactor = 1.0 + Math.pow(v, 2.2) * 0.16 * (1 - v * 0.5);
    const halfWidth = Math.max(0.015, widthEnv * lobeFactor);

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1; // -1..1 across width
      const x = u * halfWidth;

      // Sculpt characteristic delicate sakura notch near v=1, u=0
      const notchShape = Math.exp(-(u * u) * 14.0);
      const tipCut = Math.pow(v, 3.0) * notchShape * 0.16;
      const y = (v - 0.5) * 1.12 - tipCut;

      // Graceful parabolic dish cupping + soft longitudinal arch + micro twist
      const z =
        0.15 * u * u -
        0.09 * Math.pow(v - 0.45, 2) * 2.2 +
        0.028 * u * (v - 0.5);

      // Lay flat in XZ plane (petal length along -Z/+Z, normal pointing +Y)
      positions.push(x, z, -y);
      uvs.push((u + 1) * 0.5, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
