import { useMemo, useState } from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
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
  PERFUME_CATEGORIES,
  formatNaira,
  type PerfumeProduct,
  type ScentCategory,
} from '../data/perfumes';
import { useFlipGrid } from '../hooks/useFlipGrid';

const CATEGORY_PREVIEW_SLUG: Record<Exclude<ScentCategory, 'All'>, string> = {
  Luxury: 'yours-truly',
  Unisex: 'perfect-for-you',
  Floral: 'pivoine-blanche',
  Oriental: 'ambre-velours',
  Citrus: 'soleil-neroli',
  Gothic: 'morticia',
};

const CARD_TILTS = [
  '-rotate-6',
  'rotate-6',
  '-rotate-3',
  'rotate-5',
  '-rotate-4',
  'rotate-4',
  '-rotate-5',
];

export function StorePage() {
  const navigate = useNavigate();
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

  const popularProducts = useMemo(
    () => [
      PERFUME_CATALOG[1],
      PERFUME_CATALOG[0],
      PERFUME_CATALOG[2],
      PERFUME_CATALOG[5],
      PERFUME_CATALOG[3],
    ],
    [],
  );

  const filteredCatalog = useMemo(() => {
    const list = PERFUME_CATALOG.filter((p) => {
      const catOk =
        selectedCategory === 'All' || p.category === selectedCategory;
      const priceOk =
        p.basePrice >= priceRange[0] && p.basePrice <= priceRange[1];
      return catOk && priceOk;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.basePrice - a.basePrice);
    }
    if (sortBy === 'name-asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [selectedCategory, priceRange, sortBy]);

  const flipSignature = `${selectedCategory}|${priceRange[0]}-${priceRange[1]}|${sortBy}|${filteredCatalog.map((p) => p.slug).join(',')}`;
  const catalogGridRef = useFlipGrid(flipSignature);

  const productBySlug = (slug: string): PerfumeProduct =>
    PERFUME_CATALOG.find((p) => p.slug === slug) ?? PERFUME_CATALOG[0];

  const resetFilters = () => {
    setSelectedCategory('All');
    setPriceRange([CATALOG_PRICE_MIN, CATALOG_PRICE_MAX]);
    setSortBy('featured');
  };

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#161616] pb-28 lg:pb-12 lg:pl-[224px]">
      <header className="lg:hidden w-full max-w-[1160px] mx-auto px-3 sm:px-5 pt-3.5 pb-2.5 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="font-[family-name:var(--font-display)] text-[24px] font-semibold tracking-tight text-[#161616] whitespace-nowrap shrink-0"
        >
          Scentz
        </Link>

        <Link
          to="/bag"
          data-bag-target="true"
          data-bag-role="header"
          aria-label={`Shopping bag, ${cartCount} items`}
          className="spring-press relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#ECECEC] inline-flex items-center justify-center shrink-0 hover:bg-[#FAFAFA]"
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

      <main className="w-full max-w-[1160px] mx-auto lg:pt-7 flex flex-col gap-6 sm:gap-7">
        {/* Search pill & circular scent family shortcuts */}
        <div className="px-3 sm:px-5 lg:px-8 flex flex-col gap-5 sm:gap-7">
          <button
            type="button"
            onClick={() => navigate('/search')}
            aria-label="Open search"
            className="spring-press w-full h-14 pl-2 pr-5 rounded-full bg-white border border-[#EBEBEB] flex items-center gap-3 text-left cursor-text"
          >
            <span className="w-10 h-10 rounded-full bg-[#9E142C] text-white inline-flex items-center justify-center shrink-0">
              <Search className="w-[17px] h-[17px]" strokeWidth={2} />
            </span>
            <span className="text-[14px] text-[#7A7A7A] font-normal">Search</span>
          </button>

          <section
            aria-label="Scent families"
            className="overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0"
          >
            <div className="flex items-start gap-3.5 sm:gap-5 min-w-max">
              {PERFUME_CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                const preview = productBySlug(CATEGORY_PREVIEW_SLUG[category]);
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() =>
                      setSelectedCategory((prev) =>
                        prev === category ? 'All' : category,
                      )
                    }
                    className="spring-press flex flex-col items-center gap-2 shrink-0 focus-visible:outline-none"
                  >
                    <span
                      className={`w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-white flex items-center justify-center p-1.5 overflow-hidden border-2 transition-[border-color,transform] duration-300 ease-[cubic-bezier(0.22,1.38,0.36,1)] ${
                        active
                          ? 'border-[#9E142C] scale-105'
                          : 'border-[#ECECEC] scale-100'
                      }`}
                    >
                      <BottlePhoto
                        product={preview}
                        angle="front"
                        shape="circle"
                        className="w-full h-full object-contain"
                        alt={category}
                      />
                    </span>
                    <span
                      className={`text-[12px] font-medium whitespace-nowrap transition-colors ${
                        active ? 'text-[#9E142C]' : 'text-[#444444]'
                      }`}
                    >
                      {category}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Popular Products horizontal carousel with pointer-reactive magnetic cards */}
        <section className="flex flex-col gap-1">
          <div className="px-3 sm:px-5 lg:px-8 flex items-center justify-between">
            <h2 className="text-[18px] sm:text-[19px] font-semibold tracking-tight text-[#161616]">
              Popular Products
            </h2>
            <a
              href="#catalog"
              onClick={(e) => {
                e.preventDefault();
                resetFilters();
                document
                  .getElementById('catalog')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="text-[13px] font-medium text-[#666666] hover:text-[#161616] transition-colors"
            >
              See all
            </a>
          </div>

          <div className="flex gap-3 sm:gap-5 overflow-x-auto snap-x snap-proximity no-scrollbar scroll-pl-3 scroll-pr-3 sm:scroll-pl-5 sm:scroll-pr-5 lg:scroll-pl-8 lg:scroll-pr-8 px-3 sm:px-5 lg:px-8 pt-14 pb-3">
            {popularProducts.map((product, idx) => {
              const liked = isWishlisted(product.slug);
              const tilt = CARD_TILTS[idx % CARD_TILTS.length];
              return (
                <LiquidCard
                  key={product.slug}
                  className="snap-start shrink-0 w-[68vw] max-w-[260px] sm:w-[235px] relative overflow-visible bg-white rounded-[24px] border border-[#ECECEC] hover:border-[#DCD2D4] transition-colors px-4 pb-4 pt-3 flex flex-col justify-between"
                >
                  <HeartButton
                    liked={liked}
                    withCircle
                    onToggle={() => toggleWishlist(product.slug)}
                    ariaLabel={
                      liked
                        ? `Remove ${product.name} from wishlist`
                        : `Save ${product.name} to wishlist`
                    }
                    className="absolute top-3.5 right-3.5 z-20"
                  />

                  <Link
                    to={`/perfume/${product.slug}`}
                    className="relative z-10 -mt-16 h-[200px] w-full flex items-center justify-center focus-visible:outline-none"
                  >
                    <div
                      data-liquid-bottle
                      className="w-full h-full flex items-center justify-center"
                    >
                      <BottlePhoto
                        product={product}
                        angle={idx % 2 === 0 ? 'front' : 'hero-34'}
                        className={`w-full h-full object-contain ${tilt}`}
                        alt={`${product.brand} ${product.name}`}
                      />
                    </div>
                  </Link>

                  <div className="flex items-end justify-between gap-2 pt-2">
                    <Link to={`/perfume/${product.slug}`} className="min-w-0">
                      <p className="text-[13.5px] font-medium text-[#161616] truncate leading-tight">
                        {product.name}
                      </p>
                      <p className="text-[13px] font-semibold text-[#161616] tabular-nums mt-0.5">
                        {formatNaira(product.basePrice)}
                      </p>
                    </Link>
                    <LiquidCartButton
                      variant="icon"
                      count={getProductBagCount(product.slug)}
                      onAdd={() => addToCart(product, 'L')}
                      ariaLabel={`Add ${product.name} to bag`}
                    />
                  </div>
                </LiquidCard>
              );
            })}
            <div className="shrink-0 w-1" aria-hidden="true" />
          </div>
        </section>

        {/* Clean Online Catalog with liquid scent-family & price filtering + FLIP layout morph */}
        <section
          id="catalog"
          className="px-3 sm:px-5 lg:px-8 flex flex-col gap-4 scroll-mt-6"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[18px] sm:text-[19px] font-semibold tracking-tight text-[#161616]">
              Catalog
            </h2>
            <Link
              to="/gallery/perfect-for-you"
              className="text-[13px] font-medium text-[#666666] hover:text-[#161616] whitespace-nowrap"
            >
              Photos View
            </Link>
          </div>

          <LiquidFilterBar
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            priceRange={priceRange}
            onPriceChange={setPriceRange}
            sortBy={sortBy}
            onSortChange={setSortBy}
            resultCount={filteredCatalog.length}
            totalCount={PERFUME_CATALOG.length}
            onReset={resetFilters}
          />

          {filteredCatalog.length === 0 ? (
            <div className="bg-white rounded-[24px] border border-[#ECECEC] px-6 py-12 text-center flex flex-col items-center gap-3 page-liquid-enter">
              <p className="text-[15px] font-semibold text-[#161616]">
                No fragrances match this filter.
              </p>
              <p className="text-[13px] text-[#707070] max-w-[300px]">
                Try widening your price range or choosing another scent family.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="spring-press mt-1 px-6 py-2.5 rounded-full bg-[#9E142C] text-white text-[13px] font-medium hover:bg-[#831024]"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div
              ref={catalogGridRef}
              className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-2.5 sm:gap-x-4 lg:gap-x-5 gap-y-11 pt-8"
            >
              {filteredCatalog.map((product, idx) => {
                const liked = isWishlisted(product.slug);
                const tilt = CARD_TILTS[(idx + 1) % CARD_TILTS.length];
                return (
                  <LiquidCard
                    key={product.slug}
                    flipId={product.slug}
                    className="relative overflow-visible bg-white rounded-[20px] sm:rounded-[22px] border border-[#ECECEC] hover:border-[#DCD2D4] transition-colors px-2.5 sm:px-3.5 pb-3 sm:pb-4 pt-2 flex flex-col justify-between gap-2"
                  >
                    <HeartButton
                      liked={liked}
                      onToggle={() => toggleWishlist(product.slug)}
                      ariaLabel={
                        liked
                          ? `Remove ${product.name} from wishlist`
                          : `Save ${product.name} to wishlist`
                      }
                      className="absolute top-2.5 right-2.5 z-20"
                    />

                    <Link
                      to={`/perfume/${product.slug}`}
                      className="-mt-10 h-[150px] w-full flex items-center justify-center focus-visible:outline-none"
                    >
                      <div
                        data-liquid-bottle
                        className="w-full h-full flex items-center justify-center"
                      >
                        <BottlePhoto
                          product={product}
                          angle={idx % 2 === 0 ? 'hero-34' : 'front'}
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
                        className="text-[14px] font-semibold text-[#161616] truncate leading-snug"
                      >
                        {product.name}
                      </Link>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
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
