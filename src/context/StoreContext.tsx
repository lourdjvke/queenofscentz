import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getPerfumeBySlug, type PerfumeProduct } from '../data/perfumes';

export interface CartItem {
  slug: string;
  sizeLabel: string;
  volume: string;
  unitPrice: number;
  quantity: number;
}

interface StoreContextValue {
  cart: CartItem[];
  wishlist: string[];
  cartCount: number;
  cartSubtotal: number;
  bagPulseAt: number;
  pulseBag: () => void;
  addToCart: (product: PerfumeProduct, sizeLabel?: string) => void;
  updateCartQty: (slug: string, sizeLabel: string, delta: number) => void;
  removeFromCart: (slug: string, sizeLabel: string) => void;
  clearCart: () => void;
  toggleWishlist: (slug: string) => void;
  isWishlisted: (slug: string) => boolean;
}

const CART_KEY = 'rj_perfume_cart_v1';
const WISHLIST_KEY = 'rj_perfume_wishlist_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function hydrateCart(): CartItem[] {
  const stored = readStorage<CartItem[]>(CART_KEY, []);
  return stored.map((item) => {
    const product = getPerfumeBySlug(item.slug);
    const size =
      product.sizes.find((s) => s.label === item.sizeLabel) ??
      product.sizes[2] ??
      product.sizes[0];
    if (item.unitPrice !== size.price) {
      return { ...item, unitPrice: size.price, volume: size.volume };
    }
    return item;
  });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>(hydrateCart);
  const [wishlist, setWishlist] = useState<string[]>(() =>
    readStorage<string[]>(WISHLIST_KEY, [
      'yours-truly',
      'perfect-for-you',
      'morticia',
      'pivoine-blanche',
    ]),
  );
  const [bagPulseAt, setBagPulseAt] = useState(0);
  const pulseBag = useCallback(() => {
    setBagPulseAt(Date.now());
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore storage errors
    }
  }, [wishlist]);

  // Same product + same size increments quantity; different sizes remain separate line items
  const addToCart = useCallback(
    (product: PerfumeProduct, sizeLabel?: string) => {
      const chosenSize =
        product.sizes.find((s) => s.label === sizeLabel) ??
        product.sizes[2] ??
        product.sizes[0];
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.slug === product.slug && i.sizeLabel === chosenSize.label,
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
          return next;
        }
        return [
          ...prev,
          {
            slug: product.slug,
            sizeLabel: chosenSize.label,
            volume: chosenSize.volume,
            unitPrice: chosenSize.price,
            quantity: 1,
          },
        ];
      });
    },
    [],
  );

  const updateCartQty = useCallback(
    (slug: string, sizeLabel: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) =>
            item.slug === slug && item.sizeLabel === sizeLabel
              ? { ...item, quantity: item.quantity + delta }
              : item,
          )
          .filter((item) => item.quantity > 0),
      );
    },
    [],
  );

  const removeFromCart = useCallback((slug: string, sizeLabel: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.slug === slug && item.sizeLabel === sizeLabel),
      ),
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback((slug: string) => {
    setWishlist((prev) =>
      prev.includes(slug) ? prev.filter((id) => id !== slug) : [...prev, slug],
    );
  }, []);

  const isWishlisted = useCallback(
    (slug: string) => wishlist.includes(slug),
    [wishlist],
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      cart,
      wishlist,
      cartCount,
      cartSubtotal,
      bagPulseAt,
      pulseBag,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
    }),
    [
      cart,
      wishlist,
      cartCount,
      cartSubtotal,
      bagPulseAt,
      pulseBag,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
