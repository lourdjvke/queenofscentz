import { useEffect, useState } from 'react';
import type { PerfumeProduct } from '../data/perfumes';
import {
  renderBottleSnapshot,
  type SnapshotAngle,
} from '../three/studioSnapshots';

interface BottlePhotoProps {
  product: PerfumeProduct;
  angle?: SnapshotAngle;
  className?: string;
  alt?: string;
  shape?: 'circle' | 'bottle';
}

export function BottlePhoto({
  product,
  angle = 'front',
  className = 'w-full h-full object-contain',
  alt,
  shape = 'bottle',
}: BottlePhotoProps) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const waitFonts =
      typeof document !== 'undefined' && document.fonts?.ready
        ? Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 450)),
          ])
        : Promise.resolve();

    waitFonts
      .then(() => renderBottleSnapshot(product, angle))
      .then((dataUrl) => {
        if (active) setSrc(dataUrl);
      })
      .catch(() => {
        // leave clean shimmer fallback
      });

    return () => {
      active = false;
    };
  }, [product, angle]);

  if (!src) {
    if (shape === 'circle') {
      return (
        <div
          className="relative w-full h-full rounded-full overflow-hidden shimmer-base"
          aria-hidden="true"
        >
          <span className="shimmer-sweep absolute inset-y-0 left-0 w-1/2 bg-white/55" />
        </div>
      );
    }

    return (
      <div
        className={`flex items-center justify-center ${className}`}
        aria-hidden="true"
      >
        <div className="relative w-[48%] h-[68%] rounded-full overflow-hidden shimmer-base">
          <span className="shimmer-sweep absolute inset-y-0 left-0 w-1/2 bg-white/55" />
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt ?? `${product.brand} ${product.name}`}
      className={`${className} transition-opacity duration-300`}
      draggable={false}
    />
  );
}
