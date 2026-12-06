import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getOrCreateUser } from './src/db/users.ts';
import { requireAdmin, requireAuth } from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  archiveExpiredAcceptedOrders,
  attachRazorpayOrderId,
  createCategoryInDb,
  createMenuItemInDb,
  createOrderInDb,
  createQrCodeInDb,
  createReservationInDb,
  createSavedWebsiteDraft,
  deleteCategoryInDb,
  deleteMediaAsset,
  deleteMenuItemInDb,
  deleteOrderRecordInDb,
  deleteQrCodeInDb,
  deleteSavedOrderHistory,
  deleteSavedWebsiteDraft,
  getAdminCatalog,
  getAdminCustomers,
  getAdminMediaAssets,
  getAdminOrders,
  getAdminOverviewStats,
  getAdminQrCodesWithStats,
  getAdminReservations,
  getAdminWebsiteSettings,
  getMediaAssetById,
  getPaymentByOrderCode,
  getPublicCatalog,
  getPublicWebsiteConfig,
  getQrAnalytics,
  getSavedOrderHistory,
  isSafeImageUrl,
  loadSavedWebsiteDraft,
  lookupReservationByCode,
  markOrderPaymentVerified,
  publishWebsiteConfig,
  resetWebsiteConfigToDefault,
  resolveQrMenuAndIncrementScan,
  saveMediaAsset,
  saveOrderToHistory,
  saveWebsiteDraft,
  trackOrderInDb,
  updateMenuItemInDb,
  updateOrderStatusInDb,
  updateQrCodeInDb,
  updateReservationStatusInDb,
} from './src/db/queries.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const sandboxSigningSecret = crypto.randomBytes(32).toString('hex');

app.use(express.json({ limit: '8mb' }));

// ---------- REAL-TIME WEBSOCKET HUB ----------
interface WsClientMeta {
  restaurantRoom?: string;
  orderRooms: Set<string>;
}

const wsClients = new Map<WebSocket, WsClientMeta>();

function broadcastToRoom(roomKey: string, payload: unknown, matchFn: (meta: WsClientMeta) => boolean) {
  const message = JSON.stringify(payload);
  for (const [socket, meta] of wsClients.entries()) {
    if (socket.readyState === WebSocket.OPEN && matchFn(meta)) {
      try {
        socket.send(message);
      } catch {
        // Ignore transient write errors
      }
    }
  }
  void roomKey;
}

function broadcastToRestaurant(restaurantId: number | null | undefined, payload: unknown) {
  if (!restaurantId) return;
  const room = `restaurant:${restaurantId}`;
  broadcastToRoom(room, payload, (meta) => meta.restaurantRoom === room);
}

function broadcastToOrder(orderCode: string | null | undefined, payload: unknown) {
  if (!orderCode) return;
  const room = `order:${orderCode.trim().toUpperCase()}`;
  broadcastToRoom(room, payload, (meta) => meta.orderRooms.has(room));
}

// Helper to inspect Razorpay credentials
function getRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const isLiveConfigured = Boolean(keyId && keySecret && !keyId.includes('YOUR_'));
  return { keyId, keySecret, isLiveConfigured };
}

function timingSafeHexEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ---------- HEALTH & PUBLIC MEDIA ROUTES ----------
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'celestial-cuisine', timestamp: new Date().toISOString() });
});

app.get('/api/media/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid media ID' });
  }
  try {
    const asset = await getMediaAssetById(id);
    if (!asset) {
      return res.status(404).json({ error: 'Image not found' });
    }
    const buffer = Buffer.from(asset.dataBase64, 'base64');
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    if (asset.mimeType === 'image/svg+xml') {
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    }
    return res.send(buffer);
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Unable to load image' });
  }
});

// ---------- PUBLIC WEBSITE CONFIG & CATALOG ROUTES ----------
app.get('/api/website-config', async (req: Request, res: Response) => {
  try {
    const restaurantId = req.query.restaurantId ? Number(req.query.restaurantId) : undefined;
    const payload = await getPublicWebsiteConfig(
      restaurantId && Number.isInteger(restaurantId) && restaurantId > 0 ? restaurantId : undefined
    );
    res.json(payload);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load website configuration.' });
  }
});

