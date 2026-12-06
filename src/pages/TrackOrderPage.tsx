import { CheckCircle2, Clock, PackageCheck, RefreshCw, Search, Truck, UtensilsCrossed, XCircle } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useCart } from '../context/CartContext.tsx';
import { useRealtime } from '../hooks/useRealtime.ts';
import { formatDateTime, formatINR, getOrderStatusLabel, getOrderTypeLabel } from '../lib/format.ts';
import { deriveThemeTokens } from '../lib/themeTokens.ts';
import { createDefaultWebsiteConfig } from '../lib/websiteDefaults.ts';
import { OrderRecord, OrderStatus, WebsiteConfig } from '../types.ts';

const MILESTONES: Array<{ key: OrderStatus; label: string; pickupLabel?: string; dineInLabel?: string }> = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'accepted', label: 'Order Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Out for Delivery', pickupLabel: 'Ready for Pickup', dineInLabel: 'Ready to Serve' },
  { key: 'completed', label: 'Delivered', pickupLabel: 'Picked Up', dineInLabel: 'Served / Completed' },
];

function getMilestoneIndex(status: OrderStatus): number {
  if (status === 'delivered' || status === 'completed') return 4;
  return MILESTONES.findIndex((m) => m.key === status);
}

export function TrackOrderPage({ config }: { config?: WebsiteConfig }) {
  const activeConfig = config ?? createDefaultWebsiteConfig('dark-premium');
  const tokens = deriveThemeTokens(activeConfig);
  const { lastOrderCode } = useCart();
  const [lookupMode, setLookupMode] = useState<'code' | 'phone'>('code');
  const [queryValue, setQueryValue] = useState(lastOrderCode || '');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const fetchTracking = useCallback(async (mode: 'code' | 'phone', val: string, silent = false) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const param = mode === 'code' ? `code=${encodeURIComponent(trimmed)}` : `phone=${encodeURIComponent(trimmed)}`;
      const res = await fetch(`/api/orders/track?${param}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not look up order.');
      }
      setOrders(data.orders || []);
      setSearched(true);
    } catch (err: any) {
      if (!silent) setError(err.message || 'Unable to track order.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (lastOrderCode && !searched) {
      setLookupMode('code');
      setQueryValue(lastOrderCode);
      fetchTracking('code', lastOrderCode);
    }
  }, [lastOrderCode, searched, fetchTracking]);

  const primaryOrderCode = useMemo(() => {
    if (orders.length > 0) return orders[0].orderCode;
    if (lookupMode === 'code' && queryValue.trim()) return queryValue.trim().toUpperCase();
    return null;
  }, [orders, lookupMode, queryValue]);

  // Real-time WebSocket subscription for instant status sync
  useRealtime({
    enabled: Boolean(primaryOrderCode),
    subscribePayload: primaryOrderCode ? { type: 'subscribe_order', orderCode: primaryOrderCode } : null,
    onMessage: (msg) => {
      if (msg.type === 'order:updated' && msg.order) {
        setOrders((prev) =>
          prev.map((o) =>
            o.orderCode === msg.order.orderCode
              ? {
                  ...o,
                  ...msg.order,
                  items: msg.order.items || o.items,
                  statusHistory: msg.order.statusHistory || o.statusHistory,
                }
              : o
          )
        );
      }
    },
  });

  // Fallback polling every 12 seconds
  useEffect(() => {
    if (!searched || orders.length === 0) return;
    const hasActive = orders.some((o) => !['delivered', 'completed', 'rejected'].includes(o.status));
    if (!hasActive) return;

    const timer = window.setInterval(() => {
      fetchTracking(lookupMode, queryValue, true);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [searched, orders, lookupMode, queryValue, fetchTracking]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTracking(lookupMode, queryValue);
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
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="border-b pb-8" style={{ borderColor: tokens.borderColor }}>
          <p
            className="text-xs font-semibold tracking-[0.2em] uppercase"
            style={{ color: tokens.primaryColor }}
          >
            Live Kitchen Dispatch
          </p>
          <h1
            className={`mt-2 font-semibold ${tokens.sectionTitleClass}`}
            style={{ fontFamily: tokens.headingFont }}
          >
            Track Your Order
          </h1>
          <p className="mt-2 text-sm" style={{ color: tokens.mutedTextColor }}>
            Enter your unique Order ID (e.g. CC-2026-4812) or your registered mobile number to inspect real-time kitchen progress.
          </p>
        </div>

        {/* Search Panel */}
        <form
          onSubmit={handleSubmit}
          className="mt-8 border border-[#2A2926] bg-[#141418] p-6"
        >
          <div className="mb-4 inline-flex border border-[#2A2926] bg-[#0E0E12] p-1">
            <button
              type="button"
              onClick={() => {
                setLookupMode('code');
                setQueryValue(lastOrderCode || '');
              }}
              className={`px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${
                lookupMode === 'code'
                  ? 'bg-[#D4AF37] text-[#0B0B0D]'
                  : 'text-[#A39E93] hover:text-[#F5F2EB]'
              }`}
            >
              By Order ID
            </button>
            <button
              type="button"
              onClick={() => {
                setLookupMode('phone');
                setQueryValue('');
              }}
              className={`px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${
                lookupMode === 'phone'
                  ? 'bg-[#D4AF37] text-[#0B0B0D]'
                  : 'text-[#A39E93] hover:text-[#F5F2EB]'
              }`}
            >
              By Mobile Number
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A39E93]" />
              <input
                required
                type="text"
                value={queryValue}
                onChange={(e) => setQueryValue(e.target.value)}
                placeholder={
                  lookupMode === 'code'
                    ? 'Enter Order ID (e.g. CC-2026-4812A1)'
                    : 'Enter Mobile Number (e.g. +919820144510)'
                }
                className="w-full border border-[#2A2926] bg-[#0B0B0D] py-3 pl-10 pr-4 font-mono text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[46px] shrink-0 bg-[#D4AF37] px-7 py-3 text-xs font-semibold tracking-[0.14em] text-[#0B0B0D] uppercase transition-colors hover:bg-[#E5C57B] disabled:opacity-50"
            >
              {loading ? 'Searching...' : 'Track Order'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-6 border border-[#DC2626]/50 bg-[#DC2626]/10 p-4 text-sm text-[#FCA5A5]">
            {error}
          </div>
        )}

        {searched && !loading && orders.length === 0 && !error && (
          <div className="mt-8 border border-[#2A2926] bg-[#141418] p-10 text-center">
            <p className="font-serif text-2xl text-[#E5C57B]">No matching order found</p>
            <p className="mt-2 text-sm text-[#A39E93]">
              Double-check your Order ID or mobile number and try again.
            </p>
          </div>
        )}

        <div className="mt-8 space-y-8">
          {orders.map((order) => {
            const currentIndex = getMilestoneIndex(order.status);
            const isRejected = order.status === 'rejected';

            return (
              <div
                key={order.orderCode}
                className="border border-[#2A2926] bg-[#141418] p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#2A2926] pb-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-lg font-semibold text-[#E5C57B] tabular-nums">
                        {order.orderCode}
                      </span>
                      <span className="text-xs text-[#A39E93]">
                        · {getOrderTypeLabel(order.orderType)}
                      </span>
                      {order.qrCodeRef && (
                        <span className="font-mono text-xs text-[#E5C57B]">
                          · QR: {order.qrCodeRef}
                          {order.tableNumber ? ` (Station ${order.tableNumber})` : ''}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#A39E93]">
                      Placed {formatDateTime(order.createdAt)} · {order.customerName}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fetchTracking('code', order.orderCode)}
                      aria-label="Refresh order status"
                      className="inline-flex h-9 items-center gap-1.5 border border-[#2A2926] px-3 text-xs text-[#C8C3B8] hover:border-[#D4AF37] hover:text-[#E5C57B]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>
                    <div className="text-right">
                      <p className="text-xs font-semibold tracking-wider text-[#F5F2EB] uppercase">
                        {getOrderStatusLabel(order.status, order.orderType)}
                      </p>
                      <p className="text-[11px] text-[#A39E93]">
                        Payment: {order.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Milestone Stepper */}
                {isRejected ? (
                  <div className="my-6 flex items-center gap-3 border border-[#DC2626]/40 bg-[#DC2626]/10 p-4 text-sm text-[#FCA5A5]">
                    <XCircle className="h-5 w-5 shrink-0" />
                    <span>
                      This order was declined by the kitchen. If you paid online, a full refund is automatically initiated.
                    </span>
                  </div>
                ) : (
                  <div className="my-8 grid grid-cols-1 gap-4 sm:grid-cols-5">
                    {MILESTONES.map((step, idx) => {
                      const completed = currentIndex >= idx;
                      const active = currentIndex === idx;
                      const displayLabel =
                        order.orderType === 'dine_in' && step.dineInLabel
                          ? step.dineInLabel
                          : order.orderType === 'pickup' && step.pickupLabel
                            ? step.pickupLabel
                            : step.label;

                      return (
                        <div key={step.key} className="relative flex items-start gap-3 sm:flex-col sm:items-center sm:text-center">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center border transition-colors ${
                              completed
                                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0B0B0D]'
                                : 'border-[#2A2926] bg-[#0B0B0D] text-[#6B675E]'
                            }`}
                          >
                            {idx === 0 && <Clock className="h-4 w-4" />}
                            {idx === 1 && <CheckCircle2 className="h-4 w-4" />}
                            {idx === 2 && <UtensilsCrossed className="h-4 w-4" />}
                            {idx === 3 && <Truck className="h-4 w-4" />}
                            {idx === 4 && <PackageCheck className="h-4 w-4" />}
                          </div>
                          <div>
                            <p
                              className={`text-xs font-semibold ${
                                active
                                  ? 'text-[#E5C57B]'
                                  : completed
                                    ? 'text-[#F5F2EB]'
                                    : 'text-[#6B675E]'
                              }`}
                            >
                              {displayLabel}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Itemized Breakdown */}
                <div className="border-t border-[#2A2926] pt-5">
                  <p className="mb-3 text-xs font-semibold tracking-[0.12em] text-[#C8C3B8] uppercase">
                    Courses Ordered
                  </p>
                  <div className="space-y-2 text-sm">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between text-[#C8C3B8]">
                        <span>
                          {item.quantity} × {item.itemName}
                        </span>
                        <span className="font-mono tabular-nums">{formatINR(item.lineTotal)}</span>
                      </div>
                    ))}
                    <div className="mt-3 flex justify-between border-t border-[#2A2926]/80 pt-3 text-xs text-[#A39E93]">
                      <span>Subtotal + GST (5%) {order.deliveryFee > 0 ? '+ Delivery' : ''}</span>
                      <span className="font-mono text-base font-semibold text-[#E5C57B] tabular-nums">
                        {formatINR(order.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status History Audit */}
                {order.statusHistory && order.statusHistory.length > 0 && (
                  <div className="mt-5 border-t border-[#2A2926] pt-5">
                    <p className="mb-2.5 text-xs font-semibold tracking-[0.12em] text-[#C8C3B8] uppercase">
                      Status Timeline
                    </p>
                    <div className="space-y-1.5 text-xs text-[#A39E93]">
                      {order.statusHistory.map((hist) => (
                        <div key={hist.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[#E5C57B]">
                            {getOrderStatusLabel(hist.status, order.orderType)}
                            {hist.note ? <span className="text-[#A39E93]"> — {hist.note}</span> : null}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums">
                            {formatDateTime(hist.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
