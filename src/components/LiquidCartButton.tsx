import { useEffect, useRef, useState } from 'react';
import { Check, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface LiquidCartButtonProps {
  onAdd: () => void;
  ariaLabel: string;
  variant?: 'pill' | 'icon';
  label?: string;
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

  const targetEl = document.querySelector<HTMLElement>('[data-bag-target="true"]');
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

  // Control point lifts upward for a graceful tossed-droplet trajectory
  const cx = (sx + ex) * 0.5 + (ex > sx ? -36 : 36);
  const cy = Math.min(sy, ey) - Math.min(120, Math.max(54, Math.abs(ex - sx) * 0.25));

  const dot = document.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  dot.style.position = 'fixed';
  dot.style.left = '0';
  dot.style.top = '0';
  dot.style.width = '14px';
  dot.style.height = '14px';
  dot.style.borderRadius = '9999px';
  dot.style.backgroundColor = '#9E142C';
  dot.style.pointerEvents = 'none';
  dot.style.zIndex = '9990';
  dot.style.willChange = 'transform, opacity';
  document.body.appendChild(dot);

  const duration = 520;
  const t0 = performance.now();

  const tick = (now: number) => {
    const raw = Math.min(1, (now - t0) / duration);
    // Ease-in-out cubic so droplet accelerates smoothly into the bag
    const t = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
    const inv = 1 - t;
    const x = inv * inv * sx + 2 * inv * t * cx + t * t * ex;
    const y = inv * inv * sy + 2 * inv * t * cy + t * t * ey;

    // Velocity-aligned liquid teardrop stretch
    const vx = 2 * inv * (cx - sx) + 2 * t * (ex - cx);
    const vy = 2 * inv * (cy - sy) + 2 * t * (ey - cy);
    const angle = Math.atan2(vy, vx);
    const speedStretch = Math.sin(raw * Math.PI) * 0.55;
    const scaleX = (1 + speedStretch) * (1 - raw * 0.35);
    const scaleY = (1 - speedStretch * 0.28) * (1 - raw * 0.35);

    dot.style.transform = `translate3d(${(x - 7).toFixed(1)}px, ${(y - 7).toFixed(1)}px, 0) rotate(${angle.toFixed(3)}rad) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
    dot.style.opacity = raw > 0.85 ? String(1 - (raw - 0.85) / 0.15) : '1';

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
 * Tactile liquid-fill Add to Cart button. Sweeps a flat crimson wave inside the button,
 * morphs cleanly to a crisp checkmark confirmation, and arcs a droplet into the bag icon.
 */
export function LiquidCartButton({
  onAdd,
  ariaLabel,
  variant = 'pill',
  label = 'Add to Cart',
}: LiquidCartButtonProps) {
  const { pulseBag } = useStore();
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleClick = () => {
    onAdd();
    setAdded(true);
    launchBagDroplet(btnRef.current, pulseBag);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setAdded(false);
      resetTimerRef.current = null;
    }, 1050);
  };

  if (variant === 'icon') {
    return (
      <button
        ref={btnRef}
        type="button"
        onClick={handleClick}
        aria-label={ariaLabel}
        className={`spring-press relative overflow-hidden w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] ${
          added ? 'text-white bg-[#9E142C]' : 'bg-[#191919] text-white'
        }`}
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[#9E142C] pointer-events-none"
          style={{
            transform: added ? 'scale(1)' : 'scale(0)',
            transition: 'transform 360ms cubic-bezier(0.22, 1.38, 0.36, 1)',
          }}
        />
        <span className="relative z-10 inline-flex items-center justify-center">
          {added ? (
            <Check className="w-[17px] h-[17px] liquid-check-pop" strokeWidth={2.4} />
          ) : (
            <ShoppingBag className="w-[17px] h-[17px]" strokeWidth={1.9} />
          )}
        </span>
      </button>
    );
  }

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      className={`spring-press relative overflow-hidden px-3.5 py-1.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E142C] transition-colors ${
        added
          ? 'border-[#9E142C] text-white'
          : 'border-[#DCDCDC] bg-white text-[#161616] hover:border-[#9E142C] hover:text-[#9E142C]'
      }`}
    >
      {/* Flat crimson liquid wave rising up into the pill on click */}
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-[#9E142C] pointer-events-none"
        style={{
          transformOrigin: 'left center',
          transform: added ? 'scaleX(1)' : 'scaleX(0)',
          transition: 'transform 380ms cubic-bezier(0.22, 1.32, 0.36, 1)',
        }}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-1">
        {added ? (
          <>
            <Check className="w-3 h-3 liquid-check-pop" strokeWidth={2.6} />
            <span>Added</span>
          </>
        ) : (
          <span>{label}</span>
        )}
      </span>
    </button>
  );
}
