import { useMemo, useState } from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BottlePhoto } from '../components/BottlePhoto';
import { HeartButton } from '../components/HeartButton';
import { LiquidCard } from '../components/LiquidCard';
import { LiquidCartButton } from '../components/LiquidCartButton';
import {
  CATALOG_PRICE_MAX,
  CATALOG_PRICE_MIN,
  LiquidFilterBar,
  type CatalogSort,
} from '../components/LiquidFilterBar';
import { useStore } from '../context/StoreContext';
import {
  PERFUME_CATALOG,
  POPULAR_SEARCHES,
  formatNaira,
  type ScentCategory,
} from '../data/perfumes';
import { useFlipGrid } from '../hooks/useFlipGrid';

const TILTS = ['-rotate-4', 'rotate-4', '-rotate-3', 'rotate-5'];

export function SearchPage() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ScentCategory>('All');
  const [priceRange, setPriceRange] = useState<[number, number]>([
    CATALOG_PRICE_MIN,
    CATALOG_PRICE_MAX,
  ]);
  const [sortBy, setSortBy] = useState<CatalogSort>('featured');
  const { cart, addToCart, toggleWishlist, isWishlisted, cartCount, bagPulseAt } =
    useStore();

  const getProductBagCount = (slug: string) =>
    cart.reduce((sum, item) => (item.slug === slug ? sum + item.quantity : sum), 0);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cleanQ = q.replace(/\bperfumes?\b/g, '').trim();
    const target = cleanQ || q;

    const filtered = PERFUME_CATALOG.filter((p) => {
      const catOk =
        selectedCategory === 'All' || p.category === selectedCategory;
      const priceOk =
        p.basePrice >= priceRange[0] && p.basePrice <= priceRange[1];
      if (!catOk || !priceOk) return false;
      if (!target) return true;
      return (
        p.name.toLowerCase().includes(target) ||
        p.category.toLowerCase().includes(target) ||
        p.tagline.toLowerCase().includes(target) ||
        p.notes.top.some((n) => n.toLowerCase().includes(target)) ||
        p.notes.heart.some((n) => n.toLowerCase().includes(target)) ||
        p.notes.base.some((n) => n.toLowerCase().includes(target))
      );
    });

    if (sortBy === 'price-asc') {
      return [...filtered].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortBy === 'price-desc') {
      return [...filtered].sort((a, b) => b.basePrice - a.basePrice);
    }
    if (sortBy === 'name-asc') {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    return filtered;
  }, [query, selectedCategory, priceRange, sortBy]);

  const flipSignature = `${query}|${selectedCategory}|${priceRange[0]}-${priceRange[1]}|${sortBy}|${matches.map((p) => p.slug).join(',')}`;
  const gridRef = useFlipGrid(flipSignature);

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('All');
    setPriceRange([CATALOG_PRICE_MIN, CATALOG_PRICE_MAX]);
    setSortBy('featured');
  };

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#161616] pb-28 lg:pb-12 lg:pl-[224px]">
      <header className="w-full max-w-[1000px] mx-auto px-3 sm:px-5 lg:px-8 pt-5 pb-3.5 flex items-center justify-between gap-4">
        <h1 className="text-[21px] sm:text-[22px] font-semibold tracking-tight text-[#161616]">
          Search
        </h1>
        <Link
          to="/bag"
          data-bag-target="true"
          data-bag-role="header"
          aria-label={`Shopping bag, ${cartCount} items`}
          className="spring-press lg:hidden relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#ECECEC] inline-flex items-center justify-center shrink-0"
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
      </header>

      <main className="w-full max-w-[1000px] mx-auto px-3 sm:px-5 lg:px-8 flex flex-col gap-5 sm:gap-6">
        <div className="w-full h-13 pl-2 pr-4 rounded-full bg-white border border-[#EBEBEB] flex items-center gap-3 focus-within:border-[#9E142C] transition-colors">
          <span className="w-9 h-9 rounded-full bg-[#9E142C] text-white inline-flex items-center justify-center shrink-0">
            <Search className="w-4 h-4" strokeWidth={2} />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fragrance, scent family, or note"
            aria-label="Search perfumes"
            className="flex-1 bg-transparent text-[14px] text-[#161616] placeholder:text-[#8E8E8E] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[12px] font-medium text-[#777777] hover:text-[#161616]"
            >
              Clear
            </button>
          )}
        </div>

        <LiquidFilterBar
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          priceRange={priceRange}
          onPriceChange={setPriceRange}
          sortBy={sortBy}
          onSortChange={setSortBy}
          resultCount={matches.length}
          totalCount={PERFUME_CATALOG.length}
          onReset={resetFilters}
          defaultPriceOpen
        />

        {!query.trim() && selectedCategory === 'All' && (
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[14px] font-medium text-[#707070]">
              Popular Searches
            </h2>
            <div className="flex flex-col gap-2">
              {POPULAR_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="spring-press w-full px-4 py-3.5 rounded-[14px] bg-white border border-[#ECECEC] text-left text-[14px] font-medium text-[#161616] hover:border-[#9E142C]"
                >
                  {term}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="text-[17px] font-semibold tracking-tight text-[#161616]">
            {query.trim() || selectedCategory !== 'All' ? 'Results' : 'Suggests'}
          </h2>

          {matches.length === 0 ? (
            <div className="bg-white rounded-[22px] border border-[#ECECEC] p-10 text-center flex flex-col items-center gap-3 page-liquid-enter">
              <p className="text-[14px] text-[#707070]">
                No fragrances matched your current search and filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="spring-press px-5 py-2 rounded-full bg-[#9E142C] text-white text-[13px] font-medium hover:bg-[#831024]"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div
              ref={gridRef}
              className="grid grid-cols-2 md:grid-cols-3 gap-x-2.5 sm:gap-x-4 gap-y-11 pt-8"
            >
              {matches.map((product, idx) => {
                const liked = isWishlisted(product.slug);
                const tilt = TILTS[idx % TILTS.length];
                return (
                  <LiquidCard
                    key={product.slug}
                    flipId={product.slug}
                    className="relative overflow-visible bg-white rounded-[20px] sm:rounded-[22px] border border-[#ECECEC] hover:border-[#DCD2D4] transition-colors px-2.5 sm:px-3.5 pb-3 sm:pb-4 pt-2 flex flex-col justify-between gap-2"
                  >
                    <HeartButton
                      liked={liked}
                      onToggle={() => toggleWishlist(product.slug)}
                      ariaLabel="Toggle wishlist"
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
        </section>
      </main>
    </div>
  );
}
