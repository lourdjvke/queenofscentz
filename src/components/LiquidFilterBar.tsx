import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowUpDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { PERFUME_CATEGORIES, formatNaira, type ScentCategory } from '../data/perfumes';

export type CatalogSort = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

export interface PricePreset {
  id: string;
  label: string;
  range: [number, number];
}

export const CATALOG_PRICE_MIN = 15000;
export const CATALOG_PRICE_MAX = 40000;

export const PRICE_PRESETS: PricePreset[] = [
  { id: 'all', label: 'Any price', range: [CATALOG_PRICE_MIN, CATALOG_PRICE_MAX] },
  { id: 'under-20k', label: 'Under ₦20k', range: [CATALOG_PRICE_MIN, 20000] },
  { id: '20k-30k', label: '₦20k–₦30k', range: [20000, 30000] },
  { id: '30k-plus', label: '₦30k+', range: [30000, CATALOG_PRICE_MAX] },
];

const SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name A–Z' },
];

const ALL_CATEGORIES: ScentCategory[] = ['All', ...PERFUME_CATEGORIES];

interface LiquidFilterBarProps {
  selectedCategory: ScentCategory;
  onCategoryChange: (cat: ScentCategory) => void;
  priceRange: [number, number];
  onPriceChange: (range: [number, number]) => void;
  sortBy: CatalogSort;
  onSortChange: (sort: CatalogSort) => void;
  resultCount: number;
  totalCount: number;
  onReset: () => void;
  defaultPriceOpen?: boolean;
}

/**
 * Reusable flat SVG gooey metaball segmented pill selector.
 * A solid crimson liquid capsule + pinched trailing droplet flow organically between options.
 */