app.get('/api/menu', async (_req: Request, res: Response) => {
  try {
    const catalog = await getPublicCatalog();
    res.json(catalog);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load menu' });
  }
});

app.get('/api/qr/:code/menu', async (req: Request, res: Response) => {
  try {
    const rawCode = String(req.params.code || '');
    const resolved = await resolveQrMenuAndIncrementScan(rawCode);

    if (resolved.notFound) {
      return res.status(404).json({ error: 'QR code menu link not found.' });
    }

    if (resolved.inactive) {
      return res.status(403).json({
        error: 'This QR menu station is currently paused. Please ask your host for assistance.',
        inactive: true,
        qrCode: resolved.qrCode,
        restaurant: resolved.restaurant,
      });
    }

    broadcastToRestaurant(resolved.qrCode.restaurantId, {
      type: 'qr:scanned',
      qrCode: resolved.qrCode,
    });

    return res.json({
      qrCode: resolved.qrCode,
      restaurant: resolved.restaurant,
      categories: resolved.categories,
      items: resolved.items,
    });
  } catch (error: any) {
    console.error('GET /api/qr/:code/menu error:', error);
    return res.status(500).json({ error: error.message || 'Failed to load QR menu.' });
  }
});

app.post('/api/orders', async (req: Request, res: Response) => {
  try {
    const {
      idempotencyKey,
      customerName,
      customerPhone,
      customerEmail,
      deliveryAddress,
      orderType,
      paymentMethod,
      qrCode,
      notes,
      items,
    } = req.body || {};

    if (!idempotencyKey || typeof idempotencyKey !== 'string' || idempotencyKey.length < 8) {
      return res.status(400).json({ error: 'Missing valid order submission key.' });
    }
    if (orderType !== 'delivery' && orderType !== 'pickup' && orderType !== 'dine_in') {
      return res.status(400).json({ error: 'Order type must be delivery, pickup, or dine_in.' });
    }

    const isQrDineIn = orderType === 'dine_in' || (Boolean(qrCode) && orderType === 'pickup');

    if (!isQrDineIn) {
      if (!customerName || typeof customerName !== 'string' || customerName.trim().length < 2) {
        return res.status(400).json({ error: 'Please enter a valid customer name.' });
      }
      if (!customerPhone || typeof customerPhone !== 'string' || customerPhone.replace(/\D/g, '').length < 8) {
        return res.status(400).json({ error: 'Please enter a valid mobile number.' });
      }
      if (!customerEmail || typeof customerEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
    } else {
      if (customerPhone && typeof customerPhone === 'string' && customerPhone.trim() && customerPhone.replace(/\D/g, '').length < 8) {
        return res.status(400).json({ error: 'Please enter a valid mobile number or leave it blank.' });
      }
      if (customerEmail && typeof customerEmail === 'string' && customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
        return res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
      }
    }

    if (orderType === 'delivery' && (!deliveryAddress || typeof deliveryAddress !== 'string' || deliveryAddress.trim().length < 8)) {
      return res.status(400).json({ error: 'Please provide a complete delivery address.' });
    }
    if (paymentMethod !== 'cod' && paymentMethod !== 'online') {
      return res.status(400).json({ error: 'Payment method must be cod or online.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    const sanitizedItems: Array<{ menuItemId: number; quantity: number }> = [];
    for (const entry of items) {
      const menuItemId = Number(entry?.menuItemId);
      const quantity = Number(entry?.quantity);
      if (!Number.isInteger(menuItemId) || menuItemId <= 0 || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        return res.status(400).json({ error: 'Invalid item or quantity in cart.' });
      }
      sanitizedItems.push({ menuItemId, quantity });
    }

    const result = await createOrderInDb({
      idempotencyKey,
      customerName: customerName || null,
      customerPhone: customerPhone || null,
      customerEmail: customerEmail || null,
      deliveryAddress,
      orderType,
      paymentMethod,
      qrCode: typeof qrCode === 'string' ? qrCode : null,
      notes,
      items: sanitizedItems,
    });

    if (!result.duplicatePrevented) {
      broadcastToRestaurant(result.order.restaurantId, {
        type: 'order:created',
        order: {
          ...result.order,
          items: result.items,
          payment: result.payment,
          statusHistory: result.statusHistory,
        },
      });
    }

    if (paymentMethod === 'online' && result.order.paymentStatus !== 'paid') {
      const { keyId, keySecret, isLiveConfigured } = getRazorpayCredentials();
      let razorpayOrderId = result.payment?.razorpayOrderId || '';
      let mode: 'live' | 'sandbox' = isLiveConfigured ? 'live' : 'sandbox';

      if (!razorpayOrderId) {
        if (isLiveConfigured) {
          const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
          const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: result.order.totalAmount * 100,
              currency: 'INR',
              receipt: result.order.orderCode,
              notes: {
                orderCode: result.order.orderCode,
                customerName: result.order.customerName,
              },
            }),
          });
          if (!rzpRes.ok) {
            const errText = await rzpRes.text();
            console.error('Razorpay order creation failed:', errText);
            return res.status(502).json({ error: 'Unable to initiate Razorpay payment gateway.' });
          }
          const rzpJson = (await rzpRes.json()) as { id: string };
          razorpayOrderId = rzpJson.id;
        } else {
          mode = 'sandbox';
          razorpayOrderId = `order_rzp_${crypto.randomBytes(6).toString('hex')}`;
        }

        if (result.payment) {
          await attachRazorpayOrderId(result.payment.id, razorpayOrderId);
        }
      }

      return res.status(result.duplicatePrevented ? 200 : 201).json({
        duplicatePrevented: result.duplicatePrevented,
        order: result.order,
        items: result.items,
        razorpay: {
          mode,
          keyId: isLiveConfigured ? keyId : 'rzp_test_celestial_sandbox',
          razorpayOrderId,
          amount: result.order.totalAmount * 100,
          currency: 'INR',
        },
      });
    }

    return res.status(result.duplicatePrevented ? 200 : 201).json({
      duplicatePrevented: result.duplicatePrevented,
      order: result.order,
      items: result.items,
      razorpay: null,
    });
  } catch (error: any) {
    console.error('POST /api/orders error:', error);
    const statusCode =
      error?.message?.includes('unavailable') ||
      error?.message?.includes('does not exist') ||
      error?.message?.includes('deactivated')
        ? 400
        : 500;
    return res.status(statusCode).json({ error: error.message || 'Unable to place order.' });
  }
});

