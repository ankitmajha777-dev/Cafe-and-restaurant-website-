import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { WebsiteConfig } from '../types.ts';
import { AppRoute } from '../components/Navbar.tsx';

interface ContactPageProps {
  config: WebsiteConfig;
  onNavigate: (route: AppRoute) => void;
  isPreview?: boolean;
}

export function ContactPage({ config, onNavigate, isPreview = false }: ContactPageProps) {
  const tokens = deriveThemeTokens(config);
  const { contact } = config.content;

  return (
    <div
      className="min-h-[80vh] pb-24 pt-12"
      style={{
        backgroundColor: tokens.bgColor,
        color: tokens.textColor,
        fontFamily: tokens.bodyFont,
      }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="border-b pb-8" style={{ borderColor: tokens.borderColor }}>
          <p
            className="text-xs font-semibold tracking-[0.2em] uppercase"
            style={{ color: tokens.primaryColor }}
          >
            {contact.eyebrow}
          </p>
          <h1
            className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
            style={{ fontFamily: tokens.headingFont }}
          >
            {contact.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm" style={{ color: tokens.mutedTextColor }}>
            {contact.subtitle}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div
                className="border p-6"
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <Phone className="h-5 w-5" style={{ color: tokens.primaryColor }} />
                <p className="mt-3 text-xs font-semibold uppercase tracking-wider">Telephone</p>
                <p className="mt-1 font-mono text-base font-medium tabular-nums">{contact.phone}</p>
              </div>

              <div
                className="border p-6"
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <Mail className="h-5 w-5" style={{ color: tokens.primaryColor }} />
                <p className="mt-3 text-xs font-semibold uppercase tracking-wider">Email</p>
                <p className="mt-1 text-sm font-medium">{contact.email}</p>
              </div>

              <div
                className="border p-6 sm:col-span-2"
                style={{
                  borderColor: tokens.borderColor,
                  backgroundColor: tokens.cardBg,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <MapPin className="h-5 w-5" style={{ color: tokens.primaryColor }} />
                <p className="mt-3 text-xs font-semibold uppercase tracking-wider">Address</p>
                <p className="mt-1 text-sm">{contact.address}</p>
                {contact.mapsUrl && (
                  <a
                    href={isPreview ? undefined : contact.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
                    style={{ color: tokens.primaryColor }}
                  >
                    <span>Open Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Socials & WhatsApp */}
            <div
              className="border p-6"
              style={{
                borderColor: tokens.borderColor,
                backgroundColor: tokens.cardBg,
                borderRadius: `${tokens.cardRadiusPx}px`,
              }}
            >
              <h2 className="text-xl font-semibold" style={{ fontFamily: tokens.headingFont }}>
                Direct Concierge & Channels
              </h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {contact.whatsapp && (
                  <a
                    href={
                      isPreview
                        ? undefined
                        : `https://wa.me/${contact.whatsapp.replace(/[^0-9]/g, '')}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      backgroundColor: tokens.buttonColor,
                      color: tokens.buttonTextColor,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp: {contact.whatsapp}</span>
                  </a>
                )}
                {contact.socialLinks.instagram && (
                  <a
                    href={isPreview ? undefined : contact.socialLinks.instagram}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      borderColor: tokens.borderColor,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                    className="inline-flex items-center border px-4 py-2.5 text-xs font-semibold uppercase tracking-wider"
                  >
                    Instagram
                  </a>
                )}
                {contact.socialLinks.facebook && (
                  <a
                    href={isPreview ? undefined : contact.socialLinks.facebook}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      borderColor: tokens.borderColor,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                    className="inline-flex items-center border px-4 py-2.5 text-xs font-semibold uppercase tracking-wider"
                  >
                    Facebook
                  </a>
                )}
                {contact.socialLinks.twitter && (
                  <a
                    href={isPreview ? undefined : contact.socialLinks.twitter}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      borderColor: tokens.borderColor,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                    className="inline-flex items-center border px-4 py-2.5 text-xs font-semibold uppercase tracking-wider"
                  >
                    X / Journal
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Opening Hours + Reservation CTA */}
          <div className="space-y-6 lg:col-span-5">
            <div
              className="border p-7"
              style={{
                borderColor: tokens.borderColor,
                backgroundColor: tokens.cardBg,
                borderRadius: `${tokens.cardRadiusPx}px`,
              }}
            >
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5" style={{ color: tokens.primaryColor }} />
                <h2 className="text-2xl font-semibold" style={{ fontFamily: tokens.headingFont }}>
                  Opening Hours
                </h2>
              </div>
              <div className="mt-5 space-y-4">
                {contact.openingHours.map((slot, idx) => (
                  <div
                    key={idx}
                    className="border-b pb-3 last:border-b-0 last:pb-0"
                    style={{ borderColor: tokens.borderColor }}
                  >
                    <p className="text-sm font-semibold">{slot.label}</p>
                    <p className="mt-0.5 text-sm" style={{ color: tokens.mutedTextColor }}>
                      {slot.hours}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('/reservations')}
                style={{
                  backgroundColor: tokens.buttonColor,
                  color: tokens.buttonTextColor,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
                className="mt-6 w-full py-3.5 text-xs font-semibold tracking-[0.14em] uppercase"
              >
                Book a Table Online
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
