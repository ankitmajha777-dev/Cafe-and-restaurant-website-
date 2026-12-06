import crypto from 'node:crypto';
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  customers,
  mediaAssets,
  menuItems,
  orderItems,
  orders,
  orderStatusHistory,
  payments,
  qrCodes,
  reservations,
  restaurants,
  savedOrderHistory,
  websiteDrafts,
  websiteSettings,
} from './schema.ts';
import { ensureSeeded } from './seed.ts';
import { createDefaultWebsiteConfig, normalizeWebsiteConfig } from '../lib/websiteDefaults.ts';
import type { TemplateId, WebsiteConfig } from '../types.ts';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item'
  );
}

export function normalizeQrCodeString(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function isSafeImageUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function getPublicCatalog(restaurantIdArg?: number) {
  try {
    const restaurantId = restaurantIdArg ?? (await ensureSeeded());
    const [cats, items] = await Promise.all([
      db
        .select()
        .from(categories)
        .where(eq(categories.restaurantId, restaurantId))
        .orderBy(asc(categories.displayOrder), asc(categories.id)),
      db
        .select()
        .from(menuItems)
        .where(and(eq(menuItems.restaurantId, restaurantId), eq(menuItems.isAvailable, true)))
        .orderBy(desc(menuItems.isFeatured), asc(menuItems.id)),
    ]);
    return { categories: cats, items };
  } catch (error) {
    console.error('getPublicCatalog failed:', error);
    throw new Error('Unable to load menu catalog.', { cause: error });
  }
}

export async function resolveQrMenuAndIncrementScan(rawCode: string) {
  try {
    await ensureSeeded();
    const normalized = normalizeQrCodeString(rawCode);
    if (!normalized) {
      return { notFound: true as const };
    }

    const found = await db
      .select()
      .from(qrCodes)
      .where(eq(qrCodes.code, normalized))
      .limit(1);

    if (found.length === 0) {
      return { notFound: true as const };
    }

    const qr = found[0];
    const restRows = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, qr.restaurantId))
      .limit(1);
    const restaurant = restRows[0] || null;

    if (!qr.isActive) {
      return {
        notFound: false as const,
        inactive: true as const,
        qrCode: qr,
        restaurant,
      };
    }

    const [updatedQrRows, catalog] = await Promise.all([
      db
        .update(qrCodes)
        .set({
          scanCount: sql`${qrCodes.scanCount} + 1`,
          updatedAt: new Date(),
        })
        .where(and(eq(qrCodes.id, qr.id), eq(qrCodes.restaurantId, qr.restaurantId)))
        .returning(),
      getPublicCatalog(qr.restaurantId),
    ]);

    return {
      notFound: false as const,
      inactive: false as const,
      qrCode: updatedQrRows[0] || qr,
      restaurant,
      categories: catalog.categories,
      items: catalog.items,
    };
  } catch (error) {
    console.error('resolveQrMenuAndIncrementScan failed:', error);
    throw new Error('Unable to load QR menu.', { cause: error });
  }
}

export async function getAdminCatalog(restaurantId: number) {
  try {
    await ensureSeeded();
    const [cats, items] = await Promise.all([
      db
        .select()
        .from(categories)
        .where(eq(categories.restaurantId, restaurantId))
        .orderBy(asc(categories.displayOrder), asc(categories.id)),
      db
        .select()
        .from(menuItems)
        .where(eq(menuItems.restaurantId, restaurantId))
        .orderBy(asc(menuItems.categoryId), asc(menuItems.id)),
    ]);
    return { categories: cats, items };
  } catch (error) {
    console.error('getAdminCatalog failed:', error);
    throw new Error('Unable to load admin catalog.', { cause: error });
  }
}

export interface CreateOrderInput {
  idempotencyKey: string;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  deliveryAddress?: string | null;
  orderType: 'delivery' | 'pickup' | 'dine_in';
  paymentMethod: 'cod' | 'online';
  qrCode?: string | null;
  notes?: string | null;
  items: Array<{ menuItemId: number; quantity: number }>;
}

