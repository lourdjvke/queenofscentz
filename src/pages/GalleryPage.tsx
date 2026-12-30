import { useMemo, useState } from 'react';
import { Rotate3d } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { BottlePhoto } from '../components/BottlePhoto';
import { StoreTopBar } from '../components/StoreChrome';
import { getPerfumeBySlug } from '../data/perfumes';
import type { SnapshotAngle } from '../three/studioSnapshots';

const THUMB_ANGLES: Array<{ id: SnapshotAngle; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'hero-34', label: 'Three-Quarter' },
  { id: 'profile', label: 'Profile' },
  { id: 'macro-cap', label: 'Cap' },
];

/**
 * Photos View screen matching the reference screenshot verbatim:
 * pure #FFFFFF studio canvas, centered bottle photograph, square angle thumbnails row
 * with solid #9E142C border on the active frame, and clean link to 360° View.
 */
export function GalleryPage() {
  const { slug } = useParams<{ slug?: string }>();
  const product = useMemo(() => getPerfumeBySlug(slug), [slug]);
  const [activeAngle, setActiveAngle] = useState<SnapshotAngle>('front');

  return (
    <div className="h-[100dvh] max-h-[100dvh] overflow-hidden bg-white text-[#161616] flex flex-col">
      <StoreTopBar title="Photos View" backTo={`/perfume/${product.slug}`} />

      <main className="flex-1 min-h-0 w-full max-w-[780px] mx-auto px-5 sm:px-8 pt-2 pb-6 sm:pb-8 flex flex-col items-center justify-between gap-4 sm:gap-6">
        {/* Clean centered pure-white stage (zero border clutter, zero shadow) */}
        <div className="w-full flex-1 min-h-0 flex items-center justify-center bg-white">
          <BottlePhoto
            product={product}
            angle={activeAngle}
            className="w-full h-full object-contain p-3 sm:p-5"
            alt={`${product.brand} ${product.name} — ${activeAngle}`}
          />
        </div>

        {/* Bottom row of square thumbnails matching reference Photos View */}
        <div className="w-full max-w-[420px] grid grid-cols-5 gap-2.5">
          {THUMB_ANGLES.map((opt) => {
            const active = activeAngle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveAngle(opt.id)}
                aria-label={opt.label}
                className={`spring-press aspect-square rounded-[14px] bg-[#FAFAFA] flex items-center justify-center p-1.5 border-2 transition-colors ${
                  active ? 'border-[#9E142C]' : 'border-[#E6E6E6] hover:border-[#BDBDBD]'
                }`}
              >
                <BottlePhoto
                  product={product}
                  angle={opt.id}
                  className="w-full h-full object-contain"
                  alt={opt.label}
                />
              </button>
            );
          })}

          <Link
            to={`/view-360/${product.slug}`}
            aria-label="Open 360 View"
            className="spring-press aspect-square rounded-[14px] bg-[#F5F5F5] border-2 border-[#E6E6E6] hover:border-[#9E142C] flex flex-col items-center justify-center gap-0.5 text-[#161616]"
          >
            <Rotate3d className="w-5 h-5 text-[#9E142C]" strokeWidth={1.9} />
            <span className="text-[10px] font-semibold">360°</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
