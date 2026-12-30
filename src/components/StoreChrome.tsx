import {
  useEffect,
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
            data-bag-role="header"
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

const LIQUID_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const TRAIL_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

/**
 * Mobile & tablet floating bottom liquid dock (`lg:hidden`):
 * - 4 equal-width fixed slots eliminate layout jitter, magnetic jumping, and initial blank flashes.
 * - Pure GPU `transform: translate3d` + `scaleX` (ZERO SVG blur filter thrash, ZERO per-frame React re-renders).
 * - Long-press or slide horizontally to scrub smoothly across tabs at locked 60–120fps.
 * - Carries `data-bag-role="dock"` so flying cart droplets land here whenever the header bag scrolls out of view.
 */
export function FloatingStoreDock() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { cartCount, bagPulseAt } = useStore();

  const visible = DOCK_ITEMS.some((it) => it.to === pathname);
  const routeIdx = Math.max(
    0,
    DOCK_ITEMS.findIndex((it) => it.to === pathname),
  );

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const displayIdx = hoveredIdx ?? routeIdx;

  // Direct DOM refs — scrubbing mutates GPU transform without triggering React re-renders
  const trackRef = useRef<HTMLDivElement | null>(null);
  const leadRef = useRef<HTMLSpanElement | null>(null);
  const trailRef = useRef<HTMLSpanElement | null>(null);

  const pointerIdRef = useRef<number | null>(null);
  const pointerDownRef = useRef(false);
  const scrubbingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const startXRef = useRef(0);
  const holdTimerRef = useRef<number | null>(null);
  const hoveredIdxRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  // Normalized track progress [0 .. count - 1]
  const targetPosRef = useRef(routeIdx);
  const leadPosRef = useRef(routeIdx);
  const trailPosRef = useRef(routeIdx);
  const lastVelRef = useRef(0);

  const applyPillTransforms = (leadPos: number, trailPos: number, stretch = 0) => {
    if (leadRef.current) {
      const sx = 1 + Math.min(0.22, Math.abs(stretch) * 0.65);
      leadRef.current.style.transform = `translate3d(${leadPos * 100}%, 0, 0) scaleX(${sx.toFixed(3)})`;
    }
    if (trailRef.current) {
      const bridgeStretch = 1 + Math.min(0.45, Math.abs(leadPos - trailPos) * 0.55);
      trailRef.current.style.transform = `translate3d(${trailPos * 100}%, 0, 0) scaleX(${bridgeStretch.toFixed(3)})`;
    }
  };

  // Sync pill position cleanly whenever route changes while not scrubbing
  useEffect(() => {
    if (!visible || scrubbingRef.current) return;
    targetPosRef.current = routeIdx;
    leadPosRef.current = routeIdx;
    trailPosRef.current = routeIdx;
    if (leadRef.current) {
      leadRef.current.style.transition = `transform 360ms ${LIQUID_EASE}`;
      leadRef.current.style.transform = `translate3d(${routeIdx * 100}%, 0, 0) scaleX(1)`;
    }
    if (trailRef.current) {
      trailRef.current.style.transition = `transform 460ms ${TRAIL_EASE}`;
      trailRef.current.style.transform = `translate3d(${routeIdx * 100}%, 0, 0) scaleX(1)`;
    }
  }, [routeIdx, visible]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stopLoop = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const scrubLoop = () => {
    const prevLead = leadPosRef.current;
    // Silky damped viscous tracking (zero overshoot/bounce)
    leadPosRef.current += (targetPosRef.current - leadPosRef.current) * 0.34;
    trailPosRef.current += (targetPosRef.current - trailPosRef.current) * 0.16;
    const vel = leadPosRef.current - prevLead;
    lastVelRef.current = vel;

    applyPillTransforms(leadPosRef.current, trailPosRef.current, vel);

    if (scrubbingRef.current) {
      rafRef.current = window.requestAnimationFrame(scrubLoop);
    } else {
      rafRef.current = null;
    }
  };

  const updateTargetFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const slotW = rect.width / DOCK_ITEMS.length;
    if (slotW <= 0) return;

    const raw = (clientX - rect.left - slotW * 0.5) / slotW;
    const clamped = Math.max(0, Math.min(DOCK_ITEMS.length - 1, raw));
    targetPosRef.current = clamped;

    const nearest = Math.round(clamped);
    if (nearest !== hoveredIdxRef.current) {
      hoveredIdxRef.current = nearest;
      setHoveredIdx(nearest);
    }
  };

  const beginScrub = (clientX: number, targetEl: HTMLElement) => {
    if (scrubbingRef.current) return;
    scrubbingRef.current = true;
    suppressClickRef.current = true;

    if (leadRef.current) leadRef.current.style.transition = 'none';
    if (trailRef.current) trailRef.current.style.transition = 'none';

    if (pointerIdRef.current !== null) {
      try {
        targetEl.setPointerCapture(pointerIdRef.current);
      } catch {
        // ignore capture errors
      }
    }

    updateTargetFromClientX(clientX);
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(scrubLoop);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerDownRef.current = true;
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    suppressClickRef.current = false;

    const el = e.currentTarget;
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      if (pointerDownRef.current) {
        beginScrub(startXRef.current, el);
      }
    }, 150);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointerDownRef.current) return;
    const dx = Math.abs(e.clientX - startXRef.current);
    if (!scrubbingRef.current && dx > 6) {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      beginScrub(e.clientX, e.currentTarget);
      return;
    }
    if (scrubbingRef.current) {
      updateTargetFromClientX(e.clientX);
    }
  };

  const finishScrub = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    pointerDownRef.current = false;
    pointerIdRef.current = null;

    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    stopLoop();

    const chosen = hoveredIdxRef.current ?? routeIdx;
    hoveredIdxRef.current = null;
    setHoveredIdx(null);

    targetPosRef.current = chosen;
    leadPosRef.current = chosen;
    trailPosRef.current = chosen;
    if (leadRef.current) {
      leadRef.current.style.transition = `transform 300ms ${LIQUID_EASE}`;
      leadRef.current.style.transform = `translate3d(${chosen * 100}%, 0, 0) scaleX(1)`;
    }
    if (trailRef.current) {
      trailRef.current.style.transition = `transform 380ms ${TRAIL_EASE}`;
      trailRef.current.style.transform = `translate3d(${chosen * 100}%, 0, 0) scaleX(1)`;
    }

    const nextRoute = DOCK_ITEMS[chosen]?.to;
    if (nextRoute && nextRoute !== pathname) {
      navigate(nextRoute);
    }

    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 90);
  };

  if (!visible) return null;

  return (
    <nav
      aria-label="Store navigation dock"
      onContextMenu={(e) => e.preventDefault()}
      className="lg:hidden fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-full bg-white border border-[#E6E6E6] p-1.5 select-none touch-none"
    >
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishScrub}
        onPointerCancel={finishScrub}
        className="relative grid grid-cols-4 w-[284px] sm:w-[328px] touch-none select-none"
      >
        {/* Trailing soft viscous liquid droplet (GPU transform only) */}
        <span
          ref={trailRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-0 w-1/4 rounded-full bg-[#9E142C]/28 will-change-transform"
          style={{
            transform: `translate3d(${routeIdx * 100}%, 0, 0) scaleX(1)`,
          }}
        />
        {/* Crisp lead solid crimson capsule (GPU transform only, ready on frame 0!) */}
        <span
          ref={leadRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/4 rounded-full bg-[#9E142C] will-change-transform"
          style={{
            transform: `translate3d(${routeIdx * 100}%, 0, 0) scaleX(1)`,
          }}
        />

        {DOCK_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const active = idx === displayIdx;
          const isBag = item.to === '/bag';
          return (
            <Link
              key={item.to}
              to={item.to}
              draggable={false}
              data-bag-target={isBag ? 'true' : undefined}
              data-bag-role={isBag ? 'dock' : undefined}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                }
              }}
              aria-label={item.label}
              aria-current={idx === routeIdx ? 'page' : undefined}
              className={`relative z-10 h-[50px] sm:h-[52px] rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] select-none ${
                active ? 'text-white' : 'text-[#666666]'
              }`}
            >
              <span
                key={isBag ? bagPulseAt : undefined}
                className={`relative inline-flex items-center justify-center ${
                  isBag && bagPulseAt ? 'bag-badge-pop' : ''
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active && item.icon === Heart ? 'fill-white' : ''
                  }`}
                  strokeWidth={active ? 2.1 : 1.85}
                />
                {isBag && cartCount > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-semibold tabular-nums inline-flex items-center justify-center ${
                      active
                        ? 'bg-white text-[#9E142C]'
                        : 'bg-[#9E142C] text-white'
                    }`}
                  >
                    {cartCount}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-semibold leading-none tracking-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Responsive fixed desktop left side navigation (`hidden lg:flex`):
 * Pure GPU translateY indicator (instant frame-0 readiness, zero layout jitter or flash).
 */
export function DesktopSideNav() {
  const { pathname } = useLocation();
  const { cartCount, bagPulseAt } = useStore();

  const visible = DOCK_ITEMS.some((it) => it.to === pathname);
  const activeIdx = Math.max(
    0,
    DOCK_ITEMS.findIndex((it) => it.to === pathname),
  );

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

        <div className="relative grid grid-rows-4 gap-1.5">
          {/* Pure GPU translateY active pill — never blanks or lags */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-0 h-11 rounded-full bg-[#9E142C] will-change-transform"
            style={{
              transform: `translate3d(0, calc(${activeIdx} * (100% + 6px)), 0)`,
              transition: `transform 320ms ${LIQUID_EASE}`,
            }}
          />

          {DOCK_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const active = idx === activeIdx;
            const isBag = item.to === '/bag';
            return (
              <Link
                key={item.to}
                to={item.to}
                data-bag-target={isBag ? 'true' : undefined}
                data-bag-role={isBag ? 'sidebar' : undefined}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 h-11 px-4 rounded-full flex items-center justify-between gap-3 text-[14px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${
                  active
                    ? 'text-white'
                    : 'text-[#555555] hover:text-[#161616] hover:bg-[#F5F5F5]/70'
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
