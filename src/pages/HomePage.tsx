import { ArrowRight, Calendar, Check, Clock, Mail, MapPin, Phone, Plus, Sparkles, Star } from 'lucide-react';
import { motion } from 'motion/react';
import React, { useState } from 'react';
import { DishVisual } from '../components/DishVisual.tsx';
import { AppRoute } from '../components/Navbar.tsx';
import { useCart } from '../context/CartContext.tsx';
import { formatINR, resolveAssetUrl } from '../lib/format.ts';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { Category, MenuItem, WebsiteConfig } from '../types.ts';

interface HomePageProps {
  categories: Category[];
  items: MenuItem[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
  config: WebsiteConfig;
  isPreview?: boolean;
}

export function HomePage({
  categories,
  items,
  loading,
  onNavigate,
  config,
  isPreview = false,
}: HomePageProps) {
  const { addItem, openCart } = useCart();
  const [justAddedId, setJustAddedId] = useState<number | null>(null);
  const tokens = deriveThemeTokens(config);
  const { home, gallery, contact } = config.content;
  const { layout, templateId } = config;

  // Determine featured items (respect pinned featuredIds first, then isFeatured, then fallback)
  const pinnedItems = (home.featuredIds || [])
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is MenuItem => Boolean(i));
  const flaggedFeatured = items.filter((i) => i.isFeatured);
  const displayFeatured = (
    pinnedItems.length > 0
      ? pinnedItems
      : flaggedFeatured.length > 0
        ? flaggedFeatured
        : items
  ).slice(0, layout.cardLayout === 'grid-3' ? 3 : 4);

  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const handleQuickAdd = (item: MenuItem) => {
    if (isPreview) return;
    addItem(item);
    setJustAddedId(item.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 1200);
  };

