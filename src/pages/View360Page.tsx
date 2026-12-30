import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { PerfumeOverlayCanvas } from '../components/PerfumeOverlayCanvas';
import { StoreTopBar } from '../components/StoreChrome';
import { getPerfumeBySlug } from '../data/perfumes';
import { DEFAULT_CONFIG, type SimulationConfig } from '../physics/types';

/**
 * 360 View screen matching the reference screenshot verbatim:
 * pure #FFFFFF studio canvas, interactive live 3D rotating bottle,
 * and crisp flat 360° arc indicator beneath.
 */
export function View360Page() {
  const { slug } = useParams<{ slug?: string }>();
  const product = useMemo(() => getPerfumeBySlug(slug), [slug]);

  const config = useMemo<SimulationConfig>(
    () => ({ ...DEFAULT_CONFIG, paused: false }),
    [],
  );

  return (
    <div className="relative w-screen h-screen bg-white text-[#161616] overflow-hidden flex flex-col">
      <StoreTopBar title="360 View" backTo={`/gallery/${product.slug}`} />

      <div className="relative flex-1 w-full">
        <PerfumeOverlayCanvas
          config={config}
          mode="view-360"
          product={product}
          className="absolute inset-0"
        />

        {/* Minimal flat 360° curved arrow badge matching reference screenshot */}
        <div className="pointer-events-none fixed bottom-10 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 text-[#161616]">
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
