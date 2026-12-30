import { PETAL_PALETTES, PETAL_SHAPES } from './petalShapes';
import type {
  ClickPuff,
  Petal,
  PointerWind,
  SimulationConfig,
  Vec3,
  WindGust,
} from './types';

// Normalized directional sunlight coming gently from upper-left-front
const LIGHT_DIR: Vec3 = (() => {
  const x = -0.38;
  const y = -0.68;
  const z = 0.63;
  const len = Math.hypot(x, y, z);
  return { x: x / len, y: y / len, z: z / len };
})();

interface RotMatrix {
  m00: number; m01: number; m02: number;
  m10: number; m11: number; m12: number;
  m20: number; m21: number; m22: number;
}

function buildRotationMatrix(rx: number, ry: number, rz: number): RotMatrix {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  // Z * Y * X composition for intuitive pitch/yaw/roll tumbling
  return {
    m00: cz * cy,
    m01: cz * sy * sx - sz * cx,
    m02: cz * sy * cx + sz * sx,
    m10: sz * cy,
    m11: sz * sy * sx + cz * cx,
    m12: sz * sy * cx - cz * sx,
    m20: -sy,
    m21: cy * sx,
    m22: cy * cx,
  };
}

/**
 * Rotation matrix for a petal lying flat on the horizontal floor plane:
 * spins in-plane around its own normal (rz) first, then tilts nearly horizontal (rx)
 * so resting petals always appear gracefully foreshortened along the bottom margin.
 */
function buildFlatFloorMatrix(tiltX: number, yawZ: number, bankY: number): RotMatrix {
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
  const cy = Math.cos(bankY), sy = Math.sin(bankY);
  const cz = Math.cos(yawZ), sz = Math.sin(yawZ);

  // Y * X * Z composition: spin flat on tabletop, tilt away from camera, gentle side bank
  return {
    m00: cy * cz + sy * sx * sz,
    m01: -cy * sz + sy * sx * cz,
    m02: sy * cx,
    m10: cx * sz,
    m11: cx * cz,
    m12: -sx,
    m20: -sy * cz + cy * sx * sz,
    m21: sy * sz + cy * sx * cz,
    m22: cy * cx,
  };
}

