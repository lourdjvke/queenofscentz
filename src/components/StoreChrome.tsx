import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Camera,
  ChevronLeft,
  Heart,
  Home,
  Search,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

interface StoreTopBarProps {
  title?: string;
  backTo?: string;
  variant?: 'light' | 'overlay';
  rightAction?: React.ReactNode;
}

export function StoreTopBar({
  title,
  backTo,
  variant = 'light',
  rightAction,
}: StoreTopBarProps) {
  const navigate = useNavigate();
  const { cartCount, bagPulseAt } = useStore();

  const handleBack = () => {
    if (backTo) {
      navigate(backTo);
    } else {
      navigate(-1);
    }
  };

  const circleClass =
    variant === 'overlay'
      ? 'bg-white text-[#161616] hover:bg-[#F5F5F5]'
      : 'bg-white text-[#161616] border border-[#ECECEC] hover:bg-[#F7F7F7]';

  return (
    <header className="w-full max-w-[1160px] mx-auto px-3 sm:px-5 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 relative z-20">
      <div className="flex items-center min-w-[40px]">
        {backTo !== undefined ? (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className={`spring-press w-9 h-9 sm:w-10 sm:h-10 rounded-full inline-flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${circleClass}`}
          >
            <ChevronLeft className="w-[18px] h-[18px]" strokeWidth={2} />
          </button>
        ) : (
          <Link
            to="/"
            className="lg:hidden whitespace-nowrap shrink-0 font-[family-name:var(--font-display)] text-[24px] font-semibold tracking-tight text-[#161616]"
          >
            Scentz
          </Link>
        )}
      </div>

      <div className="flex items-center justify-center flex-1 min-w-0">
        {title && (
          <h1
            className={`text-[17px] sm:text-[18px] font-semibold tracking-tight truncate ${
              variant === 'overlay' ? 'text-white' : 'text-[#161616]'
            }`}
          >
            {title}
          </h1>
        )}
      </div>

      <div className="flex items-center justify-end min-w-[40px]">
        {rightAction ?? (
          <Link
            to="/bag"
            data-bag-target="true"
            aria-label={`Shopping bag, ${cartCount} items`}
            className={`spring-press lg:hidden relative w-9 h-9 sm:w-10 sm:h-10 rounded-full inline-flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${circleClass}`}
          >
            <span
              key={bagPulseAt}
              className={`inline-flex items-center justify-center ${bagPulseAt ? 'bag-badge-pop' : ''}`}
            >
              <ShoppingBag className="w-[17px] h-[17px]" strokeWidth={1.9} />
            </span>
            {cartCount > 0 && (
              <span
                key={`count-${bagPulseAt}`}
                className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#9E142C] text-white text-[10px] font-semibold tabular-nums inline-flex items-center justify-center ${bagPulseAt ? 'bag-badge-pop' : ''}`}
              >
                {cartCount}
              </span>
            )}
          </Link>
        )}
      </div>
    </header>
  );
}

const DOCK_ITEMS = [
  { to: '/store', label: 'Home', icon: Home },
  { to: '/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/bag', label: 'Bag', icon: ShoppingBag },
] as const;

const LIQUID_LEAD_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const LIQUID_TRAIL_EASE = 'cubic-bezier(0.18, 0.9, 0.28, 1)';

/**
 * Mobile & tablet floating bottom liquid dock (`lg:hidden`):
 * - Supports quick tap OR long-press / horizontal drag scrubbing across tabs.
 * - While scrubbing, a viscous SVG gooey crimson pill tracks your finger smoothly in real time
 *   with a trailing droplet neck (zero elastic overshoot or harsh snapping).
 * - Guarantees zero blank / white-on-white initial load flash by applying the solid crimson fill
 *   directly onto the active tab until DOM geometry is measured synchronously in useLayoutEffect.
 */
