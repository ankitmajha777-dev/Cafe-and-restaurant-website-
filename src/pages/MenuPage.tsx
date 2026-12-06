import { Minus, Plus, QrCode, Search, ShoppingBag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DishVisual } from '../components/DishVisual.tsx';
import { useCart } from '../context/CartContext.tsx';
import { formatINR } from '../lib/format.ts';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { Category, MenuItem, QrMenuContext, WebsiteConfig } from '../types.ts';

interface MenuPageProps {
  categories: Category[];
  items: MenuItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  qrContext?: QrMenuContext | null;
  onExitQrMode?: () => void;
  config: WebsiteConfig;
  isPreview?: boolean;
}

export function MenuPage({
  categories,
  items,
  loading,
  error,
  onRetry,
  qrContext,
  onExitQrMode,
  config,
  isPreview = false,
}: MenuPageProps) {
  const { items: cartItems, addItem, updateQuantity, openCart, totalCount, subtotal } = useCart();
  const tokens = deriveThemeTokens(config);
  const { menuPage } = config.content;

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [dietaryFilter, setDietaryFilter] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const cartQtyMap = useMemo(
    () => new Map(cartItems.map((ci) => [ci.menuItem.id, ci.quantity])),
    [cartItems]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategoryId !== 'all' && item.categoryId !== selectedCategoryId) {
        return false;
      }
      if (dietaryFilter === 'veg' && !item.isVeg) return false;
      if (dietaryFilter === 'non-veg' && item.isVeg) return false;
      if (q) {
        const catName = item.categoryId ? (categoryNameById.get(item.categoryId) || '').toLowerCase() : '';
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          catName.includes(q)
        );
      }
      return true;
    });
  }, [items, selectedCategoryId, dietaryFilter, searchQuery, categoryNameById]);

  const gridColsClass =
    config.layout.cardLayout === 'grid-4'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : config.layout.cardLayout === 'minimal-list'
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div
      className="min-h-[80vh] pb-24 pt-12"
      style={{
        backgroundColor: tokens.bgColor,
        color: tokens.textColor,
        fontFamily: tokens.bodyFont,
      }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* QR Station Context Strip */}
        {qrContext && (
          <div
            className="mb-8 flex flex-wrap items-center justify-between gap-4 border px-5 py-4"
            style={{
              borderColor: tokens.primaryColor,
              backgroundColor: tokens.cardBg,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center border"
                style={{
                  borderColor: tokens.primaryColor,
                  backgroundColor: tokens.bgColor,
                  color: tokens.primaryColor,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <p
                  className="text-[11px] font-semibold tracking-[0.18em] uppercase"
                  style={{ color: tokens.primaryColor }}
                >
                  QR Table Ordering Active · {qrContext.code}
                </p>
                <p
                  className="mt-0.5 text-xl font-semibold"
                  style={{ fontFamily: tokens.headingFont }}
                >
                  {qrContext.name}
                </p>
                <p className="text-xs" style={{ color: tokens.mutedTextColor }}>
                  {qrContext.tableNumber ? `Station ${qrContext.tableNumber} · ` : ''}
                  Orders placed here dispatch directly to our kitchen for your table.
                </p>
              </div>
            </div>
            {onExitQrMode && (
              <button
                type="button"
                onClick={onExitQrMode}
                style={{
                  borderColor: tokens.borderColor,
                  color: tokens.mutedTextColor,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
                className="border px-3.5 py-2 text-xs transition-opacity hover:opacity-80"
              >
                Switch to Standard Menu
              </button>
            )}
          </div>
        )}

        {/* Page Header */}
        <div className="border-b pb-8" style={{ borderColor: tokens.borderColor }}>
          <p
            className="text-xs font-semibold tracking-[0.2em] uppercase"
            style={{ color: tokens.primaryColor }}
          >
            {menuPage.eyebrow}
          </p>
          <div className="mt-2 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1
                className={`font-semibold ${tokens.sectionTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {menuPage.title}
              </h1>
              <p className="mt-2 max-w-2xl text-sm" style={{ color: tokens.mutedTextColor }}>
                {qrContext ? `Serving directly to ${qrContext.name}.` : menuPage.subtitle}
              </p>
            </div>
            {totalCount > 0 && !isPreview && (
              <button
                type="button"
                onClick={openCart}
                style={{
                  backgroundColor: tokens.buttonColor,
                  color: tokens.buttonTextColor,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-3 px-5 py-2.5 text-xs font-semibold tracking-wider uppercase transition-opacity hover:opacity-90"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>View Basket ({totalCount})</span>
                <span className="font-mono tabular-nums">· {formatINR(subtotal)}</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mt-8 space-y-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: tokens.mutedTextColor }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes, truffle, wagyu, espresso..."
                aria-label="Search menu items"
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.inputBg,
                  color: tokens.textColor,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="w-full border py-2.5 pl-10 pr-4 text-sm focus:outline-none"
              />
            </div>

            <div
              className="inline-flex w-fit items-center gap-1 border p-1"
              style={{
                borderColor: tokens.borderColor,
                backgroundColor: tokens.surfaceBg,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              {(
                [
                  { id: 'all', label: 'All Plates' },
                  { id: 'veg', label: 'Vegetarian' },
                  { id: 'non-veg', label: 'Non-Veg' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDietaryFilter(opt.id)}
                  style={{
                    backgroundColor:
                      dietaryFilter === opt.id ? tokens.buttonColor : 'transparent',
                    color:
                      dietaryFilter === opt.id ? tokens.buttonTextColor : tokens.mutedTextColor,
                    borderRadius: `${Math.max(0, tokens.buttonRadiusPx - 2)}px`,
                  }}
                  className="min-h-[36px] whitespace-nowrap px-4 text-xs font-semibold tracking-wider uppercase transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Menu categories"
            className="flex flex-wrap items-center gap-2 border-b pb-4"
            style={{ borderColor: tokens.borderColor }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategoryId === 'all'}
              onClick={() => setSelectedCategoryId('all')}
              style={{
                backgroundColor: selectedCategoryId === 'all' ? tokens.buttonColor : tokens.cardBg,
                color: selectedCategoryId === 'all' ? tokens.buttonTextColor : tokens.textColor,
                borderColor: selectedCategoryId === 'all' ? tokens.buttonColor : tokens.borderColor,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
              className="min-h-[40px] whitespace-nowrap border px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-opacity"
            >
              All Courses
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategoryId === cat.id}
                onClick={() => setSelectedCategoryId(cat.id)}
                style={{
                  backgroundColor:
                    selectedCategoryId === cat.id ? tokens.buttonColor : tokens.cardBg,
                  color:
                    selectedCategoryId === cat.id ? tokens.buttonTextColor : tokens.textColor,
                  borderColor:
                    selectedCategoryId === cat.id ? tokens.buttonColor : tokens.borderColor,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
                className="min-h-[40px] whitespace-nowrap border px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-opacity"
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Content States */}
        {error ? (
          <div className="mt-12 border border-[#DC2626]/40 bg-[#DC2626]/10 p-8 text-center">
            <p className="text-sm text-[#FCA5A5]">{error}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onRetry}
                style={{ borderColor: tokens.primaryColor, color: tokens.primaryColor }}
                className="border px-5 py-2 text-xs font-semibold tracking-wider uppercase"
              >
                Retry Loading Menu
              </button>
              {onExitQrMode && (
                <button
                  type="button"
                  onClick={onExitQrMode}
                  style={{ borderColor: tokens.borderColor }}
                  className="border px-5 py-2 text-xs font-semibold tracking-wider uppercase"
                >
                  Open Main Menu
                </button>
              )}
            </div>
          </div>
        ) : loading ? (
          <div className={`mt-10 grid gap-6 ${gridColsClass}`}>
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-[400px] animate-pulse border"
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div
            className="mt-12 border p-12 text-center"
            style={{
              borderColor: tokens.borderColor,
              backgroundColor: tokens.cardBg,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <p
              className="text-2xl"
              style={{ fontFamily: tokens.headingFont, color: tokens.primaryColor }}
            >
              No dishes match your filter
            </p>
            <p className="mt-2 text-sm" style={{ color: tokens.mutedTextColor }}>
              Try clearing your search query or selecting All Courses.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                setDietaryFilter('all');
                setSearchQuery('');
              }}
              style={{
                borderColor: tokens.primaryColor,
                color: tokens.primaryColor,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
              className="mt-5 border px-5 py-2 text-xs font-semibold tracking-wider uppercase"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className={`mt-10 grid gap-6 ${gridColsClass}`}>
            {filteredItems.map((dish) => {
              const catName = dish.categoryId ? categoryNameById.get(dish.categoryId) : 'Atelier';
              const qtyInCart = cartQtyMap.get(dish.id) || 0;
              const isMinimalRow = config.layout.cardLayout === 'minimal-list';

              return (
                <article
                  key={dish.id}
                  style={{
                    borderColor: tokens.borderColor,
                    backgroundColor: tokens.cardBg,
                    borderRadius: `${tokens.cardRadiusPx}px`,
                  }}
                  className={`group flex border transition-colors duration-200 ${
                    isMinimalRow ? 'flex-row items-center gap-4 p-4' : 'flex-col overflow-hidden'
                  }`}
                >
                  <DishVisual
                    imageUrl={dish.imageUrl}
                    name={dish.name}
                    categoryName={catName}
                    compact={isMinimalRow}
                    className={
                      isMinimalRow
                        ? 'h-24 w-24 shrink-0 overflow-hidden'
                        : `${tokens.imageAspectClass} w-full border-b`
                    }
                  />

                  <div className={`flex flex-1 flex-col ${isMinimalRow ? '' : 'p-6'}`}>
                    <div
                      className="flex items-center gap-2 text-xs"
                      style={{ color: tokens.mutedTextColor }}
                    >
                      <span>{catName}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          dish.isVeg
                            ? tokens.isDarkCanvas
                              ? 'text-[#86EFAC]'
                              : 'text-emerald-700'
                            : tokens.isDarkCanvas
                              ? 'text-[#FDBA74]'
                              : 'text-amber-700'
                        }
                      >
                        {dish.isVeg ? 'Veg' : 'Non-Veg'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{dish.prepTimeMinutes} min</span>
                    </div>

                    <h2
                      className="mt-2 text-2xl font-semibold leading-snug"
                      style={{ fontFamily: tokens.headingFont }}
                    >
                      {dish.name}
                    </h2>
                    <p
                      className="mt-2 flex-1 text-sm leading-relaxed"
                      style={{ color: tokens.mutedTextColor }}
                    >
                      {dish.description}
                    </p>

                    <div
                      className="mt-6 flex items-center justify-between border-t pt-4"
                      style={{ borderColor: tokens.borderColor }}
                    >
                      <span
                        className="font-mono text-lg font-medium tabular-nums"
                        style={{ color: tokens.primaryColor }}
                      >
                        {formatINR(dish.price)}
                      </span>

                      {qtyInCart > 0 && !isPreview ? (
                        <div
                          className="inline-flex items-center border"
                          style={{
                            borderColor: tokens.primaryColor,
                            backgroundColor: tokens.surfaceBg,
                            borderRadius: `${tokens.buttonRadiusPx}px`,
                          }}
                        >
                          <button
                            type="button"
                            aria-label={`Decrease ${dish.name}`}
                            onClick={() => updateQuantity(dish.id, qtyInCart - 1)}
                            className="flex h-9 w-9 items-center justify-center"
                            style={{ color: tokens.primaryColor }}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs font-semibold tabular-nums">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${dish.name}`}
                            onClick={() => updateQuantity(dish.id, qtyInCart + 1)}
                            className="flex h-9 w-9 items-center justify-center"
                            style={{ color: tokens.primaryColor }}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => !isPreview && addItem(dish)}
                          style={{
                            borderColor: tokens.primaryColor,
                            color: tokens.primaryColor,
                            borderRadius: `${tokens.buttonRadiusPx}px`,
                          }}
                          className="inline-flex min-h-[40px] items-center gap-2 border px-4 py-2 text-xs font-semibold tracking-[0.1em] uppercase transition-opacity hover:opacity-80"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add to Cart</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
