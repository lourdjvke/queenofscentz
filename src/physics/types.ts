export interface SimulationConfig {
  /** Breeze strength multiplier (0 = still air, 1 = gentle spring breeze, 2 = brisk wind) */
  breeze: number;
  /** Target petal count scaled to viewport area (0.4 = sparse, 1 = balanced, 1.8 = full bloom) */
  density: number;
  /** Global petal scale multiplier (0.65 = delicate/tiny, 1 = modest default, 1.45 = slightly fuller) */
  scale: number;
  /** Whether petals gently settle along the bottom margin before lifting on gusts */
  settleAtBottom: boolean;
  /** Pause/play simulation */
  paused: boolean;
}

export const DEFAULT_CONFIG: SimulationConfig = {
  breeze: 1.0,
  density: 1.0,
  scale: 0.92,
  settleAtBottom: true,
  paused: false,
};

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PetalVein {
  /** Normalized petal-local 3D curve points (base → tip) */
  points: Vec3[];
  /** Relative stroke weight */
  weight: number;
}

export interface PetalShapeTemplate {
  id: string;
  /** Outline points in normalized local coordinates (width ~[-0.5, 0.5], length ~[-0.65, 0.65]) */
  outline: Vec3[];
  /** Fine botanical veins running along the curved 3D blade */
  veins: PetalVein[];
  /** Normalized base attachment point (claw) where pigment deepens */
  basePoint: Vec3;
  /** Normalized tip center point */
  tipPoint: Vec3;
  /** Aspect elongation factor affecting drag anisotropy */
  aspectRatio: number;
}

export interface PetalPalette {
  /** Deep rose pigment near the basal claw (where the petal met the calyx) */
  base: [number, number, number];
  /** Primary translucent blush across the mid-blade */
  mid: [number, number, number];
  /** Luminous ivory-pink edge along the notched outer lip */
  tip: [number, number, number];
  /** Subtle cooler/paler satin tone for the petal underside */
  backMid: [number, number, number];
  /** Delicate vein tint */
  vein: [number, number, number];
  /** Faint rim highlight tint when sunlit */
  edge: [number, number, number];
}

export type PetalPhase = 'falling' | 'settled';

export interface Petal {
  id: number;
  /** Screen-space center (px) */
  x: number;
  y: number;
  /** Normalized depth plane: 0 = far distant haze, 0.55 = razor-sharp focal plane, 1 = close macro foreground */
  z: number;
  /** Translational velocity (px/s) */
  vx: number;
  vy: number;
  /** Slow drift along depth axis for living volumetric motion */
  vz: number;
  /** 3D Euler orientation (radians): yaw (Y), pitch (X), roll (Z) */
  rotX: number;
  rotY: number;
  rotZ: number;
  /** Angular velocities (rad/s) */
  angVx: number;
  angVy: number;
  angVz: number;
  /** Base radius scale in CSS px (before depth perspective & user scale slider) */
  baseSize: number;
  /** Slight aerodynamic mass variation (affects fall speed and breeze responsiveness) */
  mass: number;
  /** Flutter phase & intrinsic frequency for organic leaf-like rocking */
  flutterPhase: number;
  flutterFreq: number;
  flutterAmp: number;
  /** Gentle helical drift tendency (-1..1) */
  spiralBias: number;
  /** Subtle alive breath/flex phase for delicate edge curl */
  flexPhase: number;
  /** Shape morphology index */
  shapeIndex: number;
  /** Natural botanical pink colorway index */
  paletteIndex: number;
  /** Resting opacity modulation */
  opacityScale: number;
  /** Falling or softly resting along the bottom margin */
  phase: PetalPhase;
  /** Seconds spent settled (used so older petals gradually fade or blow free) */
  settledAge: number;
  /** Maximum rest duration before a gentle micro-draft lifts it away */
  settledLifetime: number;
  /** Offset from exact bottom edge for natural layered accumulation */
  restOffsetY: number;
  /** Whether petal is a tiny slender sliver/fragment for organic scale richness */
  isFragment: boolean;
}

export interface WindGust {
  /** Center X in normalized screen coords (travels across viewport) */
  x: number;
  /** Center Y in normalized screen coords */
  y: number;
  /** Horizontal & vertical peak velocity boost (px/s) */
  vx: number;
  vy: number;
  /** Gaussian spread radius in px */
  radius: number;
  /** Elapsed time & total duration (s) */
  age: number;
  duration: number;
  /** Optional subtle upward swirl factor */
  curl: number;
}

export interface PointerWind {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  active: boolean;
  /** Strength decays smoothly when pointer stops moving */
  energy: number;
}

export interface ClickPuff {
  x: number;
  y: number;
  age: number;
  duration: number;
  strength: number;
}
