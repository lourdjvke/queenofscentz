import { useEffect, useRef, useState } from 'react';
import { Plus, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface LiquidCartButtonProps {
  onAdd: () => void;
  ariaLabel: string;
  count?: number;
  variant?: 'pill' | 'icon';
}

/**
 * Picks the best visible bag target:
 * 1. On desktop (lg+), fly into the fixed sidebar bag icon.
 * 2. On mobile/tablet, fly into the header bag icon ONLY while it is still visible in the viewport.
 * 3. Once the user scrolls past the top header bag, fly smoothly into the bottom dock bag icon.
 */
function findVisibleBagTarget(): HTMLElement | null {
  const sidebar = document.querySelector<HTMLElement>('[data-bag-role="sidebar"]');
  if (sidebar) {
    const r = sidebar.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return sidebar;
  }

  const header = document.querySelector<HTMLElement>('[data-bag-role="header"]');
  if (header) {
    const r = header.getBoundingClientRect();
    const inViewport =
      r.width > 0 && r.height > 0 && r.bottom > 10 && r.top < window.innerHeight - 10;
    if (inViewport) return header;
  }

  const dock = document.querySelector<HTMLElement>('[data-bag-role="dock"]');
  if (dock) {
    const r = dock.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return dock;
  }

  const fallback = Array.from(
    document.querySelectorAll<HTMLElement>('[data-bag-target="true"]'),
  );
  for (const el of fallback) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return el;
  }
  return null;
}

/**
 * Spawns a crisp flat crimson liquid droplet portaled onto document.body that arcs
 * smoothly along a quadratic Bézier curve straight into the visible shopping bag target.
 */
function launchBagDroplet(originEl: HTMLElement | null, onArrive: () => void) {
  if (typeof document === 'undefined' || !originEl) {
    onArrive();
    return;
  }
  const prefersReduced = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  if (prefersReduced) {
    onArrive();
    return;
  }

  const targetEl = findVisibleBagTarget();
  if (!targetEl) {
    onArrive();
    return;
  }

  const start = originEl.getBoundingClientRect();
  const end = targetEl.getBoundingClientRect();
  const sx = start.left + start.width / 2;
  const sy = start.top + start.height / 2;
  const ex = end.left + end.width / 2;
  const ey = end.top + end.height / 2;

  const cx = (sx + ex) * 0.5 + (ex > sx ? -32 : 32);
  const cy = Math.min(sy, ey) - Math.min(110, Math.max(48, Math.abs(ex - sx) * 0.22));

  const dot = document.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  dot.style.position = 'fixed';
  dot.style.left = '0';
  dot.style.top = '0';
  dot.style.width = '12px';
  dot.style.height = '12px';
  dot.style.borderRadius = '9999px';
  dot.style.backgroundColor = '#9E142C';
  dot.style.pointerEvents = 'none';
  dot.style.zIndex = '9990';
  dot.style.willChange = 'transform, opacity';
  document.body.appendChild(dot);

  const duration = 480;
  const t0 = performance.now();

  const tick = (now: number) => {
    const raw = Math.min(1, (now - t0) / duration);
    const t = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
    const inv = 1 - t;
    const x = inv * inv * sx + 2 * inv * t * cx + t * t * ex;
    const y = inv * inv * sy + 2 * inv * t * cy + t * t * ey;

    const vx = 2 * inv * (cx - sx) + 2 * t * (ex - cx);
    const vy = 2 * inv * (cy - sy) + 2 * t * (ey - cy);
    const angle = Math.atan2(vy, vx);
    const speedStretch = Math.sin(raw * Math.PI) * 0.48;
    const scaleX = (1 + speedStretch) * (1 - raw * 0.32);
    const scaleY = (1 - speedStretch * 0.24) * (1 - raw * 0.32);

    dot.style.transform = `translate3d(${(x - 6).toFixed(1)}px, ${(y - 6).toFixed(1)}px, 0) rotate(${angle.toFixed(3)}rad) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
    dot.style.opacity = raw > 0.84 ? String(1 - (raw - 0.84) / 0.16) : '1';

    if (raw < 1) {
      window.requestAnimationFrame(tick);
    } else {
      dot.remove();
      onArrive();
    }
  };

  window.requestAnimationFrame(tick);
}

/**
 * Morphing liquid Add-to-Cart button:
 * - Starts as a compact dark circular `+` icon button.
 * - On tap, smoothly morphs with viscous non-elastic liquid flow into a crimson
 *   shopping bag pill showing the live item count (clicking again increments count).
 */
export function LiquidCartButton({
  onAdd,
  ariaLabel,
  count = 0,
  variant = 'pill',
}: LiquidCartButtonProps) {
  const { pulseBag } = useStore();
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const [pulsing, setPulsing] = useState(false);

  const inCart = count > 0;
  const heightClass = variant === 'icon' ? 'h-9 sm:h-10' : 'h-8 sm:h-9';
  const baseWidthClass = variant === 'icon' ? 'min-w-[36px] sm:min-w-[40px]' : 'min-w-[32px] sm:min-w-[36px]';

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const handleClick = () => {
    onAdd();
    setPulsing(true);
    launchBagDroplet(btnRef.current, pulseBag);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setPulsing(false);
      pulseTimerRef.current = null;
    }, 320);
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={handleClick}
      aria-label={inCart ? `${ariaLabel} (${count} in bag)` : ariaLabel}
      className={`spring-press relative overflow-hidden ${heightClass} ${baseWidthClass} rounded-full inline-flex items-center justify-center shrink-0 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${
        inCart ? 'bg-[#9E142C] px-2.5 sm:px-3' : 'bg-[#161616] px-0 hover:bg-[#9E142C]'
      }`}
      style={{
        transition:
          'background-color 260ms cubic-bezier(0.22, 1, 0.36, 1), padding 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <span
        className="relative z-10 inline-flex items-center justify-center gap-1"
        style={{
          transform: pulsing ? 'scale(1.08)' : 'scale(1)',
          transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {inCart ? (
          <>
            <ShoppingBag className="w-[14px] h-[14px] shrink-0" strokeWidth={2.1} />
            <span className="text-[11px] font-semibold tabular-nums leading-none">
              {count}
            </span>
          </>
        ) : (
          <Plus className="w-[16px] h-[16px] shrink-0" strokeWidth={2.2} />
        )}
      </span>
    </button>
  );
}
