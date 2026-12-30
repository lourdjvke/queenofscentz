import { useMemo, useState } from 'react';
import { Heart, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BottlePhoto } from '../components/BottlePhoto';
import { HeartButton } from '../components/HeartButton';
import { LiquidCard } from '../components/LiquidCard';
import { LiquidCartButton } from '../components/LiquidCartButton';
import { StoreTopBar } from '../components/StoreChrome';
import { useStore } from '../context/StoreContext';
import { PERFUME_CATALOG, formatNaira } from '../data/perfumes';
import { useFlipGrid } from '../hooks/useFlipGrid';

const TILTS = ['-rotate-4', 'rotate-4', '-rotate-3', 'rotate-5'];

export function WishlistPage() {
  const [query, setQuery] = useState('');
  const { cart, wishlist, toggleWishlist, addToCart } = useStore();

  const getProductBagCount = (slug: string) =>
    cart.reduce((sum, item) => (item.slug === slug ? sum + item.quantity : sum), 0);

  const items = useMemo(() => {
    const saved = PERFUME_CATALOG.filter((p) => wishlist.includes(p.slug));
    const q = query.trim().toLowerCase();
    if (!q) return saved;
    const cleanQ = q.replace(/\bperfumes?\b/g, '').trim();
    const target = cleanQ || q;
    return saved.filter(
      (p) =>
        p.name.toLowerCase().includes(target) ||
        p.category.toLowerCase().includes(target),
    );
  }, [wishlist, query]);

  const gridRef = useFlipGrid(`${query}|${items.map((p) => p.slug).join(',')}`);

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#161616] pb-28 lg:pb-12 lg:pl-[224px]">
      <StoreTopBar title="Wishlist" backTo="/store" />

      <main className="w-full max-w-[1000px] mx-auto px-3 sm:px-5 lg:px-8 pt-2 flex flex-col gap-5">
        <div className="w-full h-12 px-4 rounded-full bg-white border border-[#EBEBEB] flex items-center gap-2.5 focus-within:border-[#9E142C] transition-colors">
          <Search className="w-4 h-4 text-[#777777] shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter wishlist"
            aria-label="Filter wishlist"
            className="flex-1 bg-transparent text-[14px] text-[#161616] placeholder:text-[#787878] focus:outline-none"
          />
        </div>

        {items.length === 0 ? (
          <div className="bg-white rounded-[22px] border border-[#ECECEC] p-10 text-center flex flex-col items-center gap-3 page-liquid-enter">
            <Heart className="w-7 h-7 text-[#C4C4C4]" strokeWidth={1.6} />
            <p className="text-[14px] text-[#707070]">Your wishlist is empty.</p>
            <Link
              to="/store"
              className="spring-press mt-1 px-6 py-2.5 rounded-full bg-[#9E142C] text-white text-[13px] font-medium hover:bg-[#831024]"
            >
              Browse Store
            </Link>
          </div>
        ) : (
          <div
            ref={gridRef}
            className="grid grid-cols-2 md:grid-cols-3 gap-x-2.5 sm:gap-x-4 gap-y-11 pt-8"
          >
            {items.map((product, idx) => {
              const tilt = TILTS[idx % TILTS.length];
              return (
                <LiquidCard
                  key={product.slug}
                  flipId={product.slug}
                  className="relative overflow-visible bg-white rounded-[20px] sm:rounded-[22px] border border-[#ECECEC] hover:border-[#DCD2D4] transition-colors px-2.5 sm:px-3.5 pb-3 sm:pb-4 pt-2 flex flex-col justify-between gap-2"
                >
                  <HeartButton
                    liked
                    onToggle={() => toggleWishlist(product.slug)}
                    ariaLabel={`Remove ${product.name} from wishlist`}
                    className="absolute top-2.5 right-2.5 z-20"
                  />

                  <Link
                    to={`/perfume/${product.slug}`}
                    className="-mt-10 h-[145px] w-full flex items-center justify-center"
                  >
                    <div
                      data-liquid-bottle
                      className="w-full h-full flex items-center justify-center"
                    >
                      <BottlePhoto
                        product={product}
                        angle={idx % 2 === 0 ? 'front' : 'hero-34'}
                        className={`w-full h-full object-contain ${tilt}`}
                        alt={product.name}
                      />
                    </div>
                  </Link>

                  <div className="flex flex-col gap-1 pt-1">
                    <p className="text-[11px] text-[#7A7A7A] truncate">
                      <span>{product.category}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>100 ml</span>
                    </p>
                    <Link
                      to={`/perfume/${product.slug}`}
                      className="text-[13px] font-semibold text-[#161616] truncate"
                    >
                      {product.name}
                    </Link>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[12.5px] sm:text-[13px] font-semibold text-[#9E142C] tabular-nums whitespace-nowrap">
                      {formatNaira(product.basePrice)}
                    </span>
                    <LiquidCartButton
                      count={getProductBagCount(product.slug)}
                      onAdd={() => addToCart(product, 'L')}
                      ariaLabel={`Add ${product.name} to bag`}
                    />
                  </div>
                </LiquidCard>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
