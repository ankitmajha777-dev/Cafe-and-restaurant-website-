import { useMemo, useState } from 'react';
import { resolveAssetUrl } from '../lib/format.ts';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { WebsiteConfig } from '../types.ts';

interface GalleryPageProps {
  config: WebsiteConfig;
}

export function GalleryPage({ config }: GalleryPageProps) {
  const tokens = deriveThemeTokens(config);
  const { gallery } = config.content;
  const [selectedCat, setSelectedCat] = useState<string>('All');

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const img of gallery.images || []) {
      if (img.category) set.add(img.category);
    }
    return ['All', ...Array.from(set)];
  }, [gallery.images]);

  const filtered = useMemo(() => {
    if (selectedCat === 'All') return gallery.images || [];
    return (gallery.images || []).filter((img) => img.category === selectedCat);
  }, [gallery.images, selectedCat]);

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
        <div className="border-b pb-8" style={{ borderColor: tokens.borderColor }}>
          <p
            className="text-xs font-semibold tracking-[0.2em] uppercase"
            style={{ color: tokens.primaryColor }}
          >
            {gallery.eyebrow}
          </p>
          <h1
            className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
            style={{ fontFamily: tokens.headingFont }}
          >
            {gallery.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm" style={{ color: tokens.mutedTextColor }}>
            {gallery.subtitle}
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-8 flex flex-wrap gap-2">
          {categories.map((cat) => {
            const active = selectedCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                style={{
                  backgroundColor: active ? tokens.buttonColor : tokens.cardBg,
                  color: active ? tokens.buttonTextColor : tokens.textColor,
                  borderColor: active ? tokens.buttonColor : tokens.borderColor,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
                className="border px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-opacity hover:opacity-85"
              >
                {cat}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div
            className="mt-10 border p-12 text-center"
            style={{
              borderColor: tokens.borderColor,
              backgroundColor: tokens.cardBg,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <p className="text-lg font-semibold" style={{ fontFamily: tokens.headingFont }}>
              No photographs in this collection yet
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((img) => (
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
                <figcaption className="p-4">
                  <p className="text-xs font-medium" style={{ color: tokens.primaryColor }}>
                    {img.category}
                  </p>
                  <p className="mt-1 text-sm font-medium">{img.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
