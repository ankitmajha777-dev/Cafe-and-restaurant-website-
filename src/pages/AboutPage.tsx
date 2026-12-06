import { ArrowRight, Calendar } from 'lucide-react';
import { resolveAssetUrl } from '../lib/format.ts';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { WebsiteConfig } from '../types.ts';
import { AppRoute } from '../components/Navbar.tsx';

interface AboutPageProps {
  config: WebsiteConfig;
  onNavigate: (route: AppRoute) => void;
}

export function AboutPage({ config, onNavigate }: AboutPageProps) {
  const tokens = deriveThemeTokens(config);
  const { aboutPage } = config.content;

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
            {aboutPage.eyebrow}
          </p>
          <h1
            className={`mt-2 font-semibold [text-wrap:balance] ${tokens.sectionTitleClass}`}
            style={{ fontFamily: tokens.headingFont }}
          >
            {aboutPage.heading}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed" style={{ color: tokens.mutedTextColor }}>
            {aboutPage.description}
          </p>
        </div>

        {/* Main Story Split */}
        <div className="mt-12 grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div
              className="h-full min-h-[340px] overflow-hidden border"
              style={{
                borderColor: tokens.borderColor,
                borderRadius: `${tokens.cardRadiusPx}px`,
              }}
            >
              <img
                src={resolveAssetUrl(aboutPage.image1)}
                alt={aboutPage.heading}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center space-y-6 lg:col-span-6">
            <h2
              className="text-2xl font-semibold sm:text-3xl"
              style={{ fontFamily: tokens.headingFont }}
            >
              Our Culinary Story
            </h2>
            <p className="leading-relaxed" style={{ color: tokens.mutedTextColor }}>
              {aboutPage.story}
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/menu')}
                style={{
                  backgroundColor: tokens.buttonColor,
                  color: tokens.buttonTextColor,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
                className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold tracking-wider uppercase"
              >
                <span>Explore Menu</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/reservations')}
                style={{
                  borderColor: tokens.primaryColor,
                  color: tokens.textColor,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
                className="inline-flex items-center gap-2 border px-6 py-3 text-xs font-semibold tracking-wider uppercase"
              >
                <Calendar className="h-4 w-4" style={{ color: tokens.primaryColor }} />
                <span>Reserve a Table</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mission & Vision + Secondary Visual */}
        <div className="mt-16 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div
            className="border p-8 lg:col-span-4"
            style={{
              borderColor: tokens.borderColor,
              backgroundColor: tokens.cardBg,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <p
              className="text-xs font-semibold tracking-[0.18em] uppercase"
              style={{ color: tokens.primaryColor }}
            >
              01 · Purpose
            </p>
            <h3
              className="mt-2 text-2xl font-semibold"
              style={{ fontFamily: tokens.headingFont }}
            >
              {aboutPage.missionTitle}
            </h3>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: tokens.mutedTextColor }}>
              {aboutPage.missionText}
            </p>
          </div>

          <div
            className="border p-8 lg:col-span-4"
            style={{
              borderColor: tokens.borderColor,
              backgroundColor: tokens.cardBg,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <p
              className="text-xs font-semibold tracking-[0.18em] uppercase"
              style={{ color: tokens.primaryColor }}
            >
              02 · Horizon
            </p>
            <h3
              className="mt-2 text-2xl font-semibold"
              style={{ fontFamily: tokens.headingFont }}
            >
              {aboutPage.visionTitle}
            </h3>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: tokens.mutedTextColor }}>
              {aboutPage.visionText}
            </p>
          </div>

          <div
            className="overflow-hidden border lg:col-span-4"
            style={{
              borderColor: tokens.borderColor,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <img
              src={resolveAssetUrl(aboutPage.image2)}
              alt={aboutPage.visionTitle}
              referrerPolicy="no-referrer"
              className="h-full min-h-[220px] w-full object-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