function LiquidGooTabs<T extends string>({
  items,
  activeValue,
  onChange,
  ariaLabel,
  dense = false,
  tone = 'crimson',
}: {
  items: { value: T; label: string }[];
  activeValue: T | null;
  onChange: (value: T) => void;
  ariaLabel: string;
  dense?: boolean;
  tone?: 'crimson' | 'ink';
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `goo-tabs-${uid}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const trailTimerRef = useRef<number | null>(null);
  const snappedRef = useRef(false);

  const [pill, setPill] = useState({ left: 0, width: 64, ready: false });
  const [trail, setTrail] = useState({ left: 0, width: 64 });
  const [animate, setAnimate] = useState(false);

  const activeIdx =
    activeValue === null ? -1 : items.findIndex((it) => it.value === activeValue);

  const measure = () => {
    if (activeIdx < 0) return;
    const btn = btnRefs.current[activeIdx];
    const parent = containerRef.current;
    if (!btn || !parent) return;
    const pBox = parent.getBoundingClientRect();
    const bBox = btn.getBoundingClientRect();
    const next = {
      left: bBox.left - pBox.left,
      width: bBox.width,
    };

    if (!snappedRef.current) {
      snappedRef.current = true;
      setPill({ ...next, ready: true });
      setTrail(next);
      window.requestAnimationFrame(() => setAnimate(true));
      return;
    }

    setPill({ ...next, ready: true });
    if (trailTimerRef.current !== null) {
      window.clearTimeout(trailTimerRef.current);
    }
    trailTimerRef.current = window.setTimeout(() => {
      setTrail(next);
      trailTimerRef.current = null;
    }, 70);
  };

  useLayoutEffect(() => {
    measure();
    const raf = window.requestAnimationFrame(measure);
    const t1 = window.setTimeout(measure, 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, items.length]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (trailTimerRef.current !== null) {
        window.clearTimeout(trailTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx]);

  const fillClass = tone === 'crimson' ? 'bg-[#9E142C]' : 'bg-[#161616]';
  const showPill = pill.ready && activeIdx >= 0;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="relative overflow-x-auto no-scrollbar max-w-full"
    >
      <svg
        width="0"
        height="0"
        className="absolute pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <filter
            id={filterId}
            x="-20%"
            y="-50%"
            width="140%"
            height="200%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="5.5" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div
        ref={containerRef}
        className={`relative inline-flex items-center rounded-full bg-white border border-[#ECECEC] p-1 min-w-max ${
          dense ? 'gap-0.5' : 'gap-1'
        }`}
      >
        {pill.ready && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible transition-opacity duration-200"
            style={{
              filter: `url(#${filterId})`,
              opacity: showPill ? 1 : 0,
            }}
          >
            {/* Leading liquid capsule (non-elastic viscous flow) */}
            <span
              className={`absolute top-1 bottom-1 rounded-full ${fillClass}`}
              style={{
                left: `${pill.left}px`,
                width: `${pill.width}px`,
                transition: animate
                  ? 'left 340ms cubic-bezier(0.22, 1, 0.36, 1), width 300ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'none',
              }}
            />
            {/* Pinched trailing droplet creating a real viscous neck while switching */}
            <span
              className={`absolute top-[9px] bottom-[9px] rounded-full ${fillClass}`}
              style={{
                left: `${trail.left + 4}px`,
                width: `${Math.max(20, trail.width - 8)}px`,
                transition: animate
                  ? 'left 480ms cubic-bezier(0.18, 0.9, 0.28, 1), width 420ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'none',
              }}
            />
          </div>
        )}

        {items.map((item, idx) => {
          const active = idx === activeIdx;
          const fallbackBg = active && !showPill ? fillClass : '';
          return (
            <button
              key={item.value}
              ref={(el) => {
                btnRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.value)}
              className={`relative z-10 rounded-full whitespace-nowrap shrink-0 font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${
                dense
                  ? 'px-3.5 py-1.5 text-[12px]'
                  : 'px-3.5 sm:px-4 py-1.5 sm:py-2 text-[12.5px] sm:text-[13px]'
              } ${active ? `text-white ${fallbackBg}` : 'text-[#555555] hover:text-[#161616]'}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Tactile dual-thumb price range slider with magnetic spring thumbs that swell and
 * tilt their flat crimson readout pill in proportion to drag velocity.
 */
function LiquidPriceSlider({
  min,
  max,
  value,
  onChange,
}: {
  min: number;
  max: number;
  value: [number, number];
  onChange: (next: [number, number]) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState<'min' | 'max' | null>(null);
  const [tilt, setTilt] = useState(0);
  const lastClientXRef = useRef<number | null>(null);

  const stepSize = 500;
  const minGap = 2500;

  const valueFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return min;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const raw = min + ratio * (max - min);
    return Math.round(raw / stepSize) * stepSize;
  };

  const applyValue = (thumb: 'min' | 'max', nextVal: number) => {
    if (thumb === 'min') {
      onChange([Math.max(min, Math.min(nextVal, value[1] - minGap)), value[1]]);
    } else {
      onChange([value[0], Math.min(max, Math.max(nextVal, value[0] + minGap))]);
    }
  };

  const startDrag = (thumb: 'min' | 'max', e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(thumb);
    lastClientXRef.current = e.clientX;
    applyValue(thumb, valueFromClientX(e.clientX));
  };

  const moveDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragging) return;
    if (lastClientXRef.current !== null) {
      const dx = e.clientX - lastClientXRef.current;
      setTilt(Math.max(-14, Math.min(14, dx * 0.9)));
      lastClientXRef.current = e.clientX;
    }
    applyValue(dragging, valueFromClientX(e.clientX));
  };

  const endDrag = () => {
    setDragging(null);
    setTilt(0);
    lastClientXRef.current = null;
  };

  const pctMin = ((value[0] - min) / (max - min)) * 100;
  const pctMax = ((value[1] - min) / (max - min)) * 100;

  return (
    <div className="w-full pt-7 pb-2 select-none">
      <div
        ref={trackRef}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={(e) => {
          const clicked = valueFromClientX(e.clientX);
          const dMin = Math.abs(clicked - value[0]);
          const dMax = Math.abs(clicked - value[1]);
          applyValue(dMin <= dMax ? 'min' : 'max', clicked);
        }}
        className="relative h-7 flex items-center cursor-pointer touch-none"
      >
        {/* Flat track rail */}
        <div className="w-full h-1.5 rounded-full bg-[#E8E8E8]" />

        {/* Smooth active crimson track bar */}
        <div
          className="absolute h-1.5 rounded-full bg-[#9E142C]"
          style={{
            left: `${pctMin}%`,
            width: `${Math.max(0, pctMax - pctMin)}%`,
            transition: dragging ? 'none' : 'left 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />

        {/* Min thumb */}
        <button
          type="button"
          role="slider"
          aria-label="Minimum price"
          aria-valuemin={min}
          aria-valuemax={value[1] - minGap}
          aria-valuenow={value[0]}
          onPointerDown={(e) => startDrag('min', e)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') applyValue('min', value[0] - stepSize);
            if (e.key === 'ArrowRight') applyValue('min', value[0] + stepSize);
          }}
          style={{
            left: `${pctMin}%`,
            transition: dragging === 'min' ? 'none' : 'left 240ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="absolute -translate-x-1/2 w-6 h-6 rounded-full bg-white border-[2.5px] border-[#9E142C] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] cursor-grab active:cursor-grabbing"
        >
          <span
            className="w-2 h-2 rounded-full bg-[#9E142C]"
            style={{
              transform: dragging === 'min' ? 'scale(1.25)' : 'scale(1)',
              transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 px-2 py-0.5 rounded-full bg-[#9E142C] text-white text-[10px] font-semibold tabular-nums whitespace-nowrap"
            style={{
              opacity: dragging === 'min' ? 1 : 0,
              transform: `translateY(${dragging === 'min' ? '0px' : '6px'}) scale(${dragging === 'min' ? 1.02 : 0.85}) rotate(${dragging === 'min' ? tilt : 0}deg)`,
              transition: dragging === 'min'
                ? 'opacity 120ms ease, transform 90ms ease-out'
                : 'opacity 160ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {formatNaira(value[0])}
          </span>
        </button>

        {/* Max thumb */}
        <button
          type="button"
          role="slider"
          aria-label="Maximum price"
          aria-valuemin={value[0] + minGap}
          aria-valuemax={max}
          aria-valuenow={value[1]}
          onPointerDown={(e) => startDrag('max', e)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') applyValue('max', value[1] - stepSize);
            if (e.key === 'ArrowRight') applyValue('max', value[1] + stepSize);
          }}
          style={{
            left: `${pctMax}%`,
            transition: dragging === 'max' ? 'none' : 'left 240ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="absolute -translate-x-1/2 w-6 h-6 rounded-full bg-white border-[2.5px] border-[#9E142C] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] cursor-grab active:cursor-grabbing"
        >
          <span
            className="w-2 h-2 rounded-full bg-[#9E142C]"
            style={{
              transform: dragging === 'max' ? 'scale(1.25)' : 'scale(1)',
              transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 px-2 py-0.5 rounded-full bg-[#9E142C] text-white text-[10px] font-semibold tabular-nums whitespace-nowrap"
            style={{
              opacity: dragging === 'max' ? 1 : 0,
              transform: `translateY(${dragging === 'max' ? '0px' : '6px'}) scale(${dragging === 'max' ? 1.02 : 0.85}) rotate(${dragging === 'max' ? tilt : 0}deg)`,
              transition: dragging === 'max'
                ? 'opacity 120ms ease, transform 90ms ease-out'
                : 'opacity 160ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {formatNaira(value[1])}
          </span>
        </button>
      </div>

      <div className="flex items-center justify-between text-[11px] font-medium text-[#707070] tabular-nums mt-0.5">
        <span>{formatNaira(min)}</span>
        <span className="text-[#161616] font-semibold">
          {formatNaira(value[0])} – {formatNaira(value[1])}
        </span>
        <span>{formatNaira(max)}</span>
      </div>
    </div>
  );
}

/**
 * Clean luxury online catalog filter bar combining:
 * - Persistent SVG gooey liquid scent-family selector
 * - Smoothly expanding Price Range panel (quick liquid presets + magnetic dual-thumb slider)
 * - Clean Sort control + live result count + Reset button
 */
export function LiquidFilterBar({
  selectedCategory,
  onCategoryChange,
  priceRange,
  onPriceChange,
  sortBy,
  onSortChange,
  resultCount,
  totalCount,
  onReset,
  defaultPriceOpen = false,
}: LiquidFilterBarProps) {
  const [priceOpen, setPriceOpen] = useState(defaultPriceOpen);

  const isPriceFiltered =
    priceRange[0] > CATALOG_PRICE_MIN || priceRange[1] < CATALOG_PRICE_MAX;
  const hasFilters =
    selectedCategory !== 'All' || isPriceFiltered || sortBy !== 'featured';

  const activePreset =
    PRICE_PRESETS.find(
      (p) => p.range[0] === priceRange[0] && p.range[1] === priceRange[1],
    )?.id ?? 'custom';

  const categoryItems = ALL_CATEGORIES.map((c) => ({ value: c, label: c }));

  return (
    <div className="flex flex-col gap-3">
      {/* Primary row: liquid scent family selector + price trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <LiquidGooTabs
          items={categoryItems}
          activeValue={selectedCategory}
          onChange={onCategoryChange}
          ariaLabel="Filter by scent family"
        />

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPriceOpen((v) => !v)}
            aria-expanded={priceOpen}
            className={`spring-press h-10 px-4 rounded-full border inline-flex items-center gap-2 text-[13px] font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${
              priceOpen || isPriceFiltered
                ? 'bg-[#161616] border-[#161616] text-white'
                : 'bg-white border-[#ECECEC] text-[#161616] hover:border-[#9E142C]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={2} />
            <span className="tabular-nums">
              {isPriceFiltered
                ? `${formatNaira(priceRange[0])}–${formatNaira(priceRange[1])}`
                : 'Price & Sort'}
            </span>
          </button>

          {hasFilters && (
            <button
              type="button"
              onClick={onReset}
              aria-label="Reset catalog filters"
              className="spring-press h-10 w-10 rounded-full bg-white border border-[#ECECEC] text-[#666666] hover:text-[#9E142C] hover:border-[#9E142C] inline-flex items-center justify-center shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Smooth liquid accordion panel for Price range presets, dual-thumb slider & sort */}
      <div
        className="grid transition-[grid-template-rows,opacity] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          gridTemplateRows: priceOpen ? '1fr' : '0fr',
          opacity: priceOpen ? 1 : 0,
        }}
      >
        <div className="overflow-hidden">
          <div className="bg-white rounded-[22px] border border-[#ECECEC] px-4 sm:px-5 py-4 flex flex-col gap-4 mt-0.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-col gap-1.5 min-w-0">
                <span className="text-[12px] font-medium text-[#707070]">
                  Price range
                </span>
                <LiquidGooTabs
                  items={PRICE_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
                  activeValue={activePreset === 'custom' ? null : activePreset}
                  onChange={(presetId) => {
                    const found = PRICE_PRESETS.find((p) => p.id === presetId);
                    if (found) onPriceChange([found.range[0], found.range[1]]);
                  }}
                  ariaLabel="Price presets"
                  dense
                  tone="ink"
                />
              </div>

              <div className="flex flex-col gap-1.5 shrink-0">
                <span className="text-[12px] font-medium text-[#707070] inline-flex items-center gap-1.5">
                  <ArrowUpDown className="w-3 h-3" strokeWidth={2} />
                  Sort by
                </span>
                <div className="relative">
                  <select
                    aria-label="Sort fragrances"
                    value={sortBy}
                    onChange={(e) => onSortChange(e.target.value as CatalogSort)}
                    className="h-9 pl-3.5 pr-8 rounded-full bg-[#F8F8F8] border border-[#E5E5E5] text-[12px] font-medium text-[#161616] focus:outline-none focus:border-[#9E142C] cursor-pointer"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <LiquidPriceSlider
              min={CATALOG_PRICE_MIN}
              max={CATALOG_PRICE_MAX}
              value={priceRange}
              onChange={onPriceChange}
            />
          </div>
        </div>
      </div>

      {/* Quiet unboxed result summary (zero pill boxes!) */}
      <div className="flex items-center justify-between text-[12px] text-[#767676] px-0.5">
        <div className="flex items-center gap-2 tabular-nums">
          <span>
            {resultCount === totalCount
              ? `${totalCount} fragrances`
              : `${resultCount} of ${totalCount} fragrances`}
          </span>
          {selectedCategory !== 'All' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#161616] font-medium">{selectedCategory}</span>
            </>
          )}
          {isPriceFiltered && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#161616] font-medium">
                {formatNaira(priceRange[0])}–{formatNaira(priceRange[1])}
              </span>
            </>
          )}
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={onReset}
            className="font-medium text-[#9E142C] hover:underline whitespace-nowrap"
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}