export function FloatingStoreDock() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { cartCount, bagPulseAt } = useStore();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const routeIdx = Math.max(
    0,
    DOCK_ITEMS.findIndex((it) => it.to === pathname),
  );

  const visible = DOCK_ITEMS.some((it) => it.to === pathname);

  const [scrubIdx, setScrubIdx] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const displayIdx = scrubIdx ?? routeIdx;

  // Measured geometry for each item + active/trailing pill rects
  const rectsRef = useRef<Array<{ left: number; width: number }>>([]);
  const [pillRect, setPillRect] = useState({ left: 0, width: 92, ready: false });
  const [trailRect, setTrailRect] = useState({ left: 0, width: 92 });
  const [animateLiquid, setAnimateLiquid] = useState(false);

  // Drag / long-press tracking refs
  const pointerDownRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const holdTimerRef = useRef<number | null>(null);
  const scrubActiveRef = useRef(false);
  const suppressClickRef = useRef(false);
  const scrubIdxRef = useRef<number | null>(null);
  const targetLeftRef = useRef(0);
  const targetWidthRef = useRef(92);
  const leadLeftRef = useRef(0);
  const leadWidthRef = useRef(92);
  const trailLeftRef = useRef(0);
  const trailWidthRef = useRef(92);
  const rafRef = useRef<number | null>(null);
  const trailTimerRef = useRef<number | null>(null);
  const hasSnappedRef = useRef(false);

  const measureAll = () => {
    const parent = containerRef.current;
    if (!parent) return;
    const pBox = parent.getBoundingClientRect();
    if (pBox.width === 0) return;

    const nextRects = itemRefs.current.map((el) => {
      if (!el) return { left: 0, width: 48 };
      const b = el.getBoundingClientRect();
      return { left: b.left - pBox.left, width: b.width };
    });
    rectsRef.current = nextRects;

    const active = nextRects[displayIdx];
    if (!active || active.width === 0) return;

    if (!hasSnappedRef.current) {
      hasSnappedRef.current = true;
      leadLeftRef.current = active.left;
      leadWidthRef.current = active.width;
      trailLeftRef.current = active.left;
      trailWidthRef.current = active.width;
      setPillRect({ ...active, ready: true });
      setTrailRect(active);
      window.requestAnimationFrame(() => setAnimateLiquid(true));
      return;
    }

    if (!scrubActiveRef.current) {
      leadLeftRef.current = active.left;
      leadWidthRef.current = active.width;
      setPillRect({ ...active, ready: true });
      if (trailTimerRef.current !== null) {
        window.clearTimeout(trailTimerRef.current);
      }
      trailTimerRef.current = window.setTimeout(() => {
        trailLeftRef.current = active.left;
        trailWidthRef.current = active.width;
        setTrailRect(active);
        trailTimerRef.current = null;
      }, 65);
    }
  };

  useLayoutEffect(() => {
    if (!visible) return;
    measureAll();
    const raf = window.requestAnimationFrame(measureAll);
    const t1 = window.setTimeout(measureAll, 140);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayIdx, pathname, visible]);

  useEffect(() => {
    const onResize = () => measureAll();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (trailTimerRef.current !== null) window.clearTimeout(trailTimerRef.current);
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayIdx]);

  useEffect(() => {
    if (!visible) {
      hasSnappedRef.current = false;
      setAnimateLiquid(false);
      setPillRect((prev) => ({ ...prev, ready: false }));
      setScrubIdx(null);
      setIsScrubbing(false);
      scrubActiveRef.current = false;
    }
  }, [visible]);

  const stopScrubLoop = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const runScrubLoop = () => {
    const leadK = 0.28;
    const trailK = 0.13;
    leadLeftRef.current += (targetLeftRef.current - leadLeftRef.current) * leadK;
    leadWidthRef.current += (targetWidthRef.current - leadWidthRef.current) * leadK;
    trailLeftRef.current += (targetLeftRef.current - trailLeftRef.current) * trailK;
    trailWidthRef.current += (targetWidthRef.current - trailWidthRef.current) * trailK;

    setPillRect({
      left: leadLeftRef.current,
      width: leadWidthRef.current,
      ready: true,
    });
    setTrailRect({
      left: trailLeftRef.current,
      width: trailWidthRef.current,
    });

    if (scrubActiveRef.current) {
      rafRef.current = window.requestAnimationFrame(runScrubLoop);
    } else {
      rafRef.current = null;
    }
  };

  const updateScrubFromClientX = (clientX: number) => {
    const parent = containerRef.current;
    if (!parent) return;
    const pBox = parent.getBoundingClientRect();
    const localX = Math.max(0, Math.min(pBox.width, clientX - pBox.left));

    // Find closest tab center so seeking feels continuous and forgiving
    let bestIdx = 0;
    let bestDist = Infinity;
    itemRefs.current.forEach((el, idx) => {
      if (!el) return;
      const b = el.getBoundingClientRect();
      const center = b.left - pBox.left + b.width * 0.5;
      const d = Math.abs(localX - center);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });

    const hoveredRect = rectsRef.current[bestIdx];
    const pillW = Math.max(66, hoveredRect?.width ?? 88);
    // Keep the viscous pill centered on the user's finger clamped cleanly inside the dock track
    const clampedLeft = Math.max(0, Math.min(pBox.width - pillW, localX - pillW * 0.5));
    targetLeftRef.current = clampedLeft;
    targetWidthRef.current = pillW;

    if (bestIdx !== scrubIdxRef.current) {
      scrubIdxRef.current = bestIdx;
      setScrubIdx(bestIdx);
    }
  };

  const beginScrub = (clientX: number, targetEl: HTMLElement) => {
    if (scrubActiveRef.current) return;
    scrubActiveRef.current = true;
    suppressClickRef.current = true;
    setIsScrubbing(true);
    setAnimateLiquid(false);
    if (trailTimerRef.current !== null) {
      window.clearTimeout(trailTimerRef.current);
      trailTimerRef.current = null;
    }
    if (pointerIdRef.current !== null) {
      try {
        targetEl.setPointerCapture(pointerIdRef.current);
      } catch {
        // ignore if already captured or released
      }
    }
    measureAll();
    updateScrubFromClientX(clientX);
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(runScrubLoop);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerDownRef.current = true;
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    suppressClickRef.current = false;

    const currentTarget = e.currentTarget;
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    // Long-press (170ms) smoothly enters liquid scrubbing mode even before sliding
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      if (pointerDownRef.current) {
        beginScrub(startXRef.current, currentTarget);
      }
    }, 170);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointerDownRef.current) return;
    const dx = Math.abs(e.clientX - startXRef.current);
    if (!scrubActiveRef.current && dx > 7) {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      beginScrub(e.clientX, e.currentTarget);
      return;
    }
    if (scrubActiveRef.current) {
      e.preventDefault();
      updateScrubFromClientX(e.clientX);
    }
  };

  const finishPointer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    pointerDownRef.current = false;
    pointerIdRef.current = null;

    if (!scrubActiveRef.current) return;
    scrubActiveRef.current = false;
    stopScrubLoop();
    setIsScrubbing(false);
    setAnimateLiquid(true);

    const chosen = scrubIdxRef.current;
    scrubIdxRef.current = null;
    setScrubIdx(null);

    if (chosen !== null && DOCK_ITEMS[chosen]) {
      const targetRoute = DOCK_ITEMS[chosen].to;
      if (targetRoute !== pathname) {
        navigate(targetRoute);
      } else {
        window.requestAnimationFrame(measureAll);
      }
    } else {
      window.requestAnimationFrame(measureAll);
    }
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 80);
  };

  if (!visible) return null;

  return (
    <nav
      aria-label="Store navigation dock"
      onContextMenu={(e) => e.preventDefault()}
      className="lg:hidden fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-full bg-white border border-[#E6E6E6] p-1.5 sm:p-2 touch-none select-none"
    >
      {/* Inline SVG gooey metaball filter strictly on the liquid pill background layer */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter
            id="dock-liquid-goo"
            x="-20%"
            y="-50%"
            width="140%"
            height="200%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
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
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        className="relative flex items-center gap-1 touch-none select-none"
      >
        {/* Flowing non-elastic viscous liquid metaball layer behind icons/text */}
        {pillRect.ready && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible"
            style={{ filter: 'url(#dock-liquid-goo)' }}
          >
            <span
              className="absolute top-0 bottom-0 rounded-full bg-[#9E142C]"
              style={{
                left: `${pillRect.left}px`,
                width: `${pillRect.width}px`,
                transform: isScrubbing ? 'scaleY(1.04)' : 'scaleY(1)',
                transition: animateLiquid
                  ? `left 380ms ${LIQUID_LEAD_EASE}, width 340ms ${LIQUID_LEAD_EASE}, transform 220ms ${LIQUID_LEAD_EASE}`
                  : 'transform 180ms ease',
              }}
            />
            <span
              className="absolute top-[5px] bottom-[5px] rounded-full bg-[#9E142C]"
              style={{
                left: `${trailRect.left + 4}px`,
                width: `${Math.max(26, trailRect.width - 8)}px`,
                transition: animateLiquid
                  ? `left 520ms ${LIQUID_TRAIL_EASE}, width 460ms ${LIQUID_TRAIL_EASE}`
                  : 'none',
              }}
            />
          </div>
        )}

        {DOCK_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const active = idx === displayIdx;
          const showFallbackBg = active && !pillRect.ready;
          return (
            <Link
              key={item.to}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              to={item.to}
              draggable={false}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                }
              }}
              aria-label={item.label}
              aria-current={idx === routeIdx ? 'page' : undefined}
              className={`relative z-10 h-11 sm:h-12 rounded-full inline-flex items-center justify-center shrink-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] select-none ${
                active
                  ? `px-4 sm:px-5 text-white ${showFallbackBg ? 'bg-[#9E142C]' : ''}`
                  : 'w-11 sm:w-12 text-[#666666] hover:text-[#161616]'
              }`}
            >
              <span
                key={item.to === '/bag' ? bagPulseAt : undefined}
                className={`inline-flex items-center justify-center ${
                  item.to === '/bag' && bagPulseAt ? 'bag-badge-pop' : ''
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] sm:w-[19px] sm:h-[19px] shrink-0 ${
                    active && item.icon === Heart ? 'fill-white' : ''
                  }`}
                  strokeWidth={1.95}
                />
              </span>
              <span
                className="dock-label text-[12.5px] sm:text-[13px] font-semibold"
                style={{
                  maxWidth: active ? '88px' : '0px',
                  opacity: active ? 1 : 0,
                  marginLeft: active ? '7px' : '0px',
                }}
              >
                {item.label}
              </span>
              {!active && item.to === '/bag' && cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#9E142C] text-white text-[9px] font-semibold tabular-nums inline-flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Responsive fixed desktop left side navigation (`hidden lg:flex`):
 * Clean flat vertical rail with smooth non-elastic liquid indicator flowing between tabs,
 * zero blank initial load flash, and live shopping bag droplet target.
 */
export function DesktopSideNav() {
  const { pathname } = useLocation();
  const { cartCount, bagPulseAt } = useStore();
  const listRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const hasSnappedRef = useRef(false);
  const trailTimerRef = useRef<number | null>(null);

  const visible = DOCK_ITEMS.some((it) => it.to === pathname);
  const activeIdx = Math.max(
    0,
    DOCK_ITEMS.findIndex((it) => it.to === pathname),
  );

  const [pill, setPill] = useState({ top: 0, height: 46, ready: false });
  const [trail, setTrail] = useState({ top: 0, height: 46 });
  const [animate, setAnimate] = useState(false);

  const measure = () => {
    const parent = listRef.current;
    const el = itemRefs.current[activeIdx];
    if (!parent || !el) return;
    const pBox = parent.getBoundingClientRect();
    const eBox = el.getBoundingClientRect();
    if (eBox.height === 0) return;

    const next = { top: eBox.top - pBox.top, height: eBox.height };
    if (!hasSnappedRef.current) {
      hasSnappedRef.current = true;
      setPill({ ...next, ready: true });
      setTrail(next);
      window.requestAnimationFrame(() => setAnimate(true));
      return;
    }

    setPill({ ...next, ready: true });
    if (trailTimerRef.current !== null) window.clearTimeout(trailTimerRef.current);
    trailTimerRef.current = window.setTimeout(() => {
      setTrail(next);
      trailTimerRef.current = null;
    }, 65);
  };

  useLayoutEffect(() => {
    if (!visible) return;
    measure();
    const raf = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, visible]);

  useEffect(() => {
    if (!visible) {
      hasSnappedRef.current = false;
      setAnimate(false);
      setPill((p) => ({ ...p, ready: false }));
    }
    return () => {
      if (trailTimerRef.current !== null) window.clearTimeout(trailTimerRef.current);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <aside
      aria-label="Primary navigation"
      className="hidden lg:flex fixed inset-y-0 left-0 w-[224px] bg-white border-r border-[#EBEBEB] z-40 flex-col justify-between px-4 py-6"
    >
      <div className="flex flex-col gap-8">
        <Link
          to="/"
          className="px-3 font-[family-name:var(--font-display)] text-[28px] font-semibold tracking-tight text-[#161616] whitespace-nowrap"
        >
          Scentz
        </Link>

        <div ref={listRef} className="relative flex flex-col gap-1.5">
          {pill.ready && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <span
                className="absolute inset-x-0 rounded-full bg-[#9E142C]"
                style={{
                  top: `${pill.top}px`,
                  height: `${pill.height}px`,
                  transition: animate
                    ? `top 360ms ${LIQUID_LEAD_EASE}, height 320ms ${LIQUID_LEAD_EASE}`
                    : 'none',
                }}
              />
              <span
                className="absolute left-2 right-2 rounded-full bg-[#9E142C]/35"
                style={{
                  top: `${trail.top + 3}px`,
                  height: `${Math.max(20, trail.height - 6)}px`,
                  transition: animate
                    ? `top 500ms ${LIQUID_TRAIL_EASE}, height 440ms ${LIQUID_TRAIL_EASE}`
                    : 'none',
                }}
              />
            </div>
          )}

          {DOCK_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const active = idx === activeIdx;
            const showFallbackBg = active && !pill.ready;
            const isBag = item.to === '/bag';
            return (
              <Link
                key={item.to}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                to={item.to}
                data-bag-target={isBag ? 'true' : undefined}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 h-11 px-4 rounded-full flex items-center justify-between gap-3 text-[14px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${
                  active
                    ? `text-white ${showFallbackBg ? 'bg-[#9E142C]' : ''}`
                    : 'text-[#555555] hover:text-[#161616] hover:bg-[#F5F5F5]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    key={isBag ? bagPulseAt : undefined}
                    className={`inline-flex items-center justify-center ${
                      isBag && bagPulseAt ? 'bag-badge-pop' : ''
                    }`}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        active && item.icon === Heart ? 'fill-white' : ''
                      }`}
                      strokeWidth={1.9}
                    />
                  </span>
                  <span>{item.label}</span>
                </span>

                {isBag && cartCount > 0 && (
                  <span
                    key={`side-count-${bagPulseAt}`}
                    className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums inline-flex items-center justify-center ${
                      active
                        ? 'bg-white text-[#9E142C]'
                        : 'bg-[#9E142C] text-white'
                    } ${bagPulseAt ? 'bag-badge-pop' : ''}`}
                  >
                    {cartCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1 border-t border-[#F0F0F0] pt-4">
        <Link
          to="/perfume/yours-truly"
          className="h-10 px-3.5 rounded-full flex items-center gap-2.5 text-[13px] font-medium text-[#666666] hover:text-[#161616] hover:bg-[#F5F5F5] transition-colors"
        >
          <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.85} />
          <span>3D Experience</span>
        </Link>
        <Link
          to="/gallery/perfect-for-you"
          className="h-10 px-3.5 rounded-full flex items-center gap-2.5 text-[13px] font-medium text-[#666666] hover:text-[#161616] hover:bg-[#F5F5F5] transition-colors"
        >
          <Camera className="w-4 h-4 shrink-0" strokeWidth={1.85} />
          <span>Photos View</span>
        </Link>
      </div>
    </aside>
  );
}
