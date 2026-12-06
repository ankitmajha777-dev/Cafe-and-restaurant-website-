import { useCallback, useEffect, useState } from 'react';
import { CartDrawer } from './components/CartDrawer.tsx';
import { Footer } from './components/Footer.tsx';
import { AppRoute, Navbar } from './components/Navbar.tsx';
import { PreviewRoute } from './components/StudioLivePreview.tsx';
import { CartProvider, useCart } from './context/CartContext.tsx';
import { resolveAssetUrl } from './lib/format.ts';
import { createDefaultWebsiteConfig, normalizeWebsiteConfig } from './lib/websiteDefaults.ts';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { GalleryPage } from './pages/GalleryPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { MenuPage } from './pages/MenuPage.tsx';
import { ReservationPage } from './pages/ReservationPage.tsx';
import { TrackOrderPage } from './pages/TrackOrderPage.tsx';
import { Category, MenuItem, WebsiteConfig } from './types.ts';

function getBasePrefix(): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  return baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
}

function stripBasePath(pathname: string): string {
  const prefix = getBasePrefix();
  if (prefix && pathname.startsWith(prefix)) {
    const rest = pathname.slice(prefix.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  return pathname;
}

function parseLocationState(): { route: AppRoute; qrCode: string | null } {
  const path = stripBasePath(window.location.pathname);
  if (path.startsWith('/menu/')) {
    const code = decodeURIComponent(path.slice('/menu/'.length)).split('/')[0]?.trim();
    if (code) {
      return { route: '/menu', qrCode: code.toUpperCase() };
    }
  }
  if (
    path === '/menu' ||
    path === '/about' ||
    path === '/gallery' ||
    path === '/contact' ||
    path === '/track' ||
    path === '/reservations' ||
    path === '/admin'
  ) {
    return { route: path, qrCode: null };
  }
  return { route: '/', qrCode: null };
}

function StudioPreviewBridge() {
  const [config, setConfig] = useState<WebsiteConfig>(() =>
    createDefaultWebsiteConfig('dark-premium')
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [route, setRoute] = useState<PreviewRoute>('/');

  useEffect(() => {
    // Load initial published data so preview has real catalog immediately
    Promise.all([
      fetch('/api/website-config').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/menu').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([siteData, menuData]) => {
      if (siteData?.config) {
        setConfig((curr) => (curr ? normalizeWebsiteConfig(siteData.config) : curr));
      }
      if (menuData) {
        setCategories(menuData.categories || []);
        setItems(menuData.items || []);
      }
    });

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'STUDIO_PREVIEW_UPDATE') {
        if (data.config) setConfig(normalizeWebsiteConfig(data.config));
        if (Array.isArray(data.categories)) setCategories(data.categories);
        if (Array.isArray(data.items)) setItems(data.items);
        if (typeof data.route === 'string') setRoute(data.route as PreviewRoute);
      }
    };

    window.addEventListener('message', handleMessage);
    window.parent?.postMessage({ type: 'STUDIO_PREVIEW_READY' }, window.location.origin);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handlePreviewNavigate = useCallback((nextRoute: AppRoute) => {
    if (nextRoute === '/admin') return;
    setRoute(nextRoute as PreviewRoute);
    window.parent?.postMessage(
      { type: 'STUDIO_PREVIEW_ROUTE', route: nextRoute },
      window.location.origin
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div
      className="flex min-h-screen flex-col transition-colors"
      style={{
        backgroundColor: config.branding.backgroundColor,
        color: config.branding.textColor,
      }}
    >
      <Navbar
        currentRoute={route}
        onNavigate={handlePreviewNavigate}
        config={config}
        isPreview
      />
      <div className="flex-1">
        {route === '/' && (
          <HomePage
            categories={categories}
            items={items}
            loading={false}
            onNavigate={handlePreviewNavigate}
            config={config}
            isPreview
          />
        )}
        {route === '/menu' && (
          <MenuPage
            categories={categories}
            items={items}
            loading={false}
            error={null}
            onRetry={() => {}}
            config={config}
            isPreview
          />
        )}
        {route === '/about' && (
          <AboutPage config={config} onNavigate={handlePreviewNavigate} />
        )}
        {route === '/gallery' && <GalleryPage config={config} />}
        {route === '/contact' && (
          <ContactPage config={config} onNavigate={handlePreviewNavigate} isPreview />
        )}
        {route === '/reservations' && <ReservationPage config={config} isPreview />}
        {route === '/track' && <TrackOrderPage config={config} />}
      </div>
      <Footer onNavigate={handlePreviewNavigate} config={config} isPreview />
    </div>
  );
}

function AppShell() {
  const [{ route, qrCode }, setLocState] = useState(parseLocationState);
  const { qrContext, setQrContext } = useCart();

  const [websiteConfig, setWebsiteConfig] = useState<WebsiteConfig>(() =>
    createDefaultWebsiteConfig('dark-premium')
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);

  const loadWebsiteConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/website-config', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.config) {
        setWebsiteConfig(normalizeWebsiteConfig(data.config));
      }
    } catch {
      // Keep current config if network hiccups
    }
  }, []);

  const loadMenu = useCallback(async () => {
    setLoadingMenu(true);
    setMenuError(null);
    try {
      if (qrCode) {
        const res = await fetch(`/api/qr/${encodeURIComponent(qrCode)}/menu`);
        const data = await res.json();
        if (!res.ok) {
          setQrContext(null);
          throw new Error(data.error || 'Failed to load QR menu.');
        }
        setQrContext({
          code: data.qrCode.code,
          name: data.qrCode.name,
          locationType: data.qrCode.locationType,
          tableNumber: data.qrCode.tableNumber,
          restaurantName: data.restaurant?.name,
        });
        setCategories(data.categories || []);
        setItems(data.items || []);
      } else {
        const res = await fetch('/api/menu');
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load menu catalog.');
        }
        setCategories(data.categories || []);
        setItems(data.items || []);
      }
    } catch (err: any) {
      setMenuError(err.message || 'Unable to load menu right now.');
    } finally {
      setLoadingMenu(false);
    }
  }, [qrCode, setQrContext]);

  useEffect(() => {
    loadWebsiteConfig();
  }, [loadWebsiteConfig]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  // Sync document title, meta description & dynamic favicon from branding settings
  useEffect(() => {
    const { branding } = websiteConfig;
    if (branding.brandName) {
      document.title = branding.tagline
        ? `${branding.brandName} — ${branding.tagline}`
        : branding.brandName;
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && branding.description) {
      metaDesc.setAttribute('content', branding.description);
    }
    if (branding.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = resolveAssetUrl(branding.faviconUrl);
    }
  }, [websiteConfig]);

  useEffect(() => {
    const onPopState = () => {
      const next = parseLocationState();
      setLocState(next);
      if (!next.qrCode && next.route === '/menu') {
        setQrContext(null);
      }
      if (next.route !== '/admin') {
        loadWebsiteConfig();
      }
    };
    const onFocus = () => {
      if (route !== '/admin') {
        loadWebsiteConfig();
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('focus', onFocus);
    };
  }, [route, setQrContext, loadWebsiteConfig]);

  const navigate = useCallback(
    (nextRoute: AppRoute, options?: { qrCode?: string | null }) => {
      const targetQr = options?.qrCode ?? null;
      const routePath =
        nextRoute === '/menu' && targetQr
          ? `/menu/${encodeURIComponent(targetQr)}`
          : nextRoute;
      const targetPath = `${getBasePrefix()}${routePath}`;

      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      if (nextRoute === '/menu' && !targetQr) {
        setQrContext(null);
      }
      if (nextRoute !== '/admin') {
        loadWebsiteConfig();
      }
      setLocState({ route: nextRoute, qrCode: targetQr });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setQrContext, loadWebsiteConfig]
  );

  return (
    <div
      className="flex min-h-screen flex-col transition-colors"
      style={
        route === '/admin'
          ? undefined
          : {
              backgroundColor: websiteConfig.branding.backgroundColor,
              color: websiteConfig.branding.textColor,
            }
      }
    >
      {route !== '/admin' && (
        <Navbar currentRoute={route} onNavigate={navigate} config={websiteConfig} />
      )}

      <div className="flex-1">
        {route === '/' && (
          <HomePage
            categories={categories}
            items={items}
            loading={loadingMenu}
            onNavigate={navigate}
            config={websiteConfig}
          />
        )}
        {route === '/menu' && (
          <MenuPage
            categories={categories}
            items={items}
            loading={loadingMenu}
            error={menuError}
            onRetry={loadMenu}
            qrContext={qrCode ? qrContext : null}
            onExitQrMode={() => navigate('/menu', { qrCode: null })}
            config={websiteConfig}
          />
        )}
        {route === '/about' && (
          <AboutPage config={websiteConfig} onNavigate={navigate} />
        )}
        {route === '/gallery' && <GalleryPage config={websiteConfig} />}
        {route === '/contact' && (
          <ContactPage config={websiteConfig} onNavigate={navigate} />
        )}
        {route === '/track' && <TrackOrderPage config={websiteConfig} />}
        {route === '/reservations' && <ReservationPage config={websiteConfig} />}
        {route === '/admin' && (
          <AdminPage
            onNavigate={navigate}
            onMenuMutated={loadMenu}
            onOpenQrMenu={(code) => navigate('/menu', { qrCode: code })}
            onWebsitePublished={loadWebsiteConfig}
          />
        )}
      </div>

      {route !== '/admin' && <Footer onNavigate={navigate} config={websiteConfig} />}
      <CartDrawer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  const isStudioPreviewFrame =
    typeof window !== 'undefined' && stripBasePath(window.location.pathname) === '/__preview';

  return (
    <CartProvider>
      {isStudioPreviewFrame ? <StudioPreviewBridge /> : <AppShell />}
    </CartProvider>
  );
}