app.post('/api/payments/verify', async (req: Request, res: Response) => {
  try {
    const { orderCode, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!orderCode || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing required payment verification fields.' });
    }

    const { keySecret, isLiveConfigured } = getRazorpayCredentials();
    if (!isLiveConfigured) {
      return res.status(400).json({ error: 'Live Razorpay secret is not configured.' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (!timingSafeHexEquals(expectedSignature, String(razorpay_signature))) {
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    const verified = await markOrderPaymentVerified({
      orderCode: String(orderCode),
      razorpayOrderId: String(razorpay_order_id),
      razorpayPaymentId: String(razorpay_payment_id),
      razorpaySignature: String(razorpay_signature),
    });

    broadcastToRestaurant(verified.order.restaurantId, {
      type: 'order:updated',
      order: verified.order,
    });
    broadcastToOrder(verified.order.orderCode, {
      type: 'order:updated',
      order: verified.order,
    });

    return res.json({ verified: true, ...verified });
  } catch (error: any) {
    console.error('POST /api/payments/verify error:', error);
    return res.status(500).json({ error: error.message || 'Payment verification error.' });
  }
});

app.post('/api/payments/sandbox-confirm', async (req: Request, res: Response) => {
  try {
    const { isLiveConfigured } = getRazorpayCredentials();
    if (isLiveConfigured) {
      return res.status(403).json({ error: 'Sandbox payment endpoint is disabled when live Razorpay keys are active.' });
    }

    const { orderCode, razorpayOrderId } = req.body || {};
    if (!orderCode || !razorpayOrderId || typeof orderCode !== 'string' || typeof razorpayOrderId !== 'string') {
      return res.status(400).json({ error: 'Order code and payment reference are required.' });
    }

    const existing = await getPaymentByOrderCode(orderCode.trim());
    if (!existing || existing.payment.razorpayOrderId !== razorpayOrderId) {
      return res.status(404).json({ error: 'Payment session not found.' });
    }
    if (existing.order.paymentMethod !== 'online') {
      return res.status(400).json({ error: 'Order is not an online payment order.' });
    }

    const sandboxPaymentId = `pay_rzp_${crypto.randomBytes(6).toString('hex')}`;
    const generatedSig = crypto
      .createHmac('sha256', sandboxSigningSecret)
      .update(`${razorpayOrderId}|${sandboxPaymentId}`)
      .digest('hex');

    const verifiedSig = crypto
      .createHmac('sha256', sandboxSigningSecret)
      .update(`${razorpayOrderId}|${sandboxPaymentId}`)
      .digest('hex');

    if (!timingSafeHexEquals(generatedSig, verifiedSig)) {
      return res.status(400).json({ error: 'Signature validation failed.' });
    }

    const verified = await markOrderPaymentVerified({
      orderCode: existing.order.orderCode,
      razorpayOrderId,
      razorpayPaymentId: sandboxPaymentId,
      razorpaySignature: generatedSig,
    });

    broadcastToRestaurant(verified.order.restaurantId, {
      type: 'order:updated',
      order: verified.order,
    });
    broadcastToOrder(verified.order.orderCode, {
      type: 'order:updated',
      order: verified.order,
    });

    return res.json({ verified: true, mode: 'sandbox', ...verified });
  } catch (error: any) {
    console.error('POST /api/payments/sandbox-confirm error:', error);
    return res.status(500).json({ error: error.message || 'Failed to confirm online payment.' });
  }
});

app.get('/api/orders/track', async (req: Request, res: Response) => {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code.trim() : undefined;
    const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : undefined;
    if (!code && !phone) {
      return res.status(400).json({ error: 'Please provide an Order ID or mobile number.' });
    }
    const results = await trackOrderInDb({ code, phone });
    res.json({ orders: results });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Unable to track order.' });
  }
});

app.post('/api/reservations', async (req: Request, res: Response) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      reservationDate,
      reservationTime,
      guests,
      specialRequests,
    } = req.body || {};

    if (!customerName || typeof customerName !== 'string' || customerName.trim().length < 2) {
      return res.status(400).json({ error: 'Please provide your full name.' });
    }
    if (!customerPhone || typeof customerPhone !== 'string' || customerPhone.replace(/\D/g, '').length < 8) {
      return res.status(400).json({ error: 'Please provide a valid mobile number.' });
    }
    if (!reservationDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(reservationDate))) {
      return res.status(400).json({ error: 'Please select a valid date.' });
    }
    if (!reservationTime || !/^\d{2}:\d{2}$/.test(String(reservationTime))) {
      return res.status(400).json({ error: 'Please select a valid time slot.' });
    }
    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 20) {
      return res.status(400).json({ error: 'Guest count must be between 1 and 20.' });
    }

    const reservation = await createReservationInDb({
      customerName,
      customerPhone,
      customerEmail,
      reservationDate,
      reservationTime,
      guests: guestCount,
      specialRequests,
    });

    return res.status(201).json({ reservation });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Unable to create reservation.' });
  }
});

