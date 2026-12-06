import type { FontPairingId, TemplateId, WebsiteConfig } from '../types.ts';

export interface TemplatePreset {
  id: TemplateId;
  name: string;
  subtitle: string;
  description: string;
  swatches: [string, string, string, string];
  branding: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    buttonColor: string;
    buttonTextColor: string;
    fontPairing: FontPairingId;
  };
  layout: {
    buttonStyle: WebsiteConfig['layout']['buttonStyle'];
    borderRadius: WebsiteConfig['layout']['borderRadius'];
    cardLayout: WebsiteConfig['layout']['cardLayout'];
    sectionSpacing: WebsiteConfig['layout']['sectionSpacing'];
    textAlignment: WebsiteConfig['layout']['textAlignment'];
  };
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'luxury-classic',
    name: 'Design 1 — Luxury Classic',
    subtitle: 'Cream, espresso & antique gold editorial elegance',
    description:
      'Timeless fine-dining silhouette with warm parchment canvas, deep espresso contrast panels, classic serif typography, and framed photography.',
    swatches: ['#F7F3EB', '#1A1412', '#3D2B22', '#B8860B'],
    branding: {
      primaryColor: '#B8860B',
      secondaryColor: '#3D2B22',
      backgroundColor: '#F7F3EB',
      textColor: '#1A1412',
      buttonColor: '#1A1412',
      buttonTextColor: '#F7F3EB',
      fontPairing: 'editorial-serif',
    },
    layout: {
      buttonStyle: 'sharp',
      borderRadius: 'subtle',
      cardLayout: 'grid-3',
      sectionSpacing: 'spacious',
      textAlignment: 'center',
    },
  },
  {
    id: 'modern-minimal',
    name: 'Design 2 — Modern Minimal',
    subtitle: 'Crisp white canvas, spacious rhythm & clean ink',
    description:
      'Architectural minimalism with generous negative space, crisp neo-grotesque typography, asymmetric split framing, and uncluttered culinary cards.',
    swatches: ['#FFFFFF', '#F8FAFC', '#0F172A', '#334155'],
    branding: {
      primaryColor: '#0F172A',
      secondaryColor: '#64748B',
      backgroundColor: '#FFFFFF',
      textColor: '#0F172A',
      buttonColor: '#0F172A',
      buttonTextColor: '#FFFFFF',
      fontPairing: 'minimal-sans',
    },
    layout: {
      buttonStyle: 'rounded',
      borderRadius: 'rounded',
      cardLayout: 'grid-4',
      sectionSpacing: 'spacious',
      textAlignment: 'left',
    },
  },
  {
    id: 'dark-premium',
    name: 'Design 3 — Dark Premium',
    subtitle: 'Nocturnal charcoal, champagne gold & atmospheric lighting',
    description:
      'Our signature evening fine-dining sanctuary built on obsidian dark surfaces, luminous champagne gold accents, and dramatic food photography.',
    swatches: ['#0B0B0D', '#141418', '#D4AF37', '#F5F2EB'],
    branding: {
      primaryColor: '#D4AF37',
      secondaryColor: '#E5C57B',
      backgroundColor: '#0B0B0D',
      textColor: '#F5F2EB',
      buttonColor: '#D4AF37',
      buttonTextColor: '#0B0B0D',
      fontPairing: 'noir-luxury',
    },
    layout: {
      buttonStyle: 'sharp',
      borderRadius: 'none',
      cardLayout: 'grid-4',
      sectionSpacing: 'normal',
      textAlignment: 'left',
    },
  },
  {
    id: 'nature-organic',
    name: 'Design 4 — Nature & Organic',
    subtitle: 'Botanical forest green, warm oat beige & soft curves',
    description:
      'Farm-to-hearth warmth uniting mineral oat tones, deep forest sage accents, expressive Fraunces serif type, and organic soft-rounded framing.',
    swatches: ['#F4EFE6', '#2D4F3E', '#4A7C59', '#1E2B22'],
    branding: {
      primaryColor: '#2D4F3E',
      secondaryColor: '#4A7C59',
      backgroundColor: '#F4EFE6',
      textColor: '#1E2B22',
      buttonColor: '#2D4F3E',
      buttonTextColor: '#FAF8F4',
      fontPairing: 'botanical-serif',
    },
    layout: {
      buttonStyle: 'pill',
      borderRadius: 'soft',
      cardLayout: 'editorial',
      sectionSpacing: 'normal',
      textAlignment: 'left',
    },
  },
  {
    id: 'modern-creative',
    name: 'Design 5 — Modern Creative',
    subtitle: 'Expressive display typography, terracotta energy & bento mosaic',
    description:
      'Contemporary gallery-led dining presence with bold Bricolage display headlines, warm sand canvas, terracotta coral CTAs, and dynamic bento grids.',
    swatches: ['#FAF7F2', '#191624', '#E05A47', '#F4A261'],
    branding: {
      primaryColor: '#E05A47',
      secondaryColor: '#F4A261',
      backgroundColor: '#FAF7F2',
      textColor: '#191624',
      buttonColor: '#E05A47',
      buttonTextColor: '#FFFFFF',
      fontPairing: 'creative-display',
    },
    layout: {
      buttonStyle: 'rounded',
      borderRadius: 'soft',
      cardLayout: 'editorial',
      sectionSpacing: 'normal',
      textAlignment: 'left',
    },
  },
];

