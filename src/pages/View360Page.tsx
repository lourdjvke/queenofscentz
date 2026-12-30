import { useMemo, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useParams } from 'react-router-dom';
import {
  PerfumeOverlayCanvas,
  type PerfumeOverlayHandle,
} from '../components/PerfumeOverlayCanvas';
import { StoreTopBar } from '../components/StoreChrome';
import { getPerfumeBySlug } from '../data/perfumes';
import { DEFAULT_CONFIG, type SimulationConfig } from '../physics/types';

/**
 * 100dvh 360 View screen:
 * pure #FFFFFF studio canvas, live 3D engraved rotating bottle with zoom/pinch/wheel,
 * and crisp flat 360° arc indicator beneath.
 */
export function View360Page() {
  const { slug } = useParams<{ slug?: string }>();
  const product = useMemo(() => getPerfumeBySlug(slug), [slug]);
  const canvasRef = useRef<PerfumeOverlayHandle | null>(null);
  const [zoom, setZoom] = useState(1.0);

  const config = useMemo<SimulationConfig>(
    () => ({ ...DEFAULT_CONFIG, paused: false }),
    [],
  );

  return (
    <div className="relative w-full h-[100dvh] max-h-[100dvh] bg-white text-[#161616] overflow-hidden flex flex-col">
      <StoreTopBar title="360 View" backTo={`/gallery/${product.slug}`} />

      <div className="relative flex-1 min-h-0 w-full">
        <PerfumeOverlayCanvas
          ref={canvasRef}
          config={config}
          mode="view-360"
          product={product}
          onZoomChange={setZoom}
          className="absolute inset-0"
        />

        {/* Minimal flat zoom controls for inspecting carved engraving up close */}
        <div className="fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1.5 rounded-full bg-white border border-[#E6E6E6] p-1">
          <button
            type="button"
            onClick={() => {
              const next = Math.max(0.52, zoom - 0.25);
              setZoom(next);
              canvasRef.current?.setZoom(next);
            }}
            aria-label="Zoom in"
            className="spring-press w-8 h-8 rounded-full text-[#161616] inline-flex items-center justify-center hover:bg-[#F5F5F5]"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = Math.min(3.2, zoom + 0.28);
              setZoom(next);
              canvasRef.current?.setZoom(next);
            }}
            aria-label="Zoom out"
            className="spring-press w-8 h-8 rounded-full text-[#161616] inline-flex items-center justify-center hover:bg-[#F5F5F5]"
          >
            <Minus className="w-3.5 h-3.5" strokeWidth={2.2} />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1.0);
              canvasRef.current?.resetView();
            }}
            aria-label="Reset view"
            className="spring-press w-8 h-8 rounded-full text-[#666666] inline-flex items-center justify-center hover:bg-[#F5F5F5] hover:text-[#161616]"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>

        {/* Minimal flat 360° curved arrow badge */}
        <div className="pointer-events-none fixed bottom-8 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 text-[#161616]">
          <span className="text-[15px] font-bold tracking-tight tabular-nums">
            360°
          </span>
          <svg
            width="86"
            height="22"
            viewBox="0 0 86 22"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M6 6C20 18 66 18 80 6"
              stroke="#161616"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M72 4L81 5.5L78 14"
              stroke="#161616"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