app.get('/api/reservations/lookup', async (req: Request, res: Response) => {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!code.trim()) {
      return res.status(400).json({ error: 'Reservation code is required.' });
    }
    const reservation = await lookupReservationByCode(code);
    if (!reservation) {
      return res.status(404).json({ error: 'No reservation found with that code.' });
    }
    return res.json({ reservation });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Unable to look up reservation.' });
  }
});

// ---------- PROTECTED ADMIN ROUTES (MULTI-TENANT ISOLATED) ----------
app.get('/api/admin/me', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

app.get('/api/admin/overview', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const overview = await getAdminOverviewStats(req.dbUser!.restaurantId!);
    res.json(overview);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load overview.' });
  }
});

// QR Code Management Routes
app.get('/api/admin/qr-codes', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const list = await getAdminQrCodesWithStats(req.dbUser!.restaurantId!);
    res.json({ qrCodes: list });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load QR codes.' });
  }
});

app.post('/api/admin/qr-codes', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { code, name, locationType, tableNumber, notes, isActive } = req.body || {};
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'QR station name is required.' });
    }
    const created = await createQrCodeInDb(req.dbUser!.restaurantId!, {
      code,
      name,
      locationType: typeof locationType === 'string' ? locationType : 'table',
      tableNumber: tableNumber ?? null,
      notes: notes ?? null,
      isActive,
    });
    res.status(201).json({ qrCode: created });
  } catch (error: any) {
    const statusCode = error?.message?.includes('already in use') ? 409 : 500;
    res.status(statusCode).json({ error: error.message || 'Failed to create QR code.' });
  }
});

