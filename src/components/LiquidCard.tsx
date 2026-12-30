import {
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

interface LiquidCardProps {
  children: ReactNode;
  className?: string;
  flipId?: string;
}

/**
 * Luxury pointer-reactive card wrapper using pure rAF-damped CSS variables.
 * Desktop hover gently tilts and drifts the inner `[data-liquid-bottle]` toward the
 * cursor with viscous inertia while never re-rendering React or squishing buttons.
 */
export function LiquidCard({ children, className = '', flipId }: LiquidCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const bottleRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const currentRef = useRef({ x: 0, y: 0, active: 0 });
  const targetRef = useRef({ x: 0, y: 0, active: 0 });

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    bottleRef.current = el.querySelector<HTMLElement>('[data-liquid-bottle]');
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const step = () => {
    const cur = currentRef.current;
    const tgt = targetRef.current;
    // Viscous liquid damping factor
    cur.x += (tgt.x - cur.x) * 0.16;
    cur.y += (tgt.y - cur.y) * 0.16;
    cur.active += (tgt.active - cur.active) * 0.18;

    const card = cardRef.current;
    const bottle = bottleRef.current;
    if (card) {
      const liftY = -3 * cur.active;
      const tiltX = -cur.y * 2.2 * cur.active;
      const tiltY = cur.x * 2.6 * cur.active;
      card.style.transform = `perspective(900px) translate3d(0, ${liftY.toFixed(2)}px, 0) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
    }
    if (bottle) {
      const shiftX = cur.x * 7.5 * cur.active;
      const shiftY = (cur.y * 6 - 5) * cur.active;
      const scale = 1 + 0.055 * cur.active;
      const extraRot = cur.x * 4.5 * cur.active;
      bottle.style.transform = `translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(2)}px, 0) rotate(${extraRot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    }

    const done =
      Math.abs(tgt.x - cur.x) < 0.004 &&
      Math.abs(tgt.y - cur.y) < 0.004 &&
      Math.abs(tgt.active - cur.active) < 0.005;

    if (done) {
      if (tgt.active === 0) {
        if (card) card.style.transform = '';
        if (bottle) bottle.style.transform = '';
      }
      rafRef.current = null;
      return;
    }
    rafRef.current = window.requestAnimationFrame(step);
  };

  const kick = () => {
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(step);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = cardRef.current;
    if (!el) return;
    if (!bottleRef.current) {
      bottleRef.current = el.querySelector<HTMLElement>('[data-liquid-bottle]');
    }
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    targetRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
      active: 1,
    };
    kick();
  };

  const handlePointerLeave = () => {
    targetRef.current = { x: 0, y: 0, active: 0 };
    kick();
  };

  return (
    <div
      ref={cardRef}
      data-flip-id={flipId}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={className}
      style={{ willChange: 'transform' }}
    >
      {children}
    </div>
  );
}