export const DEFAULT_SECTION_ORDER: string[] = [
  'hero',
  'about',
  'featured',
  'offers',
  'experience',
  'gallery',
  'testimonials',
  'contact',
];

export const SECTION_LABELS: Record<string, string> = {
  hero: 'Hero Showcase',
  about: 'About & Story',
  featured: 'Featured Dishes',
  offers: 'Special Offers',
  experience: 'Dining Experience',
  gallery: 'Culinary Gallery',
  testimonials: 'Guest Testimonials',
  contact: 'Contact & Hours',
};

export function createDefaultWebsiteConfig(templateId: TemplateId = 'dark-premium'): WebsiteConfig {
  const preset =
    TEMPLATE_PRESETS.find((t) => t.id === templateId) ??
    TEMPLATE_PRESETS.find((t) => t.id === 'dark-premium')!;

  return {
    templateId: preset.id,
    branding: {
      brandName: 'CELESTIAL CUISINE',
      tagline: 'Bandra West · Hearth Dining & Artisan Café',
      description:
        'A sanctuary of wood-fired hearth gastronomy, artisanal café craftsmanship, and unhurried evening hospitality.',
      logoUrl: null,
      footerLogoUrl: null,
      faviconUrl: null,
      headerLogoSize: 'md',
      primaryColor: preset.branding.primaryColor,
      secondaryColor: preset.branding.secondaryColor,
      backgroundColor: preset.branding.backgroundColor,
      textColor: preset.branding.textColor,
      buttonColor: preset.branding.buttonColor,
      buttonTextColor: preset.branding.buttonTextColor,
      fontPairing: preset.branding.fontPairing,
    },
    content: {
      home: {
        heroEyebrow: 'Bandra West · Hearth Dining & Artisan Café',
        heroTitle: 'AN ELEVATED CULINARY JOURNEY',
        heroSubtitle:
          'Where Japanese A5 Wagyu, 72-hour wood-fired sourdough, and single-origin botanical infusions meet the quiet warmth of candlelit hospitality.',
        heroBgImage: '/src/assets/images/hero_celestial_dining_1796042338650.jpg',
        heroButtonText: 'View Menu',
        heroButtonLink: '/menu',
        heroSecondaryButtonText: 'Book a Table',
        heroSecondaryButtonLink: '/reservations',
        featuredEyebrow: "Chef's Signature Selection",
        featuredTitle: 'Featured Tonight',
        featuredIds: [],
        aboutEyebrow: 'Our Philosophy',
        aboutTitle: 'Crafted Over Ember, Served Without Hurry',
        aboutDescription:
          'Born as an intimate 36-seat atelier, CELESTIAL CUISINE bridges morning specialty coffee culture with nocturnal European-Japanese hearth gastronomy. Every sourdough base ferments for seventy-two hours; every reduction is simmered from scratch each afternoon.',
        aboutSecondaryDescription:
          'Whether you join us beneath the brass sconces of our dining salon or order directly from our kitchen to your residence, each course arrives with uncompromising provenance and restraint.',
        aboutImage: '/src/assets/images/story_chef_atelier_1796042339091.jpg',
        aboutStats: [
          { value: '72 hrs', label: 'Wild Sourdough Ferment' },
          { value: '36 Seats', label: 'Intimate Evening Salon' },
          { value: '6 Courses', label: 'Curated Menu Chapters' },
        ],
        experienceEyebrow: 'The Dining Experience',
        experienceTitle: 'Three Rhythms of Hospitality',
        experiencePillars: [
          {
            number: '01',
            title: 'Daylight Café Salon',
            description:
              'Single-origin Ethiopian pour-overs, Malabar cardamom espresso tonics, and laminated French viennoiserie served in soft morning light.',
          },
          {
            number: '02',
            title: 'Candlelit Hearth Dining',
            description:
              'Charcoal-seared Miyazaki cuts, wild morel risottos, and tableside Valrhona pours curated for unhurried evening celebrations.',
          },
          {
            number: '03',
            title: 'Private Residence Dispatch',
            description:
              'Temperature-sealed gourmet packaging and real-time kitchen milestone tracking from our pass straight to your dining table.',
          },
        ],
        specialOffersEyebrow: 'Seasonal Invitations',
        specialOffersTitle: 'Curated Tasting Offers',
        specialOffers: [
          {
            id: 'offer-tasting',
            title: "Chef's 5-Course Hearth Flight",
            badge: 'Evening Pairing',
            description:
              'Reserve our signature evening tasting flight with complimentary smoked saffron welcome elixir for tables of two or more.',
            code: 'HEARTH5',
            ctaText: 'Reserve Tasting',
            ctaLink: '/reservations',
          },
          {
            id: 'offer-delivery',
            title: 'Complimentary Residence Dispatch',
            badge: 'Direct Orders',
            description:
              'Enjoy complimentary white-glove thermal delivery on all online orders above ₹2,500 across Bandra, Khar, and Worli.',
            code: 'AUTO APPLIED',
            ctaText: 'Order Online',
            ctaLink: '/menu',
          },
        ],
        testimonialsEyebrow: 'Guest Impressions',
        testimonialsTitle: 'Voices From Our Dining Room',
        testimonials: [
          {
            id: 'rev-1',
            quote:
              "We booked the chef's hearth table for our anniversary—within minutes of arriving, the A5 Wagyu with champagne beurre blanc and smoked saffron elixir turned an ordinary Friday into the finest dinner we have had in Mumbai.",
            author: 'Rhea Kapoor',
            role: 'Architectural Director, Studio Aurelia',
            rating: 5,
          },
          {
            id: 'rev-2',
            quote:
              'Their 72-hour fermented burrata truffle pizza and Valrhona 24k gold sphere arrive piping hot even via delivery, with presentation worthy of a Michelin dining room.',
            author: 'Vikramaditya Nair',
            role: 'Managing Partner, Malabar Capital',
            rating: 5,
          },
          {
            id: 'rev-3',
            quote:
              'By day, the calmest single-origin cardamom espresso salon in Bandra; by night, an unforgettable candlelit sanctuary with attentive pacing and zero rush.',
            author: 'Dr. Meera Deshmukh',
            role: 'Curator, South Asian Arts Trust',
            rating: 5,
          },
        ],
      },
      menuPage: {
        eyebrow: 'Curated Culinary Collection',
        title: 'Seasonal Tasting & Café Menu',
        subtitle:
          'Prepared to order in our Bandra hearth kitchen. Available for white-glove delivery, salon pickup, or live QR table service.',
      },
      aboutPage: {
        eyebrow: 'The Culinary Atelier',
        heading: 'Where Slow Craft Meets Nocturnal Fire',
        description:
          'Founded in Bandra West, CELESTIAL CUISINE was conceived as two harmonious worlds under one roof: a sunlit specialty café salon by day and an intimate hearth dining room by night.',
        story:
          'Our kitchen works directly with single-estate coffee growers in Chikmagalur, organic micro-farms in Sahyadri, and heritage grain millers. Every starter, wood-fired sourdough crust, and Valrhona sphere is finished to order at our open pass so guests experience unhurried flavour without theatrics.',
        image1: '/src/assets/images/story_chef_atelier_1796042339091.jpg',
        image2: '/src/assets/images/hero_celestial_dining_1796042338650.jpg',
        missionTitle: 'Our Mission',
        missionText:
          'To honour ingredient provenance through disciplined hearth technique, warm unhurried service, and seamless dining both in our salon and at home.',
        visionTitle: 'Our Vision',
        visionText:
          'To remain a benchmark coastal atelier where morning café culture and elevated nocturnal dining converse effortlessly across seasons.',
      },
      gallery: {
        eyebrow: 'Atelier Visuals',
        title: 'From the Hearth & Pâtisserie Pass',
        subtitle:
          'Glimpses of our seasonal plates, candlelit salon tables, and artisanal espresso bar.',
        images: [
          {
            id: 'gal-1',
            url: '/src/assets/images/hero_celestial_dining_1796042338650.jpg',
            caption: 'Candlelit Evening Salon at Bandra Promenade',
            category: 'Dining Room',
          },
          {
            id: 'gal-2',
            url: '/src/assets/images/dish_truffle_wagyu_1796042337686.jpg',
            caption: 'A5 Miyazaki Wagyu Tenderloin & Champagne Jus',
            category: 'Main Course',
          },
          {
            id: 'gal-3',
            url: '/src/assets/images/dish_artisan_pizza_1796042339676.jpg',
            caption: '72-Hour Fermented Truffle & Burrata Sourdough',
            category: 'Wood-Fired',
          },
          {
            id: 'gal-4',
            url: '/src/assets/images/dish_gold_dessert_1796042340095.jpg',
            caption: 'Valrhona 24k Gold Chocolate Sphere',
            category: 'Pâtisserie',
          },
          {
            id: 'gal-5',
            url: '/src/assets/images/dish_craft_cocktail_1796042341414.jpg',
            caption: 'Smoked Saffron & Blood Orange Botanical Elixir',
            category: 'Beverages',
          },
          {
            id: 'gal-6',
            url: '/src/assets/images/story_chef_atelier_1796042339091.jpg',
            caption: 'Chef Plating at the Evening Pass',
            category: 'Atelier',
          },
        ],
      },
      contact: {
        eyebrow: 'Visit & Concierge',
        title: 'Reservations, Private Dining & Inquiries',
        subtitle:
          'Connect with our Bandra West host desk for private tastings, dietary requests, or same-day concierge delivery.',
        phone: '+91 22 4890 7721',
        email: 'concierge@celestialcuisine.in',
        address: '42 Aurelia Promenade, Bandra West, Mumbai 400050',
        whatsapp: '+919820144510',
        mapsUrl: 'https://maps.google.com/?q=Bandra+West+Mumbai+400050',
        openingHours: [
          { label: 'Artisan Café Salon', hours: 'Daily · 09:00 AM – 04:00 PM' },
          { label: 'Evening Tasting & Hearth', hours: 'Tue – Sun · 06:00 PM – 11:45 PM' },
        ],
        socialLinks: {
          instagram: 'https://instagram.com',
          facebook: 'https://facebook.com',
          twitter: 'https://x.com',
          youtube: 'https://youtube.com',
        },
      },
      footer: {
        description:
          'A sanctuary of wood-fired hearth gastronomy, artisanal café craftsmanship, and unhurried evening hospitality.',
        copyrightText: '© 2026 CELESTIAL CUISINE. All culinary rights reserved.',
        showContact: true,
        showSocials: true,
      },
    },
    layout: {
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      sectionVisibility: {
        hero: true,
        about: true,
        featured: true,
        offers: true,
        experience: true,
        gallery: true,
        testimonials: true,
        contact: true,
      },
      sectionStyles: {},
      customSections: [],
      fontSizeScale: 'standard',
      textAlignment: preset.layout.textAlignment,
      imageSize: 'standard',
      buttonStyle: preset.layout.buttonStyle,
      sectionSpacing: preset.layout.sectionSpacing,
      borderRadius: preset.layout.borderRadius,
      cardLayout: preset.layout.cardLayout,
    },
  };
}