app.patch('/api/admin/qr-codes/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid QR code ID.' });
    }
    const { code, name, locationType, tableNumber, notes, isActive } = req.body || {};
    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
      return res.status(400).json({ error: 'QR station name must be at least 2 characters.' });
    }
    const updated = await updateQrCodeInDb(req.dbUser!.restaurantId!, id, {
      code,
      name,
      locationType,
      tableNumber,
      notes,
      isActive,
    });
    res.json({ qrCode: updated });
  } catch (error: any) {
    const statusCode =
      error?.message === 'QR code not found.'
        ? 404
        : error?.message?.includes('already assigned')
          ? 409
          : 500;
    res.status(statusCode).json({ error: error.message || 'Failed to update QR code.' });
  }
});

app.delete('/api/admin/qr-codes/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid QR code ID.' });
    }
    await deleteQrCodeInDb(req.dbUser!.restaurantId!, id);
    res.json({ deleted: true });
  } catch (error: any) {
    const statusCode = error?.message === 'QR code not found.' ? 404 : 500;
    res.status(statusCode).json({ error: error.message || 'Failed to delete QR code.' });
  }
});

app.get('/api/admin/qr-analytics', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const analytics = await getQrAnalytics(req.dbUser!.restaurantId!);
    res.json(analytics);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load QR analytics.' });
  }
});

// Orders Management
app.get('/api/admin/orders', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const search = typeof req.query.q === 'string' ? req.query.q : '';
    const qrCodeId = typeof req.query.qrCodeId === 'string' ? req.query.qrCodeId : 'all';
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : '';
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : '';
    const rawArchiveMode = typeof req.query.archiveMode === 'string' ? req.query.archiveMode : 'all';
    const archiveMode =
      rawArchiveMode === 'active' || rawArchiveMode === 'archived' ? rawArchiveMode : 'all';

    const ordersList = await getAdminOrders(req.dbUser!.restaurantId!, {
      status,
      search,
      qrCodeId,
      dateFrom,
      dateTo,
      archiveMode,
    });
    res.json({ orders: ordersList });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load orders.' });
  }
});

const ALLOWED_ORDER_STATUSES = new Set([
  'placed',
  'accepted',
  'preparing',
  'ready',
  'completed',
  'delivered',
  'rejected',
]);

app.patch('/api/admin/orders/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { status, note } = req.body || {};
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    if (!status || !ALLOWED_ORDER_STATUSES.has(String(status))) {
      return res.status(400).json({ error: 'Invalid order status value.' });
    }
    const restaurantId = req.dbUser!.restaurantId!;
    const updated = await updateOrderStatusInDb(
      restaurantId,
      id,
      String(status),
      req.dbUser!.email || 'admin',
      typeof note === 'string' ? note : undefined
    );

    broadcastToRestaurant(restaurantId, {
      type: 'order:updated',
      order: updated,
    });
    broadcastToOrder(updated.orderCode, {
      type: 'order:updated',
      order: updated,
    });

    res.json({ order: updated });
  } catch (error: any) {
    const code = error.message === 'Order not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to update order status.' });
  }
});

app.delete('/api/admin/orders/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    const restaurantId = req.dbUser!.restaurantId!;
    const deleted = await deleteOrderRecordInDb(restaurantId, id);
    broadcastToRestaurant(restaurantId, { type: 'order:updated', orderId: id });
    res.json({ deleted: true, id: deleted.id });
  } catch (error: any) {
    const code = error.message === 'Order not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to delete order record.' });
  }
});

app.get('/api/admin/order-history', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const history = await getSavedOrderHistory(req.dbUser!.restaurantId!);
    res.json({ history });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load saved order history.' });
  }
});

app.post('/api/admin/orders/:id/save-history', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    const note = typeof req.body?.note === 'string' ? req.body.note.slice(0, 300) : undefined;
    const saved = await saveOrderToHistory(req.dbUser!.restaurantId!, id, note);
    res.status(201).json({ entry: saved });
  } catch (error: any) {
    const code = error.message === 'Order not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to save order to history.' });
  }
});