function rotatePoint(m: RotMatrix, p: Vec3, scale: number, flex: number): Vec3 {
  // Subtle dynamic edge curl so petals gently breathe/flex in passing breeze
  const flexedZ = p.z + flex * (p.x * p.x * 0.45 + p.y * p.y * 0.25);
  return {
    x: (m.m00 * p.x + m.m01 * p.y + m.m02 * flexedZ) * scale,
    y: (m.m10 * p.x + m.m11 * p.y + m.m12 * flexedZ) * scale,
    z: (m.m20 * p.x + m.m21 * p.y + m.m22 * flexedZ) * scale,
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function rgbStr(
  c: [number, number, number],
  lightShift: number,
  alpha: number,
): string {
  // Slight atmospheric/light shading blended delicately toward warm white or dusty rose
  const r = clamp(Math.round(c[0] + (lightShift > 0 ? (255 - c[0]) * lightShift * 0.55 : c[0] * lightShift * 0.22)), 0, 255);
  const g = clamp(Math.round(c[1] + (lightShift > 0 ? (250 - c[1]) * lightShift * 0.50 : c[1] * lightShift * 0.26)), 0, 255);
  const b = clamp(Math.round(c[2] + (lightShift > 0 ? (252 - c[2]) * lightShift * 0.45 : c[2] * lightShift * 0.20)), 0, 255);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1).toFixed(3)})`;
}

export class PetalSimulation {
  private width = 1280;
  private height = 720;
  private petals: Petal[] = [];
  private gusts: WindGust[] = [];
  private puffs: ClickPuff[] = [];
  private nextId = 1;
  private time = 0;
  private nextGustTimer = 4.5;
  private reducedMotion = false;

  // Reusable coordinate buffers to avoid per-frame GC allocations
  private projX = new Float32Array(64);
  private projY = new Float32Array(64);
  private veinProjX = new Float32Array(16);
  private veinProjY = new Float32Array(16);

  public pointer: PointerWind = {
    x: -9999,
    y: -9999,
    prevX: -9999,
    prevY: -9999,
    vx: 0,
    vy: 0,
    active: false,
    energy: 0,
  };

  constructor(width: number, height: number, reducedMotion = false) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.reducedMotion = reducedMotion;
    this.populateInitial(1.0);
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public resize(width: number, height: number): void {
    const newW = Math.max(1, width);
    const newH = Math.max(1, height);
    const sx = newW / this.width;
    const sy = newH / this.height;
    this.width = newW;
    this.height = newH;

    for (const p of this.petals) {
      p.x *= sx;
      if (p.phase === 'settled') {
        p.y = this.height - p.restOffsetY;
      } else {
        p.y *= sy;
      }
    }
  }

  private getTargetCount(density: number): number {
    // Proportional to viewport area so small mobile screens aren't crowded
    // and large 1440p+ desktop displays feel lush yet serene and airy.
    const areaFactor = (this.width * this.height) / (1440 * 900);
    const base = clamp(Math.round(135 * Math.pow(areaFactor, 0.72)), 58, 220);
    return Math.round(base * density);
  }

  private createPetal(opts?: {
    x?: number;
    y?: number;
    z?: number;
    randomPosition?: boolean;
    vx?: number;
    vy?: number;
  }): Petal {
    // Weighted depth distribution: richest density in crisp midground focal plane,
    // delicate airy haze behind, and occasional closer macro petals passing through.
    const u = Math.random();
    let z: number;
    if (opts?.z !== undefined) {
      z = opts.z;
    } else if (u < 0.30) {
      z = Math.random() * 0.32; // distant background
    } else if (u < 0.84) {
      z = 0.32 + Math.random() * 0.44; // crisp focal midground
    } else {
      z = 0.76 + Math.random() * 0.24; // delicate near foreground
    }

    // Occasional tiny petal fragment/sliver for authentic botanical imperfection
    const isFragment = Math.random() < 0.06;

    // Deliberately modest, refined scale ("not too big") with crisp detail
    // Perspective scales gently from ~4.5px distant up to ~17px near foreground
    const depthSize = lerp(4.8, 17.0, Math.pow(z, 1.15));
    const jitter = 0.82 + Math.random() * 0.34;
    const baseSize = isFragment ? depthSize * 0.56 * jitter : depthSize * jitter;

    // Random spawn position: either distributed across full screen (frame 0)
    // or entering smoothly from top/left upwind margin
    let x: number;
    let y: number;
    if (opts?.x !== undefined && opts?.y !== undefined) {
      x = opts.x;
      y = opts.y;
    } else if (opts?.randomPosition) {
      x = Math.random() * (this.width + 160) - 80;
      y = Math.random() * (this.height - 20);
    } else {
      const fromSide = Math.random() < 0.26;
      if (fromSide) {
        x = -35 - Math.random() * 45;
        y = Math.random() * this.height * 0.72 - 40;
      } else {
        x = Math.random() * (this.width + 220) - 140;
        y = -25 - Math.random() * 75;
      }
    }

    // Weighted palette distribution: soft shell pink & blush dominant,
    // punctuated by richer rose/cherry accents for crisp contrast on white
    const pr = Math.random();
    let paletteIndex = 0;
    if (pr < 0.32) paletteIndex = 0;
    else if (pr < 0.58) paletteIndex = 1;
    else if (pr < 0.76) paletteIndex = 2;
    else if (pr < 0.90) paletteIndex = 3;
    else paletteIndex = 4;

    return {
      id: this.nextId++,
      x,
      y,
      z,
      vx: opts?.vx ?? (8 + Math.random() * 14) * lerp(0.55, 1.25, z),
      vy: opts?.vy ?? (20 + Math.random() * 18) * lerp(0.52, 1.25, z),
      vz: (Math.random() - 0.5) * 0.012,
      rotX: Math.random() * Math.PI * 2,
      rotY: Math.random() * Math.PI * 2,
      rotZ: Math.random() * Math.PI * 2,
      angVx: (Math.random() - 0.5) * 0.85,
      angVy: (Math.random() - 0.5) * 0.95,
      angVz: (Math.random() - 0.5) * 0.55,
      baseSize,
      mass: 0.78 + Math.random() * 0.44,
      flutterPhase: Math.random() * Math.PI * 2,
      flutterFreq: 1.05 + Math.random() * 1.15,
      flutterAmp: 0.45 + Math.random() * 0.65,
      spiralBias: (Math.random() - 0.5) * 2.0,
      flexPhase: Math.random() * Math.PI * 2,
      shapeIndex: Math.floor(Math.random() * PETAL_SHAPES.length),
      paletteIndex,
      opacityScale: 0.86 + Math.random() * 0.14,
      phase: 'falling',
      settledAge: 0,
      settledLifetime: 7.5 + Math.random() * 12.0,
      restOffsetY: 3 + Math.pow(Math.random(), 1.6) * 22,
      isFragment,
    };
  }

  public populateInitial(density: number): void {
    this.petals = [];
    const count = this.getTargetCount(density);
    for (let i = 0; i < count; i++) {
      this.petals.push(this.createPetal({ randomPosition: true }));
    }
    // Pre-seed a few delicate resting petals along the bottom margin so the scene feels lived-in
    const settledCount = Math.max(4, Math.floor(count * 0.08));
    for (let i = 0; i < settledCount; i++) {
      const p = this.createPetal({
        x: Math.random() * this.width,
        y: this.height - (4 + Math.pow(Math.random(), 1.5) * 18),
        z: 0.32 + Math.random() * 0.56,
      });
      p.phase = 'settled';
      p.vx = 0;
      p.vy = 0;
      p.angVx = 0;
      p.angVy = 0;
      p.angVz = 0;
      // Tilt gently along floor plane so resting petals lie gracefully flat on the horizon
      p.rotX = (Math.random() < 0.5 ? 1 : -1) * (1.02 + Math.random() * 0.28);
      p.rotY = (Math.random() - 0.5) * 0.36;
      p.rotZ = Math.random() * Math.PI * 2;
      p.settledAge = Math.random() * 3.0;
      this.petals.push(p);
    }
  }

  public reset(density: number): void {
    this.gusts = [];
    this.puffs = [];
    this.time = 0;
    this.nextGustTimer = 4.2;
    this.populateInitial(density);
  }

  /** Triggers an organic rolling wave of breeze across the viewport */
  public triggerGust(strength = 1.0): void {
    const dir = Math.random() < 0.85 ? 1 : -1;
    this.gusts.push({
      x: dir > 0 ? -0.18 : 1.18,
      y: 0.25 + Math.random() * 0.55,
      vx: dir * (135 + Math.random() * 85) * strength,
      vy: (-26 - Math.random() * 32) * strength,
      radius: Math.max(this.width, this.height) * (0.48 + Math.random() * 0.18),
      age: 0,
      duration: 3.4 + Math.random() * 1.4,
      curl: (Math.random() - 0.35) * 0.5,
    });
  }

  /** Gentle localized puff & 2-3 fresh petals released on canvas tap/click */
  public triggerClickPuff(x: number, y: number): void {
    this.puffs.push({
      x,
      y,
      age: 0,
      duration: 1.1,
      strength: 120,
    });

    // Release 3 tiny petals caught in the swirl
    const cap = Math.min(280, this.petals.length + 3);
    const spawnCount = cap - this.petals.length;
    for (let i = 0; i < spawnCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 4 + Math.random() * 14;
      const p = this.createPetal({
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        z: 0.38 + Math.random() * 0.44,
        vx: Math.cos(angle) * (22 + Math.random() * 28) + 12,
        vy: Math.sin(angle) * (16 + Math.random() * 22) - 18,
      });
      p.angVx = (Math.random() - 0.5) * 3.2;
      p.angVy = (Math.random() - 0.5) * 3.2;
      this.petals.push(p);
    }
  }

  public updatePointer(x: number, y: number, active: boolean): void {
    if (!active) {
      this.pointer.active = false;
      return;
    }
    if (!this.pointer.active) {
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.prevX = x;
      this.pointer.prevY = y;
      this.pointer.vx = 0;
      this.pointer.vy = 0;
      this.pointer.active = true;
      return;
    }
    const dx = x - this.pointer.x;
    const dy = y - this.pointer.y;
    this.pointer.prevX = this.pointer.x;
    this.pointer.prevY = this.pointer.y;
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.vx = lerp(this.pointer.vx, clamp(dx * 18, -320, 320), 0.42);
    this.pointer.vy = lerp(this.pointer.vy, clamp(dy * 18, -320, 320), 0.42);
    const speed = Math.hypot(dx, dy);
    if (speed > 0.5) {
      this.pointer.energy = Math.min(1.0, this.pointer.energy + speed * 0.035);
    }
  }

  /**
   * Evaluates smooth multi-layered ambient breeze + traveling gusts + curl eddies
   * at a given screen position (x, y) and depth plane z.
   */
  private sampleWind(
    x: number,
    y: number,
    z: number,
    breezeScale: number,
  ): { wx: number; wy: number } {
    const t = this.time;
    const nx = x / this.width;
    const ny = y / this.height;

    // Gentle dominant spring breeze drifting left-to-right with slow breathing oscillation
    const baseDrift = 14.0 + Math.sin(t * 0.24) * 11.0 + Math.sin(t * 0.57 + 1.3) * 5.5;

    // Spatial curl-like wave eddies so nearby petals move cohesively in delicate ribbons
    const eddy1 = Math.sin(ny * 4.2 + t * 0.52 + z * 2.4) * Math.cos(nx * 2.6 - t * 0.34);
    const eddy2 = Math.cos(nx * 5.1 + t * 0.41 - z * 3.1) * Math.sin(ny * 3.4 + t * 0.29);

    let wx = (baseDrift + eddy1 * 24.0 + eddy2 * 13.0) * breezeScale;
    let wy = (Math.sin(nx * 3.6 + t * 0.44 + z * 1.9) * 11.0 - Math.abs(eddy1) * 5.5) * breezeScale;

    // Subtle parallax wind intensity (foreground air feels slightly livelier)
    const depthWind = lerp(0.55, 1.18, z);
    wx *= depthWind;
    wy *= depthWind;

    // Add active rolling gusts
    for (let i = 0; i < this.gusts.length; i++) {
      const g = this.gusts[i];
      const progress = g.age / g.duration;
      const env = Math.sin(progress * Math.PI); // smooth rise & decay
      const gx = g.x * this.width;
      const gy = g.y * this.height;
      const dx = x - gx;
      const dy = y - gy;
      const d2 = dx * dx + dy * dy;
      const r2 = g.radius * g.radius;
      if (d2 < r2 * 2.2) {
        const influence = Math.exp(-d2 / (r2 * 0.72)) * env * depthWind;
        wx += g.vx * influence;
        // Subtle vortex swirl lift inside gust front
        wy += (g.vy + g.curl * (dx / g.radius) * 45) * influence;
      }
    }

    // Add delicate pointer wake when user sweeps hand through air
    if (this.pointer.energy > 0.02) {
      const pdx = x - this.pointer.x;
      const pdy = y - this.pointer.y;
      const dist2 = pdx * pdx + pdy * pdy;
      const wakeRadius = 115 + z * 45;
      if (dist2 < wakeRadius * wakeRadius) {
        const falloff = Math.pow(1 - Math.sqrt(dist2) / wakeRadius, 1.65) * this.pointer.energy;
        const speedBoost = 0.55 + z * 0.65;
        wx += (this.pointer.vx * 0.52 + pdx * 0.25) * falloff * speedBoost;
        wy += (this.pointer.vy * 0.52 + pdy * 0.18 - 18) * falloff * speedBoost;
      }
    }

    // Add expanding click/tap blossom puffs
    for (let i = 0; i < this.puffs.length; i++) {
      const pf = this.puffs[i];
      const progress = pf.age / pf.duration;
      const env = Math.sin(Math.pow(progress, 0.5) * Math.PI) * (1 - progress * 0.5);
      const dx = x - pf.x;
      const dy = y - pf.y;
      const dist = Math.hypot(dx, dy);
      const maxR = 140 + progress * 150;
      if (dist > 1 && dist < maxR) {
        const f = Math.pow(1 - dist / maxR, 1.4) * env;
        // Radial outward push + faint upward swirl
        wx += ((dx / dist) * pf.strength - (dy / dist) * 22) * f;
        wy += ((dy / dist) * pf.strength * 0.8 - 22 + (dx / dist) * 18) * f;
      }
    }

    return { wx, wy };
  }

  public step(rawDt: number, config: SimulationConfig): void {
    if (config.paused) return;

    const motionMult = this.reducedMotion ? 0.35 : 1.0;
    const dt = Math.min(rawDt, 0.045) * motionMult;
    this.time += dt;

    // Gentle decay of pointer air energy
    this.pointer.energy = Math.max(0, this.pointer.energy - rawDt * 2.1);
    this.pointer.vx *= 0.88;
    this.pointer.vy *= 0.88;

    // Advance & prune wind gusts
    for (let i = this.gusts.length - 1; i >= 0; i--) {
      this.gusts[i].age += rawDt;
      const g = this.gusts[i];
      g.x += (g.vx * 0.0009) * rawDt;
      if (g.age >= g.duration) {
        this.gusts.splice(i, 1);
      }
    }

    // Advance & prune click puffs
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      this.puffs[i].age += rawDt;
      if (this.puffs[i].age >= this.puffs[i].duration) {
        this.puffs.splice(i, 1);
      }
    }

    // Spontaneous natural gusts so breeze feels organically alive
    if (config.breeze > 0.15) {
      this.nextGustTimer -= dt;
      if (this.nextGustTimer <= 0) {
        this.triggerGust(clamp(config.breeze * 0.85, 0.4, 1.55));
        this.nextGustTimer = (6.8 + Math.random() * 6.5) / clamp(config.breeze, 0.45, 1.7);
      }
    }

    // Maintain balanced target petal population smoothly
    const targetCount = this.getTargetCount(config.density);
    const activeFalling = this.petals.length;
    if (activeFalling < targetCount && Math.random() < 0.45) {
      this.petals.push(this.createPetal());
    }

    // Update each petal with realistic thin-plate aerodynamics
    const floorBase = this.height - 6;

    for (let i = this.petals.length - 1; i >= 0; i--) {
      const p = this.petals[i];
      p.flexPhase += dt * (1.2 + p.flutterFreq * 0.4);

      if (p.phase === 'settled') {
        if (!config.settleAtBottom) {
          p.phase = 'falling';
          p.vy = -12;
          continue;
        }
        p.settledAge += dt;
        const wind = this.sampleWind(p.x, p.y, p.z, config.breeze);
        const windSpeed = Math.hypot(wind.wx, wind.wy);

        // Lift gently off the ground if a strong gust or cursor wake sweeps past
        if (windSpeed > 52 + p.mass * 22 || (wind.wy < -18 && windSpeed > 32)) {
          p.phase = 'falling';
          p.vx = wind.wx * 0.45;
          p.vy = -Math.max(24, Math.abs(wind.wy) * 0.72 + windSpeed * 0.22);
          p.angVx = (Math.random() - 0.5) * 2.4;
          p.angVy = (Math.random() - 0.5) * 2.2;
          p.angVz = (Math.random() - 0.5) * 1.4;
          p.settledAge = 0;
          continue;
        }

        // Gentle horizontal micro-slide across porcelain floor when breeze brushes it
        if (Math.abs(wind.wx) > 36) {
          p.x += (wind.wx - Math.sign(wind.wx) * 36) * dt * 0.35;
        }

        // Fade away softly after resting a long time so bottom edge stays poetic & uncluttered
        if (p.settledAge > p.settledLifetime + 3.0) {
          if (this.petals.length > targetCount) {
            this.petals.splice(i, 1);
          } else {
            this.petals[i] = this.createPetal();
          }
        }
        continue;
      }

      // Compute 3D surface normal of the petal for angle-of-attack physics
      const mat = buildRotationMatrix(p.rotX, p.rotY, p.rotZ);
      const nx = mat.m02;
      const ny = mat.m12;
      const nz = mat.m22;

      const wind = this.sampleWind(p.x, p.y, p.z, config.breeze);
      const relVx = wind.wx - p.vx;
      const relVy = wind.wy - p.vy;
      const relSpeed = Math.hypot(relVx, relVy) + 0.001;

      // How face-on is the petal relative to airflow?
      const dotN = (relVx * nx + relVy * ny) / relSpeed;
      const facing = Math.abs(dotN); // 0 = slicing edge-on, 1 = catching maximum air broadside

      // Anisotropic drag: flat orientation catches strong upward air cushion,
      // tilted orientation slices swiftly and diagonally like a real curved blossom petal
      const shape = PETAL_SHAPES[p.shapeIndex];
      const broadArea = lerp(0.75, 1.35, zClamp(p.z));
      const dragCoeff = (1.15 + facing * 3.15) * (0.9 + shape.aspectRatio * 0.1) * broadArea / p.mass;

      // Gentle gravity tuned for graceful unhurried descent (petals drift ~22-48 px/s vertically)
      const depthGravity = lerp(24, 52, Math.pow(p.z, 0.85));
      const gravity = depthGravity * p.mass;

      // Aerodynamic lift perpendicular to velocity driven by tilted surface normal:
      // creates unmistakable pendulum swaying and drifting arcs!
      const liftSign = dotN >= 0 ? 1 : -1;
      const glideAngleFactor = Math.sin(facing * Math.PI); // peaks at 45° angle of attack!
      const liftStrength = glideAngleFactor * liftSign * Math.min(relSpeed, 95) * 0.68 / p.mass;

      // Deflect sideways along the petal's tilted plane
      const axDrag = relVx * dragCoeff;
      const ayDrag = relVy * dragCoeff;
      const axLift = -ny * liftStrength;
      const ayLift = nx * liftStrength * 0.48;

      // Intrinsic gentle harmonic flutter sway decoupled slightly so even calm air feels alive
      p.flutterPhase += dt * p.flutterFreq * (1 + Math.min(relSpeed * 0.012, 0.8));
      const flutterForceX = Math.sin(p.flutterPhase) * 24.0 * p.flutterAmp * lerp(0.55, 1.15, p.z);
      const flutterLiftY = -Math.abs(Math.sin(p.flutterPhase * 2)) * 8.5 * p.flutterAmp;

      p.vx += (axDrag + axLift + flutterForceX) * dt;
      p.vy += (gravity + ayDrag + ayLift + flutterLiftY) * dt;

      // Soft terminal velocity clamping so gusts remain serene, never frantic
      const maxVx = 175 * lerp(0.65, 1.2, p.z) + config.breeze * 40;
      const maxVy = 98 * lerp(0.65, 1.2, p.z);
      p.vx = clamp(p.vx, -maxVx, maxVx);
      p.vy = clamp(p.vy, -82, maxVy);

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Very subtle depth breathing so petals drift delicately between focus planes
      p.z += p.vz * dt;
      if (p.z < 0.04) { p.z = 0.04; p.vz = Math.abs(p.vz); }
      if (p.z > 0.98) { p.z = 0.98; p.vz = -Math.abs(p.vz); }

      // Translational-to-rotational coupling: real petals pitch gently into their sway
      // and lazily twist/roll as wind catches their curved edges
      const targetPitch = Math.sin(p.flutterPhase) * 0.95;
      const torqueX = (targetPitch - Math.sin(p.rotX)) * 1.45 + (p.vy * 0.008) * nx;
      const torqueY = Math.cos(p.flutterPhase * 0.78 + p.spiralBias) * 1.35 + (p.vx * 0.011) * nz;
      const torqueZ = p.spiralBias * 0.28 + relVx * 0.0045 * Math.sin(p.flutterPhase);

      p.angVx = p.angVx * Math.pow(0.28, dt) + torqueX * dt * 1.8;
      p.angVy = p.angVy * Math.pow(0.32, dt) + torqueY * dt * 1.55;
      p.angVz = p.angVz * Math.pow(0.38, dt) + torqueZ * dt * 1.25;

      // Occasional gentle flip boost when breeze hits edge-on
      if (relSpeed > 65 && facing < 0.28) {
        p.angVx += Math.sin(this.time * 2.1 + p.id) * 1.9 * dt;
      }

      p.rotX += p.angVx * dt;
      p.rotY += p.angVy * dt;
      p.rotZ += p.angVz * dt;

      // Soft bottom settling (only focal & near-focal petals gently kiss the floor plane)
      const restY = floorBase - p.restOffsetY + (1 - p.z) * 12;
      if (config.settleAtBottom && p.z > 0.28 && p.y >= restY && p.vy > 0) {
        p.y = restY;
        p.vy = 0;
        p.vx *= 0.25;
        p.angVx = 0;
        p.angVy = 0;
        p.angVz = 0;
        // Gently tilt onto horizontal floor plane with natural slight pitch variety
        const targetFloorX = (Math.random() < 0.5 ? 1 : -1) * (1.02 + Math.random() * 0.28);
        p.rotX = lerp(p.rotX % Math.PI, targetFloorX, 0.85);
        p.rotY = (Math.random() - 0.5) * 0.38;
        p.phase = 'settled';
        p.settledAge = 0;
        continue;
      }

      // Recycle petals cleanly once they drift gracefully out of viewport bounds
      const padX = 150;
      const padBottom = 85;
      if (
        p.y > this.height + padBottom ||
        p.x > this.width + padX ||
        p.x < -padX
      ) {
        if (this.petals.length > targetCount) {
          this.petals.splice(i, 1);
        } else {
          // If drifted off right/left mid-screen, wrap seamlessly upwind keeping height natural
          if (p.x > this.width + padX && p.y < this.height - 40 && Math.random() < 0.72) {
            const np = this.createPetal({
              x: -45 - Math.random() * 55,
              y: Math.max(-40, p.y - 35 + (Math.random() - 0.5) * 90),
              z: p.z,
            });
            this.petals[i] = np;
          } else if (p.x < -padX && p.y < this.height - 40 && Math.random() < 0.72) {
            const np = this.createPetal({
              x: this.width + 45 + Math.random() * 55,
              y: Math.max(-40, p.y - 35 + (Math.random() - 0.5) * 90),
              z: p.z,
            });
            this.petals[i] = np;
          } else {
            this.petals[i] = this.createPetal();
          }
        }
      }
    }

    // Sort back-to-front by depth plane for realistic occlusion
    this.petals.sort((a, b) => a.z - b.z);
  }

  public render(ctx: CanvasRenderingContext2D, config: SimulationConfig): void {
    const w = this.width;
    const h = this.height;

    // Pure luminous white canvas — zero pink wash, zero gradient tint
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const userScale = config.scale;

    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i];
      this.drawPetal(ctx, p, userScale);
    }
  }

  private drawPetal(
    ctx: CanvasRenderingContext2D,
    p: Petal,
    userScale: number,
  ): void {
    const shape = PETAL_SHAPES[p.shapeIndex];
    const palette = PETAL_PALETTES[p.paletteIndex];
    const scale = p.baseSize * userScale;

    // Depth-of-field fade & optical softness calculation
    // Sharpest focal sweet spot around z = 0.45..0.72
    const farBlur = p.z < 0.34 ? (0.34 - p.z) / 0.34 : 0; // 0..1
    const nearBlur = p.z > 0.78 ? (p.z - 0.78) / 0.22 : 0; // 0..1

    // Settled fade-out near end of resting lifetime
    let lifeAlpha = 1.0;
    if (p.phase === 'settled' && p.settledAge > p.settledLifetime) {
      lifeAlpha = clamp(1 - (p.settledAge - p.settledLifetime) / 3.0, 0, 1);
    }

    // Distance atmospheric opacity: distant petals gently dissolve into pure white air
    const depthAlpha =
      p.z < 0.34
        ? lerp(0.32, 0.88, p.z / 0.34)
        : p.z > 0.78
          ? lerp(0.95, 0.72, nearBlur)
          : lerp(0.88, 0.96, (p.z - 0.34) / 0.44);

    const alpha = depthAlpha * p.opacityScale * lifeAlpha;
    if (alpha < 0.03) return;

    // Subtle neutral resting contact shadow (zero pink halo)
    if (p.phase === 'settled') {
      ctx.save();
      ctx.fillStyle = `rgba(38, 34, 36, ${(alpha * 0.11).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(p.x + 1.0, p.y + 2.0, scale * 0.54, scale * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

      const mat =
        p.phase === 'settled'
          ? buildFlatFloorMatrix(p.rotX, p.rotZ, p.rotY)
          : buildRotationMatrix(p.rotX, p.rotY, p.rotZ);
      const flex = p.phase === 'settled' ? 0.02 : Math.sin(p.flexPhase) * 0.075;

    // 3D normal vector for front/back face detection & subtle directional sunlight shading
    const nx = mat.m02;
    const ny = mat.m12;
    const nz = mat.m22;
    const isFront = nz >= 0;
    const facingLight =
      (isFront ? 1 : -1) * (nx * LIGHT_DIR.x + ny * LIGHT_DIR.y + nz * LIGHT_DIR.z);
    // Warm translucency sheen when slightly backlit + crisp highlight when facing upper-left light
    const lightShift = clamp(facingLight * 0.52 + (isFront ? 0.08 : 0.18), -0.45, 0.52);

    // Project sculpted 3D outline perimeter vertices
    const outline = shape.outline;
    const count = outline.length;
    const fov = 420; // subtle natural perspective foreshortening without fish-eye distortion
    for (let j = 0; j < count; j++) {
      const rp = rotatePoint(mat, outline[j], scale, flex);
      const persp = fov / (fov - rp.z * 1.45);
      this.projX[j] = p.x + rp.x * persp;
      this.projY[j] = p.y + rp.y * persp;
    }

    // Project base claw & outer tip points for accurate oriented pigment gradient
    const rBase = rotatePoint(mat, shape.basePoint, scale, flex);
    const rTip = rotatePoint(mat, shape.tipPoint, scale, flex);
    const bPersp = fov / (fov - rBase.z * 1.45);
    const tPersp = fov / (fov - rTip.z * 1.45);
    const bx = p.x + rBase.x * bPersp;
    const by = p.y + rBase.y * bPersp;
    const tx = p.x + rTip.x * tPersp;
    const ty = p.y + rTip.y * tPersp;

    // Helper that traces a silky quadratic Bezier contour through the projected 3D vertices
    const traceSmoothOutline = (ox = 0, oy = 0) => {
      ctx.beginPath();
      const firstMidX = (this.projX[count - 1] + this.projX[0]) * 0.5 + ox;
      const firstMidY = (this.projY[count - 1] + this.projY[0]) * 0.5 + oy;
      ctx.moveTo(firstMidX, firstMidY);
      for (let j = 0; j < count; j++) {
        const next = (j + 1) % count;
        const midX = (this.projX[j] + this.projX[next]) * 0.5 + ox;
        const midY = (this.projY[j] + this.projY[next]) * 0.5 + oy;
        ctx.quadraticCurveTo(this.projX[j] + ox, this.projY[j] + oy, midX, midY);
      }
      ctx.closePath();
    };

    // Subtle macro lens softness for very near / very far petals (zero canvas filter perf cost!)
    if (nearBlur > 0.12 || farBlur > 0.25) {
      const haloSpread = (nearBlur * 1.4 + farBlur * 0.65) * (scale * 0.08);
      const haloAlpha = alpha * (nearBlur * 0.26 + farBlur * 0.22);
      ctx.fillStyle = rgbStr(isFront ? palette.mid : palette.backMid, lightShift + 0.14, haloAlpha);
      traceSmoothOutline(0, 0);
      ctx.fill();
      traceSmoothOutline(haloSpread, haloSpread * 0.5);
      ctx.fill();
      traceSmoothOutline(-haloSpread * 0.8, -haloSpread * 0.6);
      ctx.fill();
    }

    // Build luminous botanical gradient from deep rose basal claw -> translucent blush -> pearl-pink tip
    const grad = ctx.createLinearGradient(bx, by, tx, ty);
    if (isFront) {
      grad.addColorStop(0.0, rgbStr(palette.base, lightShift * 0.45 - 0.1, alpha));
      grad.addColorStop(0.28, rgbStr(palette.mid, lightShift * 0.55, alpha * 0.98));
      grad.addColorStop(0.76, rgbStr(palette.tip, lightShift * 0.4 + 0.05, alpha * 0.92));
      grad.addColorStop(1.0, rgbStr(palette.tip, lightShift * 0.35 + 0.18, alpha * 0.84));
    } else {
      // Underside: softly cooler, paler satin texture with faint rose core
      grad.addColorStop(0.0, rgbStr(palette.base, 0.12 + lightShift * 0.3, alpha * 0.92));
      grad.addColorStop(0.4, rgbStr(palette.backMid, 0.08 + lightShift * 0.4, alpha * 0.94));
      grad.addColorStop(1.0, rgbStr(palette.tip, 0.18 + lightShift * 0.35, alpha * 0.86));
    }

    traceSmoothOutline();
    ctx.fillStyle = grad;
    ctx.fill();

    // Soft botanical detail strictly when petal is crisp and facing camera cleanly
    const faceVisibility = Math.abs(nz);
    const showDetail = faceVisibility > 0.18 && farBlur < 0.75 && !p.isFragment;

    if (showDetail) {
      const detailStrength = clamp((faceVisibility - 0.18) / 0.55, 0, 1) * (1 - farBlur * 0.7);

      // Clip interior for razor-sharp veins & basal heart blush
      ctx.save();
      traceSmoothOutline();
      ctx.clip();

      // Subtle translucent rose glow right at the basal notch attachment
      const clawR = Math.max(1.5, scale * 0.34);
      const clawGrad = ctx.createRadialGradient(bx, by, 0, bx, by, clawR);
      clawGrad.addColorStop(0, rgbStr(palette.base, -0.22, alpha * 0.48 * detailStrength));
      clawGrad.addColorStop(1, rgbStr(palette.base, 0, 0));
      ctx.fillStyle = clawGrad;
      ctx.beginPath();
      ctx.arc(bx, by, clawR, 0, Math.PI * 2);
      ctx.fill();

      // Fine diverging botanical veins curved across the 3D surface
      if (scale >= 7.2 && nearBlur < 0.72) {
        const veinAlpha = alpha * (isFront ? 0.28 : 0.16) * detailStrength * (1 - nearBlur * 0.65);
        ctx.strokeStyle = rgbStr(palette.vein, -0.1, veinAlpha);
        ctx.lineCap = 'round';

        for (let v = 0; v < shape.veins.length; v++) {
          const vein = shape.veins[v];
          const vp = vein.points;
          const vCount = vp.length;
          for (let s = 0; s < vCount; s++) {
            const rv = rotatePoint(mat, vp[s], scale, flex);
            const ps = fov / (fov - rv.z * 1.45);
            this.veinProjX[s] = p.x + rv.x * ps;
            this.veinProjY[s] = p.y + rv.y * ps;
          }
          ctx.lineWidth = Math.max(0.32, scale * 0.022 * vein.weight);
          ctx.beginPath();
          ctx.moveTo(this.veinProjX[0], this.veinProjY[0]);
          for (let s = 1; s < vCount - 1; s++) {
            const mx = (this.veinProjX[s] + this.veinProjX[s + 1]) * 0.5;
            const my = (this.veinProjY[s] + this.veinProjY[s + 1]) * 0.5;
            ctx.quadraticCurveTo(this.veinProjX[s], this.veinProjY[s], mx, my);
          }
          ctx.lineTo(this.veinProjX[vCount - 1], this.veinProjY[vCount - 1]);
          ctx.stroke();
        }
      }

      // Soft satin specular crease highlight on sunlit curved petals
      if (isFront && facingLight > 0.18 && scale >= 6.8) {
        const specAlpha = alpha * clamp((facingLight - 0.18) * 0.48, 0, 0.26) * (1 - nearBlur * 0.5);
        const sx = lerp(bx, tx, 0.58) - nx * scale * 0.12;
        const sy = lerp(by, ty, 0.58) - ny * scale * 0.12;
        const sGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, scale * 0.42);
        sGrad.addColorStop(0, `rgba(255, 250, 252, ${specAlpha.toFixed(3)})`);
        sGrad.addColorStop(1, 'rgba(255, 250, 252, 0)');
        ctx.fillStyle = sGrad;
        ctx.fillRect(p.x - scale, p.y - scale, scale * 2, scale * 2);
      }

      ctx.restore();
    }

    // Whisper-fine crisp outer edge contour so delicate pale petals remain distinct on pure white
    if (nearBlur < 0.65) {
      const edgeAlpha = alpha * lerp(0.32, 0.14, farBlur) * (1 - nearBlur * 0.8);
      ctx.strokeStyle = rgbStr(palette.edge, 0.05, edgeAlpha);
      ctx.lineWidth = Math.max(0.35, scale * 0.028);
      traceSmoothOutline();
      ctx.stroke();
    }
  }
}

function zClamp(z: number): number {
  return z < 0 ? 0 : z > 1 ? 1 : z;
}
