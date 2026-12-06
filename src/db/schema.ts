import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const restaurants = pgTable('restaurants', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  ownerUid: text('owner_uid'),
  address: text('address'),
  phone: text('phone'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name'),
  role: text('role').notNull().default('customer'), // 'admin' | 'customer'
  restaurantId: integer('restaurant_id').references(() => restaurants.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const qrCodes = pgTable(
  'qr_codes',
  {
    id: serial('id').primaryKey(),
    restaurantId: integer('restaurant_id')
      .references(() => restaurants.id, { onDelete: 'cascade' })
      .notNull(),
    code: text('code').notNull().unique(), // e.g., TABLE01, QR001, TAKEAWAY01
    name: text('name').notNull(), // e.g., Table 01 — Window Alcove
    locationType: text('location_type').notNull().default('table'), // 'table' | 'takeaway' | 'counter' | 'patio' | 'lounge' | 'other'
    tableNumber: text('table_number'), // e.g., '01', 'Takeaway', 'Counter A'
    notes: text('notes'),
    isActive: boolean('is_active').notNull().default(true),
    scanCount: integer('scan_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('qr_codes_restaurant_code_idx').on(table.restaurantId, table.code),
  ]
);

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  restaurantId: integer('restaurant_id').references(() => restaurants.id, {
    onDelete: 'cascade',
  }),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const menuItems = pgTable('menu_items', {
  id: serial('id').primaryKey(),
  restaurantId: integer('restaurant_id').references(() => restaurants.id, {
    onDelete: 'cascade',
  }),
  categoryId: integer('category_id').references(() => categories.id, {
    onDelete: 'set null',
  }),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull(),
  price: integer('price').notNull(), // in INR whole units (e.g. 1850)
  imageUrl: text('image_url'),
  isVeg: boolean('is_veg').notNull().default(false),
  isAvailable: boolean('is_available').notNull().default(true),
  isFeatured: boolean('is_featured').notNull().default(false),
  prepTimeMinutes: integer('prep_time_minutes').notNull().default(20),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const customers = pgTable(
  'customers',
  {
    id: serial('id').primaryKey(),
    restaurantId: integer('restaurant_id').references(() => restaurants.id, {
      onDelete: 'cascade',
    }),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull(),
    defaultAddress: text('default_address'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('customers_restaurant_phone_idx').on(table.restaurantId, table.phone),
  ]
);

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  restaurantId: integer('restaurant_id').references(() => restaurants.id, {
    onDelete: 'cascade',
  }),
  qrCodeId: integer('qr_code_id').references(() => qrCodes.id, {
    onDelete: 'set null',
  }),
  qrCodeRef: text('qr_code_ref'), // Snapshot of QR code ID e.g. TABLE01
  tableNumber: text('table_number'), // Snapshot of table/location label
  orderCode: text('order_code').notNull().unique(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  customerId: integer('customer_id').references(() => customers.id, {
    onDelete: 'set null',
  }),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone'),
  customerEmail: text('customer_email'),
  deliveryAddress: text('delivery_address'),
  orderType: text('order_type').notNull(), // 'delivery' | 'pickup' | 'dine_in'
  paymentMethod: text('payment_method').notNull(), // 'cod' | 'online'
  paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'paid' | 'failed'
  status: text('status').notNull().default('placed'), // 'placed' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'delivered' | 'rejected'
  subtotal: integer('subtotal').notNull(),
  taxAmount: integer('tax_amount').notNull(),
  deliveryFee: integer('delivery_fee').notNull(),
  totalAmount: integer('total_amount').notNull(),
  notes: text('notes'),
  acceptedAt: timestamp('accepted_at'),
  expiresAt: timestamp('expires_at'),
  isArchived: boolean('is_archived').notNull().default(false),
  archivedAt: timestamp('archived_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  menuItemId: integer('menu_item_id').references(() => menuItems.id, {
    onDelete: 'set null',
  }),
  itemName: text('item_name').notNull(),
  unitPrice: integer('unit_price').notNull(),
  quantity: integer('quantity').notNull(),
  lineTotal: integer('line_total').notNull(),
});

export const orderStatusHistory = pgTable('order_status_history', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  restaurantId: integer('restaurant_id')
    .references(() => restaurants.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull(),
  changedBy: text('changed_by').notNull().default('system'), // 'customer' | 'admin' | 'system'
  note: text('note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reservations = pgTable('reservations', {
  id: serial('id').primaryKey(),
  restaurantId: integer('restaurant_id').references(() => restaurants.id, {
    onDelete: 'cascade',
  }),
  reservationCode: text('reservation_code').notNull().unique(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email'),
  reservationDate: text('reservation_date').notNull(), // YYYY-MM-DD
  reservationTime: text('reservation_time').notNull(), // HH:MM
  guests: integer('guests').notNull(),
  specialRequests: text('special_requests'),
  status: text('status').notNull().default('pending'), // 'pending' | 'accepted' | 'rejected' | 'completed'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  provider: text('provider').notNull(), // 'razorpay' | 'cod'
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  razorpaySignature: text('razorpay_signature'),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull().default('INR'),
  status: text('status').notNull().default('pending'), // 'pending' | 'verified' | 'failed'
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mediaAssets = pgTable('media_assets', {
  id: serial('id').primaryKey(),
  restaurantId: integer('restaurant_id').references(() => restaurants.id, {
    onDelete: 'cascade',
  }),
  filename: text('filename').notNull(),
  mimeType: text('mime_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const websiteSettings = pgTable('website_settings', {
  id: serial('id').primaryKey(),
  restaurantId: integer('restaurant_id')
    .references(() => restaurants.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  activeTemplate: text('active_template').notNull().default('dark-premium'),
  draftConfigJson: jsonb('draft_config_json').notNull(),
  publishedConfigJson: jsonb('published_config_json').notNull(),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const websiteDrafts = pgTable('website_drafts', {
  id: serial('id').primaryKey(),
  restaurantId: integer('restaurant_id')
    .references(() => restaurants.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  templateId: text('template_id').notNull(),
  configJson: jsonb('config_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const savedOrderHistory = pgTable('saved_order_history', {
  id: serial('id').primaryKey(),
  restaurantId: integer('restaurant_id')
    .references(() => restaurants.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
  orderCode: text('order_code').notNull(),
  qrCodeRef: text('qr_code_ref'),
  tableNumber: text('table_number'),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone'),
  orderType: text('order_type').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentStatus: text('payment_status').notNull(),
  status: text('status').notNull(),
  totalAmount: integer('total_amount').notNull(),
  itemsSummaryJson: jsonb('items_summary_json').notNull(),
  timelineJson: jsonb('timeline_json').notNull(),
  isPriceOnly: boolean('is_price_only').notNull().default(false),
  note: text('note'),
  orderCreatedAt: timestamp('order_created_at').notNull(),
  savedAt: timestamp('saved_at').defaultNow().notNull(),
});

export const restaurantsRelations = relations(restaurants, ({ many }) => ({
  qrCodes: many(qrCodes),
  categories: many(categories),
  menuItems: many(menuItems),
  orders: many(orders),
}));

export const qrCodesRelations = relations(qrCodes, ({ one, many }) => ({
  restaurant: one(restaurants, {
    fields: [qrCodes.restaurantId],
    references: [restaurants.id],
  }),
  orders: many(orders),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  restaurant: one(restaurants, {
    fields: [categories.restaurantId],
    references: [restaurants.id],
  }),
  items: many(menuItems),
}));

export const menuItemsRelations = relations(menuItems, ({ one }) => ({
  restaurant: one(restaurants, {
    fields: [menuItems.restaurantId],
    references: [restaurants.id],
  }),
  category: one(categories, {
    fields: [menuItems.categoryId],
    references: [categories.id],
  }),
}));

export const customersRelations = relations(customers, ({ one, many }) => ({
  restaurant: one(restaurants, {
    fields: [customers.restaurantId],
    references: [restaurants.id],
  }),
  orders: many(orders),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  restaurant: one(restaurants, {
    fields: [orders.restaurantId],
    references: [restaurants.id],
  }),
  qrCode: one(qrCodes, {
    fields: [orders.qrCodeId],
    references: [qrCodes.id],
  }),
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  items: many(orderItems),
  payments: many(payments),
  statusHistory: many(orderStatusHistory),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  menuItem: one(menuItems, {
    fields: [orderItems.menuItemId],
    references: [menuItems.id],
  }),
}));

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(orders, {
    fields: [orderStatusHistory.orderId],
    references: [orders.id],
  }),
  restaurant: one(restaurants, {
    fields: [orderStatusHistory.restaurantId],
    references: [restaurants.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));
