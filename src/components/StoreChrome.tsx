import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Heart,
  Home,
  Search,
  ShoppingBag,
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
    <header className="w-full max-w-[1040px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4 relative z-20">
      <div className="flex items-center min-w-[42px]">
        {backTo !== undefined ? (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className={`spring-press w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${circleClass}`}
          >
            <ChevronLeft className="w-[18px] h-[18px]" strokeWidth={2} />
          </button>
        ) : (
          <Link
            to="/"
            className="whitespace-nowrap shrink-0 font-[family-name:var(--font-display)] text-[24px] font-semibold tracking-tight text-[#161616]"
          >
            Scentz
          </Link>
        )}
      </div>

      <div className="flex items-center justify-center flex-1 min-w-0">
        {title && (
          <h1
            className={`text-[18px] font-semibold tracking-tight truncate ${
              variant === 'overlay' ? 'text-white' : 'text-[#161616]'
            }`}
          >
            {title}
          </h1>
        )}
      </div>

      <div className="flex items-center justify-end min-w-[42px]">
        {rightAction ?? (
          <Link
            to="/bag"
            data-bag-target="true"
            aria-label={`Shopping bag, ${cartCount} items`}
            className={`spring-press relative w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${circleClass}`}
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
  { to: '/bag', label: 'Checkout', icon: ShoppingBag },
] as const;

/**
 * True viewport-fixed floating bottom pill dock with REAL gooey liquid flow between active states:
 * A persistent crimson metaball head + trailing viscous droplet flow smoothly across tabs using
 * measured DOM geometry and an SVG goo filter, while the active tab displays its name.
 * Rendered outside route wrappers inside App.tsx so it ALWAYS floats pinned to the screen bottom!
 */
export function FloatingStoreDock() {
  const { pathname } = useLocation();
  const { cartCount } = useStore();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const activeIdx = Math.max(
    0,
    DOCK_ITEMS.findIndex((it) => it.to === pathname),
  );

  const trailTimerRef = useRef<number | null>(null);
  const hasSnappedRef = useRef(false);
  const [pillRect, setPillRect] = useState({ left: 0, width: 108, ready: false });
  const [trailRect, setTrailRect] = useState({ left: 0, width: 108 });
  const [animateLiquid, setAnimateLiquid] = useState(false);

  const measure = () => {
    const el = itemRefs.current[activeIdx];
    const parent = containerRef.current;
    if (!el || !parent) return;
    const pBox = parent.getBoundingClientRect();
    const eBox = el.getBoundingClientRect();
    const next = {
      left: eBox.left - pBox.left,
      width: eBox.width,
    };

    if (!hasSnappedRef.current) {
      hasSnappedRef.current = true;
      setPillRect({ ...next, ready: true });
      setTrailRect(next);
      window.requestAnimationFrame(() => setAnimateLiquid(true));
      return;
    }

    setPillRect({ ...next, ready: true });
    if (trailTimerRef.current !== null) {
      window.clearTimeout(trailTimerRef.current);
    }
    // Trailing liquid tail lags behind so the gooey bridge stretches across tabs and snaps in
    trailTimerRef.current = window.setTimeout(() => {
      setTrailRect(next);
      trailTimerRef.current = null;
    }, 75);
  };

  useLayoutEffect(() => {
    const id = window.requestAnimationFrame(measure);
    const id2 = window.setTimeout(measure, 110);
    const id3 = window.setTimeout(measure, 280);
    return () => {
      window.cancelAnimationFrame(id);
      window.clearTimeout(id2);
      window.clearTimeout(id3);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, pathname]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (trailTimerRef.current !== null) {
        window.clearTimeout(trailTimerRef.current);
        trailTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx]);

  // Only show dock on primary store tabs; reset snap guard when leaving dock pages
  const visible = DOCK_ITEMS.some((it) => it.to === pathname);
  useEffect(() => {
    if (!visible) {
      hasSnappedRef.current = false;
      setAnimateLiquid(false);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <nav
      aria-label="Store navigation dock"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-full bg-white border border-[#E6E6E6] p-2"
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
            <feGaussianBlur in="SourceGraphic" stdDeviation="6.5" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div ref={containerRef} className="relative flex items-center gap-1.5">
        {/* Flowing liquid metaball layer behind icons/text */}
        {pillRect.ready && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible"
            style={{ filter: 'url(#dock-liquid-goo)' }}
          >
            {/* Leading liquid capsule */}
            <span
              className="absolute top-0 bottom-0 rounded-full bg-[#9E142C]"
              style={{
                left: `${pillRect.left}px`,
                width: `${pillRect.width}px`,
                transition: animateLiquid
                  ? 'left 390ms cubic-bezier(0.22, 1.32, 0.36, 1), width 350ms cubic-bezier(0.22, 1.24, 0.36, 1)'
                  : 'none',
              }}
            />
            {/* Slightly pinched trailing droplet creating a real viscous neck while flowing */}
            <span
              className="absolute top-[5px] bottom-[5px] rounded-full bg-[#9E142C]"
              style={{
                left: `${trailRect.left + 4}px`,
                width: `${Math.max(28, trailRect.width - 8)}px`,
                transition: animateLiquid
                  ? 'left 540ms cubic-bezier(0.18, 0.88, 0.32, 1.18), width 480ms cubic-bezier(0.22, 1.1, 0.36, 1)'
                  : 'none',
              }}
            />
          </div>
        )}

        {DOCK_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const active = idx === activeIdx;
          return (
            <Link
              key={item.to}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              to={item.to}
              aria-label={item.label}
              className={`relative z-10 h-12 rounded-full inline-flex items-center justify-center shrink-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${
                active
                  ? 'px-5 text-white'
                  : 'w-12 text-[#666666] hover:text-[#161616]'
              }`}
            >
              <Icon
                className={`w-[19px] h-[19px] shrink-0 ${
                  active && item.icon === Heart ? 'fill-white' : ''
                }`}
                strokeWidth={1.95}
              />
              <span
                className="dock-label text-[13px] font-semibold"
                style={{
                  maxWidth: active ? '88px' : '0px',
                  opacity: active ? 1 : 0,
                  marginLeft: active ? '8px' : '0px',
                }}
              >
                {item.label}
              </span>
              {!active && item.to === '/bag' && cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#9E142C] text-white text-[9px] font-semibold tabular-nums inline-flex items-center justify-center">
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