  const navigateByHref = (href: string) => {
    if (!href) return;
    if (href.startsWith('#')) {
      if (!isPreview) {
        const el = document.getElementById(href.slice(1));
        el?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    if (
      href === '/' ||
      href === '/menu' ||
      href === '/about' ||
      href === '/gallery' ||
      href === '/contact' ||
      href === '/reservations' ||
      href === '/track'
    ) {
      onNavigate(href);
      return;
    }
    if (!isPreview && (href.startsWith('https://') || href.startsWith('http://'))) {
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.click();
    }
  };

  const globalAlignClass = layout.textAlignment === 'center' ? 'text-center mx-auto' : 'text-left';

  const getSectionWrapperProps = (sectionId: string, defaultBg: string) => {
    const styleOverride = layout.sectionStyles?.[sectionId] || {};
    const bg = styleOverride.backgroundColor || defaultBg;
    const textCol = styleOverride.textColor || tokens.textColor;
    const padClass =
      styleOverride.paddingY === 'compact'
        ? 'py-10 lg:py-14'
        : styleOverride.paddingY === 'spacious'
          ? 'py-24 lg:py-32'
          : tokens.sectionPyClass;
    const alignClass =
      styleOverride.textAlign === 'center'
        ? 'text-center'
        : styleOverride.textAlign === 'right'
          ? 'text-right'
          : styleOverride.textAlign === 'left'
            ? 'text-left'
            : '';

    return {
      style: {
        backgroundColor: bg,
        color: textCol,
        borderColor: tokens.borderColor,
        fontFamily: tokens.bodyFont,
      } as React.CSSProperties,
      padClass,
      alignClass,
    };
  };

  const cardGridColsClass =
    layout.cardLayout === 'grid-3'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : layout.cardLayout === 'minimal-list'
        ? 'grid-cols-1 md:grid-cols-2'
        : layout.cardLayout === 'editorial'
          ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  const renderHeroSection = () => {
    const heroOverride = layout.sectionStyles?.hero;
    const customHeroBg = heroOverride?.backgroundColor;
    const isMinimalSplit = templateId === 'modern-minimal' || templateId === 'nature-organic';
    const isLuxuryCentered = templateId === 'luxury-classic';
    const isCreativeBento = templateId === 'modern-creative';

    if (isMinimalSplit) {
      return (
        <section
          id="hero"
          key="hero"
          className="border-b"
          style={{
            backgroundColor: customHeroBg || tokens.bgColor,
            color: heroOverride?.textColor || tokens.textColor,
            borderColor: tokens.borderColor,
            fontFamily: tokens.bodyFont,
          }}
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p
                className="text-xs font-semibold tracking-[0.2em] uppercase"
                style={{ color: tokens.primaryColor }}
              >
                {home.heroEyebrow}
              </p>
              <h1
                className={`mt-4 font-semibold leading-[1.06] [text-wrap:balance] ${tokens.heroTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {home.heroTitle}
              </h1>
              <p
                className={`mt-5 max-w-xl leading-relaxed ${tokens.bodyTextClass}`}
                style={{ color: tokens.mutedTextColor }}
              >
                {home.heroSubtitle}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigateByHref(home.heroButtonLink)}
                  style={{
                    backgroundColor: tokens.buttonColor,
                    color: tokens.buttonTextColor,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                  className="inline-flex min-h-[46px] items-center gap-2.5 px-7 py-3 text-xs font-semibold tracking-[0.14em] uppercase transition-opacity hover:opacity-90"
                >
                  <span>{home.heroButtonText}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                {home.heroSecondaryButtonText && (
                  <button
                    type="button"
                    onClick={() => navigateByHref(home.heroSecondaryButtonLink)}
                    style={{
                      borderColor: tokens.primaryColor,
                      color: tokens.textColor,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                    className="inline-flex min-h-[46px] items-center gap-2 border px-6 py-3 text-xs font-semibold tracking-[0.14em] uppercase transition-opacity hover:opacity-80"
                  >
                    <Calendar className="h-4 w-4" style={{ color: tokens.primaryColor }} />
                    <span>{home.heroSecondaryButtonText}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div
                className="h-full min-h-[340px] overflow-hidden border lg:min-h-[460px]"
                style={{
                  borderRadius: `${
                    templateId === 'nature-organic' ? Math.max(tokens.cardRadiusPx, 24) : tokens.cardRadiusPx
                  }px`,
                  borderColor: tokens.borderColor,
                }}
              >
                <img
                  src={resolveAssetUrl(home.heroBgImage)}
                  alt={home.heroTitle}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (isCreativeBento) {
      return (
        <section
          id="hero"
          key="hero"
          className="border-b"
          style={{
            backgroundColor: customHeroBg || tokens.bgColor,
            color: heroOverride?.textColor || tokens.textColor,
            borderColor: tokens.borderColor,
            fontFamily: tokens.bodyFont,
          }}
        >
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div
                className="flex flex-col justify-between border p-8 sm:p-10 lg:col-span-7"
                style={{
                  backgroundColor: tokens.cardBg,
                  borderColor: tokens.borderColor,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <div>
                  <span
                    className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase"
                    style={{ color: tokens.primaryColor }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{home.heroEyebrow}</span>
                  </span>
                  <h1
                    className={`mt-5 font-bold leading-[1.04] [text-wrap:balance] ${tokens.heroTitleClass}`}
                    style={{ fontFamily: tokens.headingFont }}
                  >
                    {home.heroTitle}
                  </h1>
                  <p
                    className={`mt-5 max-w-xl leading-relaxed ${tokens.bodyTextClass}`}
                    style={{ color: tokens.mutedTextColor }}
                  >
                    {home.heroSubtitle}
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => navigateByHref(home.heroButtonLink)}
                    style={{
                      backgroundColor: tokens.buttonColor,
                      color: tokens.buttonTextColor,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                    className="inline-flex min-h-[46px] items-center gap-2.5 px-7 py-3 text-xs font-semibold tracking-[0.12em] uppercase transition-transform hover:-translate-y-0.5"
                  >
                    <span>{home.heroButtonText}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {home.heroSecondaryButtonText && (
                    <button
                      type="button"
                      onClick={() => navigateByHref(home.heroSecondaryButtonLink)}
                      style={{
                        borderColor: tokens.borderColor,
                        color: tokens.textColor,
                        borderRadius: `${tokens.buttonRadiusPx}px`,
                      }}
                      className="inline-flex min-h-[46px] items-center gap-2 border px-6 py-3 text-xs font-semibold tracking-[0.12em] uppercase transition-colors hover:opacity-80"
                    >
                      <Calendar className="h-4 w-4" style={{ color: tokens.primaryColor }} />
                      <span>{home.heroSecondaryButtonText}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:col-span-5">
                <div
                  className="relative min-h-[260px] overflow-hidden border"
                  style={{
                    borderColor: tokens.borderColor,
                    borderRadius: `${tokens.cardRadiusPx}px`,
                  }}
                >
                  <img
                    src={resolveAssetUrl(home.heroBgImage)}
                    alt={home.heroTitle}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div
                  className="grid grid-cols-3 gap-4 border p-5"
                  style={{
                    backgroundColor: tokens.secondaryColor,
                    color: '#191624',
                    borderColor: tokens.borderColor,
                    borderRadius: `${tokens.cardRadiusPx}px`,
                  }}
                >
                  {home.aboutStats.slice(0, 3).map((stat, idx) => (
                    <div key={idx}>
                      <p
                        className="text-xl font-bold tabular-nums"
                        style={{ fontFamily: tokens.headingFont }}
                      >
                        {stat.value}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium opacity-80">{stat.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      );
    }

    // Default Hero: Full-bleed atmospheric (Dark Premium) OR Framed Classic (Luxury Classic)
    return (
      <section
        id="hero"
        key="hero"
        className="relative isolate flex min-h-[78vh] items-center overflow-hidden border-b"
        style={{
          borderColor: tokens.borderColor,
          backgroundColor: customHeroBg || tokens.bgColor,
          fontFamily: tokens.bodyFont,
        }}
      >
        <img
          src={resolveAssetUrl(home.heroBgImage)}
          alt={home.heroTitle}
          referrerPolicy="no-referrer"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            background: isLuxuryCentered
              ? 'linear-gradient(180deg, rgba(26,20,18,0.72) 0%, rgba(26,20,18,0.82) 100%)'
              : 'linear-gradient(90deg, rgba(11,11,13,0.92) 0%, rgba(11,11,13,0.72) 55%, rgba(11,11,13,0.38) 100%)',
          }}
        />

        <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className={`max-w-2xl ${
              isLuxuryCentered || layout.textAlignment === 'center'
                ? 'mx-auto text-center'
                : ''
            } ${
              isLuxuryCentered ? 'border border-[#B8860B]/50 bg-[#1A1412]/75 p-8 sm:p-12 backdrop-blur-sm' : ''
            }`}
          >
            <p
              className="text-xs font-semibold tracking-[0.22em] uppercase"
              style={{ color: isLuxuryCentered ? '#E5C57B' : tokens.secondaryColor }}
            >
              {home.heroEyebrow}
            </p>
            <h1
              className={`mt-5 font-semibold leading-[1.06] tracking-[0.02em] text-[#F5F2EB] [text-wrap:balance] ${tokens.heroTitleClass}`}
              style={{ fontFamily: tokens.headingFont }}
            >
              {home.heroTitle}
            </h1>
            <p className={`mt-6 leading-relaxed text-[#D8D3C8] ${tokens.bodyTextClass}`}>
              {home.heroSubtitle}
            </p>

            <div
              className={`mt-9 flex flex-wrap items-center gap-4 ${
                isLuxuryCentered || layout.textAlignment === 'center' ? 'justify-center' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => navigateByHref(home.heroButtonLink)}
                style={{
                  backgroundColor: tokens.buttonColor,
                  color: tokens.buttonTextColor,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
                className="inline-flex min-h-[46px] items-center gap-2.5 px-7 py-3 text-xs font-semibold tracking-[0.14em] uppercase transition-opacity duration-150 hover:opacity-90"
              >
                <span>{home.heroButtonText}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {home.heroSecondaryButtonText && (
                <button
                  type="button"
                  onClick={() => navigateByHref(home.heroSecondaryButtonLink)}
                  style={{
                    borderColor: isLuxuryCentered ? '#E5C57B' : `${tokens.primaryColor}99`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                  className="inline-flex min-h-[46px] items-center gap-2.5 border bg-black/45 px-7 py-3 text-xs font-semibold tracking-[0.14em] text-[#F5F2EB] uppercase backdrop-blur-sm transition-colors duration-150 hover:bg-black/70"
                >
                  <Calendar className="h-4 w-4" style={{ color: tokens.primaryColor }} />
                  <span>{home.heroSecondaryButtonText}</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </section>
    );
  };

  const renderAboutSection = () => {
    const wrap = getSectionWrapperProps('about', tokens.bgColor);
    return (
      <section id="about" key="about" className={`border-b ${wrap.padClass}`} style={wrap.style}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-6">
              <div
                className="h-full min-h-[320px] overflow-hidden border"
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.surfaceBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <img
                  src={resolveAssetUrl(home.aboutImage)}
                  alt={home.aboutTitle}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className={`flex flex-col justify-center lg:col-span-6 ${wrap.alignClass || globalAlignClass}`}>
              <p
                className="text-xs font-semibold tracking-[0.2em] uppercase"
                style={{ color: tokens.primaryColor }}
              >
                {home.aboutEyebrow}
              </p>
              <h2
                className={`mt-3 font-semibold leading-tight [text-wrap:balance] ${tokens.sectionTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {home.aboutTitle}
              </h2>
              <p className={`mt-5 leading-relaxed ${tokens.bodyTextClass}`} style={{ color: tokens.mutedTextColor }}>
                {home.aboutDescription}
              </p>
              {home.aboutSecondaryDescription && (
                <p className="mt-4 text-sm leading-relaxed" style={{ color: tokens.mutedTextColor }}>
                  {home.aboutSecondaryDescription}
                </p>
              )}

              <div
                className="mt-8 grid grid-cols-3 gap-6 border-t pt-7"
                style={{ borderColor: tokens.borderColor }}
              >
                {home.aboutStats.map((stat, idx) => (
                  <div key={idx}>
                    <p
                      className="text-2xl font-semibold tabular-nums"
                      style={{ fontFamily: tokens.headingFont, color: tokens.primaryColor }}
                    >
                      {stat.value}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: tokens.mutedTextColor }}>
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderFeaturedSection = () => {
    const wrap = getSectionWrapperProps('featured', tokens.altSectionBg);
    return (
      <section id="featured" key="featured" className={`border-b ${wrap.padClass}`} style={wrap.style}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className={wrap.alignClass || (layout.textAlignment === 'center' ? 'text-center' : '')}>
              <p
                className="text-xs font-semibold tracking-[0.2em] uppercase"
                style={{ color: tokens.primaryColor }}
              >
                {home.featuredEyebrow}
              </p>
              <h2
                className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {home.featuredTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/menu')}
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase transition-opacity hover:opacity-75"
              style={{ color: tokens.primaryColor }}
            >
              <span>Explore Full Menu</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {loading ? (
            <div className={`mt-10 grid gap-6 ${cardGridColsClass}`}>
              {[1, 2, 3, 4].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-[380px] animate-pulse border"
                  style={{
                    borderColor: tokens.borderColor,
                    backgroundColor: tokens.cardBg,
                    borderRadius: `${tokens.cardRadiusPx}px`,
                  }}
                />
              ))}
            </div>
          ) : (
            <div className={`mt-10 grid gap-6 ${cardGridColsClass}`}>
              {displayFeatured.map((dish) => {
                const catName = dish.categoryId ? categoryNameById.get(dish.categoryId) : undefined;
                const added = justAddedId === dish.id;
                const isMinimalRow = layout.cardLayout === 'minimal-list';

                return (
                  <article
                    key={dish.id}
                    style={{
                      borderColor: tokens.borderColor,
                      backgroundColor: tokens.cardBg,
                      borderRadius: `${tokens.cardRadiusPx}px`,
                    }}
                    className={`group flex border transition-transform duration-200 hover:-translate-y-0.5 ${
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
                    <div className={`flex flex-1 flex-col ${isMinimalRow ? '' : 'p-5'}`}>
                      <div
                        className="flex items-center gap-2 text-xs"
                        style={{ color: tokens.mutedTextColor }}
                      >
                        <span>{catName || 'Signature'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{dish.isVeg ? 'Veg' : 'Non-Veg'}</span>
                      </div>
                      <h3
                        className="mt-1.5 text-xl font-semibold leading-snug"
                        style={{ fontFamily: tokens.headingFont }}
                      >
                        {dish.name}
                      </h3>
                      <p
                        className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed"
                        style={{ color: tokens.mutedTextColor }}
                      >
                        {dish.description}
                      </p>

                      <div
                        className="mt-4 flex items-center justify-between border-t pt-3.5"
                        style={{ borderColor: tokens.borderColor }}
                      >
                        <span
                          className="font-mono text-base font-medium tabular-nums"
                          style={{ color: tokens.primaryColor }}
                        >
                          {formatINR(dish.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickAdd(dish)}
                          style={{
                            backgroundColor: added ? tokens.buttonColor : 'transparent',
                            color: added ? tokens.buttonTextColor : tokens.primaryColor,
                            borderColor: tokens.primaryColor,
                            borderRadius: `${tokens.buttonRadiusPx}px`,
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1.5 border px-3.5 py-1.5 text-xs font-semibold tracking-wider uppercase transition-opacity hover:opacity-85"
                        >
                          {added ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="mt-10 flex justify-center sm:hidden">
            <button
              type="button"
              onClick={() => !isPreview && openCart()}
              style={{
                borderColor: tokens.primaryColor,
                color: tokens.primaryColor,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
              className="border px-6 py-3 text-xs font-semibold tracking-[0.14em] uppercase"
            >
              Open Order Basket
            </button>
          </div>
        </div>
      </section>
    );
  };

  const renderOffersSection = () => {
    if (!home.specialOffers || home.specialOffers.length === 0) return null;
    const wrap = getSectionWrapperProps('offers', tokens.bgColor);
    return (
      <section id="offers" key="offers" className={`border-b ${wrap.padClass}`} style={wrap.style}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className={wrap.alignClass || globalAlignClass}>
            <p
              className="text-xs font-semibold tracking-[0.2em] uppercase"
              style={{ color: tokens.primaryColor }}
            >
              {home.specialOffersEyebrow}
            </p>
            <h2
              className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
              style={{ fontFamily: tokens.headingFont }}
            >
              {home.specialOffersTitle}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {home.specialOffers.map((offer) => (
              <div
                key={offer.id}
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="flex flex-col justify-between border p-7"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold uppercase tracking-wider" style={{ color: tokens.primaryColor }}>
                      {offer.badge}
                    </span>
                    {offer.code && (
                      <span className="font-mono text-xs" style={{ color: tokens.mutedTextColor }}>
                        Code: {offer.code}
                      </span>
                    )}
                  </div>
                  <h3
                    className="mt-3 text-2xl font-semibold"
                    style={{ fontFamily: tokens.headingFont }}
                  >
                    {offer.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed" style={{ color: tokens.mutedTextColor }}>
                    {offer.description}
                  </p>
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => navigateByHref(offer.ctaLink)}
                    style={{
                      backgroundColor: tokens.buttonColor,
                      color: tokens.buttonTextColor,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold tracking-wider uppercase transition-opacity hover:opacity-90"
                  >
                    <span>{offer.ctaText}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  };

  const renderExperienceSection = () => {
    const wrap = getSectionWrapperProps('experience', tokens.altSectionBg);
    return (
      <section
        id="experience"
        key="experience"
        className={`border-b ${wrap.padClass}`}
        style={wrap.style}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className={`max-w-2xl ${wrap.alignClass || globalAlignClass}`}>
            <p
              className="text-xs font-semibold tracking-[0.2em] uppercase"
              style={{ color: tokens.primaryColor }}
            >
              {home.experienceEyebrow}
            </p>
            <h2
              className={`mt-2 font-semibold [text-wrap:balance] ${tokens.sectionTitleClass}`}
              style={{ fontFamily: tokens.headingFont }}
            >
              {home.experienceTitle}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {home.experiencePillars.map((pillar, idx) => (
              <div
                key={idx}
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="border p-7"
              >
                <p className="font-mono text-xs" style={{ color: tokens.primaryColor }}>
                  {pillar.number}
                </p>
                <h3
                  className="mt-3 text-2xl font-semibold"
                  style={{ fontFamily: tokens.headingFont }}
                >
                  {pillar.title}
                </h3>
                <p
                  className="mt-3 text-sm leading-relaxed"
                  style={{ color: tokens.mutedTextColor }}
                >
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  };

  const renderGallerySection = () => {
    if (!gallery.images || gallery.images.length === 0) return null;
    const wrap = getSectionWrapperProps('gallery', tokens.bgColor);
    const previewImages = gallery.images.slice(0, 6);
    return (
      <section id="gallery" key="gallery" className={`border-b ${wrap.padClass}`} style={wrap.style}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className={wrap.alignClass}>
              <p
                className="text-xs font-semibold tracking-[0.2em] uppercase"
                style={{ color: tokens.primaryColor }}
              >
                {gallery.eyebrow}
              </p>
              <h2
                className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {gallery.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/gallery')}
              className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase transition-opacity hover:opacity-75"
              style={{ color: tokens.primaryColor }}
            >
              <span>View Full Gallery</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {previewImages.map((img) => (
              <figure
                key={img.id}
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="group overflow-hidden border"
              >
                <div className={`${tokens.imageAspectClass} overflow-hidden`}>
                  <img
                    src={resolveAssetUrl(img.url)}
                    alt={img.caption}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <figcaption className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                  <span className="truncate font-medium">{img.caption}</span>
                  <span style={{ color: tokens.mutedTextColor }}>{img.category}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    );
  };

  const renderTestimonialsSection = () => {
    const wrap = getSectionWrapperProps('testimonials', tokens.altSectionBg);
    return (
      <section
        id="testimonials"
        key="testimonials"
        className={`border-b ${wrap.padClass}`}
        style={wrap.style}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className={wrap.alignClass}>
              <p
                className="text-xs font-semibold tracking-[0.2em] uppercase"
                style={{ color: tokens.primaryColor }}
              >
                {home.testimonialsEyebrow}
              </p>
              <h2
                className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {home.testimonialsTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/reservations')}
              style={{
                borderColor: tokens.primaryColor,
                color: tokens.primaryColor,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
              className="border px-5 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase transition-opacity hover:opacity-80"
            >
              Reserve Your Evening
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {home.testimonials.map((review) => (
              <blockquote
                key={review.id}
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="flex flex-col justify-between border p-7"
              >
                <div>
                  <div
                    className="flex items-center gap-1"
                    style={{ color: tokens.primaryColor }}
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {Array.from({ length: review.rating || 5 }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed" style={{ color: tokens.mutedTextColor }}>
                    “{review.quote}”
                  </p>
                </div>
                <footer
                  className="mt-6 border-t pt-4"
                  style={{ borderColor: tokens.borderColor }}
                >
                  <p className="text-lg font-medium" style={{ fontFamily: tokens.headingFont }}>
                    {review.author}
                  </p>
                  <p className="text-xs" style={{ color: tokens.mutedTextColor }}>
                    {review.role}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    );
  };

  const renderContactSection = () => {
    const wrap = getSectionWrapperProps('contact', tokens.bgColor);
    return (
      <section id="contact" key="contact" className={`border-b ${wrap.padClass}`} style={wrap.style}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className={`lg:col-span-6 ${wrap.alignClass || globalAlignClass}`}>
              <p
                className="text-xs font-semibold tracking-[0.2em] uppercase"
                style={{ color: tokens.primaryColor }}
              >
                {contact.eyebrow}
              </p>
              <h2
                className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {contact.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed" style={{ color: tokens.mutedTextColor }}>
                {contact.subtitle}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/reservations')}
                  style={{
                    backgroundColor: tokens.buttonColor,
                    color: tokens.buttonTextColor,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                  className="px-6 py-3 text-xs font-semibold tracking-wider uppercase"
                >
                  Book a Table
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  style={{
                    borderColor: tokens.borderColor,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                  className="border px-6 py-3 text-xs font-semibold tracking-wider uppercase"
                >
                  Contact Details
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
              <div
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="border p-5"
              >
                <MapPin className="h-4 w-4" style={{ color: tokens.primaryColor }} />
                <p className="mt-2.5 text-xs font-semibold uppercase tracking-wider">Location</p>
                <p className="mt-1 text-sm" style={{ color: tokens.mutedTextColor }}>
                  {contact.address}
                </p>
              </div>
              <div
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="border p-5"
              >
                <Clock className="h-4 w-4" style={{ color: tokens.primaryColor }} />
                <p className="mt-2.5 text-xs font-semibold uppercase tracking-wider">Hours</p>
                {contact.openingHours.slice(0, 2).map((h, i) => (
                  <p key={i} className="mt-1 text-xs" style={{ color: tokens.mutedTextColor }}>
                    {h.label}: {h.hours}
                  </p>
                ))}
              </div>
              <div
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="border p-5"
              >
                <Phone className="h-4 w-4" style={{ color: tokens.primaryColor }} />
                <p className="mt-2.5 text-xs font-semibold uppercase tracking-wider">Telephone</p>
                <p className="mt-1 font-mono text-sm tabular-nums" style={{ color: tokens.mutedTextColor }}>
                  {contact.phone}
                </p>
              </div>
              <div
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
                className="border p-5"
              >
                <Mail className="h-4 w-4" style={{ color: tokens.primaryColor }} />
                <p className="mt-2.5 text-xs font-semibold uppercase tracking-wider">Concierge Email</p>
                <p className="mt-1 text-sm" style={{ color: tokens.mutedTextColor }}>
                  {contact.email}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderCustomSection = (secId: string) => {
    const custom = (layout.customSections || []).find((s) => s.id === secId);
    if (!custom) return null;
    const wrap = getSectionWrapperProps(secId, tokens.bgColor);

    if (custom.layout === 'banner') {
      return (
        <section id={secId} key={secId} className={`border-b ${wrap.padClass}`} style={wrap.style}>
          <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <div
              className="border p-10 sm:p-14"
              style={{
                borderColor: tokens.borderColor,
                backgroundColor: tokens.cardBg,
                borderRadius: `${tokens.cardRadiusPx}px`,
              }}
            >
              {custom.eyebrow && (
                <p
                  className="text-xs font-semibold tracking-[0.2em] uppercase"
                  style={{ color: tokens.primaryColor }}
                >
                  {custom.eyebrow}
                </p>
              )}
              <h2
                className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {custom.title}
              </h2>
              <p
                className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed"
                style={{ color: tokens.mutedTextColor }}
              >
                {custom.body}
              </p>
              {custom.buttonText && (
                <button
                  type="button"
                  onClick={() => navigateByHref(custom.buttonLink)}
                  style={{
                    backgroundColor: tokens.buttonColor,
                    color: tokens.buttonTextColor,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                  className="mt-6 inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold tracking-wider uppercase"
                >
                  <span>{custom.buttonText}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>
      );
    }

    return (
      <section id={secId} key={secId} className={`border-b ${wrap.padClass}`} style={wrap.style}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            className={`grid grid-cols-1 items-center gap-10 ${
              custom.layout === 'split' && custom.imageUrl ? 'lg:grid-cols-12' : 'mx-auto max-w-3xl text-center'
            }`}
          >
            {custom.layout === 'split' && custom.imageUrl && (
              <div className="lg:col-span-6">
                <img
                  src={resolveAssetUrl(custom.imageUrl)}
                  alt={custom.title}
                  referrerPolicy="no-referrer"
                  style={{ borderRadius: `${tokens.cardRadiusPx}px` }}
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            )}
            <div className={custom.layout === 'split' && custom.imageUrl ? 'lg:col-span-6' : ''}>
              {custom.eyebrow && (
                <p
                  className="text-xs font-semibold tracking-[0.2em] uppercase"
                  style={{ color: tokens.primaryColor }}
                >
                  {custom.eyebrow}
                </p>
              )}
              <h2
                className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
                style={{ fontFamily: tokens.headingFont }}
              >
                {custom.title}
              </h2>
              <p className="mt-4 leading-relaxed" style={{ color: tokens.mutedTextColor }}>
                {custom.body}
              </p>
              {custom.buttonText && (
                <button
                  type="button"
                  onClick={() => navigateByHref(custom.buttonLink)}
                  style={{
                    backgroundColor: tokens.buttonColor,
                    color: tokens.buttonTextColor,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                  className="mt-6 inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold tracking-wider uppercase"
                >
                  <span>{custom.buttonText}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  };

  return (
    <div>
      {layout.sectionOrder.map((secId) => {
        if (layout.sectionVisibility[secId] === false) return null;
        if (secId === 'hero') return renderHeroSection();
        if (secId === 'about') return renderAboutSection();
        if (secId === 'featured') return renderFeaturedSection();
        if (secId === 'offers') return renderOffersSection();
        if (secId === 'experience') return renderExperienceSection();
        if (secId === 'gallery') return renderGallerySection();
        if (secId === 'testimonials') return renderTestimonialsSection();
        if (secId === 'contact') return renderContactSection();
        return renderCustomSection(secId);
      })}
    </div>
  );
}
