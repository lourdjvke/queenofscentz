import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { PerfumeProduct } from '../data/perfumes';
import type { SimulationConfig } from '../physics/types';
import {
  PerfumeSceneController,
  type PerfumeDragMode,
  type PerfumeSceneMode,
} from '../three/perfumeScene';

export interface PerfumeOverlayHandle {
  replay: () => void;
  triggerBurst: () => void;
  setBottleScale: (sx: number, sy: number, sz: number) => void;
  zoomBy: (delta: number) => void;
  setZoom: (value: number) => void;
  setDragMode: (mode: PerfumeDragMode) => void;
  resetView: () => void;
}

interface PerfumeOverlayCanvasProps {
  config: SimulationConfig;
  mode?: PerfumeSceneMode;
  product?: PerfumeProduct;
  className?: string;
  onZoomChange?: (zoom: number) => void;
}

export const PerfumeOverlayCanvas = forwardRef<
  PerfumeOverlayHandle,
  PerfumeOverlayCanvasProps
>(function PerfumeOverlayCanvas(
  {
    config,
    mode = 'entrance',
    product,
    className = 'absolute inset-0 z-10',
    onZoomChange,
  },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PerfumeSceneController | null>(null);
  const configRef = useRef<SimulationConfig>(config);
  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    if (product) {
      controllerRef.current?.setProduct(product);
    }
  }, [product]);

  useImperativeHandle(ref, () => ({
    replay: () => {
      controllerRef.current?.replay();
    },
    triggerBurst: () => {
      controllerRef.current?.triggerBagBurst();
    },
    setBottleScale: (sx: number, sy: number, sz: number) => {
      controllerRef.current?.setBottleScale(sx, sy, sz);
    },
    zoomBy: (delta: number) => {
      controllerRef.current?.zoomBy(delta);
    },
    setZoom: (value: number) => {
      controllerRef.current?.setZoom(value);
    },
    setDragMode: (dragMode: PerfumeDragMode) => {
      controllerRef.current?.setDragMode(dragMode);
    },
    resetView: () => {
      controllerRef.current?.resetView();
    },
  }));

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new PerfumeSceneController(mount, configRef, {
      mode,
      product,
      reducedMotion: mediaQuery.matches,
      onZoomChange: (z) => onZoomChangeRef.current?.(z),
    });
    controllerRef.current = controller;

    const handleMotionChange = (e: MediaQueryListEvent) => {
      controller.setReducedMotion(e.matches);
    };
    mediaQuery.addEventListener('change', handleMotionChange);

    return () => {
      mediaQuery.removeEventListener('change', handleMotionChange);
      controller.dispose();
      controllerRef.current = null;
    };
    // Intentionally initialize once per mode mount; product switches update via setProduct
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return (
    <div
      ref={mountRef}
      className={`${className} cursor-grab active:cursor-grabbing`}
      aria-label="Interactive 3D Queen of Scentz perfume bottle. Drag to rotate, scroll or pinch to zoom."
    />
  );
});
