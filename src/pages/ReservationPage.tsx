import { Calendar, CheckCircle2, Clock, Search, Users } from 'lucide-react';
import React, { useState } from 'react';
import { getReservationStatusLabel } from '../lib/format.ts';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { createDefaultWebsiteConfig } from '../lib/websiteDefaults.ts';
import { ReservationRecord, WebsiteConfig } from '../types.ts';

const TIME_SLOTS = [
  '12:30',
  '13:30',
  '18:30',
  '19:30',
  '20:30',
  '21:30',
  '22:15',
];

interface ReservationPageProps {
  config?: WebsiteConfig;
  isPreview?: boolean;
}

export function ReservationPage({ config, isPreview = false }: ReservationPageProps) {
  const activeConfig = config ?? createDefaultWebsiteConfig('dark-premium');
  const tokens = deriveThemeTokens(activeConfig);
  const todayStr = new Date().toISOString().slice(0, 10);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [reservationDate, setReservationDate] = useState(todayStr);
  const [reservationTime, setReservationTime] = useState('20:30');
  const [guests, setGuests] = useState(2);
  const [specialRequests, setSpecialRequests] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ReservationRecord | null>(null);

  // Lookup state
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<ReservationRecord | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreview) return;
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail: customerEmail || null,
          reservationDate,
          reservationTime,
          guests,
          specialRequests: specialRequests || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not confirm reservation.');
      }
      setConfirmed(data.reservation);
      setLookupCode(data.reservation.reservationCode);
    } catch (err: any) {
      setError(err.message || 'Unable to reserve table.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreview) return;
    if (!lookupCode.trim()) return;
    setLookupError(null);
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/reservations/lookup?code=${encodeURIComponent(lookupCode.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Reservation not found.');
      }
      setLookupResult(data.reservation);
    } catch (err: any) {
      setLookupResult(null);
      setLookupError(err.message || 'Reservation not found.');
    } finally {
      setLookupLoading(false);
    }
  };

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
            Salon & Hearth Bookings
          </p>
          <h1
            className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
            style={{ fontFamily: tokens.headingFont }}
          >
            Reserve Your Table
          </h1>
          <p className="mt-2 max-w-2xl text-sm" style={{ color: tokens.mutedTextColor }}>
            Reserve a candlelit salon table or chef’s counter seat. Our maître d’ confirms every booking promptly.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Reservation Form */}
          <div className="lg:col-span-7">
            {confirmed ? (
              <div className="border border-[#D4AF37]/50 bg-[#151410] p-8">
                <CheckCircle2 className="h-9 w-9 text-[#D4AF37]" />
                <p className="mt-4 text-xs font-semibold tracking-[0.18em] text-[#E5C57B] uppercase">
                  Reservation Received
                </p>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-[#F5F2EB]">
                  We Look Forward to Hosting You, {confirmed.customerName}
                </h2>
                <p className="mt-2 text-sm text-[#C8C3B8]">
                  Reference Code:{' '}
                  <span className="font-mono font-semibold text-[#E5C57B]">
                    {confirmed.reservationCode}
                  </span>
                </p>

                <div className="mt-6 grid grid-cols-3 gap-4 border-y border-[#2A2926] py-4 text-sm">
                  <div>
                    <p className="text-xs text-[#A39E93]">Date</p>
                    <p className="mt-1 font-mono text-[#F5F2EB]">{confirmed.reservationDate}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#A39E93]">Time</p>
                    <p className="mt-1 font-mono text-[#F5F2EB]">{confirmed.reservationTime}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#A39E93]">Party Size</p>
                    <p className="mt-1 font-mono text-[#F5F2EB]">{confirmed.guests} Guests</p>
                  </div>
                </div>

                <p className="mt-4 text-xs text-[#A39E93]">
                  Current Status: <span className="text-[#E5C57B]">{getReservationStatusLabel(confirmed.status)}</span>
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setConfirmed(null);
                    setCustomerName('');
                    setCustomerPhone('');
                    setSpecialRequests('');
                  }}
                  className="mt-6 border border-[#D4AF37]/60 px-5 py-2.5 text-xs font-semibold tracking-wider text-[#E5C57B] uppercase hover:bg-[#D4AF37] hover:text-[#0B0B0D]"
                >
                  Make Another Reservation
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleBook}
                className="space-y-6 border border-[#2A2926] bg-[#141418] p-6 sm:p-8"
              >
                {error && (
                  <div className="border border-[#DC2626]/50 bg-[#DC2626]/10 px-4 py-3 text-sm text-[#FCA5A5]">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs text-[#C8C3B8]">Guest Name *</label>
                    <input
                      required
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ananya Sharma"
                      className="w-full border border-[#2A2926] bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-[#C8C3B8]">Mobile Number *</label>
                    <input
                      required
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98201 44510"
                      className="w-full border border-[#2A2926] bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs text-[#C8C3B8]">Email (Optional)</label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="ananya@example.com"
                    className="w-full border border-[#2A2926] bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs text-[#C8C3B8]">
                      <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Date *</span>
                    </label>
                    <input
                      required
                      type="date"
                      min={todayStr}
                      value={reservationDate}
                      onChange={(e) => setReservationDate(e.target.value)}
                      className="w-full border border-[#2A2926] bg-[#0B0B0D] px-3.5 py-2.5 font-mono text-sm text-[#F5F2EB] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs text-[#C8C3B8]">
                      <Users className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Number of Guests *</span>
                    </label>
                    <select
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className="w-full border border-[#2A2926] bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:border-[#D4AF37] focus:outline-none"
                    >
                      {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((count) => (
                        <option key={count} value={count}>
                          {count} {count === 1 ? 'Guest' : 'Guests'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-2 flex items-center gap-1.5 text-xs text-[#C8C3B8]">
                    <Clock className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Seating Time *</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setReservationTime(slot)}
                        className={`min-h-[40px] border px-4 py-2 font-mono text-xs transition-colors ${
                          reservationTime === slot
                            ? 'border-[#D4AF37] bg-[#D4AF37] font-semibold text-[#0B0B0D]'
                            : 'border-[#2A2926] bg-[#0B0B0D] text-[#C8C3B8] hover:border-[#D4AF37]/50'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs text-[#C8C3B8]">
                    Dietary Preferences or Occasion (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="Anniversary corner table, gluten-free bread..."
                    className="w-full border border-[#2A2926] bg-[#0B0B0D] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#D4AF37] py-3.5 text-xs font-semibold tracking-[0.14em] text-[#0B0B0D] uppercase transition-colors hover:bg-[#E5C57B] disabled:opacity-50"
                >
                  {submitting ? 'Confirming Request...' : 'Request Table Reservation'}
                </button>
              </form>
            )}
          </div>

          {/* Reservation Status Lookup + Salon Etiquette */}
          <div className="space-y-6 lg:col-span-5">
            <div className="border border-[#2A2926] bg-[#141418] p-6">
              <h2 className="font-serif text-2xl font-semibold text-[#F5F2EB]">
                Check Reservation Status
              </h2>
              <p className="mt-1 text-xs text-[#A39E93]">
                Enter your reservation code (e.g. RES-8412A1) to check maître d’ confirmation.
              </p>

              <form onSubmit={handleLookup} className="mt-4 flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A39E93]" />
                  <input
                    type="text"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value)}
                    placeholder="RES-XXXX"
                    className="w-full border border-[#2A2926] bg-[#0B0B0D] py-2.5 pl-9 pr-3 font-mono text-xs text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="border border-[#D4AF37]/60 px-4 py-2 text-xs font-semibold tracking-wider text-[#E5C57B] uppercase hover:bg-[#D4AF37] hover:text-[#0B0B0D]"
                >
                  {lookupLoading ? '...' : 'Check'}
                </button>
              </form>

              {lookupError && (
                <p className="mt-3 text-xs text-[#FCA5A5]">{lookupError}</p>
              )}

              {lookupResult && (
                <div className="mt-4 border border-[#2A2926] bg-[#0B0B0D] p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="font-mono text-[#E5C57B]">{lookupResult.reservationCode}</span>
                    <span className="font-semibold text-[#F5F2EB]">
                      {getReservationStatusLabel(lookupResult.status)}
                    </span>
                  </div>
                  <p className="mt-2 text-[#A39E93]">
                    {lookupResult.customerName} · {lookupResult.guests} Guests · {lookupResult.reservationDate} at {lookupResult.reservationTime}
                  </p>
                </div>
              )}
            </div>

            <div className="border border-[#2A2926] bg-[#141418] p-6">
              <h3 className="font-serif text-xl font-semibold text-[#F5F2EB]">
                Evening Salon Notes
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#A39E93]">
                <li>· Smart-elegant evening attire is appreciated after 07:00 PM.</li>
                <li>· Tables are held for 15 minutes beyond your reservation time.</li>
                <li>· For private dining groups above 12 guests, call {activeConfig.content.contact.phone}.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
