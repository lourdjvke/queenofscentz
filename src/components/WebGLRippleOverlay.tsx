import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface WebGLRippleOverlayProps {
  active: boolean;
  origin?: { x: number; y: number };
  onComplete?: () => void;
}

const VERT_300 = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/**
 * Genuine WebGL 2 (GLSL ES 3.00) Sue Storm–inspired refracted kinetic shockwave!
 * Computes radial Snell normal bending, multi-frequency concentric pressure crests,
 * turbulent FBM forcefield caustics, and chromatic RGB/pink optical dispersion strictly
 * across the leading wavefront — rendered full-screen via React Portal so it can NEVER
 * be containerized inside any layout wrapper.
 */
const FRAG_300 = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform float uProgress;
uniform float uAspect;
uniform vec2 uOrigin;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.08;
    a *= 0.48;
  }
  return v;
}

// Physical wave elevation field sampled per wavelength for genuine chromatic glass dispersion
float waveHeight(float dWave, float turb, float angle, float t) {
  float primary = exp(-pow(dWave / 0.040, 2.0)) * 1.15;
  float trailMask = exp(-pow((dWave + 0.095) / 0.135, 2.0)) * smoothstep(0.03, -0.02, dWave);
  float ripples = sin(dWave * 92.0 - t * 6.5 + turb * 6.0) * trailMask * 0.55;
  float secondary = exp(-pow((dWave + 0.145) / 0.024, 2.0)) * 0.62;
  float caustic = sin(angle * 16.0 + turb * 18.0 + t * 2.2) * cos(angle * 7.0 - turb * 12.0);
  return primary + ripples + secondary + caustic * (primary * 0.24 + trailMask * 0.18);
}

