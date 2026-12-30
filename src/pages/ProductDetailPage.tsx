import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Globe, Hand, Minus, Plus, RotateCcw } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  PerfumeOverlayCanvas,
  type PerfumeOverlayHandle,
} from '../components/PerfumeOverlayCanvas';
import { StoreTopBar } from '../components/StoreChrome';
import { useStore } from '../context/StoreContext';
import { getPerfumeBySlug } from '../data/perfumes';
import { DEFAULT_CONFIG, type SimulationConfig } from '../physics/types';
import type { PerfumeDragMode } from '../three/perfumeScene';

const ZOOM_MIN = 0.52;
const ZOOM_MAX = 3.2;

/**
 * Tactile vertical precision zoom slider (TOP = close-up engraving macro, BOTTOM = wide diorama)
 * with zero dead zones across touch, pen, mouse, and wheel/pinch sync.
 */
function VerticalZoomSlider({
  zoom,
  onChange,
}: {
  zoom: number;
  onChange: (nextZoom: number) => void;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  // Convert zoomFactor [0.52..3.2] to fill ratio [1..0] (top = zoomed IN, bottom = zoomed OUT)
  const ratioFromZoom = (z: number) =>
    Math.max(0, Math.min(1, 1 - (z - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN)));

  const zoomFromClientY = (clientY: number) => {
    const rail = railRef.current;
    if (!rail) return zoom;
    const rect = rail.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    return ZOOM_MIN + t * (ZOOM_MAX - ZOOM_MIN);
  };

  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    onChange(zoomFromClientY(e.clientY));
  };

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    onChange(zoomFromClientY(e.clientY));
  };

  const handleUp = () => {
    setDragging(false);
  };

  const fillRatio = ratioFromZoom(zoom);

  return (
    <div className="flex flex-col items-center gap-2 rounded-full bg-white/88 border border-[#E0E0E0] p-1.5">
      <button
        type="button"
        onClick={() => onChange(Math.max(ZOOM_MIN, zoom - 0.28))}
        aria-label="Zoom in"
        className="spring-press w-8 h-8 rounded-full text-[#161616] inline-flex items-center justify-center hover:bg-[#F2F2F2]"
      >
        <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
      </button>

      <div
        ref={railRef}
        role="slider"
        aria-label="Camera zoom"
        aria-orientation="vertical"
        aria-valuemin={ZOOM_MIN}
        aria-valuemax={ZOOM_MAX}
        aria-valuenow={Number(zoom.toFixed(2))}
        tabIndex={0}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') onChange(Math.max(ZOOM_MIN, zoom - 0.16));
          if (e.key === 'ArrowDown') onChange(Math.min(ZOOM_MAX, zoom + 0.16));
        }}
        className="relative w-7 h-20 sm:h-32 md:h-36 flex items-center justify-center cursor-pointer touch-none focus-visible:outline-none"
      >
        <div className="relative w-1.5 h-full rounded-full bg-[#E2E2E2] overflow-hidden">
          <div
            className="absolute bottom-0 inset-x-0 rounded-full bg-[#9E142C]"
            style={{
              height: `${(fillRatio * 100).toFixed(1)}%`,
              transition: dragging ? 'none' : 'height 160ms ease-out',
            }}
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 border-[#9E142C]"
          style={{
            bottom: `${(fillRatio * 100).toFixed(1)}%`,
            transform: `translate(-50%, 50%) scale(${dragging ? 1.28 : 1})`,
            transition: dragging
              ? 'transform 120ms ease'
              : 'bottom 160ms ease-out, transform 200ms cubic-bezier(0.22, 1.4, 0.36, 1)',
          }}
        />
      </div>

      <button
        type="button"
        onClick={() => onChange(Math.min(ZOOM_MAX, zoom + 0.32))}
        aria-label="Zoom out"
        className="spring-press w-8 h-8 rounded-full text-[#161616] inline-flex items-center justify-center hover:bg-[#F2F2F2]"
      >
        <Minus className="w-3.5 h-3.5" strokeWidth={2.2} />
      </button>
    </div>
  );
}