app.delete('/api/admin/order-history/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid history ID.' });
    }
    await deleteSavedOrderHistory(req.dbUser!.restaurantId!, id);
    res.json({ deleted: true, id });
  } catch (error: any) {
    const code = error.message === 'Order history record not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to delete order history entry.' });
  }
});

// Menu Management
app.get('/api/admin/menu', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const catalog = await getAdminCatalog(req.dbUser!.restaurantId!);
    res.json(catalog);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load admin menu.' });
  }
});

app.post('/api/admin/menu/items', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const {
      categoryId,
      name,
      description,
      price,
      imageUrl,
      isVeg,
      isAvailable,
      isFeatured,
      prepTimeMinutes,
    } = req.body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Dish name is required.' });
    }
    if (!description || typeof description !== 'string' || description.trim().length < 5) {
      return res.status(400).json({ error: 'Dish description is required.' });
    }
    const parsedPrice = Number(price);
    if (!Number.isInteger(parsedPrice) || parsedPrice < 1) {
      return res.status(400).json({ error: 'Price must be a positive whole number.' });
    }
    if (!isSafeImageUrl(imageUrl)) {
      return res.status(400).json({ error: 'Image URL must be a valid HTTP(S) or local media path.' });
    }

    const item = await createMenuItemInDb(req.dbUser!.restaurantId!, {
      categoryId: categoryId ? Number(categoryId) : null,
      name,
      description,
      price: parsedPrice,
      imageUrl: imageUrl || null,
      isVeg: Boolean(isVeg),
      isAvailable: isAvailable === undefined ? true : Boolean(isAvailable),
      isFeatured: Boolean(isFeatured),
      prepTimeMinutes:
        Number.isInteger(Number(prepTimeMinutes)) && Number(prepTimeMinutes) > 0
          ? Number(prepTimeMinutes)
          : 20,
    });
    res.status(201).json({ item });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to create dish.' });
  }
});

app.patch('/api/admin/menu/items/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid menu item ID.' });
    }
    const patch: Record<string, any> = {};
    const body = req.body || {};

    if (body.categoryId !== undefined) patch.categoryId = body.categoryId ? Number(body.categoryId) : null;
    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.trim().length < 2) {
        return res.status(400).json({ error: 'Dish name must be at least 2 characters.' });
      }
      patch.name = body.name.trim();
    }
    if (body.description !== undefined) {
      if (typeof body.description !== 'string' || body.description.trim().length < 5) {
        return res.status(400).json({ error: 'Dish description must be at least 5 characters.' });
      }
      patch.description = body.description.trim();
    }
    if (body.price !== undefined) {
      const p = Number(body.price);
      if (!Number.isInteger(p) || p < 1) {
        return res.status(400).json({ error: 'Price must be a positive integer.' });
      }
      patch.price = p;
    }
    if (body.imageUrl !== undefined) {
      if (!isSafeImageUrl(body.imageUrl)) {
        return res.status(400).json({ error: 'Invalid image URL.' });
      }
      patch.imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;
    }
    if (body.isVeg !== undefined) patch.isVeg = Boolean(body.isVeg);
    if (body.isAvailable !== undefined) patch.isAvailable = Boolean(body.isAvailable);
    if (body.isFeatured !== undefined) patch.isFeatured = Boolean(body.isFeatured);
    if (body.prepTimeMinutes !== undefined) {
      const prep = Number(body.prepTimeMinutes);
      if (Number.isInteger(prep) && prep > 0) patch.prepTimeMinutes = prep;
    }

    const updated = await updateMenuItemInDb(req.dbUser!.restaurantId!, id, patch);
    res.json({ item: updated });
  } catch (error: any) {
    const code = error.message === 'Menu item not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to update dish.' });
  }
});

app.delete('/api/admin/menu/items/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid menu item ID.' });
    }
    await deleteMenuItemInDb(req.dbUser!.restaurantId!, id);
    res.json({ deleted: true });
  } catch (error: any) {
    const code = error.message === 'Menu item not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to delete dish.' });
  }
});

app.post('/api/admin/menu/categories', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, displayOrder } = req.body || {};
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Category name is required.' });
    }
    const category = await createCategoryInDb(req.dbUser!.restaurantId!, {
      name,
      description,
      displayOrder: Number.isInteger(Number(displayOrder)) ? Number(displayOrder) : 99,
    });
    res.status(201).json({ category });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to create category.' });
  }
});

