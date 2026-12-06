export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  displayOrder: number;
}

export interface MenuItem {
  id: number;
  categoryId: number | null;
  name: string;
  slug: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isVeg: boolean;
  isAvailable: boolean;
  isFeatured: boolean;
  prepTimeMinutes: number;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'delivered'
  | 'rejected';

export interface OrderItemRecord {
  id: number;
  orderId: number;
  menuItemId: number | null;
  itemName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistoryItem {
  id: number;
  orderId: number;
  restaurantId: number;
  status: string;
  changedBy: string;
  note: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: number;
  orderId: number;
  provider: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  amount: number;
  currency: string;
  status: string;
  verifiedAt: string | null;
}

export interface QrCodeStats {
  newOrders: number;
  preparing: number;
  completed: number;
  rejected: number;
  totalOrders: number;
  totalRevenue: number;
}

export interface QrCodeRecord {
  id: number;
  restaurantId: number;
  code: string;
  name: string;
  locationType: string;
  tableNumber: string | null;
  notes: string | null;
  isActive: boolean;
  scanCount: number;
  createdAt: string;
  updatedAt: string;
  stats?: QrCodeStats;
}

export interface QrMenuContext {
  code: string;
  name: string;
  locationType: string;
  tableNumber: string | null;
  restaurantName?: string;
}

export interface QrAnalyticsData {
  summary: {
    totalQrCodes: number;
    activeQrCodes: number;
    totalScans: number;
    totalQrOrders: number;
    totalQrRevenue: number;
    conversionRate: number;
  };
  stations: Array<{
    id: number;
    code: string;
    name: string;
    locationType: string;
    tableNumber: string | null;
    isActive: boolean;
    scanCount: number;
    totalOrders: number;
    newOrders: number;
    preparing: number;
    completed: number;
    totalRevenue: number;
    conversionRate: number;
  }>;
}

export interface OrderRecord {
  id?: number;
  restaurantId?: number | null;
  qrCodeId?: number | null;
  qrCodeRef?: string | null;
  tableNumber?: string | null;
  orderCode: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  deliveryAddress: string | null;
  orderType: 'delivery' | 'pickup' | 'dine_in';
  paymentMethod: 'cod' | 'online';
  paymentStatus: 'pending' | 'paid' | 'failed';
  status: OrderStatus;
  subtotal: number;
  taxAmount: number;
  deliveryFee: number;
  totalAmount: number;
  notes?: string | null;
  acceptedAt?: string | null;
  expiresAt?: string | null;
  isArchived?: boolean;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
  payment?: PaymentRecord | null;
  statusHistory?: OrderStatusHistoryItem[];
}

export interface SavedOrderHistoryRecord {
  id: number;
  restaurantId: number;
  orderId: number | null;
  orderCode: string;
  qrCodeRef: string | null;
  tableNumber: string | null;
  customerName: string;
  customerPhone: string | null;
  orderType: string;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  totalAmount: number;
  itemsSummaryJson: Array<{
    itemName: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  timelineJson: Array<{
    status: string;
    changedBy: string;
    note: string | null;
    createdAt: string;
  }>;
  isPriceOnly: boolean;
  note: string | null;
  orderCreatedAt: string;
  savedAt: string;
}

export interface ReservationRecord {
  id: number;
  reservationCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  reservationDate: string;
  reservationTime: string;
  guests: number;
  specialRequests: string | null;
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  createdAt: string;
}

export interface CustomerRecord {
  id: number;
  name: string;
  phone: string;
  email: string;
  defaultAddress: string | null;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
  orders: OrderRecord[];
}

export interface AdminOverviewData {
  kpis: {
    totalOrders: number;
    todayOrders: number;
    totalRevenue: number;
    pendingOrders: number;
    completedOrders: number;
    totalQrCodes: number;
    activeQrCodes: number;
    totalQrScans: number;
    dailyRevenueToday: number;
    weeklyRevenueTotal: number;
    monthlyRevenueTotal: number;
  };
  popularDishes: Array<{
    menuItemId: number | null;
    itemName: string;
    totalQuantity: number;
    totalRevenue: number;
  }>;
  analytics: {
    daily: Array<{ label: string; revenue: number; orders: number }>;
    weekly: Array<{ label: string; revenue: number; orders: number }>;
    monthly: Array<{ label: string; revenue: number; orders: number }>;
  };
}

export type TemplateId =
  | 'luxury-classic'
  | 'modern-minimal'
  | 'dark-premium'
  | 'nature-organic'
  | 'modern-creative';

export type FontPairingId =
  | 'editorial-serif'
  | 'minimal-sans'
  | 'noir-luxury'
  | 'botanical-serif'
  | 'creative-display';

export interface WebsiteOfferItem {
  id: string;
  title: string;
  badge: string;
  description: string;
  code: string;
  ctaText: string;
  ctaLink: string;
}

export interface WebsiteTestimonialItem {
  id: string;
  quote: string;
  author: string;
  role: string;
  rating: number;
}

export interface WebsiteGalleryItem {
  id: string;
  url: string;
  caption: string;
  category: string;
}

export interface WebsiteCustomSection {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  imageUrl: string;
  buttonText: string;
  buttonLink: string;
  layout: 'split' | 'centered' | 'banner';
}

export interface SectionStyleOverride {
  backgroundColor?: string;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  paddingY?: 'compact' | 'normal' | 'spacious';
  imageSize?: 'sm' | 'md' | 'lg';
}

export interface WebsiteConfig {
  templateId: TemplateId;
  branding: {
    brandName: string;
    tagline: string;
    description: string;
    logoUrl: string | null;
    footerLogoUrl: string | null;
    faviconUrl: string | null;
    headerLogoSize: 'sm' | 'md' | 'lg';
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    buttonColor: string;
    buttonTextColor: string;
    fontPairing: FontPairingId;
  };
  content: {
    home: {
      heroEyebrow: string;
      heroTitle: string;
      heroSubtitle: string;
      heroBgImage: string;
      heroButtonText: string;
      heroButtonLink: string;
      heroSecondaryButtonText: string;
      heroSecondaryButtonLink: string;
      featuredEyebrow: string;
      featuredTitle: string;
      featuredIds: number[];
      aboutEyebrow: string;
      aboutTitle: string;
      aboutDescription: string;
      aboutSecondaryDescription: string;
      aboutImage: string;
      aboutStats: Array<{ value: string; label: string }>;
      experienceEyebrow: string;
      experienceTitle: string;
      experiencePillars: Array<{ number: string; title: string; description: string }>;
      specialOffersEyebrow: string;
      specialOffersTitle: string;
      specialOffers: WebsiteOfferItem[];
      testimonialsEyebrow: string;
      testimonialsTitle: string;
      testimonials: WebsiteTestimonialItem[];
    };
    menuPage: {
      eyebrow: string;
      title: string;
      subtitle: string;
    };
    aboutPage: {
      eyebrow: string;
      heading: string;
      description: string;
      story: string;
      image1: string;
      image2: string;
      missionTitle: string;
      missionText: string;
      visionTitle: string;
      visionText: string;
    };
    gallery: {
      eyebrow: string;
      title: string;
      subtitle: string;
      images: WebsiteGalleryItem[];
    };
    contact: {
      eyebrow: string;
      title: string;
      subtitle: string;
      phone: string;
      email: string;
      address: string;
      whatsapp: string;
      mapsUrl: string;
      openingHours: Array<{ label: string; hours: string }>;
      socialLinks: {
        instagram: string;
        facebook: string;
        twitter: string;
        youtube: string;
      };
    };
    footer: {
      description: string;
      copyrightText: string;
      showContact: boolean;
      showSocials: boolean;
    };
  };
  layout: {
    sectionOrder: string[];
    sectionVisibility: Record<string, boolean>;
    sectionStyles: Record<string, SectionStyleOverride>;
    customSections: WebsiteCustomSection[];
    fontSizeScale: 'compact' | 'standard' | 'large';
    textAlignment: 'left' | 'center';
    imageSize: 'compact' | 'standard' | 'large';
    buttonStyle: 'sharp' | 'rounded' | 'pill';
    sectionSpacing: 'compact' | 'normal' | 'spacious';
    borderRadius: 'none' | 'subtle' | 'rounded' | 'soft';
    cardLayout: 'grid-3' | 'grid-4' | 'editorial' | 'minimal-list';
  };
}

export interface WebsiteDraftRecord {
  id: number;
  restaurantId: number;
  name: string;
  templateId: TemplateId;
  configJson: WebsiteConfig;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAssetRecord {
  id: number;
  filename: string;
  mimeType: string;
  url: string;
  createdAt: string;
}

export interface WebsiteSettingsPayload {
  activeTemplate: TemplateId;
  draftConfig: WebsiteConfig;
  publishedConfig: WebsiteConfig;
  publishedAt: string | null;
  updatedAt: string;
  drafts: WebsiteDraftRecord[];
  media: MediaAssetRecord[];
}

