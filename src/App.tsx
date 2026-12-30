import { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { DesktopSideNav, FloatingStoreDock } from './components/StoreChrome';
import { StoreProvider } from './context/StoreContext';
import { BagPage } from './pages/BagPage';
import { EntrancePage } from './pages/EntrancePage';
import { GalleryPage } from './pages/GalleryPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { SearchPage } from './pages/SearchPage';
import { StorePage } from './pages/StorePage';
import { View360Page } from './pages/View360Page';
import { WishlistPage } from './pages/WishlistPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <div key={location.pathname} className="page-liquid-enter">
      <Routes location={location}>
        <Route path="/" element={<EntrancePage />} />
        <Route path="/store" element={<StorePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/perfume/:slug" element={<ProductDetailPage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/gallery/:slug" element={<GalleryPage />} />
        <Route path="/view-360/:slug" element={<View360Page />} />
        <Route path="/bag" element={<BagPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <ScrollToTop />
        <AnimatedRoutes />
        {/* Mounted outside animated route wrappers so fixed nav stays viewport-locked on all breakpoints */}
        <DesktopSideNav />
        <FloatingStoreDock />
      </StoreProvider>
    </BrowserRouter>
  );
}
