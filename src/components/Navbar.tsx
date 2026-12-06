import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '../context/CartContext.tsx';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { WebsiteConfig } from '../types.ts';

export type AppRoute =
  | '/'
  | '/menu'
  | '/about'
  | '/gallery'
  | '/contact'
  | '/track'
  | '/reservations'
  | '/admin';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  config: WebsiteConfig;
  isPreview?: boolean;
}

const NAV_ITEMS: Array<{ label: string; route: AppRoute }> = [
  { label: 'Home', route: '/' },
  { label: 'Menu', route: '/menu' },
  { label: 'About', route: '/about' },
  { label: 'Gallery', route: '/gallery' },
  { label: 'Reservations', route: '/reservations' },
  { label: 'Contact', route: '/contact' },
  { label: 'Track Order', route: '/track' },
  { label: 'Admin', route: '/admin' },
];

export function Navbar({ currentRoute, onNavigate, config, isPreview = false }: NavbarProps) {
  const { totalCount, openCart } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const tokens = deriveThemeTokens(config);

  const visibleNavItems = isPreview
    ? NAV_ITEMS.filter((n) => n.route !== '/admin')
    : NAV_ITEMS;

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md transition-colors"
      style={{
        backgroundColor: tokens.isDarkCanvas
          ? `${tokens.bgColor}E8`
          : `${tokens.bgColor}F0`,
        borderColor: tokens.borderColor,
        color: tokens.textColor,
        fontFamily: tokens.bodyFont,
      }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Mark (Logo + Wordmark) */}
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="flex shrink-0 items-center gap-3 whitespace-nowrap text-left transition-opacity hover:opacity-85 focus-visible:outline-none"
        >
          {config.branding.logoUrl && (
            <img
              src={config.branding.logoUrl}
              alt={config.branding.brandName}
              referrerPolicy="no-referrer"
              style={{ height: `${tokens.logoHeightPx}px` }}
              className="w-auto object-contain"
            />
          )}
          <span
            className="text-lg font-semibold tracking-[0.14em] sm:text-xl"
            style={{
              fontFamily: tokens.headingFont,
              color: tokens.isDarkCanvas ? tokens.secondaryColor : tokens.textColor,
            }}
          >
            {config.branding.brandName}
          </span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-5 lg:flex"
        >
          {visibleNavItems.map((item) => {
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className="relative shrink-0 whitespace-nowrap py-1 text-xs font-medium tracking-wide transition-colors duration-200 xl:text-sm"
                style={{
                  color: active ? tokens.primaryColor : tokens.mutedTextColor,
                }}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px]"
                    style={{ backgroundColor: tokens.primaryColor }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Cart Action + Mobile Menu Toggle */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!isPreview) openCart();
            }}
            style={{
              backgroundColor: tokens.buttonColor,
              color: tokens.buttonTextColor,
              borderRadius: `${tokens.buttonRadiusPx}px`,
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap px-4 py-2 text-xs font-semibold tracking-[0.08em] uppercase transition-opacity duration-150 hover:opacity-90"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Cart</span>
            <span className="tabular-nums">({totalCount})</span>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            style={{ borderColor: tokens.borderColor, color: tokens.textColor }}
            className="inline-flex h-10 w-10 items-center justify-center border transition-opacity hover:opacity-80 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          style={{
            backgroundColor: tokens.surfaceBg,
            borderColor: tokens.borderColor,
          }}
          className="border-t px-4 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {visibleNavItems.map((item) => {
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  style={{
                    color: active ? tokens.primaryColor : tokens.textColor,
                    backgroundColor: active ? tokens.altSectionBg : 'transparent',
                  }}
                  className="flex min-h-[44px] items-center justify-between px-3 text-left text-sm font-medium transition-colors"
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
