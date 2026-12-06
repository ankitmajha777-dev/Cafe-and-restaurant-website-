import { ArrowRight, CheckCircle2, CreditCard, Lock, Minus, Plus, QrCode, ShieldCheck, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useCart } from '../context/CartContext.tsx';
import { formatINR, getOrderTypeLabel } from '../lib/format.ts';
import { OrderRecord } from '../types.ts';
import { DishVisual } from './DishVisual.tsx';
import { AppRoute } from './Navbar.tsx';

interface CartDrawerProps {
  onNavigate: (route: AppRoute) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, handler: (resp: any) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CartDrawer({ onNavigate }: CartDrawerProps) {
  const {
    items,
    isOpen,
    closeCart,
    updateQuantity,
    removeItem,
    clearCart,
    computeTotals,
    setLastOrderCode,
    qrContext,
  } = useCart();

  const [step, setStep] = useState<'cart' | 'checkout' | 'razorpay-sandbox' | 'confirmed'>('cart');
  const [orderType, setOrderType] = useState<'delivery' | 'pickup' | 'dine_in'>(() =>
    qrContext ? (qrContext.locationType === 'takeaway' ? 'pickup' : 'dine_in') : 'delivery'
  );
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'online'>('online');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [sandboxSession, setSandboxSession] = useState<{
    orderCode: string;
    razorpayOrderId: string;
    amount: number;
  } | null>(null);
  const [sandboxMethod, setSandboxMethod] = useState<'UPI' | 'Card' | 'Netbanking'>('UPI');

  useEffect(() => {
    if (qrContext) {
      setOrderType(qrContext.locationType === 'takeaway' ? 'pickup' : 'dine_in');
    } else if (orderType === 'dine_in') {
      setOrderType('delivery');
    }
  }, [qrContext]);

  const totals = computeTotals(orderType);

  useEffect(() => {
    if (!isOpen && step === 'confirmed') {
      setStep('cart');
    }
  }, [isOpen, step]);

  if (!isOpen) return null;

  const isQrOrder = Boolean(qrContext) && orderType !== 'delivery';

  const resetCheckoutSession = () => {
    setIdempotencyKey(crypto.randomUUID());
    setError(null);
  };

  const handleProceedToCheckout = () => {
    setError(null);
    setIdempotencyKey(crypto.randomUUID());
    if (qrContext && orderType === 'delivery') {
      setOrderType(qrContext.locationType === 'takeaway' ? 'pickup' : 'dine_in');
    }
    setStep('checkout');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          customerName,
          customerPhone,
          customerEmail,
          deliveryAddress: orderType === 'delivery' ? deliveryAddress : null,
          orderType,
          paymentMethod,
          qrCode: qrContext ? qrContext.code : null,
          notes,
          items: items.map((i) => ({
            menuItemId: i.menuItem.id,
            quantity: i.quantity,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to process your order.');
      }

      const createdOrder: OrderRecord = {
        ...data.order,
        items: data.items || [],
      };

      if (paymentMethod === 'cod' || createdOrder.paymentStatus === 'paid') {
        setConfirmedOrder(createdOrder);
        setLastOrderCode(createdOrder.orderCode);
        clearCart();
        resetCheckoutSession();
        setStep('confirmed');
        return;
      }

      if (data.razorpay) {
        if (data.razorpay.mode === 'live') {
          const loaded = await loadRazorpayScript();
          if (!loaded || !window.Razorpay) {
            throw new Error('Could not load Razorpay Checkout. Please retry or choose Pay at Counter / Cash.');
          }

          const rzp = new window.Razorpay({
            key: data.razorpay.keyId,
            amount: data.razorpay.amount,
            currency: data.razorpay.currency,
            name: 'CELESTIAL CUISINE',
            description: `Order ${createdOrder.orderCode}`,
            order_id: data.razorpay.razorpayOrderId,
            prefill: {
              name: customerName || createdOrder.customerName,
              email: customerEmail || undefined,
              contact: customerPhone || undefined,
            },
            theme: { color: '#D4AF37' },
            handler: async (paymentResp: {
              razorpay_order_id: string;
              razorpay_payment_id: string;
              razorpay_signature: string;
            }) => {
              try {
                const verifyRes = await fetch('/api/payments/verify', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    orderCode: createdOrder.orderCode,
                    ...paymentResp,
                  }),
                });
                const verifyData = await verifyRes.json();
                if (!verifyRes.ok) {
                  throw new Error(verifyData.error || 'Payment verification failed.');
                }
                setConfirmedOrder({
                  ...createdOrder,
                  paymentStatus: 'paid',
                });
                setLastOrderCode(createdOrder.orderCode);
                clearCart();
                resetCheckoutSession();
                setStep('confirmed');
              } catch (err: any) {
                setError(err.message || 'Payment verification failed.');
              } finally {
                setSubmitting(false);
              }
            },
          });

          rzp.on('payment.failed', (resp: any) => {
            setError(resp?.error?.description || 'Online payment was declined. You may retry.');
            setSubmitting(false);
          });

          rzp.open();
          return;
        }

        // Verified Razorpay Sandbox flow when live keys are not yet provisioned
        setSandboxSession({
          orderCode: createdOrder.orderCode,
          razorpayOrderId: data.razorpay.razorpayOrderId,
          amount: createdOrder.totalAmount,
        });
        setConfirmedOrder(createdOrder);
        setStep('razorpay-sandbox');
      }
    } catch (err: any) {
      setError(err.message || 'Unable to place order. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSandboxPayment = async () => {
    if (!sandboxSession || submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/payments/sandbox-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: sandboxSession.orderCode,
          razorpayOrderId: sandboxSession.razorpayOrderId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Payment verification failed.');
      }
      setConfirmedOrder((prev) =>
        prev ? { ...prev, paymentStatus: 'paid' } : data.order
      );
      setLastOrderCode(sandboxSession.orderCode);
      clearCart();
      resetCheckoutSession();
      setStep('confirmed');
    } catch (err: any) {
      setError(err.message || 'Failed to verify payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart and Checkout"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#2A2926] bg-[#111115] text-[#F5F2EB]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2A2926] px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl font-semibold tracking-wide text-[#F5F2EB]">
              {step === 'cart' && 'Your Selection'}
              {step === 'checkout' && 'Checkout Details'}
              {step === 'razorpay-sandbox' && 'Razorpay Gateway'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
            <p className="mt-0.5 text-xs text-[#A39E93]">
              {qrContext ? `${qrContext.name} · QR ${qrContext.code}` : (
                <>
                  {step === 'cart' && `${items.reduce((s, i) => s + i.quantity, 0)} courses in basket`}
                  {step === 'checkout' && 'Verified direct kitchen dispatch'}
                  {step === 'razorpay-sandbox' && 'Server-verified online payment authorization'}
                  {step === 'confirmed' && 'Saved to kitchen & live tracking'}
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart drawer"
            className="inline-flex h-10 w-10 items-center justify-center border border-[#2A2926] text-[#C8C3B8] transition-colors hover:border-[#D4AF37] hover:text-[#F5F2EB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {error && (
            <div className="mb-5 border border-[#DC2626]/50 bg-[#DC2626]/10 px-4 py-3 text-sm text-[#FCA5A5]">
              {error}
            </div>
          )}

          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <p className="font-serif text-2xl text-[#E5C57B]">Your table basket is empty</p>
                  <p className="mt-2 max-w-xs text-sm text-[#A39E93]">
                    Explore our seasonal starters, Wagyu hearth plates, wood-fired sourdough, and pâtisserie.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      closeCart();
                      onNavigate('/menu');
                    }}
                    className="mt-6 border border-[#D4AF37] bg-[#D4AF37] px-6 py-2.5 text-xs font-semibold tracking-[0.12em] text-[#0B0B0D] uppercase transition-colors hover:bg-[#E5C57B]"
                  >
                    Explore Menu
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map(({ menuItem, quantity }) => (
                    <div
                      key={menuItem.id}
                      className="flex gap-4 border-b border-[#2A2926]/80 pb-4"
                    >
                      <DishVisual
                        imageUrl={menuItem.imageUrl}
                        name={menuItem.name}
                        className="h-20 w-20 shrink-0 border border-[#2A2926]"
                      />
                      <div className="flex flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-serif text-lg leading-snug text-[#F5F2EB]">
                              {menuItem.name}
                            </h3>
                            <p className="text-xs text-[#A39E93] tabular-nums">
                              {formatINR(menuItem.price)} each
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(menuItem.id)}
                            aria-label={`Remove ${menuItem.name}`}
                            className="p-1 text-[#A39E93] transition-colors hover:text-[#FCA5A5]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center border border-[#2A2926] bg-[#17171C]">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => updateQuantity(menuItem.id, quantity - 1)}
                              className="flex h-8 w-8 items-center justify-center text-[#C8C3B8] hover:text-[#E5C57B]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-8 text-center font-mono text-xs tabular-nums">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => updateQuantity(menuItem.id, quantity + 1)}
                              className="flex h-8 w-8 items-center justify-center text-[#C8C3B8] hover:text-[#E5C57B]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="font-mono text-sm font-medium text-[#E5C57B] tabular-nums">
                            {formatINR(menuItem.price * quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-5">
              {qrContext && (
                <div className="flex items-center gap-3 border border-[#D4AF37]/40 bg-[#171612] px-4 py-3 text-xs">
                  <QrCode className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                  <div>
                    <p className="font-semibold text-[#E5C57B]">
                      Linked to {qrContext.name} ({qrContext.code})
                    </p>
                    <p className="text-[#A39E93]">
                      Your order routes straight to this station’s kitchen queue.
                    </p>
                  </div>
                </div>
              )}

              {/* Order Type Segmented Control */}
              <div>
                <label className="mb-2 block text-xs font-semibold tracking-[0.1em] text-[#C8C3B8] uppercase">
                  Order Fulfillment
                </label>
                <div
                  className={`grid gap-2 border border-[#2A2926] bg-[#16161B] p-1 ${
                    qrContext ? 'grid-cols-3' : 'grid-cols-2'
                  }`}
                >
                  {qrContext && (
                    <button
                      type="button"
                      onClick={() => setOrderType('dine_in')}
                      className={`min-h-[40px] text-xs font-semibold tracking-wider uppercase transition-colors ${
                        orderType === 'dine_in'
                          ? 'bg-[#D4AF37] text-[#0B0B0D]'
                          : 'text-[#A39E93] hover:text-[#F5F2EB]'
                      }`}
                    >
                      Table Service
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOrderType('pickup')}
                    className={`min-h-[40px] text-xs font-semibold tracking-wider uppercase transition-colors ${
                      orderType === 'pickup'
                        ? 'bg-[#D4AF37] text-[#0B0B0D]'
                        : 'text-[#A39E93] hover:text-[#F5F2EB]'
                    }`}
                  >
                    Self Pickup
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderType('delivery')}
                    className={`min-h-[40px] text-xs font-semibold tracking-wider uppercase transition-colors ${
                      orderType === 'delivery'
                        ? 'bg-[#D4AF37] text-[#0B0B0D]'
                        : 'text-[#A39E93] hover:text-[#F5F2EB]'
                    }`}
                  >
                    Delivery
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs text-[#C8C3B8]">
                    {isQrOrder ? 'Guest Name (Optional)' : 'Full Name *'}
                  </label>
                  <input
                    required={!isQrOrder}
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={isQrOrder ? 'Optional for table service' : 'Aarav Mehta'}
                    className="w-full border border-[#2A2926] bg-[#17171C] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-[#C8C3B8]">
                    {isQrOrder ? 'Mobile Number (Optional)' : 'Mobile Number *'}
                  </label>
                  <input
                    required={!isQrOrder}
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={isQrOrder ? 'Optional for SMS receipt' : '+91 98201 44510'}
                    className="w-full border border-[#2A2926] bg-[#17171C] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-[#C8C3B8]">
                  {isQrOrder ? 'Email Address (Optional)' : 'Email Address *'}
                </label>
                <input
                  required={!isQrOrder}
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder={isQrOrder ? 'Optional' : 'aarav@example.com'}
                  className="w-full border border-[#2A2926] bg-[#17171C] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              {orderType === 'delivery' && (
                <div>
                  <label className="mb-1.5 block text-xs text-[#C8C3B8]">Delivery Address *</label>
                  <textarea
                    required
                    rows={2}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Suite / Apartment, Street, Landmark, PIN"
                    className="w-full border border-[#2A2926] bg-[#17171C] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs text-[#C8C3B8]">
                  Chef / Allergen Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Medium-rare Wagyu, no tree nuts..."
                  className="w-full border border-[#2A2926] bg-[#17171C] px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder-[#6B675E] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold tracking-[0.1em] text-[#C8C3B8] uppercase">
                  Payment Method
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('online')}
                    className={`flex items-center gap-2.5 border p-3.5 text-left transition-colors ${
                      paymentMethod === 'online'
                        ? 'border-[#D4AF37] bg-[#1B1914] text-[#F5F2EB]'
                        : 'border-[#2A2926] bg-[#16161B] text-[#A39E93] hover:text-[#F5F2EB]'
                    }`}
                  >
                    <CreditCard className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <div>
                      <p className="text-xs font-semibold">Online Payment</p>
                      <p className="text-[11px] text-[#A39E93]">Razorpay UPI / Cards</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`flex items-center gap-2.5 border p-3.5 text-left transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-[#D4AF37] bg-[#1B1914] text-[#F5F2EB]'
                        : 'border-[#2A2926] bg-[#16161B] text-[#A39E93] hover:text-[#F5F2EB]'
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <div>
                      <p className="text-xs font-semibold">
                        {orderType === 'dine_in' ? 'Pay at Table / Counter' : 'Cash on Delivery'}
                      </p>
                      <p className="text-[11px] text-[#A39E93]">
                        {orderType === 'dine_in' ? 'Settle bill with host' : 'Pay upon arrival'}
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </form>
          )}

          {step === 'razorpay-sandbox' && sandboxSession && (
            <div className="space-y-6">
              <div className="border border-[#D4AF37]/40 bg-[#171612] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-[0.12em] text-[#E5C57B] uppercase">
                    Razorpay Checkout
                  </span>
                  <span className="font-mono text-xs text-[#A39E93]">
                    {sandboxSession.razorpayOrderId}
                  </span>
                </div>
                <p className="mt-3 font-serif text-3xl font-semibold text-[#F5F2EB] tabular-nums">
                  {formatINR(sandboxSession.amount)}
                </p>
                <p className="mt-1 text-xs text-[#A39E93]">
                  Order Reference: <span className="font-mono text-[#F5F2EB]">{sandboxSession.orderCode}</span>
                </p>
              </div>

              <div>
                <p className="mb-2.5 text-xs font-semibold tracking-[0.1em] text-[#C8C3B8] uppercase">
                  Select Payment Instrument
                </p>
                <div className="space-y-2">
                  {(['UPI', 'Card', 'Netbanking'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setSandboxMethod(method)}
                      className={`flex w-full items-center justify-between border px-4 py-3 text-left text-sm transition-colors ${
                        sandboxMethod === method
                          ? 'border-[#D4AF37] bg-[#1B1914] text-[#F5F2EB]'
                          : 'border-[#2A2926] bg-[#16161B] text-[#A39E93]'
                      }`}
                    >
                      <span>{method === 'UPI' ? 'UPI / QR Instant Pay' : method === 'Card' ? 'Credit / Debit Card' : 'Corporate & Retail Netbanking'}</span>
                      <span className="font-mono text-xs text-[#D4AF37]">
                        {sandboxMethod === method ? 'Selected' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#A39E93]">
                <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Signature is verified cryptographically on the server before marking Paid.</span>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSandboxPayment}
                className="w-full border border-[#D4AF37] bg-[#D4AF37] py-3.5 text-xs font-semibold tracking-[0.14em] text-[#0B0B0D] uppercase transition-colors hover:bg-[#E5C57B] disabled:opacity-50"
              >
                {submitting ? 'Verifying with Server...' : `Authorize & Pay ${formatINR(sandboxSession.amount)}`}
              </button>
            </div>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-6 py-4">
              <div className="border border-[#D4AF37]/40 bg-[#171612] p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#D4AF37]" />
                <p className="mt-3 text-xs font-semibold tracking-[0.16em] text-[#E5C57B] uppercase">
                  Kitchen Ticket Issued
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#F5F2EB] tabular-nums">
                  {confirmedOrder.orderCode}
                </p>
                {confirmedOrder.qrCodeRef && (
                  <p className="mt-1.5 font-mono text-xs text-[#E5C57B]">
                    QR: {confirmedOrder.qrCodeRef}
                    {confirmedOrder.tableNumber ? ` · Station ${confirmedOrder.tableNumber}` : ''}
                  </p>
                )}
                <p className="mt-2 text-sm text-[#A39E93]">
                  Payment:{' '}
                  {confirmedOrder.paymentMethod === 'online'
                    ? 'Online (Verified Paid)'
                    : confirmedOrder.orderType === 'dine_in'
                      ? 'Pay at Table / Counter'
                      : 'Cash on Delivery'}{' '}
                  · {getOrderTypeLabel(confirmedOrder.orderType)}
                </p>
              </div>

              <div className="border border-[#2A2926] bg-[#16161B] p-4">
                <p className="mb-3 text-xs font-semibold tracking-[0.12em] text-[#C8C3B8] uppercase">
                  Order Summary
                </p>
                <div className="space-y-2 text-sm">
                  {confirmedOrder.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-[#C8C3B8]">
                      <span>
                        {item.quantity} × {item.itemName}
                      </span>
                      <span className="font-mono tabular-nums">{formatINR(item.lineTotal)}</span>
                    </div>
                  ))}
                  <div className="mt-3 flex justify-between border-t border-[#2A2926] pt-3 font-semibold text-[#E5C57B]">
                    <span>Total Paid / Due</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(confirmedOrder.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  closeCart();
                  onNavigate('/track');
                }}
                className="flex w-full items-center justify-center gap-2 border border-[#D4AF37] bg-[#D4AF37] py-3.5 text-xs font-semibold tracking-[0.14em] text-[#0B0B0D] uppercase transition-colors hover:bg-[#E5C57B]"
              >
                <span>Track Live Order</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Footer Totals & Action */}
        {(step === 'cart' || step === 'checkout') && items.length > 0 && (
          <div className="border-t border-[#2A2926] bg-[#0E0E12] px-6 py-5">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#A39E93]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatINR(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#A39E93]">
                <span>GST (5%)</span>
                <span className="font-mono tabular-nums">{formatINR(totals.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-[#A39E93]">
                <span>
                  {orderType === 'delivery'
                    ? totals.deliveryFee === 0
                      ? 'Complimentary Delivery (≥ ₹2,500)'
                      : 'White-Glove Delivery'
                    : orderType === 'dine_in'
                      ? 'Table Service'
                      : 'Self Pickup'}
                </span>
                <span className="font-mono tabular-nums">
                  {totals.deliveryFee === 0 ? 'Free' : formatINR(totals.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#2A2926] pt-2.5 text-base font-semibold text-[#F5F2EB]">
                <span>Total</span>
                <span className="font-mono text-[#E5C57B] tabular-nums">
                  {formatINR(totals.totalAmount)}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={handleProceedToCheckout}
                className="mt-4 flex w-full items-center justify-center gap-2 bg-[#D4AF37] py-3.5 text-xs font-semibold tracking-[0.14em] text-[#0B0B0D] uppercase transition-colors hover:bg-[#E5C57B]"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="w-1/3 border border-[#2A2926] py-3.5 text-xs font-semibold tracking-wider text-[#C8C3B8] uppercase transition-colors hover:border-[#D4AF37] hover:text-[#F5F2EB]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="w-2/3 bg-[#D4AF37] py-3.5 text-xs font-semibold tracking-[0.14em] text-[#0B0B0D] uppercase transition-colors hover:bg-[#E5C57B] disabled:opacity-50"
                >
                  {submitting
                    ? 'Submitting Order...'
                    : paymentMethod === 'online'
                      ? `Pay ${formatINR(totals.totalAmount)}`
                      : `Place Order · ${formatINR(totals.totalAmount)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