export function applyTemplatePresetToConfig(
  current: WebsiteConfig,
  templateId: TemplateId
): WebsiteConfig {
  const preset =
    TEMPLATE_PRESETS.find((t) => t.id === templateId) ?? TEMPLATE_PRESETS[2];
  return {
    ...current,
    templateId: preset.id,
    branding: {
      ...current.branding,
      ...preset.branding,
    },
    layout: {
      ...current.layout,
      buttonStyle: preset.layout.buttonStyle,
      borderRadius: preset.layout.borderRadius,
      cardLayout: preset.layout.cardLayout,
      sectionSpacing: preset.layout.sectionSpacing,
      textAlignment: preset.layout.textAlignment,
    },
  };
}

export function normalizeWebsiteConfig(raw: unknown): WebsiteConfig {
  const base = createDefaultWebsiteConfig('dark-premium');
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, any>;

  const validTemplates = new Set<TemplateId>([
    'luxury-classic',
    'modern-minimal',
    'dark-premium',
    'nature-organic',
    'modern-creative',
  ]);
  const templateId: TemplateId = validTemplates.has(obj.templateId)
    ? obj.templateId
    : 'dark-premium';
  const templateBase = createDefaultWebsiteConfig(templateId);

  const branding = {
    ...templateBase.branding,
    ...(obj.branding && typeof obj.branding === 'object' ? obj.branding : {}),
  };

  const rawContent = obj.content && typeof obj.content === 'object' ? obj.content : {};
  const content = {
    home: {
      ...templateBase.content.home,
      ...(rawContent.home && typeof rawContent.home === 'object' ? rawContent.home : {}),
    },
    menuPage: {
      ...templateBase.content.menuPage,
      ...(rawContent.menuPage && typeof rawContent.menuPage === 'object' ? rawContent.menuPage : {}),
    },
    aboutPage: {
      ...templateBase.content.aboutPage,
      ...(rawContent.aboutPage && typeof rawContent.aboutPage === 'object' ? rawContent.aboutPage : {}),
    },
    gallery: {
      ...templateBase.content.gallery,
      ...(rawContent.gallery && typeof rawContent.gallery === 'object' ? rawContent.gallery : {}),
    },
    contact: {
      ...templateBase.content.contact,
      ...(rawContent.contact && typeof rawContent.contact === 'object' ? rawContent.contact : {}),
      socialLinks: {
        ...templateBase.content.contact.socialLinks,
        ...(rawContent.contact?.socialLinks && typeof rawContent.contact.socialLinks === 'object'
          ? rawContent.contact.socialLinks
          : {}),
      },
    },
    footer: {
      ...templateBase.content.footer,
      ...(rawContent.footer && typeof rawContent.footer === 'object' ? rawContent.footer : {}),
    },
  };

  const rawLayout = obj.layout && typeof obj.layout === 'object' ? obj.layout : {};
  const customSections = Array.isArray(rawLayout.customSections)
    ? rawLayout.customSections
    : [];
  const customIds = customSections.map((s: any) => s?.id).filter(Boolean);
  const incomingOrder = Array.isArray(rawLayout.sectionOrder)
    ? rawLayout.sectionOrder.filter((id: any) => typeof id === 'string')
    : [...DEFAULT_SECTION_ORDER];

  // Ensure all built-in + custom IDs exist in order
  const seen = new Set(incomingOrder);
  const mergedOrder = [...incomingOrder];
  for (const builtinId of DEFAULT_SECTION_ORDER) {
    if (!seen.has(builtinId)) {
      mergedOrder.push(builtinId);
      seen.add(builtinId);
    }
  }
  for (const cid of customIds) {
    if (!seen.has(cid)) {
      mergedOrder.push(cid);
      seen.add(cid);
    }
  }

  return {
    templateId,
    branding,
    content,
    layout: {
      ...templateBase.layout,
      ...rawLayout,
      sectionOrder: mergedOrder,
      sectionVisibility: {
        ...templateBase.layout.sectionVisibility,
        ...(rawLayout.sectionVisibility && typeof rawLayout.sectionVisibility === 'object'
          ? rawLayout.sectionVisibility
          : {}),
      },
      sectionStyles:
        rawLayout.sectionStyles && typeof rawLayout.sectionStyles === 'object'
          ? rawLayout.sectionStyles
          : {},
      customSections,
    },
  };
}
