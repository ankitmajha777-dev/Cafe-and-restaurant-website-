import { useState } from 'react';
import { resolveAssetUrl } from '../lib/format.ts';

interface DishVisualProps {
  imageUrl: string | null;
  name: string;
  categoryName?: string;
  className?: string;
  compact?: boolean;
}

export function DishVisual({ imageUrl, name, categoryName, className = '', compact = false }: DishVisualProps) {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = resolveAssetUrl(imageUrl);

  if (resolvedSrc && !hasError) {
    return (
      <div className={`relative overflow-hidden bg-[#121216] ${className}`}>
        <img
          src={resolvedSrc}
          alt={name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setHasError(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/60 via-transparent to-transparent"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#131318] text-center ${
        compact ? 'p-1.5' : 'px-6'
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 42%, rgba(212, 175, 55, 0.12), transparent 68%)',
        }}
      />
      <svg
        viewBox="0 0 120 120"
        className={`relative text-[#D4AF37]/75 ${compact ? 'h-6 w-6' : 'h-20 w-20'}`}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
        <circle cx="60" cy="60" r="35" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" strokeOpacity="0.55" />
        <path
          d="M60 32 L63 57 L88 60 L63 63 L60 88 L57 63 L32 60 L57 57 Z"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="currentColor"
          fillOpacity="0.12"
        />
      </svg>
      {!compact && (
        <>
          <span className="relative mt-3 font-serif text-sm tracking-[0.14em] text-[#D4AF37]/90 uppercase">
            {categoryName || 'Atelier Selection'}
          </span>
          <span className="relative mt-1 max-w-[20ch] truncate text-xs text-[#A39E93]">
            {name}
          </span>
        </>
      )}
    </div>
  );
}
