import { useLayoutEffect, useRef } from 'react';

/**
 * Smooth FLIP (First, Last, Invert, Play) layout morph hook for filtered/sorted grids.
 * Existing cards glide elastically into their new positions instead of snapping;
 * newly entering cards bloom in with a subtle liquid blur-to-sharp scale curve.
 */
export function useFlipGrid(signature: string) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const isFirstRef = useRef(true);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const items = Array.from(
      container.querySelectorAll<HTMLElement>('[data-flip-id]'),
    );
    const nextRects = new Map<string, DOMRect>();
    for (const el of items) {
      const id = el.dataset.flipId;
      if (id) nextRects.set(id, el.getBoundingClientRect());
    }

    if (!isFirstRef.current && !prefersReduced) {
      const prevRects = prevRectsRef.current;
      let enterIdx = 0;

      for (const el of items) {
        const id = el.dataset.flipId;
        if (!id) continue;
        const next = nextRects.get(id);
        if (!next) continue;
        const prev = prevRects.get(id);

        // Cancel any lingering WAAPI motion so rapid filtering stays crisp
        if (typeof el.getAnimations === 'function') {
          for (const anim of el.getAnimations()) anim.cancel();
        }

        if (prev) {
          const dx = prev.left - next.left;
          const dy = prev.top - next.top;
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
            el.animate(
              [
                {
                  transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.96)`,
                },
                {
                  transform: 'translate3d(0, 0, 0) scale(1)',
                },
              ],
              {
                duration: 520,
                easing: 'cubic-bezier(0.22, 1.28, 0.36, 1)',
                fill: 'backwards',
              },
            );
          }
        } else {
          // Newly visible card: liquid blur-to-sharp entrance staggered gently
          const delay = Math.min(enterIdx * 42, 220);
          enterIdx += 1;
          el.animate(
            [
              {
                opacity: 0,
                transform: 'translate3d(0, 16px, 0) scale(0.91)',
                filter: 'blur(7px)',
              },
              {
                opacity: 1,
                transform: 'translate3d(0, 0, 0) scale(1)',
                filter: 'blur(0px)',
              },
            ],
            {
              duration: 480,
              delay,
              easing: 'cubic-bezier(0.22, 1.32, 0.36, 1)',
              fill: 'backwards',
            },
          );
        }
      }
    }

    isFirstRef.current = false;
    prevRectsRef.current = nextRects;
  }, [signature]);

  return containerRef;
}