app.delete('/api/admin/menu/categories/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid category ID.' });
    }
    await deleteCategoryInDb(req.dbUser!.restaurantId!, id);
    res.json({ deleted: true });
  } catch (error: any) {
    const code = error.message === 'Category not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to delete category.' });
  }
});

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']);

function validateBinaryMagicBytes(mimeType: string, buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function sanitizeSvgPayload(rawSvg: string): string | null {
  const trimmed = rawSvg.trim();
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>/i.test(trimmed)) {
    return null;
  }
  const cleaned = trimmed
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|applet|meta|link)[\s\S]*?(?:<\/\1>|\/>|>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*')/gi, '');
  if (!/<svg[\s>]/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

app.post('/api/admin/upload-image', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { filename, mimeType, dataBase64 } = req.body || {};
    if (!filename || typeof filename !== 'string') {
      return res.status(400).json({ error: 'Filename is required.' });
    }
    const normalizedMime = String(mimeType || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      return res.status(400).json({ error: 'Only JPEG, PNG, WebP, and SVG images are permitted.' });
    }
    if (!dataBase64 || typeof dataBase64 !== 'string') {
      return res.status(400).json({ error: 'Image payload is required.' });
    }
    const cleanBase64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    const decodedBuf = Buffer.from(cleanBase64, 'base64');
    if (decodedBuf.length === 0 || decodedBuf.length > 4 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image must be between 1 byte and 4 MB.' });
    }

    let finalBase64 = cleanBase64;
    if (normalizedMime === 'image/svg+xml') {
      const sanitizedSvg = sanitizeSvgPayload(decodedBuf.toString('utf8'));
      if (!sanitizedSvg) {
        return res.status(400).json({ error: 'Invalid or unsafe SVG file.' });
      }
      finalBase64 = Buffer.from(sanitizedSvg, 'utf8').toString('base64');
    } else if (!validateBinaryMagicBytes(normalizedMime, decodedBuf)) {
      return res.status(400).json({ error: 'File contents do not match the declared image format.' });
    }

    const safeName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const saved = await saveMediaAsset(req.dbUser!.restaurantId!, {
      filename: safeName,
      mimeType: normalizedMime,
      dataBase64: finalBase64,
    });

    res.status(201).json({
      id: saved.id,
      filename: safeName,
      mimeType: normalizedMime,
      url: `/api/media/${saved.id}`,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to upload image.' });
  }
});

app.get('/api/admin/media', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const media = await getAdminMediaAssets(req.dbUser!.restaurantId!);
    res.json({ media });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load media library.' });
  }
});

app.delete('/api/admin/media/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid media ID.' });
    }
    await deleteMediaAsset(req.dbUser!.restaurantId!, id);
    res.json({ deleted: true });
  } catch (error: any) {
    const code = error.message === 'Media asset not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to delete media asset.' });
  }
});

// Website Design Studio & Customization Routes
app.get('/api/admin/website', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const settings = await getAdminWebsiteSettings(req.dbUser!.restaurantId!);
    res.json(settings);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load website customization settings.' });
  }
});

app.put('/api/admin/website/draft', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { config } = req.body || {};
    if (!config || typeof config !== 'object') {
      return res.status(400).json({ error: 'Valid website configuration object is required.' });
    }
    const updated = await saveWebsiteDraft(req.dbUser!.restaurantId!, config);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to save draft.' });
  }
});

app.post('/api/admin/website/publish', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { config } = req.body || {};
    const restaurantId = req.dbUser!.restaurantId!;
    const updated = await publishWebsiteConfig(
      restaurantId,
      config && typeof config === 'object' ? config : undefined
    );
    broadcastToRestaurant(restaurantId, {
      type: 'website:published',
      publishedAt: updated.publishedAt,
    });
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to publish website.' });
  }
});

app.post('/api/admin/website/reset', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const templateId = typeof req.body?.templateId === 'string' ? req.body.templateId : 'dark-premium';
    const valid = new Set([
      'luxury-classic',
      'modern-minimal',
      'dark-premium',
      'nature-organic',
      'modern-creative',
    ]);
    const targetTemplate = valid.has(templateId) ? (templateId as any) : 'dark-premium';
    const updated = await resetWebsiteConfigToDefault(req.dbUser!.restaurantId!, targetTemplate);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to reset website configuration.' });
  }
});

