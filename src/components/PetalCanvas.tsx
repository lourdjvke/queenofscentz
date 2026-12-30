import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { PetalSimulation } from '../physics/petalSimulation';
import type { SimulationConfig } from '../physics/types';

export interface PetalCanvasHandle {
  triggerGust: () => void;
  reset: () => void;
}

interface PetalCanvasProps {
  config: SimulationConfig;
}

export const PetalCanvas = forwardRef<PetalCanvasHandle, PetalCanvasProps>(
  function PetalCanvas({ config }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const simRef = useRef<PetalSimulation | null>(null);
    const configRef = useRef<SimulationConfig>(config);

    // Keep latest config accessible inside the rAF loop without re-subscribing
    useEffect(() => {
      configRef.current = config;
    }, [config]);

    useImperativeHandle(ref, () => ({
      triggerGust: () => {
        simRef.current?.triggerGust(1.15);
      },
      reset: () => {
        simRef.current?.reset(configRef.current.density);
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      const initialW = window.innerWidth;
      const initialH = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(initialW * dpr);
      canvas.height = Math.round(initialH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const sim = new PetalSimulation(initialW, initialH, mediaQuery.matches);
      simRef.current = sim;

      // Render immediately so frame 0 is full of crisp floating petals
      sim.render(ctx, configRef.current);

      const handleMotionChange = (e: MediaQueryListEvent) => {
        sim.setReducedMotion(e.matches);
      };
      mediaQuery.addEventListener('change', handleMotionChange);

      const handleResize = () => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(w * nextDpr);
        canvas.height = Math.round(h * nextDpr);
        ctx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
        sim.resize(w, h);
        if (configRef.current.paused) {
          sim.render(ctx, configRef.current);
        }
      };

      const handlePointerMove = (e: PointerEvent) => {
        sim.updatePointer(e.clientX, e.clientY, true);
      };

      const handlePointerLeave = () => {
        sim.updatePointer(0, 0, false);
      };

      const handlePointerDown = (e: PointerEvent) => {
        // Ignore clicks that originate inside UI controls
        if (e.target !== canvas) return;
        sim.triggerClickPuff(e.clientX, e.clientY);
      };

      window.addEventListener('resize', handleResize);
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerleave', handlePointerLeave);
      canvas.addEventListener('pointerdown', handlePointerDown);

      let rafId = 0;
      let lastTime = performance.now();

      const loop = (now: number) => {
        const dt = Math.max(0.001, (now - lastTime) / 1000);
        lastTime = now;

        sim.step(dt, configRef.current);
        sim.render(ctx, configRef.current);
        rafId = window.requestAnimationFrame(loop);
      };

      rafId = window.requestAnimationFrame(loop);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerleave', handlePointerLeave);
        canvas.removeEventListener('pointerdown', handlePointerDown);
        mediaQuery.removeEventListener('change', handleMotionChange);
        simRef.current = null;
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none select-none cursor-default"
        aria-label="Animated falling pink blossom petals drifting across a white background"
      />
    );
  },
);
