import { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  PerfumeOverlayCanvas,
  type PerfumeOverlayHandle,
} from '../components/PerfumeOverlayCanvas';
import { StoreTopBar } from '../components/StoreChrome';
import { useStore } from '../context/StoreContext';
import { formatNaira, getPerfumeBySlug } from '../data/perfumes';
import { DEFAULT_CONFIG, type SimulationConfig } from '../physics/types';

const ZOOM_MIN = 0.52;
const ZOOM_MAX = 3.2;

/**
 * Exact 100dvh Camera detail view:
 * - Direct-to-glass carved engraving ("Queen of Scentz") + full 360° interactive environment
 * - Minimal + / - zoom controls only
 * - Hidden details card stops intercepting all touch/pointer events (no dead touch zone)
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

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, nextZoom));
    setZoomValue(clamped);
    canvasRef.current?.setZoom(clamped);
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

      {/* Minimal right-edge + / - zoom controls only */}
      <div className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1 rounded-full bg-white/88 border border-[#E0E0E0] p-1">
        <button
          type="button"
          onClick={() => applyZoom(zoomValue - 0.28)}
          aria-label="Zoom in"
          className="spring-press w-9 h-9 rounded-full text-[#161616] inline-flex items-center justify-center hover:bg-[#F2F2F2]"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
        </button>
        <button
          type="button"
          onClick={() => applyZoom(zoomValue + 0.32)}
          aria-label="Zoom out"
          className="spring-press w-9 h-9 rounded-full text-[#161616] inline-flex items-center justify-center hover:bg-[#F2F2F2]"
        >
          <Minus className="w-4 h-4" strokeWidth={2.2} />
        </button>
      </div>

      {/* Bottom floating overlay — container is strictly pointer-events-none so hidden card area passes touches straight through */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center md:justify-start px-4 md:px-8 pb-5 sm:pb-7">
        <div className="pointer-events-none w-full max-w-[420px] md:max-w-[380px] flex flex-col gap-3">
          {/* Floating price/size card — sucks downward & left like viscous liquid and disables hit-testing when hidden */}
          <div
            aria-hidden={detailsHidden}
            className={`rounded-[24px] bg-[#222222]/68 border border-white/15 px-5 pt-4 pb-4 text-white flex flex-col gap-3.5 will-change-transform ${
              detailsHidden ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
            style={{
              transformOrigin: '24% 112%',
              transform: detailsHidden
                ? 'translate3d(-14%, 52%, 0) scale(0.16, 0.06)'
                : 'translate3d(0, 0, 0) scale(1, 1)',
              opacity: detailsHidden ? 0 : 1,
              visibility: detailsHidden ? 'hidden' : 'visible',
              filter: detailsHidden ? 'blur(8px)' : 'blur(0px)',
              transition: detailsHidden
                ? 'transform 400ms cubic-bezier(0.42, 0, 0.72, 0.08), opacity 280ms ease, filter 280ms ease, visibility 0s linear 400ms'
                : 'transform 560ms cubic-bezier(0.22, 1.44, 0.36, 1), opacity 320ms ease, filter 340ms ease, visibility 0s linear 0s',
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
              <span className="text-[13px] text-white/90">Price</span>
              <span className="text-[15.5px] font-semibold tabular-nums">
                {formatNaira(selectedSize.price)}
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
                    'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                  transformOrigin: 'center center',
                }}
              />

              {product.sizes.map((size, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={size.label}
                    type="button"
                    disabled={detailsHidden}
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
          <div className="pointer-events-auto grid grid-cols-2 gap-3">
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
