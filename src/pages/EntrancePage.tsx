import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PerfumeOverlayCanvas } from '../components/PerfumeOverlayCanvas';
import { PetalCanvas } from '../components/PetalCanvas';
import { getPerfumeBySlug } from '../data/perfumes';
import { DEFAULT_CONFIG, type SimulationConfig } from '../physics/types';

export function EntrancePage() {
  const flagship = useMemo(() => getPerfumeBySlug('yours-truly'), []);

  const entranceConfig = useMemo<SimulationConfig>(
    () => ({
      ...DEFAULT_CONFIG,
      breeze: 1.0,
      density: 1.05,
      scale: 0.94,
      settleAtBottom: true,
      paused: false,
    }),
    [],
  );

  // Subtle smaller red rose petals drifting quietly far behind the 3D bottle
  const backConfig = useMemo<SimulationConfig>(
    () => ({
      ...entranceConfig,
      density: 0.62,
      scale: 0.74,
      settleAtBottom: false,
    }),
    [entranceConfig],
  );

  return (
    <main className="relative w-full h-[100dvh] max-h-[100dvh] bg-white overflow-hidden">
      {/* Subtle small red rose petals falling softly behind the bottle */}
      <div className="absolute inset-0 z-0 opacity-80">
        <PetalCanvas config={backConfig} />
      </div>

      {/* Hero 3D bold ruby-lacquered GLB bottle (branding strictly ON the bottle) + spontaneous wind & colliding red petals */}
      <PerfumeOverlayCanvas
        config={entranceConfig}
        mode="entrance"
        product={flagship}
      />

      {/* Single floating flat pill CTA: "Enter Store" — zero shadow, zero gradient, zero extra text */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-20">
        <Link
          to="/store"
          className="spring-press group inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full bg-[#9E142C] text-white text-[14px] font-medium tracking-wide hover:bg-[#831024] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] focus-visible:ring-offset-2"
        >
          Enter Store
          <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </main>
  );
}