app.post('/api/admin/website/drafts', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { name, config } = req.body || {};
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Draft name must be at least 2 characters.' });
    }
    if (!config || typeof config !== 'object') {
      return res.status(400).json({ error: 'Valid website configuration is required.' });
    }
    const updated = await createSavedWebsiteDraft(req.dbUser!.restaurantId!, name, config);
    res.status(201).json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to save design draft.' });
  }
});

app.post('/api/admin/website/drafts/:id/load', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid draft ID.' });
    }
    const updated = await loadSavedWebsiteDraft(req.dbUser!.restaurantId!, id);
    res.json(updated);
  } catch (error: any) {
    const code = error.message === 'Saved draft not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to load saved draft.' });
  }
});

app.delete('/api/admin/website/drafts/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid draft ID.' });
    }
    const updated = await deleteSavedWebsiteDraft(req.dbUser!.restaurantId!, id);
    res.json(updated);
  } catch (error: any) {
    const code = error.message === 'Saved draft not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to delete saved draft.' });
  }
});

app.get('/api/admin/customers', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const list = await getAdminCustomers(req.dbUser!.restaurantId!);
    res.json({ customers: list });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load customers.' });
  }
});

app.get('/api/admin/reservations', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const list = await getAdminReservations(req.dbUser!.restaurantId!);
    res.json({ reservations: list });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to load reservations.' });
  }
});

const ALLOWED_RESERVATION_STATUSES = new Set(['pending', 'accepted', 'rejected', 'completed']);

app.patch('/api/admin/reservations/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body || {};
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid reservation ID.' });
    }
    if (!status || !ALLOWED_RESERVATION_STATUSES.has(String(status))) {
      return res.status(400).json({ error: 'Invalid reservation status.' });
    }
    const updated = await updateReservationStatusInDb(req.dbUser!.restaurantId!, id, String(status));
    res.json({ reservation: updated });
  } catch (error: any) {
    const code = error.message === 'Reservation not found.' ? 404 : 500;
    res.status(code).json({ error: error.message || 'Failed to update reservation.' });
  }
});

// ---------- FRONTEND SERVING (DEV VITE / PROD DIST) + WEBSOCKET SERVER ----------
async function startServer() {
  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start';

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (socket) => {
    const meta: WsClientMeta = { orderRooms: new Set() };
    wsClients.set(socket, meta);

    socket.on('message', async (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'subscribe_admin' && typeof msg.token === 'string') {
          try {
            const decoded = await adminAuth.verifyIdToken(msg.token);
            const email = decoded.email || '';
            if (!email) return;
            const dbUser = await getOrCreateUser(decoded.uid, email, decoded.name || null);
            if (dbUser.role === 'admin' && dbUser.restaurantId) {
              meta.restaurantRoom = `restaurant:${dbUser.restaurantId}`;
              socket.send(
                JSON.stringify({
                  type: 'subscribed',
                  channel: 'admin',
                  restaurantId: dbUser.restaurantId,
                })
              );
            }
          } catch {
            // Invalid token; ignore subscription
          }
        } else if (msg.type === 'subscribe_order' && typeof msg.orderCode === 'string') {
          const cleanCode = msg.orderCode.trim().toUpperCase();
          if (cleanCode) {
            meta.orderRooms.add(`order:${cleanCode}`);
            socket.send(
              JSON.stringify({
                type: 'subscribed',
                channel: 'order',
                orderCode: cleanCode,
              })
            );
          }
        }
      } catch {
        // Ignore malformed WS JSON
      }
    });

    socket.on('close', () => {
      wsClients.delete(socket);
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found.' });
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        return res.sendFile(indexPath);
      } else {
        return res.status(404).send('Build output not found.');
      }
    });
  }

  // Run 24-hour product expiry cleanup on startup and every 5 minutes
  void archiveExpiredAcceptedOrders();
  const expiryTimer = setInterval(() => {
    void archiveExpiredAcceptedOrders();
  }, 5 * 60 * 1000);
  if (typeof expiryTimer.unref === 'function') {
    expiryTimer.unref();
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CELESTIAL CUISINE server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