export async function createOrderInDb(input: CreateOrderInput) {
  try {
    const defaultRestaurantId = await ensureSeeded();

    // Idempotency check to prevent duplicate submissions
    const existing = await db
      .select()
      .from(orders)
      .where(eq(orders.idempotencyKey, input.idempotencyKey))
      .limit(1);

    if (existing.length > 0) {
      const existingOrder = existing[0];
      const [existingItems, existingPayment, existingHistory] = await Promise.all([
        db.select().from(orderItems).where(eq(orderItems.orderId, existingOrder.id)),
        db.select().from(payments).where(eq(payments.orderId, existingOrder.id)).limit(1),
        db
          .select()
          .from(orderStatusHistory)
          .where(eq(orderStatusHistory.orderId, existingOrder.id))
          .orderBy(asc(orderStatusHistory.createdAt)),
      ]);

      return {
        duplicatePrevented: true,
        order: existingOrder,
        items: existingItems,
        payment: existingPayment[0] || null,
        statusHistory: existingHistory,
      };
    }

    let restaurantId = defaultRestaurantId;
    let qrCodeId: number | null = null;
    let qrCodeRef: string | null = null;
    let tableNumber: string | null = null;

    if (input.qrCode && input.qrCode.trim()) {
      const normalizedQr = normalizeQrCodeString(input.qrCode);
      const qrRows = await db
        .select()
        .from(qrCodes)
        .where(eq(qrCodes.code, normalizedQr))
        .limit(1);

      if (qrRows.length === 0) {
        throw new Error(`QR code "${normalizedQr}" does not exist.`);
      }
      const qr = qrRows[0];
      if (!qr.isActive) {
        throw new Error(`QR station "${qr.name}" is currently deactivated.`);
      }
      restaurantId = qr.restaurantId;
      qrCodeId = qr.id;
      qrCodeRef = qr.code;
      tableNumber = qr.tableNumber || qr.name;
    }

    const itemIds = [...new Set(input.items.map((i) => i.menuItemId))];
    const dbItems = await db
      .select()
      .from(menuItems)
      .where(and(inArray(menuItems.id, itemIds), eq(menuItems.restaurantId, restaurantId)));

    const itemMap = new Map(dbItems.map((item) => [item.id, item]));
    let subtotal = 0;
    const lineRecords: Array<{
      menuItemId: number;
      itemName: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
    }> = [];

    for (const reqItem of input.items) {
      const found = itemMap.get(reqItem.menuItemId);
      if (!found) {
        throw new Error(`Menu item #${reqItem.menuItemId} does not exist.`);
      }
      if (!found.isAvailable) {
        throw new Error(`"${found.name}" is currently unavailable.`);
      }
      const lineTotal = found.price * reqItem.quantity;
      subtotal += lineTotal;
      lineRecords.push({
        menuItemId: found.id,
        itemName: found.name,
        unitPrice: found.price,
        quantity: reqItem.quantity,
        lineTotal,
      });
    }

    const taxAmount = Math.round(subtotal * 0.05); // 5% GST
    const deliveryFee = input.orderType === 'delivery' ? (subtotal >= 2500 ? 0 : 120) : 0;
    const totalAmount = subtotal + taxAmount + deliveryFee;

    const cleanName =
      input.customerName?.trim() ||
      (tableNumber ? `Table ${tableNumber} Guest` : 'Dine-In Guest');
    const normalizedPhone = input.customerPhone?.trim()
      ? input.customerPhone.replace(/\s+/g, '')
      : null;
    const cleanEmail = input.customerEmail?.trim()
      ? input.customerEmail.trim().toLowerCase()
      : null;

    const orderCode = `CC-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}${crypto
      .randomBytes(1)
      .toString('hex')
      .toUpperCase()}`;

    const result = await db.transaction(async (tx) => {
      let customerId: number | null = null;

      if (normalizedPhone) {
        const upsertedCustomers = await tx
          .insert(customers)
          .values({
            restaurantId,
            name: cleanName,
            phone: normalizedPhone,
            email: cleanEmail || 'guest@celestialcuisine.local',
            defaultAddress: input.deliveryAddress?.trim() || null,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [customers.restaurantId, customers.phone],
            set: {
              name: cleanName,
              ...(cleanEmail ? { email: cleanEmail } : {}),
              defaultAddress: input.deliveryAddress?.trim() || undefined,
              updatedAt: new Date(),
            },
          })
          .returning();

        customerId = upsertedCustomers[0].id;
      }

      const insertedOrders = await tx
        .insert(orders)
        .values({
          restaurantId,
          qrCodeId,
          qrCodeRef,
          tableNumber,
          orderCode,
          idempotencyKey: input.idempotencyKey,
          customerId,
          customerName: cleanName,
          customerPhone: normalizedPhone,
          customerEmail: cleanEmail,
          deliveryAddress:
            input.orderType === 'delivery' ? input.deliveryAddress?.trim() || null : null,
          orderType: input.orderType,
          paymentMethod: input.paymentMethod,
          paymentStatus: 'pending',
          status: 'placed',
          subtotal,
          taxAmount,
          deliveryFee,
          totalAmount,
          notes: input.notes?.trim() || null,
        })
        .returning();

      const order = insertedOrders[0];

      const insertedItems = await tx
        .insert(orderItems)
        .values(
          lineRecords.map((line) => ({
            orderId: order.id,
            menuItemId: line.menuItemId,
            itemName: line.itemName,
            unitPrice: line.unitPrice,
            quantity: line.quantity,
            lineTotal: line.lineTotal,
          }))
        )
        .returning();

      const insertedPayments = await tx
        .insert(payments)
        .values({
          orderId: order.id,
          provider: input.paymentMethod === 'online' ? 'razorpay' : 'cod',
          amount: totalAmount,
          currency: 'INR',
          status: 'pending',
        })
        .returning();

      const insertedHistory = await tx
        .insert(orderStatusHistory)
        .values({
          orderId: order.id,
          restaurantId,
          status: 'placed',
          changedBy: 'customer',
          note: qrCodeRef
            ? `Order placed via QR ${qrCodeRef}${tableNumber ? ` (${tableNumber})` : ''}`
            : `Order placed via online storefront (${input.orderType})`,
        })
        .returning();

      return {
        duplicatePrevented: false,
        order,
        items: insertedItems,
        payment: insertedPayments[0],
        statusHistory: insertedHistory,
      };
    });

    return result;
  } catch (error) {
    console.error('createOrderInDb failed:', error);
    if (
      error instanceof Error &&
      (error.message.includes('unavailable') ||
        error.message.includes('does not exist') ||
        error.message.includes('deactivated'))
    ) {
      throw error;
    }
    throw new Error('Unable to create order at this time.', { cause: error });
  }
}

export async function attachRazorpayOrderId(paymentId: number, razorpayOrderId: string) {
  try {
    const updated = await db
      .update(payments)
      .set({ razorpayOrderId })
      .where(eq(payments.id, paymentId))
      .returning();
    return updated[0];
  } catch (error) {
    console.error('attachRazorpayOrderId failed:', error);
    throw new Error('Failed to record payment reference.', { cause: error });
  }
}

export async function markOrderPaymentVerified(params: {
  orderCode: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const foundOrders = await tx
        .select()
        .from(orders)
        .where(eq(orders.orderCode, params.orderCode))
        .limit(1);

      if (foundOrders.length === 0) {
        throw new Error('Order not found.');
      }

      const order = foundOrders[0];

      const foundPayments = await tx
        .select()
        .from(payments)
        .where(
          and(
            eq(payments.orderId, order.id),
            eq(payments.razorpayOrderId, params.razorpayOrderId)
          )
        )
        .limit(1);

      if (foundPayments.length === 0) {
        throw new Error('Matching payment session not found.');
      }

      const updatedPayment = await tx
        .update(payments)
        .set({
          razorpayPaymentId: params.razorpayPaymentId,
          razorpaySignature: params.razorpaySignature,
          status: 'verified',
          verifiedAt: new Date(),
        })
        .where(eq(payments.id, foundPayments[0].id))
        .returning();

      const updatedOrder = await tx
        .update(orders)
        .set({
          paymentStatus: 'paid',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id))
        .returning();

      return { order: updatedOrder[0], payment: updatedPayment[0] };
    });
  } catch (error) {
    console.error('markOrderPaymentVerified failed:', error);
    if (error instanceof Error && error.message.includes('not found')) {
      throw error;
    }
    throw new Error('Failed to verify payment in database.', { cause: error });
  }
}

export async function getPaymentByOrderCode(orderCode: string) {
  try {
    const found = await db
      .select({
        order: orders,
        payment: payments,
      })
      .from(orders)
      .innerJoin(payments, eq(payments.orderId, orders.id))
      .where(eq(orders.orderCode, orderCode))
      .limit(1);

    return found[0] || null;
  } catch (error) {
    console.error('getPaymentByOrderCode failed:', error);
    throw new Error('Failed to retrieve payment session.', { cause: error });
  }
}

export async function trackOrderInDb(query: { code?: string; phone?: string }) {
  try {
    let matchedOrders;
    if (query.code) {
      matchedOrders = await db
        .select()
        .from(orders)
        .where(eq(orders.orderCode, query.code.trim().toUpperCase()))
        .limit(1);
    } else if (query.phone) {
      const normalized = query.phone.replace(/\s+/g, '');
      matchedOrders = await db
        .select()
        .from(orders)
        .where(eq(orders.customerPhone, normalized))
        .orderBy(desc(orders.createdAt))
        .limit(5);
    } else {
      return [];
    }

    if (matchedOrders.length === 0) return [];

    const orderIds = matchedOrders.map((o) => o.id);
    const [allItems, allHistory] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db
        .select()
        .from(orderStatusHistory)
        .where(inArray(orderStatusHistory.orderId, orderIds))
        .orderBy(asc(orderStatusHistory.createdAt)),
    ]);

    return matchedOrders.map((o) => ({
      orderCode: o.orderCode,
      qrCodeId: o.qrCodeId,
      qrCodeRef: o.qrCodeRef,
      tableNumber: o.tableNumber,
      customerName: o.customerName,
      orderType: o.orderType,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      status: o.status,
      subtotal: o.subtotal,
      taxAmount: o.taxAmount,
      deliveryFee: o.deliveryFee,
      totalAmount: o.totalAmount,
      deliveryAddress: o.deliveryAddress,
      notes: o.notes,
      acceptedAt: o.acceptedAt,
      expiresAt: o.expiresAt,
      isArchived: o.isArchived,
      archivedAt: o.archivedAt,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
      items: o.isArchived ? [] : allItems.filter((item) => item.orderId === o.id),
      statusHistory: allHistory.filter((h) => h.orderId === o.id),
    }));
  } catch (error) {
    console.error('trackOrderInDb failed:', error);
    throw new Error('Unable to retrieve order tracking details.', { cause: error });
  }
}

