import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { WebsiteConfig } from '../types.ts';
import { AppRoute } from './Navbar.tsx';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
  config: WebsiteConfig;
  isPreview?: boolean;
}

export function Footer({ onNavigate, config, isPreview = false }: FooterProps) {
  const tokens = deriveThemeTokens(config);
  const { branding, content } = config;
  const logoToUse = branding.footerLogoUrl || branding.logoUrl;
  const { contact, footer } = content;

  return (
    <footer
      className="border-t transition-colors"
      style={{
        backgroundColor: tokens.altSectionBg,
        borderColor: tokens.borderColor,
        color: tokens.mutedTextColor,
        fontFamily: tokens.bodyFont,
      }}
    >
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            {logoToUse && (
              <img
                src={logoToUse}
                alt={branding.brandName}
                referrerPolicy="no-referrer"
                className="mb-3 h-10 w-auto object-contain"
              />
            )}
            <p
              className="text-xl font-semibold tracking-[0.14em]"
              style={{
                fontFamily: tokens.headingFont,
                color: tokens.isDarkCanvas ? tokens.secondaryColor : tokens.textColor,
              }}
            >
              {branding.brandName}
            </p>
            <p className="mt-3 text-sm leading-relaxed">
              {footer.description || branding.description}
            </p>
          </div>

          {footer.showContact && (
            <div>
              <h3
                className="text-xs font-semibold tracking-[0.14em] uppercase"
                style={{ color: tokens.textColor }}
              >
                Contact & Location
              </h3>
              <ul className="mt-4 space-y-3 text-sm">
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: tokens.primaryColor }}
                  />
                  <span>{contact.address}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone
                    className="h-4 w-4 shrink-0"
                    style={{ color: tokens.primaryColor }}
                  />
                  <span className="tabular-nums">{contact.phone}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail
                    className="h-4 w-4 shrink-0"
                    style={{ color: tokens.primaryColor }}
                  />
                  <span>{contact.email}</span>
                </li>
              </ul>
            </div>
          )}

          <div>
            <h3
              className="text-xs font-semibold tracking-[0.14em] uppercase"
              style={{ color: tokens.textColor }}
            >
              Dining Hours
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {contact.openingHours.map((slot, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  {idx === 0 ? (
                    <Clock
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: tokens.primaryColor }}
                    />
                  ) : (
                    <span className="w-4 shrink-0" />
                  )}
                  <div>
                    <p style={{ color: tokens.textColor }}>{slot.label}</p>
                    <p>{slot.hours}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3
              className="text-xs font-semibold tracking-[0.14em] uppercase"
              style={{ color: tokens.textColor }}
            >
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/menu')}
                  className="transition-opacity hover:opacity-75"
                >
                  Seasonal Menu & Ordering
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="transition-opacity hover:opacity-75"
                >
                  Our Story & Craft
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/gallery')}
                  className="transition-opacity hover:opacity-75"
                >
                  Culinary Gallery
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/reservations')}
                  className="transition-opacity hover:opacity-75"
                >
                  Book a Table
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="transition-opacity hover:opacity-75"
                >
                  Contact & Directions
                </button>
              </li>
              {!isPreview && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin')}
                    className="transition-opacity hover:opacity-75"
                  >
                    Executive Console
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div
          className="mt-12 flex flex-col items-start justify-between gap-4 border-t pt-8 text-xs sm:flex-row sm:items-center"
          style={{ borderColor: tokens.borderColor }}
        >
          <p>{footer.copyrightText}</p>
          {footer.showSocials && (
            <div className="flex flex-wrap items-center gap-6">
              {contact.socialLinks.instagram && (
                <a
                  href={contact.socialLinks.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-opacity hover:opacity-75"
                >
                  Instagram
                </a>
              )}
              {contact.socialLinks.facebook && (
                <a
                  href={contact.socialLinks.facebook}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-opacity hover:opacity-75"
                >
                  Facebook
                </a>
              )}
              {contact.socialLinks.twitter && (
                <a
                  href={contact.socialLinks.twitter}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-opacity hover:opacity-75"
                >
                  X / Journal
                </a>
              )}
              {contact.socialLinks.youtube && (
                <a
                  href={contact.socialLinks.youtube}
                  target="_blank"
                  rel="noreferrer"
                  className="transition-opacity hover:opacity-75"
                >
                  YouTube
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