/**
 * Exact 100dvh Camera detail view:
 * - Direct-to-glass carved engraving ("Queen of Scentz") + full 360° interactive environment
 * - Zero dead zones: tactile vertical Zoom Slider + explicit Orbit / Bottle drag switch + Reset
 * - Responsive tablet & desktop layout (keeps mobile centered bottom card intact)
 */
export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const product = useMemo(() => getPerfumeBySlug(slug), [slug]);
  const [selectedIdx, setSelectedIdx] = useState<number>(1);
  const [stretch, setStretch] = useState<number>(1);
  const [detailsHidden, setDetailsHidden] = useState<boolean>(false);
  const [zoomValue, setZoomValue] = useState<number>(1.0);
  const [dragMode, setDragMode] = useState<PerfumeDragMode>('auto');
  const stretchTimerRef = useRef<number | null>(null);
  const canvasRef = useRef<PerfumeOverlayHandle | null>(null);
  const { addToCart } = useStore();

  const selectedSize = product.sizes[selectedIdx] ?? product.sizes[0];

  const sceneConfig = useMemo<SimulationConfig>(
    () => ({
      ...DEFAULT_CONFIG,
      paused: false,
    }),
    [],
  );

  // Sync 3D bottle physical scale (width/height puff) & gentle camera framing per size
  useEffect(() => {
    canvasRef.current?.setBottleScale(
      selectedSize.scaleX,
      selectedSize.scaleY,
      selectedSize.scaleZ,
    );
    const sizeZoom =
      selectedSize.label === 'XXL'
        ? 1.14
        : selectedSize.label === 'XL'
          ? 1.07
          : selectedSize.label === 'S'
            ? 0.94
            : 1.0;
    setZoomValue(sizeZoom);
    canvasRef.current?.setZoom(sizeZoom);
  }, [selectedSize, product.slug]);

  useEffect(() => {
    canvasRef.current?.setDragMode(dragMode);
  }, [dragMode]);

  useEffect(() => {
    return () => {
      if (stretchTimerRef.current) window.clearTimeout(stretchTimerRef.current);
    };
  }, []);

  const handleSelectSize = (nextIdx: number) => {
    if (nextIdx === selectedIdx) return;
    const distance = Math.abs(nextIdx - selectedIdx);
    setSelectedIdx(nextIdx);
    setStretch(1 + Math.min(0.42, distance * 0.16));
    if (stretchTimerRef.current) window.clearTimeout(stretchTimerRef.current);
    stretchTimerRef.current = window.setTimeout(() => {
      setStretch(1);
    }, 180);
  };

  const handleZoomSlider = (nextZoom: number) => {
    setZoomValue(nextZoom);
    canvasRef.current?.setZoom(nextZoom);
  };

  const handleReset = () => {
    setZoomValue(1.0);
    setDragMode('auto');
    canvasRef.current?.resetView();
  };

  const handleBuy = () => {
    addToCart(product, selectedSize.label);
    navigate('/bag');
  };

  const count = product.sizes.length;
  const gapPx = 8;

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="relative w-full h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col transition-colors duration-500"
      style={{ backgroundColor: product.environment.bgColor }}
    >
      {/* Minimal top header */}
      <StoreTopBar title="Camera" backTo="/store" variant="overlay" />

      {/* Full-viewport interactive 3D bottle + orbitable 3D environment + rock clank physics */}
      <PerfumeOverlayCanvas
        ref={canvasRef}
        config={sceneConfig}
        mode="camera-rock"
        product={product}
        onZoomChange={setZoomValue}
        className="absolute inset-0 z-10"
      />

      {/* Right-edge precision Zoom Slider + Orbit/Bottle drag switch + Reset (zero dead zones!) */}
      <div className="fixed right-3 sm:right-6 top-[13%] md:top-1/2 md:-translate-y-1/2 z-20 flex flex-col items-center gap-2">
        <VerticalZoomSlider zoom={zoomValue} onChange={handleZoomSlider} />

        <div className="flex flex-col items-center gap-1 rounded-full bg-white/88 border border-[#E0E0E0] p-1">
          <button
            type="button"
            onClick={() =>
              setDragMode((prev) =>
                prev === 'environment' ? 'auto' : 'environment',
              )
            }
            aria-label="Orbit full environment"
            aria-pressed={dragMode === 'environment'}
            title="Orbit environment"
            className={`spring-press w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors ${
              dragMode === 'environment'
                ? 'bg-[#9E142C] text-white'
                : 'text-[#161616] hover:bg-[#F2F2F2]'
            }`}
          >
            <Globe className="w-4 h-4" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() =>
              setDragMode((prev) => (prev === 'bottle' ? 'auto' : 'bottle'))
            }
            aria-label="Spin and tilt bottle"
            aria-pressed={dragMode === 'bottle'}
            title="Spin bottle"
            className={`spring-press w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors ${
              dragMode === 'bottle'
                ? 'bg-[#9E142C] text-white'
                : 'text-[#161616] hover:bg-[#F2F2F2]'
            }`}
          >
            <Hand className="w-4 h-4" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset camera view"
            title="Reset view"
            className="spring-press w-8 h-8 rounded-full text-[#555555] inline-flex items-center justify-center hover:bg-[#F2F2F2] hover:text-[#161616]"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Bottom floating overlay — centered on mobile (unchanged), anchored lower-left on tablet/desktop */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center md:justify-start px-4 md:px-8 pb-5 sm:pb-7">
        <div className="pointer-events-auto w-full max-w-[420px] md:max-w-[380px] flex flex-col gap-3">
          {/* Floating price/size card — sucks downward & left like viscous liquid when hidden */}
          <div
            aria-hidden={detailsHidden}
            className="rounded-[24px] bg-[#222222]/68 border border-white/15 px-5 pt-4 pb-4 text-white flex flex-col gap-3.5 will-change-transform"
            style={{
              transformOrigin: '24% 112%',
              transform: detailsHidden
                ? 'translate3d(-14%, 52%, 0) scale(0.16, 0.06)'
                : 'translate3d(0, 0, 0) scale(1, 1)',
              opacity: detailsHidden ? 0 : 1,
              filter: detailsHidden ? 'blur(8px)' : 'blur(0px)',
              pointerEvents: detailsHidden ? 'none' : 'auto',
              transition: detailsHidden
                ? 'transform 400ms cubic-bezier(0.42, 0, 0.72, 0.08), opacity 280ms ease, filter 280ms ease'
                : 'transform 560ms cubic-bezier(0.22, 1.44, 0.36, 1), opacity 320ms ease, filter 340ms ease',
            }}
          >
            <div className="text-center">
              <h2 className="text-[19px] font-medium tracking-tight leading-tight">
                {product.name}
              </h2>
              <p className="text-[12px] text-white/75 mt-0.5">
                {product.subtitle}
              </p>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[14px] text-white/90">Price</span>
              <span className="text-[18px] font-semibold tabular-nums">
                ${selectedSize.price}
              </span>
            </div>

            {/* Liquid-sliding size selector (S / M / L / XL / XXL) */}
            <div className="relative grid grid-cols-5 p-1 rounded-full bg-[#191919]/55 border border-white/20">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-[#9E142C]"
                style={{
                  width: `calc((100% - ${gapPx}px) / ${count})`,
                  transform: `translateX(${selectedIdx * 100}%) scaleX(${stretch})`,
                  transition:
                    'transform 420ms cubic-bezier(0.22, 1.48, 0.36, 1)',
                  transformOrigin: 'center center',
                }}
              />

              {product.sizes.map((size, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={size.label}
                    type="button"
                    onClick={() => handleSelectSize(idx)}
                    className={`relative z-10 h-8 rounded-full text-[12px] font-medium tabular-nums transition-colors duration-200 ${
                      active ? 'text-white' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {size.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exact 2 bottom pill buttons: Hide/Show Details + Buy */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDetailsHidden((prev) => !prev)}
              className="spring-press h-12 rounded-full bg-white/76 border border-white/85 text-[#1A1A1A] text-[14px] font-medium inline-flex items-center justify-center hover:bg-white/95"
            >
              {detailsHidden ? 'Show Details' : 'Hide Details'}
            </button>
            <button
              type="button"
              onClick={handleBuy}
              className="spring-press h-12 rounded-full bg-[#9E142C] text-white text-[14px] font-medium inline-flex items-center justify-center hover:bg-[#831024]"
            >
              Buy
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