export async function createReservationInDb(input: {
  restaurantId?: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  reservationDate: string;
  reservationTime: string;
  guests: number;
  specialRequests?: string | null;
}) {
  try {
    const restaurantId = input.restaurantId ?? (await ensureSeeded());
    const reservationCode = `RES-${crypto.randomInt(1000, 9999)}${crypto
      .randomBytes(1)
      .toString('hex')
      .toUpperCase()}`;

    const inserted = await db
      .insert(reservations)
      .values({
        restaurantId,
        reservationCode,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.replace(/\s+/g, ''),
        customerEmail: input.customerEmail?.trim().toLowerCase() || null,
        reservationDate: input.reservationDate,
        reservationTime: input.reservationTime,
        guests: input.guests,
        specialRequests: input.specialRequests?.trim() || null,
        status: 'pending',
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('createReservationInDb failed:', error);
    throw new Error('Unable to save table reservation.', { cause: error });
  }
}

export async function lookupReservationByCode(code: string) {
  try {
    const rows = await db
      .select()
      .from(reservations)
      .where(eq(reservations.reservationCode, code.trim().toUpperCase()))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('lookupReservationByCode failed:', error);
    throw new Error('Unable to look up reservation.', { cause: error });
  }
}

// ---------- ADMIN QR MANAGEMENT & ANALYTICS ----------

export async function getAdminQrCodesWithStats(restaurantId: number) {
  try {
    await ensureSeeded();
    const [qrRows, orderRows] = await Promise.all([
      db
        .select()
        .from(qrCodes)
        .where(eq(qrCodes.restaurantId, restaurantId))
        .orderBy(asc(qrCodes.id)),
      db
        .select({
          id: orders.id,
          qrCodeId: orders.qrCodeId,
          status: orders.status,
          totalAmount: orders.totalAmount,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .where(eq(orders.restaurantId, restaurantId)),
    ]);

    return qrRows.map((qr) => {
      const qrOrders = orderRows.filter((o) => o.qrCodeId === qr.id);
      const newOrders = qrOrders.filter((o) => o.status === 'placed').length;
      const preparing = qrOrders.filter((o) =>
        ['accepted', 'preparing', 'ready'].includes(o.status)
      ).length;
      const completed = qrOrders.filter((o) =>
        ['completed', 'delivered'].includes(o.status)
      ).length;
      const rejected = qrOrders.filter((o) => o.status === 'rejected').length;
      const totalRevenue = qrOrders
        .filter((o) => o.status !== 'rejected')
        .reduce((acc, o) => acc + o.totalAmount, 0);

      return {
        ...qr,
        stats: {
          newOrders,
          preparing,
          completed,
          rejected,
          totalOrders: qrOrders.length,
          totalRevenue,
        },
      };
    });
  } catch (error) {
    console.error('getAdminQrCodesWithStats failed:', error);
    throw new Error('Failed to load QR codes.', { cause: error });
  }
}

export async function createQrCodeInDb(
  restaurantId: number,
  data: {
    code?: string;
    name: string;
    locationType: string;
    tableNumber?: string | null;
    notes?: string | null;
    isActive?: boolean;
  }
) {
  try {
    let code = data.code ? normalizeQrCodeString(data.code) : '';
    if (!code) {
      const prefix =
        data.locationType === 'takeaway'
          ? 'TAKEAWAY'
          : data.locationType === 'counter'
            ? 'COUNTER'
            : 'QR';
      code = `${prefix}${crypto.randomInt(100, 999)}`;
    }

    const existing = await db
      .select({ id: qrCodes.id })
      .from(qrCodes)
      .where(eq(qrCodes.code, code))
      .limit(1);

    if (existing.length > 0) {
      throw new Error(`QR Code ID "${code}" is already in use. Please choose another unique ID.`);
    }

    const inserted = await db
      .insert(qrCodes)
      .values({
        restaurantId,
        code,
        name: data.name.trim(),
        locationType: data.locationType || 'table',
        tableNumber: data.tableNumber?.trim() || null,
        notes: data.notes?.trim() || null,
        isActive: data.isActive === undefined ? true : Boolean(data.isActive),
      })
      .returning();

    return {
      ...inserted[0],
      stats: {
        newOrders: 0,
        preparing: 0,
        completed: 0,
        rejected: 0,
        totalOrders: 0,
        totalRevenue: 0,
      },
    };
  } catch (error) {
    console.error('createQrCodeInDb failed:', error);
    if (error instanceof Error && error.message.includes('already in use')) {
      throw error;
    }
    throw new Error('Failed to create QR code.', { cause: error });
  }
}

export async function updateQrCodeInDb(
  restaurantId: number,
  id: number,
  data: Partial<{
    code: string;
    name: string;
    locationType: string;
    tableNumber: string | null;
    notes: string | null;
    isActive: boolean;
  }>
) {
  try {
    const patch: Record<string, any> = { updatedAt: new Date() };
    if (data.name !== undefined) patch.name = data.name.trim();
    if (data.locationType !== undefined) patch.locationType = data.locationType;
    if (data.tableNumber !== undefined) patch.tableNumber = data.tableNumber?.trim() || null;
    if (data.notes !== undefined) patch.notes = data.notes?.trim() || null;
    if (data.isActive !== undefined) patch.isActive = Boolean(data.isActive);

    if (data.code !== undefined) {
      const normalized = normalizeQrCodeString(data.code);
      if (!normalized) {
        throw new Error('QR Code ID cannot be empty.');
      }
      const conflict = await db
        .select({ id: qrCodes.id })
        .from(qrCodes)
        .where(and(eq(qrCodes.code, normalized), sql`${qrCodes.id} <> ${id}`))
        .limit(1);
      if (conflict.length > 0) {
        throw new Error(`QR Code ID "${normalized}" is already assigned to another station.`);
      }
      patch.code = normalized;
    }

    const updated = await db
      .update(qrCodes)
      .set(patch)
      .where(and(eq(qrCodes.id, id), eq(qrCodes.restaurantId, restaurantId)))
      .returning();

    if (updated.length === 0) {
      throw new Error('QR code not found.');
    }

    return updated[0];
  } catch (error) {
    console.error('updateQrCodeInDb failed:', error);
    if (
      error instanceof Error &&
      (error.message.includes('not found') ||
        error.message.includes('already assigned') ||
        error.message.includes('cannot be empty'))
    ) {
      throw error;
    }
    throw new Error('Failed to update QR code.', { cause: error });
  }
}

export async function deleteQrCodeInDb(restaurantId: number, id: number) {
  try {
    const deleted = await db
      .delete(qrCodes)
      .where(and(eq(qrCodes.id, id), eq(qrCodes.restaurantId, restaurantId)))
      .returning();

    if (deleted.length === 0) {
      throw new Error('QR code not found.');
    }
    return deleted[0];
  } catch (error) {
    console.error('deleteQrCodeInDb failed:', error);
    if (error instanceof Error && error.message === 'QR code not found.') throw error;
    throw new Error('Failed to delete QR code.', { cause: error });
  }
}

export async function getQrAnalytics(restaurantId: number) {
  try {
    const list = await getAdminQrCodesWithStats(restaurantId);
    const totalQrCodes = list.length;
    const activeQrCodes = list.filter((q) => q.isActive).length;
    const totalScans = list.reduce((sum, q) => sum + q.scanCount, 0);
    const totalQrOrders = list.reduce((sum, q) => sum + q.stats.totalOrders, 0);
    const totalQrRevenue = list.reduce((sum, q) => sum + q.stats.totalRevenue, 0);
    const conversionRate =
      totalScans > 0 ? Math.min(100, Math.round((totalQrOrders / totalScans) * 100)) : 0;

    return {
      summary: {
        totalQrCodes,
        activeQrCodes,
        totalScans,
        totalQrOrders,
        totalQrRevenue,
        conversionRate,
      },
      stations: list.map((q) => ({
        id: q.id,
        code: q.code,
        name: q.name,
        locationType: q.locationType,
        tableNumber: q.tableNumber,
        isActive: q.isActive,
        scanCount: q.scanCount,
        totalOrders: q.stats.totalOrders,
        newOrders: q.stats.newOrders,
        preparing: q.stats.preparing,
        completed: q.stats.completed,
        totalRevenue: q.stats.totalRevenue,
        conversionRate:
          q.scanCount > 0 ? Math.min(100, Math.round((q.stats.totalOrders / q.scanCount) * 100)) : 0,
      })),
    };
  } catch (error) {
    console.error('getQrAnalytics failed:', error);
    throw new Error('Failed to load QR analytics.', { cause: error });
  }
}

// ---------- ADMIN OVERVIEW, ORDERS, MENU, CUSTOMERS, RESERVATIONS ----------

export async function getAdminOverviewStats(restaurantId: number) {
  try {
    await ensureSeeded();
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [allOrders, topDishes, allQrs] = await Promise.all([
      db
        .select()
        .from(orders)
        .where(eq(orders.restaurantId, restaurantId))
        .orderBy(desc(orders.createdAt)),
      db
        .select({
          menuItemId: orderItems.menuItemId,
          itemName: orderItems.itemName,
          totalQuantity: sql<number>`sum(${orderItems.quantity})::int`,
          totalRevenue: sql<number>`sum(${orderItems.lineTotal})::int`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .where(and(eq(orders.restaurantId, restaurantId), sql`${orders.status} <> 'rejected'`))
        .groupBy(orderItems.menuItemId, orderItems.itemName)
        .orderBy(desc(sql`sum(${orderItems.quantity})`))
        .limit(6),
      db.select().from(qrCodes).where(eq(qrCodes.restaurantId, restaurantId)),
    ]);

    const activeOrders = allOrders.filter((o) => o.status !== 'rejected');
    const totalOrders = allOrders.length;
    const todayOrders = allOrders.filter((o) => new Date(o.createdAt) >= startOfToday).length;
    const totalRevenue = activeOrders.reduce((acc, o) => acc + o.totalAmount, 0);
    const pendingOrders = allOrders.filter((o) =>
      ['placed', 'accepted', 'preparing', 'ready'].includes(o.status)
    ).length;
    const completedOrders = allOrders.filter((o) =>
      ['completed', 'delivered'].includes(o.status)
    ).length;

    const totalQrCodes = allQrs.length;
    const activeQrCodes = allQrs.filter((q) => q.isActive).length;
    const totalQrScans = allQrs.reduce((acc, q) => acc + q.scanCount, 0);

    // Daily revenue for the last 7 days
    const dailyMap = new Map<string, { label: string; revenue: number; orders: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dailyMap.set(key, { label, revenue: 0, orders: 0 });
    }
    for (const o of activeOrders) {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.revenue += o.totalAmount;
        bucket.orders += 1;
      }
    }

    // Weekly revenue (last 4 weeks)
    const weeklyBuckets: Array<{ label: string; revenue: number; orders: number }> = [];
    for (let w = 3; w >= 0; w--) {
      const end = new Date(now);
      end.setDate(now.getDate() - w * 7);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      const matching = activeOrders.filter((o) => {
        const dt = new Date(o.createdAt);
        return dt >= start && dt <= end;
      });
      weeklyBuckets.push({
        label: `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        revenue: matching.reduce((acc, o) => acc + o.totalAmount, 0),
        orders: matching.length,
      });
    }

    // Monthly revenue (last 6 months)
    const monthlyMap = new Map<string, { label: string; revenue: number; orders: number }>();
    for (let m = 5; m >= 0; m--) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      monthlyMap.set(key, { label, revenue: 0, orders: 0 });
    }
    for (const o of activeOrders) {
      const d = new Date(o.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthlyMap.get(key);
      if (bucket) {
        bucket.revenue += o.totalAmount;
        bucket.orders += 1;
      }
    }

    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);
    const monthlyRevenueTotal = activeOrders
      .filter((o) => new Date(o.createdAt) >= thirtyDaysAgo)
      .reduce((acc, o) => acc + o.totalAmount, 0);

    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);
    const weeklyRevenueTotal = activeOrders
      .filter((o) => new Date(o.createdAt) >= sevenDaysAgo)
      .reduce((acc, o) => acc + o.totalAmount, 0);

    const dailyRevenueToday = activeOrders
      .filter((o) => new Date(o.createdAt) >= startOfToday)
      .reduce((acc, o) => acc + o.totalAmount, 0);

    return {
      kpis: {
        totalOrders,
        todayOrders,
        totalRevenue,
        pendingOrders,
        completedOrders,
        totalQrCodes,
        activeQrCodes,
        totalQrScans,
        dailyRevenueToday,
        weeklyRevenueTotal,
        monthlyRevenueTotal,
      },
      popularDishes: topDishes,
      analytics: {
        daily: Array.from(dailyMap.values()),
        weekly: weeklyBuckets,
        monthly: Array.from(monthlyMap.values()),
      },
    };
  } catch (error) {
    console.error('getAdminOverviewStats failed:', error);
    throw new Error('Failed to load dashboard overview.', { cause: error });
  }
}

export async function archiveExpiredAcceptedOrders(restaurantId?: number) {
  try {
    const now = new Date();
    const whereClause = restaurantId
      ? and(
          eq(orders.restaurantId, restaurantId),
          eq(orders.isArchived, false),
          sql`${orders.expiresAt} IS NOT NULL`,
          lte(orders.expiresAt, now)
        )
      : and(
          eq(orders.isArchived, false),
          sql`${orders.expiresAt} IS NOT NULL`,
          lte(orders.expiresAt, now)
        );

    const expired = await db
      .select({
        id: orders.id,
        restaurantId: orders.restaurantId,
        orderCode: orders.orderCode,
      })
      .from(orders)
      .where(whereClause);

    if (expired.length === 0) {
      return { archivedCount: 0, archivedOrderIds: [] as number[] };
    }

    const expiredIds = expired.map((o) => o.id);

    await db.transaction(async (tx) => {
      // Remove product line items after the 1-day acceptance window, preserving order total price only
      await tx.delete(orderItems).where(inArray(orderItems.orderId, expiredIds));

      await tx
        .update(orders)
        .set({
          isArchived: true,
          archivedAt: now,
          updatedAt: now,
        })
        .where(inArray(orders.id, expiredIds));

      for (const ord of expired) {
        if (ord.restaurantId) {
          await tx.insert(orderStatusHistory).values({
            orderId: ord.id,
            restaurantId: ord.restaurantId,
            status: 'archived',
            changedBy: 'system',
            note: '1-day active window completed — product items removed, total price record retained.',
          });
        }
      }
    });

    return { archivedCount: expired.length, archivedOrderIds: expiredIds };
  } catch (error) {
    console.error('archiveExpiredAcceptedOrders failed:', error);
    return { archivedCount: 0, archivedOrderIds: [] as number[] };
  }
}

export async function getAdminOrders(
  restaurantId: number,
  filters: {
    status?: string;
    search?: string;
    qrCodeId?: string;
    dateFrom?: string;
    dateTo?: string;
    archiveMode?: 'active' | 'archived' | 'all';
  }
) {
  try {
    await archiveExpiredAcceptedOrders(restaurantId);

    const conditions = [eq(orders.restaurantId, restaurantId)];

    if (filters.archiveMode === 'active') {
      conditions.push(eq(orders.isArchived, false));
    } else if (filters.archiveMode === 'archived') {
      conditions.push(eq(orders.isArchived, true));
    }

    if (filters.status && filters.status !== 'all') {
      conditions.push(eq(orders.status, filters.status));
    }

    if (filters.qrCodeId && filters.qrCodeId !== 'all') {
      if (filters.qrCodeId === 'direct') {
        conditions.push(isNull(orders.qrCodeId));
      } else {
        const parsedQrId = Number(filters.qrCodeId);
        if (Number.isInteger(parsedQrId) && parsedQrId > 0) {
          conditions.push(eq(orders.qrCodeId, parsedQrId));
        }
      }
    }

    if (filters.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)) {
      conditions.push(gte(orders.createdAt, new Date(`${filters.dateFrom}T00:00:00.000Z`)));
    }
    if (filters.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)) {
      conditions.push(lte(orders.createdAt, new Date(`${filters.dateTo}T23:59:59.999Z`)));
    }

    if (filters.search && filters.search.trim()) {
      const q = `%${filters.search.trim()}%`;
      const searchCond = or(
        ilike(orders.orderCode, q),
        ilike(orders.customerName, q),
        ilike(orders.customerPhone, q),
        ilike(orders.customerEmail, q),
        ilike(orders.qrCodeRef, q),
        ilike(orders.tableNumber, q)
      );
      if (searchCond) conditions.push(searchCond);
    }

    const orderRows = await db
      .select()
      .from(orders)
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt));

    if (orderRows.length === 0) return [];

    const orderIds = orderRows.map((o) => o.id);
    const [itemsRows, paymentRows, historyRows] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db.select().from(payments).where(inArray(payments.orderId, orderIds)),
      db
        .select()
        .from(orderStatusHistory)
        .where(inArray(orderStatusHistory.orderId, orderIds))
        .orderBy(asc(orderStatusHistory.createdAt)),
    ]);

    return orderRows.map((o) => ({
      ...o,
      items: o.isArchived ? [] : itemsRows.filter((i) => i.orderId === o.id),
      payment: paymentRows.find((p) => p.orderId === o.id) || null,
      statusHistory: historyRows.filter((h) => h.orderId === o.id),
    }));
  } catch (error) {
    console.error('getAdminOrders failed:', error);
    throw new Error('Failed to load orders.', { cause: error });
  }
}

export async function updateOrderStatusInDb(
  restaurantId: number,
  orderId: number,
  status: string,
  changedBy = 'admin',
  note?: string
) {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.restaurantId, restaurantId)))
        .limit(1);

      if (existingRows.length === 0) {
        throw new Error('Order not found.');
      }

      const existing = existingRows[0];
      const now = new Date();
      const patch: Record<string, any> = { status, updatedAt: now };

      const startsActiveRetention = ['accepted', 'preparing', 'ready', 'completed', 'delivered'].includes(
        status
      );
      let defaultNote = `Status updated to ${status}`;

      if (startsActiveRetention && !existing.acceptedAt) {
        const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        patch.acceptedAt = now;
        patch.expiresAt = expires;
        if (status === 'accepted') {
          defaultNote = 'Order accepted — active products retained for 24 hours (1 day).';
        }
      }

      const updated = await tx
        .update(orders)
        .set(patch)
        .where(and(eq(orders.id, orderId), eq(orders.restaurantId, restaurantId)))
        .returning();

      const order = updated[0];

      await tx.insert(orderStatusHistory).values({
        orderId: order.id,
        restaurantId,
        status,
        changedBy,
        note: note || defaultNote,
      });

      const [itemsRows, historyRows] = await Promise.all([
        tx.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
        tx
          .select()
          .from(orderStatusHistory)
          .where(eq(orderStatusHistory.orderId, order.id))
          .orderBy(asc(orderStatusHistory.createdAt)),
      ]);

      return {
        ...order,
        items: order.isArchived ? [] : itemsRows,
        statusHistory: historyRows,
      };
    });
  } catch (error) {
    console.error('updateOrderStatusInDb failed:', error);
    if (error instanceof Error && error.message === 'Order not found.') {
      throw error;
    }
    throw new Error('Failed to update order status.', { cause: error });
  }
}

export async function getSavedOrderHistory(restaurantId: number) {
  try {
    return await db
      .select()
      .from(savedOrderHistory)
      .where(eq(savedOrderHistory.restaurantId, restaurantId))
      .orderBy(desc(savedOrderHistory.savedAt));
  } catch (error) {
    console.error('getSavedOrderHistory failed:', error);
    throw new Error('Failed to load saved order history.', { cause: error });
  }
}

export async function saveOrderToHistory(
  restaurantId: number,
  orderId: number,
  note?: string
) {
  try {
    const orderRows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.restaurantId, restaurantId)))
      .limit(1);

    if (orderRows.length === 0) {
      throw new Error('Order not found.');
    }
    const order = orderRows[0];

    const [itemsRows, historyRows] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      db
        .select()
        .from(orderStatusHistory)
        .where(eq(orderStatusHistory.orderId, order.id))
        .orderBy(asc(orderStatusHistory.createdAt)),
    ]);

    const isPriceOnly = Boolean(order.isArchived || itemsRows.length === 0);
    const itemsSnapshot = isPriceOnly
      ? []
      : itemsRows.map((it) => ({
          itemName: it.itemName,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.lineTotal,
        }));

    const timelineSnapshot = historyRows.map((h) => ({
      status: h.status,
      changedBy: h.changedBy,
      note: h.note,
      createdAt: new Date(h.createdAt).toISOString(),
    }));

    const inserted = await db
      .insert(savedOrderHistory)
      .values({
        restaurantId,
        orderId: order.id,
        orderCode: order.orderCode,
        qrCodeRef: order.qrCodeRef,
        tableNumber: order.tableNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        orderType: order.orderType,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
        totalAmount: order.totalAmount,
        itemsSummaryJson: itemsSnapshot,
        timelineJson: timelineSnapshot,
        isPriceOnly,
        note: note?.trim() || null,
        orderCreatedAt: order.createdAt,
      })
      .returning();

    await db.insert(orderStatusHistory).values({
      orderId: order.id,
      restaurantId,
      status: order.status,
      changedBy: 'admin',
      note: 'Saved order snapshot to Order History.',
    });

    return inserted[0];
  } catch (error) {
    console.error('saveOrderToHistory failed:', error);
    if (error instanceof Error && error.message === 'Order not found.') throw error;
    throw new Error('Failed to save order to history.', { cause: error });
  }
}

export async function deleteSavedOrderHistory(restaurantId: number, historyId: number) {
  try {
    const deleted = await db
      .delete(savedOrderHistory)
      .where(
        and(
          eq(savedOrderHistory.id, historyId),
          eq(savedOrderHistory.restaurantId, restaurantId)
        )
      )
      .returning({ id: savedOrderHistory.id });

    if (deleted.length === 0) {
      throw new Error('Order history record not found.');
    }
    return deleted[0];
  } catch (error) {
    console.error('deleteSavedOrderHistory failed:', error);
    if (error instanceof Error && error.message === 'Order history record not found.') throw error;
    throw new Error('Failed to delete order history record.', { cause: error });
  }
}

export async function deleteOrderRecordInDb(restaurantId: number, orderId: number) {
  try {
    const deleted = await db
      .delete(orders)
      .where(and(eq(orders.id, orderId), eq(orders.restaurantId, restaurantId)))
      .returning({ id: orders.id, orderCode: orders.orderCode });

    if (deleted.length === 0) {
      throw new Error('Order not found.');
    }
    return deleted[0];
  } catch (error) {
    console.error('deleteOrderRecordInDb failed:', error);
    if (error instanceof Error && error.message === 'Order not found.') throw error;
    throw new Error('Failed to delete order record.', { cause: error });
  }
}

export async function createMenuItemInDb(
  restaurantId: number,
  data: {
    categoryId: number | null;
    name: string;
    description: string;
    price: number;
    imageUrl?: string | null;
    isVeg: boolean;
    isAvailable: boolean;
    isFeatured: boolean;
    prepTimeMinutes: number;
  }
) {
  try {
    const baseSlug = slugify(data.name);
    const uniqueSlug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    const inserted = await db
      .insert(menuItems)
      .values({
        restaurantId,
        categoryId: data.categoryId,
        name: data.name.trim(),
        slug: uniqueSlug,
        description: data.description.trim(),
        price: data.price,
        imageUrl: data.imageUrl?.trim() || null,
        isVeg: data.isVeg,
        isAvailable: data.isAvailable,
        isFeatured: data.isFeatured,
        prepTimeMinutes: data.prepTimeMinutes,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('createMenuItemInDb failed:', error);
    throw new Error('Failed to create menu item.', { cause: error });
  }
}

export async function updateMenuItemInDb(
  restaurantId: number,
  id: number,
  data: Partial<{
    categoryId: number | null;
    name: string;
    description: string;
    price: number;
    imageUrl: string | null;
    isVeg: boolean;
    isAvailable: boolean;
    isFeatured: boolean;
    prepTimeMinutes: number;
  }>
) {
  try {
    const updated = await db
      .update(menuItems)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(menuItems.id, id), eq(menuItems.restaurantId, restaurantId)))
      .returning();
    if (updated.length === 0) {
      throw new Error('Menu item not found.');
    }
    return updated[0];
  } catch (error) {
    console.error('updateMenuItemInDb failed:', error);
    if (error instanceof Error && error.message === 'Menu item not found.') throw error;
    throw new Error('Failed to update menu item.', { cause: error });
  }
}

export async function deleteMenuItemInDb(restaurantId: number, id: number) {
  try {
    const deleted = await db
      .delete(menuItems)
      .where(and(eq(menuItems.id, id), eq(menuItems.restaurantId, restaurantId)))
      .returning();
    if (deleted.length === 0) {
      throw new Error('Menu item not found.');
    }
    return deleted[0];
  } catch (error) {
    console.error('deleteMenuItemInDb failed:', error);
    if (error instanceof Error && error.message === 'Menu item not found.') throw error;
    throw new Error('Failed to delete menu item.', { cause: error });
  }
}

export async function createCategoryInDb(
  restaurantId: number,
  data: {
    name: string;
    description?: string | null;
    displayOrder: number;
  }
) {
  try {
    const baseSlug = slugify(data.name);
    const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    const inserted = await db
      .insert(categories)
      .values({
        restaurantId,
        name: data.name.trim(),
        slug,
        description: data.description?.trim() || null,
        displayOrder: data.displayOrder,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('createCategoryInDb failed:', error);
    throw new Error('Failed to create category.', { cause: error });
  }
}

export async function deleteCategoryInDb(restaurantId: number, id: number) {
  try {
    const deleted = await db
      .delete(categories)
      .where(and(eq(categories.id, id), eq(categories.restaurantId, restaurantId)))
      .returning();
    if (deleted.length === 0) {
      throw new Error('Category not found.');
    }
    return deleted[0];
  } catch (error) {
    console.error('deleteCategoryInDb failed:', error);
    if (error instanceof Error && error.message === 'Category not found.') throw error;
    throw new Error('Failed to delete category.', { cause: error });
  }
}

export async function getAdminCustomers(restaurantId: number) {
  try {
    const [customerRows, orderRows] = await Promise.all([
      db
        .select()
        .from(customers)
        .where(eq(customers.restaurantId, restaurantId))
        .orderBy(desc(customers.updatedAt)),
      db
        .select()
        .from(orders)
        .where(eq(orders.restaurantId, restaurantId))
        .orderBy(desc(orders.createdAt)),
    ]);

    const orderIds = orderRows.map((o) => o.id);
    const itemsRows = orderIds.length
      ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
      : [];

    return customerRows.map((c) => {
      const custOrders = orderRows
        .filter((o) => o.customerId === c.id)
        .map((o) => ({
          ...o,
          items: itemsRows.filter((i) => i.orderId === o.id),
        }));
      const totalSpent = custOrders
        .filter((o) => o.status !== 'rejected')
        .reduce((acc, o) => acc + o.totalAmount, 0);

      return {
        ...c,
        orderCount: custOrders.length,
        totalSpent,
        orders: custOrders,
      };
    });
  } catch (error) {
    console.error('getAdminCustomers failed:', error);
    throw new Error('Failed to load customers.', { cause: error });
  }
}

export async function getAdminReservations(restaurantId: number) {
  try {
    return await db
      .select()
      .from(reservations)
      .where(eq(reservations.restaurantId, restaurantId))
      .orderBy(desc(reservations.createdAt));
  } catch (error) {
    console.error('getAdminReservations failed:', error);
    throw new Error('Failed to load reservations.', { cause: error });
  }
}

export async function updateReservationStatusInDb(
  restaurantId: number,
  id: number,
  status: string
) {
  try {
    const updated = await db
      .update(reservations)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(reservations.id, id), eq(reservations.restaurantId, restaurantId)))
      .returning();
    if (updated.length === 0) {
      throw new Error('Reservation not found.');
    }
    return updated[0];
  } catch (error) {
    console.error('updateReservationStatusInDb failed:', error);
    if (error instanceof Error && error.message === 'Reservation not found.') throw error;
    throw new Error('Failed to update reservation status.', { cause: error });
  }
}

export async function saveMediaAsset(
  restaurantId: number,
  data: {
    filename: string;
    mimeType: string;
    dataBase64: string;
  }
) {
  try {
    const inserted = await db
      .insert(mediaAssets)
      .values({ ...data, restaurantId })
      .returning({ id: mediaAssets.id });
    return inserted[0];
  } catch (error) {
    console.error('saveMediaAsset failed:', error);
    throw new Error('Failed to save uploaded image.', { cause: error });
  }
}

export async function getMediaAssetById(id: number) {
  try {
    const rows = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, id))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('getMediaAssetById failed:', error);
    throw new Error('Failed to retrieve image.', { cause: error });
  }
}

export async function getAdminMediaAssets(restaurantId: number) {
  try {
    const rows = await db
      .select({
        id: mediaAssets.id,
        filename: mediaAssets.filename,
        mimeType: mediaAssets.mimeType,
        createdAt: mediaAssets.createdAt,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.restaurantId, restaurantId))
      .orderBy(desc(mediaAssets.createdAt));

    return rows.map((r) => ({
      ...r,
      url: `/api/media/${r.id}`,
    }));
  } catch (error) {
    console.error('getAdminMediaAssets failed:', error);
    throw new Error('Failed to load media library.', { cause: error });
  }
}

export async function deleteMediaAsset(restaurantId: number, id: number) {
  try {
    const deleted = await db
      .delete(mediaAssets)
      .where(and(eq(mediaAssets.id, id), eq(mediaAssets.restaurantId, restaurantId)))
      .returning({ id: mediaAssets.id });
    if (deleted.length === 0) {
      throw new Error('Media asset not found.');
    }
    return deleted[0];
  } catch (error) {
    console.error('deleteMediaAsset failed:', error);
    if (error instanceof Error && error.message === 'Media asset not found.') throw error;
    throw new Error('Failed to delete media asset.', { cause: error });
  }
}

// ---------- WEBSITE DESIGN STUDIO & GLOBAL CUSTOMIZATION ----------

function isSafeLinkUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    );
  } catch {
    return false;
  }
}

function isSafeColor(val: string | undefined, fallback: string): string {
  if (!val || typeof val !== 'string') return fallback;
  const t = val.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(t)) return t;
  return fallback;
}

export function sanitizeWebsiteConfig(raw: unknown): WebsiteConfig {
  const cfg = normalizeWebsiteConfig(raw);
  const defaults = createDefaultWebsiteConfig(cfg.templateId);

  // Validate image URLs
  cfg.branding.logoUrl = isSafeImageUrl(cfg.branding.logoUrl) ? cfg.branding.logoUrl : null;
  cfg.branding.footerLogoUrl = isSafeImageUrl(cfg.branding.footerLogoUrl)
    ? cfg.branding.footerLogoUrl
    : null;
  cfg.branding.faviconUrl = isSafeImageUrl(cfg.branding.faviconUrl) ? cfg.branding.faviconUrl : null;
  cfg.content.home.heroBgImage = isSafeImageUrl(cfg.content.home.heroBgImage)
    ? cfg.content.home.heroBgImage
    : defaults.content.home.heroBgImage;
  cfg.content.home.aboutImage = isSafeImageUrl(cfg.content.home.aboutImage)
    ? cfg.content.home.aboutImage
    : defaults.content.home.aboutImage;
  cfg.content.aboutPage.image1 = isSafeImageUrl(cfg.content.aboutPage.image1)
    ? cfg.content.aboutPage.image1
    : defaults.content.aboutPage.image1;
  cfg.content.aboutPage.image2 = isSafeImageUrl(cfg.content.aboutPage.image2)
    ? cfg.content.aboutPage.image2
    : defaults.content.aboutPage.image2;

  cfg.content.gallery.images = (cfg.content.gallery.images || []).filter(
    (img) => img && typeof img.url === 'string' && isSafeImageUrl(img.url)
  );
  cfg.layout.customSections = (cfg.layout.customSections || []).map((sec) => ({
    ...sec,
    imageUrl: isSafeImageUrl(sec.imageUrl) ? sec.imageUrl : '',
    buttonLink: isSafeLinkUrl(sec.buttonLink) ? sec.buttonLink : '/menu',
  }));

  // Validate link URLs
  cfg.content.home.heroButtonLink = isSafeLinkUrl(cfg.content.home.heroButtonLink)
    ? cfg.content.home.heroButtonLink
    : '/menu';
  cfg.content.home.heroSecondaryButtonLink = isSafeLinkUrl(cfg.content.home.heroSecondaryButtonLink)
    ? cfg.content.home.heroSecondaryButtonLink
    : '/reservations';
  cfg.content.contact.mapsUrl = isSafeLinkUrl(cfg.content.contact.mapsUrl)
    ? cfg.content.contact.mapsUrl
    : defaults.content.contact.mapsUrl;
  cfg.content.contact.socialLinks = {
    instagram: isSafeLinkUrl(cfg.content.contact.socialLinks.instagram)
      ? cfg.content.contact.socialLinks.instagram
      : '',
    facebook: isSafeLinkUrl(cfg.content.contact.socialLinks.facebook)
      ? cfg.content.contact.socialLinks.facebook
      : '',
    twitter: isSafeLinkUrl(cfg.content.contact.socialLinks.twitter)
      ? cfg.content.contact.socialLinks.twitter
      : '',
    youtube: isSafeLinkUrl(cfg.content.contact.socialLinks.youtube)
      ? cfg.content.contact.socialLinks.youtube
      : '',
  };

  // Validate hex colors
  cfg.branding.primaryColor = isSafeColor(cfg.branding.primaryColor, defaults.branding.primaryColor);
  cfg.branding.secondaryColor = isSafeColor(
    cfg.branding.secondaryColor,
    defaults.branding.secondaryColor
  );
  cfg.branding.backgroundColor = isSafeColor(
    cfg.branding.backgroundColor,
    defaults.branding.backgroundColor
  );
  cfg.branding.textColor = isSafeColor(cfg.branding.textColor, defaults.branding.textColor);
  cfg.branding.buttonColor = isSafeColor(cfg.branding.buttonColor, defaults.branding.buttonColor);
  cfg.branding.buttonTextColor = isSafeColor(
    cfg.branding.buttonTextColor,
    defaults.branding.buttonTextColor
  );

  return cfg;
}

async function ensureWebsiteSettingsRow(restaurantId: number) {
  const existing = await db
    .select()
    .from(websiteSettings)
    .where(eq(websiteSettings.restaurantId, restaurantId))
    .limit(1);

  if (existing.length > 0) {
    return existing[0];
  }

  const defaultConfig = createDefaultWebsiteConfig('dark-premium');
  const inserted = await db
    .insert(websiteSettings)
    .values({
      restaurantId,
      activeTemplate: defaultConfig.templateId,
      draftConfigJson: defaultConfig,
      publishedConfigJson: defaultConfig,
      publishedAt: new Date(),
    })
    .onConflictDoNothing()
    .returning();

  if (inserted.length > 0) {
    return inserted[0];
  }

  const refetched = await db
    .select()
    .from(websiteSettings)
    .where(eq(websiteSettings.restaurantId, restaurantId))
    .limit(1);

  return refetched[0];
}

export async function getPublicWebsiteConfig(restaurantIdArg?: number) {
  try {
    const restaurantId = restaurantIdArg ?? (await ensureSeeded());
    const row = await ensureWebsiteSettingsRow(restaurantId);
    return {
      config: normalizeWebsiteConfig(row.publishedConfigJson),
      publishedAt: row.publishedAt,
    };
  } catch (error) {
    console.error('getPublicWebsiteConfig failed:', error);
    throw new Error('Failed to load published website configuration.', { cause: error });
  }
}

export async function getAdminWebsiteSettings(restaurantId: number) {
  try {
    await ensureSeeded();
    const row = await ensureWebsiteSettingsRow(restaurantId);
    const [draftRows, mediaRows] = await Promise.all([
      db
        .select()
        .from(websiteDrafts)
        .where(eq(websiteDrafts.restaurantId, restaurantId))
        .orderBy(desc(websiteDrafts.updatedAt)),
      getAdminMediaAssets(restaurantId),
    ]);

    const draftConfig = normalizeWebsiteConfig(row.draftConfigJson);
    const publishedConfig = normalizeWebsiteConfig(row.publishedConfigJson);

    return {
      activeTemplate: draftConfig.templateId,
      draftConfig,
      publishedConfig,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
      drafts: draftRows.map((d) => ({
        ...d,
        templateId: normalizeWebsiteConfig(d.configJson).templateId,
        configJson: normalizeWebsiteConfig(d.configJson),
      })),
      media: mediaRows,
    };
  } catch (error) {
    console.error('getAdminWebsiteSettings failed:', error);
    throw new Error('Failed to load Website Design Studio settings.', { cause: error });
  }
}

export async function saveWebsiteDraft(restaurantId: number, rawConfig: unknown) {
  try {
    await ensureWebsiteSettingsRow(restaurantId);
    const sanitized = sanitizeWebsiteConfig(rawConfig);
    await db
      .update(websiteSettings)
      .set({
        activeTemplate: sanitized.templateId,
        draftConfigJson: sanitized,
        updatedAt: new Date(),
      })
      .where(eq(websiteSettings.restaurantId, restaurantId));

    return await getAdminWebsiteSettings(restaurantId);
  } catch (error) {
    console.error('saveWebsiteDraft failed:', error);
    throw new Error('Failed to save website draft.', { cause: error });
  }
}

export async function publishWebsiteConfig(restaurantId: number, rawConfig?: unknown) {
  try {
    const current = await ensureWebsiteSettingsRow(restaurantId);
    const configToPublish = rawConfig
      ? sanitizeWebsiteConfig(rawConfig)
      : sanitizeWebsiteConfig(current.draftConfigJson);

    await db
      .update(websiteSettings)
      .set({
        activeTemplate: configToPublish.templateId,
        draftConfigJson: configToPublish,
        publishedConfigJson: configToPublish,
        publishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(websiteSettings.restaurantId, restaurantId));

    return await getAdminWebsiteSettings(restaurantId);
  } catch (error) {
    console.error('publishWebsiteConfig failed:', error);
    throw new Error('Failed to publish website configuration.', { cause: error });
  }
}

export async function resetWebsiteConfigToDefault(
  restaurantId: number,
  templateId: TemplateId = 'dark-premium'
) {
  try {
    await ensureWebsiteSettingsRow(restaurantId);
    const defaults = createDefaultWebsiteConfig(templateId);
    await db
      .update(websiteSettings)
      .set({
        activeTemplate: defaults.templateId,
        draftConfigJson: defaults,
        updatedAt: new Date(),
      })
      .where(eq(websiteSettings.restaurantId, restaurantId));

    return await getAdminWebsiteSettings(restaurantId);
  } catch (error) {
    console.error('resetWebsiteConfigToDefault failed:', error);
    throw new Error('Failed to reset website configuration.', { cause: error });
  }
}

export async function createSavedWebsiteDraft(
  restaurantId: number,
  name: string,
  rawConfig: unknown
) {
  try {
    const sanitized = sanitizeWebsiteConfig(rawConfig);
    await db.insert(websiteDrafts).values({
      restaurantId,
      name: name.trim(),
      templateId: sanitized.templateId,
      configJson: sanitized,
    });
    return await getAdminWebsiteSettings(restaurantId);
  } catch (error) {
    console.error('createSavedWebsiteDraft failed:', error);
    throw new Error('Failed to save design draft snapshot.', { cause: error });
  }
}

export async function loadSavedWebsiteDraft(restaurantId: number, draftId: number) {
  try {
    const rows = await db
      .select()
      .from(websiteDrafts)
      .where(and(eq(websiteDrafts.id, draftId), eq(websiteDrafts.restaurantId, restaurantId)))
      .limit(1);

    if (rows.length === 0) {
      throw new Error('Saved draft not found.');
    }

    const sanitized = sanitizeWebsiteConfig(rows[0].configJson);
    await db
      .update(websiteSettings)
      .set({
        activeTemplate: sanitized.templateId,
        draftConfigJson: sanitized,
        updatedAt: new Date(),
      })
      .where(eq(websiteSettings.restaurantId, restaurantId));

    return await getAdminWebsiteSettings(restaurantId);
  } catch (error) {
    console.error('loadSavedWebsiteDraft failed:', error);
    if (error instanceof Error && error.message === 'Saved draft not found.') throw error;
    throw new Error('Failed to load saved draft.', { cause: error });
  }
}

export async function deleteSavedWebsiteDraft(restaurantId: number, draftId: number) {
  try {
    const deleted = await db
      .delete(websiteDrafts)
      .where(and(eq(websiteDrafts.id, draftId), eq(websiteDrafts.restaurantId, restaurantId)))
      .returning({ id: websiteDrafts.id });

    if (deleted.length === 0) {
      throw new Error('Saved draft not found.');
    }
    return await getAdminWebsiteSettings(restaurantId);
  } catch (error) {
    console.error('deleteSavedWebsiteDraft failed:', error);
    if (error instanceof Error && error.message === 'Saved draft not found.') throw error;
    throw new Error('Failed to delete saved draft.', { cause: error });
  }
}