void main() {
  vec2 rel = vUv - uOrigin;
  vec2 p = vec2(rel.x * uAspect, rel.y);
  float dist = length(p);
  float angle = atan(p.y, p.x);

  // Full diagonal sweep so the shockwave clears every viewport corner
  float maxR = length(vec2(uAspect, 1.0)) * 1.22;
  float front = uProgress * maxR;

  // Anisotropic kinetic turbulence wrinkling the expanding barrier
  vec2 dir = dist > 0.0001 ? p / dist : vec2(0.0, 1.0);
  float turb = fbm(p * 5.8 - dir * uTime * 2.1 + vec2(0.3, -0.7));
  float dWave = dist - front + (turb - 0.5) * 0.075 * (1.0 - uProgress * 0.25);

  // Chromatic dispersion: separate red / rose-green / blue-violet optical path lengths
  float hR = waveHeight(dWave - 0.020, turb, angle, uTime);
  float hG = waveHeight(dWave,         turb, angle, uTime);
  float hB = waveHeight(dWave + 0.020, turb, angle, uTime);
  float hMid = (hR + hG + hB) * 0.333;

  // True WebGL 2 screen-space surface normal from height-field derivatives
  vec3 normal = normalize(vec3(-dFdx(hMid) * 42.0, -dFdy(hMid) * 42.0, 1.0));
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  float fresnel = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 2.4);

  // Dual studio specular highlights skating across the curved liquid-glass ridge
  vec3 l1 = normalize(vec3(-0.55, 0.65, 0.52));
  vec3 l2 = normalize(vec3(0.72, -0.35, 0.60));
  vec3 h1 = normalize(l1 + viewDir);
  vec3 h2 = normalize(l2 + viewDir);
  float spec1 = pow(max(dot(normal, h1), 0.0), 26.0);
  float spec2 = pow(max(dot(normal, h2), 0.0), 18.0);

  // Dark optical refraction crease directly along the leading thickness edge
  float outerCrease = exp(-pow((dWave - 0.036) / 0.024, 2.0)) * 0.44;
  float innerCrease = exp(-pow((dWave + 0.048) / 0.028, 2.0)) * 0.24;

  // Prismatic glass tint: deep crimson-rose refraction separated from pearl-pink & violet-cyan edges
  float bandEnergy = clamp(max(max(abs(hR), abs(hG)), abs(hB)), 0.0, 1.0);
  vec3 chroma = vec3(
    max(0.0, hR) * 0.96,
    max(0.0, hG) * 0.28 + fresnel * 0.48,
    max(0.0, hB) * 0.72 + fresnel * 0.55
  );

  // Caustic lightning threads dancing inside the shockwave crest
  float causticVein = pow(abs(sin(angle * 18.0 + turb * 26.0 - uTime * 2.0)), 8.0);
  float crestMask = exp(-pow(dWave / 0.055, 2.0));
  float trailingEcho = exp(-pow((dWave + 0.145) / 0.040, 2.0));

  // Compose optical shadow + chromatic glass wave + razor specular highlights (NO opaque white disk!)
  vec3 col = vec3(0.11, 0.015, 0.04) * (outerCrease + innerCrease);
  col = mix(col, chroma, clamp(bandEnergy * 0.95, 0.0, 1.0));
  col += vec3(1.0, 0.76, 0.88) * (spec1 * 0.95 + spec2 * 0.62) * (crestMask + trailingEcho * 0.65);
  col += vec3(0.95, 0.36, 0.58) * causticVein * crestMask * 0.68;

  // Thin crisp opal flash strictly along the crest edge to mask checkout->done swap organically
  float sweepFade = 1.0 - smoothstep(0.84, 1.0, uProgress);
  float alpha = clamp(
    outerCrease * 0.85 +
    innerCrease * 0.55 +
    bandEnergy * 0.74 +
    fresnel * 0.58 +
    (spec1 * 0.85 + spec2 * 0.45) * (crestMask + trailingEcho * 0.5) +
    causticVein * crestMask * 0.55,
    0.0,
    0.94
  ) * sweepFade;

  fragColor = vec4(col, alpha);
}
`;

export function WebGLRippleOverlay({
  active,
  origin = { x: 0.5, y: 0.65 },
  onComplete,
}: WebGLRippleOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (prefersReduced) {
      doneRef.current?.();
      return;
    }

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
    });
    if (!gl) {
      const t = window.setTimeout(() => doneRef.current?.(), 500);
      return () => window.clearTimeout(t);
    }

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('WebGL2 ripple shader error:', gl.getShaderInfoLog(s));
      }
      return s;
    };

    const prog = gl.createProgram()!;
    const vs = compile(gl.VERTEX_SHADER, VERT_300);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_300);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('WebGL2 ripple program link error:', gl.getProgramInfoLog(prog));
      const t = window.setTimeout(() => doneRef.current?.(), 500);
      return () => window.clearTimeout(t);
    }
    gl.useProgram(prog);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const locPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uProgress = gl.getUniformLocation(prog, 'uProgress');
    const uAspect = gl.getUniformLocation(prog, 'uAspect');
    const uOrigin = gl.getUniformLocation(prog, 'uOrigin');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    const start = performance.now();
    const duration = 1280;
    let rafId = 0;
    let calledComplete = false;

    const tick = () => {
      const elapsed = performance.now() - start;
      const raw = Math.min(1, elapsed / duration);
      // Explosive kinetic release easing out toward corners
      const eased = 1 - Math.pow(1 - raw, 2.15);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, elapsed * 0.001);
      gl.uniform1f(uProgress, eased);
      gl.uniform1f(uAspect, canvas.width / Math.max(1, canvas.height));
      gl.uniform2f(uOrigin, origin.x, 1 - origin.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (raw >= 0.44 && !calledComplete) {
        calledComplete = true;
        doneRef.current?.();
      }

      if (raw < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(prog);
    };
  }, [active, origin.x, origin.y]);

  if (!active || typeof document === 'undefined') return null;

  // Portal straight onto document.body so NO parent transform/overflow can EVER containerize it!
  return createPortal(
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-[9999] w-screen h-screen pointer-events-none block"
      aria-hidden="true"
    />,
    document.body,
  );
}
