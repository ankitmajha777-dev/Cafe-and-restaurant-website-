import type { FontPairingId, WebsiteConfig } from '../types.ts';

export interface DerivedThemeTokens {
  isDarkCanvas: boolean;
  bgColor: string;
  surfaceBg: string;
  altSectionBg: string;
  cardBg: string;
  inputBg: string;
  borderColor: string;
  textColor: string;
  mutedTextColor: string;
  primaryColor: string;
  secondaryColor: string;
  buttonColor: string;
  buttonTextColor: string;
  headingFont: string;
  bodyFont: string;
  logoHeightPx: number;
  cardRadiusPx: number;
  buttonRadiusPx: number;
  sectionPyClass: string;
  heroTitleClass: string;
  sectionTitleClass: string;
  bodyTextClass: string;
  imageAspectClass: string;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? null : { r, g, b };
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? null : { r, g, b };
  }
  return null;
}

export function isDarkHex(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return true;
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return lum < 0.48;
}

function shiftHex(hex: string, amount: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(rgb.r + amount).toString(16).padStart(2, '0');
  const g = clamp(rgb.g + amount).toString(16).padStart(2, '0');
  const b = clamp(rgb.b + amount).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

export function getFontPair(pairing: FontPairingId): { heading: string; body: string } {
  switch (pairing) {
    case 'editorial-serif':
      return {
        heading: '"Playfair Display", Georgia, serif',
        body: '"Lora", Georgia, serif',
      };
    case 'minimal-sans':
      return {
        heading: '"Plus Jakarta Sans", system-ui, sans-serif',
        body: '"DM Sans", system-ui, sans-serif',
      };
    case 'botanical-serif':
      return {
        heading: '"Fraunces", Georgia, serif',
        body: '"Plus Jakarta Sans", system-ui, sans-serif',
      };
    case 'creative-display':
      return {
        heading: '"Bricolage Grotesque", system-ui, sans-serif',
        body: '"Plus Jakarta Sans", system-ui, sans-serif',
      };
    case 'noir-luxury':
    default:
      return {
        heading: '"Cormorant Garamond", Georgia, serif',
        body: '"Plus Jakarta Sans", system-ui, sans-serif',
      };
  }
}

export function deriveThemeTokens(config: WebsiteConfig): DerivedThemeTokens {
  const { branding, layout } = config;
  const dark = isDarkHex(branding.backgroundColor);
  const { heading, body } = getFontPair(branding.fontPairing);

  const surfaceBg = dark
    ? shiftHex(branding.backgroundColor, 9)
    : shiftHex(branding.backgroundColor, -5);
  const altSectionBg = dark
    ? shiftHex(branding.backgroundColor, 5)
    : shiftHex(branding.backgroundColor, -8);
  const cardBg = dark
    ? shiftHex(branding.backgroundColor, 12)
    : branding.backgroundColor.toLowerCase() === '#ffffff'
      ? '#F8FAFC'
      : '#FFFFFF';
  const inputBg = dark
    ? shiftHex(branding.backgroundColor, 4)
    : '#FFFFFF';
  const borderColor = dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
  const mutedTextColor = dark ? 'rgba(245,242,235,0.68)' : 'rgba(15,23,42,0.65)';

  const logoHeightPx =
    branding.headerLogoSize === 'sm' ? 28 : branding.headerLogoSize === 'lg' ? 48 : 36;

  const cardRadiusPx =
    layout.borderRadius === 'none'
      ? 0
      : layout.borderRadius === 'subtle'
        ? 6
        : layout.borderRadius === 'rounded'
          ? 12
          : 20;

  const buttonRadiusPx =
    layout.buttonStyle === 'sharp' ? 0 : layout.buttonStyle === 'rounded' ? 8 : 9999;

  const sectionPyClass =
    layout.sectionSpacing === 'compact'
      ? 'py-12 lg:py-16'
      : layout.sectionSpacing === 'spacious'
        ? 'py-24 lg:py-32'
        : 'py-16 lg:py-24';

  const heroTitleClass =
    layout.fontSizeScale === 'compact'
      ? 'text-3xl sm:text-4xl lg:text-5xl'
      : layout.fontSizeScale === 'large'
        ? 'text-5xl sm:text-6xl lg:text-[68px]'
        : 'text-4xl sm:text-5xl lg:text-[58px]';

  const sectionTitleClass =
    layout.fontSizeScale === 'compact'
      ? 'text-2xl sm:text-3xl'
      : layout.fontSizeScale === 'large'
        ? 'text-4xl sm:text-5xl'
        : 'text-3xl sm:text-4xl';

  const bodyTextClass =
    layout.fontSizeScale === 'compact'
      ? 'text-sm'
      : layout.fontSizeScale === 'large'
        ? 'text-base sm:text-lg'
        : 'text-base';

  const imageAspectClass =
    layout.imageSize === 'compact'
      ? 'aspect-[16/9]'
      : layout.imageSize === 'large'
        ? 'aspect-square'
        : 'aspect-[4/3]';

  return {
    isDarkCanvas: dark,
    bgColor: branding.backgroundColor,
    surfaceBg,
    altSectionBg,
    cardBg,
    inputBg,
    borderColor,
    textColor: branding.textColor,
    mutedTextColor,
    primaryColor: branding.primaryColor,
    secondaryColor: branding.secondaryColor,
    buttonColor: branding.buttonColor,
    buttonTextColor: branding.buttonTextColor,
    headingFont: heading,
    bodyFont: body,
    logoHeightPx,
    cardRadiusPx,
    buttonRadiusPx,
    sectionPyClass,
    heroTitleClass,
    sectionTitleClass,
    bodyTextClass,
    imageAspectClass,
  };
}
