import { count, eq, isNull } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  customers,
  mediaAssets,
  menuItems,
  orders,
  qrCodes,
  reservations,
  restaurants,
  users,
} from './schema.ts';

let seedPromise: Promise<number> | null = null;

const SEED_CATEGORIES = [
  {
    name: 'Starters',
    slug: 'starters',
    description: 'Delicate opening courses crafted with seasonal produce and maritime delicacies.',
    displayOrder: 1,
  },
  {
    name: 'Main Course',
    slug: 'main-course',
    description: 'Signature hearth-seared cuts, line-caught seafood, and slow-simmered risottos.',
    displayOrder: 2,
  },
  {
    name: 'Pizza',
    slug: 'pizza',
    description: '72-hour naturally fermented sourdough pies blistered in our volcanic stone oven.',
    displayOrder: 3,
  },
  {
    name: 'Burgers',
    slug: 'burgers',
    description: 'Dry-aged reserve patties and wild mushroom steaks on toasted artisanal brioche.',
    displayOrder: 4,
  },
  {
    name: 'Desserts',
    slug: 'desserts',
    description: 'Architectural pâtisserie with single-origin Valrhona cacao and Madagascar vanilla.',
    displayOrder: 5,
  },
  {
    name: 'Beverages',
    slug: 'beverages',
    description: 'Smoked botanical elixirs, hand-carved ice infusions, and single-origin pour overs.',
    displayOrder: 6,
  },
];

const SEED_QR_CODES = [
  {
    code: 'TABLE01',
    name: 'Table 01 — Window Alcove',
    locationType: 'table',
    tableNumber: '01',
    notes: 'Candlelit 2-top by the promenade glass',
    isActive: true,
  },
  {
    code: 'TABLE02',
    name: 'Table 02 — Hearth Booth',
    locationType: 'table',
    tableNumber: '02',
    notes: 'Velvet banquette facing the open hearth',
    isActive: true,
  },
  {
    code: 'TABLE03',
    name: 'Table 03 — Chef Salon',
    locationType: 'table',
    tableNumber: '03',
    notes: 'Private 4-seat tasting table',
    isActive: true,
  },
  {
    code: 'TAKEAWAY01',
    name: 'Takeaway Dispatch Lounge',
    locationType: 'takeaway',
    tableNumber: 'Takeaway',
    notes: 'Dedicated QR for self-pickup guests',
    isActive: true,
  },
  {
    code: 'COUNTER01',
    name: 'Espresso Bar Counter',
    locationType: 'counter',
    tableNumber: 'Counter A',
    notes: 'Artisanal café & dessert bar seating',
    isActive: true,
  },
];

async function runSeed(): Promise<number> {
  try {
    // 1. Ensure default restaurant exists
    let existingRestaurants = await db
      .select()
      .from(restaurants)
      .where(eq(restaurants.slug, 'celestial-cuisine'))
      .limit(1);

    if (existingRestaurants.length === 0) {
      existingRestaurants = await db
        .insert(restaurants)
        .values({
          name: 'CELESTIAL CUISINE',
          slug: 'celestial-cuisine',
          address: '42 Aurelia Promenade, Bandra West, Mumbai 400050',
          phone: '+91 22 4890 7721',
        })
        .onConflictDoNothing()
        .returning();

      if (existingRestaurants.length === 0) {
        existingRestaurants = await db
          .select()
          .from(restaurants)
          .where(eq(restaurants.slug, 'celestial-cuisine'))
          .limit(1);
      }
    }

    const restaurantId = existingRestaurants[0].id;

    // 2. Backfill restaurant_id for any pre-existing records from before multi-tenancy
    await Promise.all([
      db.update(categories).set({ restaurantId }).where(isNull(categories.restaurantId)),
      db.update(menuItems).set({ restaurantId }).where(isNull(menuItems.restaurantId)),
      db.update(customers).set({ restaurantId }).where(isNull(customers.restaurantId)),
      db.update(orders).set({ restaurantId }).where(isNull(orders.restaurantId)),
      db.update(reservations).set({ restaurantId }).where(isNull(reservations.restaurantId)),
      db.update(mediaAssets).set({ restaurantId }).where(isNull(mediaAssets.restaurantId)),
      db.update(users).set({ restaurantId }).where(isNull(users.restaurantId)),
    ]);

    // 3. Seed Categories if empty
    const existingCatCount = await db
      .select({ total: count() })
      .from(categories)
      .where(eq(categories.restaurantId, restaurantId));

    if ((existingCatCount[0]?.total ?? 0) === 0) {
      await db
        .insert(categories)
        .values(SEED_CATEGORIES.map((c) => ({ ...c, restaurantId })))
        .onConflictDoNothing();
    }

    const allCats = await db
      .select()
      .from(categories)
      .where(eq(categories.restaurantId, restaurantId));

    const catMap = new Map(allCats.map((c) => [c.slug, c.id]));

    // 4. Seed Menu Items if empty
    const itemCount = await db
      .select({ total: count() })
      .from(menuItems)
      .where(eq(menuItems.restaurantId, restaurantId));

    if ((itemCount[0]?.total ?? 0) === 0) {
      const seedItems = [
        {
          restaurantId,
          categoryId: catMap.get('starters') ?? null,
          name: 'Black Truffle Burrata Tartine',
          slug: 'black-truffle-burrata-tartine',
          description:
            'Charred heritage sourdough, creamy Pugliese burrata, aged Modena balsamic pearls, and Périgord truffle oil.',
          price: 980,
          imageUrl: null,
          isVeg: true,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 14,
        },
        {
          restaurantId,
          categoryId: catMap.get('starters') ?? null,
          name: 'Hokkaido Scallop Crudo',
          slug: 'hokkaido-scallop-crudo',
          description:
            'Hand-dived sea scallop ribbons, Meyer lemon emulsion, crispy caperberry, and finger lime caviar.',
          price: 1450,
          imageUrl: null,
          isVeg: false,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 12,
        },
        {
          restaurantId,
          categoryId: catMap.get('starters') ?? null,
          name: 'Wild Chanterelle Velouté',
          slug: 'wild-chanterelle-veloute',
          description:
            'Silky roasted chanterelle and porcini velouté finished with rosemary brioche croutons and truffle cream.',
          price: 780,
          imageUrl: null,
          isVeg: true,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 15,
        },
        {
          restaurantId,
          categoryId: catMap.get('main-course') ?? null,
          name: 'A5 Wagyu Tenderloin & Champagne Jus',
          slug: 'a5-wagyu-tenderloin-champagne-jus',
          description:
            'Charcoal-seared Miyazaki tenderloin crowned with shaved winter black truffle, champagne beurre blanc, and glazed baby carrots.',
          price: 3850,
          imageUrl: '/src/assets/images/dish_truffle_wagyu_1796042337686.jpg',
          isVeg: false,
          isAvailable: true,
          isFeatured: true,
          prepTimeMinutes: 28,
        },
        {
          restaurantId,
          categoryId: catMap.get('main-course') ?? null,
          name: 'Saffron Lobster Thermidor',
          slug: 'saffron-lobster-thermidor',
          description:
            'Butter-poached Atlantic lobster tail, cognac Kashmiri saffron cream, aged Gruyère gratin, and charred asparagus.',
          price: 3200,
          imageUrl: null,
          isVeg: false,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 30,
        },
        {
          restaurantId,
          categoryId: catMap.get('main-course') ?? null,
          name: 'Morel & Black Garlic Risotto',
          slug: 'morel-black-garlic-risotto',
          description:
            'Aged Acquerello Carnaroli rice simmered in porcini consommé with wild morels and 36-month Parmigiano crisp.',
          price: 1650,
          imageUrl: null,
          isVeg: true,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 24,
        },
        {
          restaurantId,
          categoryId: catMap.get('pizza') ?? null,
          name: 'Artisan Truffle & Burrata Pizza',
          slug: 'artisan-truffle-burrata-pizza',
          description:
            '72-hour fermented sourdough crust blistered on volcanic stone with Fior di Latte, fresh burrata, and shaved black truffle.',
          price: 1480,
          imageUrl: '/src/assets/images/dish_artisan_pizza_1796042339676.jpg',
          isVeg: true,
          isAvailable: true,
          isFeatured: true,
          prepTimeMinutes: 18,
        },
        {
          restaurantId,
          categoryId: catMap.get('pizza') ?? null,
          name: 'Prosciutto di Parma & Black Fig',
          slug: 'prosciutto-di-parma-black-fig',
          description:
            'San Marzano tomato passata, 24-month Parma ham, caramelized mission figs, wild arugula, and aged pecorino.',
          price: 1620,
          imageUrl: null,
          isVeg: false,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 18,
        },
        {
          restaurantId,
          categoryId: catMap.get('burgers') ?? null,
          name: 'Dry-Aged Wagyu Brioche Burger',
          slug: 'dry-aged-wagyu-brioche-burger',
          description:
            '45-day dry-aged chuck and brisket patty, aged Comté cheese, shallot marmalade, and black truffle aioli on warm brioche.',
          price: 1550,
          imageUrl: null,
          isVeg: false,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 20,
        },
        {
          restaurantId,
          categoryId: catMap.get('burgers') ?? null,
          name: 'Crispy Maitake & Truffle Burger',
          slug: 'crispy-maitake-truffle-burger',
          description:
            'Tempura-crisped maitake mushroom steak, smoked gouda, shaved fennel slaw, and fermented black garlic glaze.',
          price: 1180,
          imageUrl: null,
          isVeg: true,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 18,
        },
        {
          restaurantId,
          categoryId: catMap.get('desserts') ?? null,
          name: 'Valrhona 24k Gold Chocolate Sphere',
          slug: 'valrhona-24k-gold-chocolate-sphere',
          description:
            'Single-origin 70% Valrhona chocolate dome with roasted Piedmont hazelnut praline, espresso caramel, and 24k edible gold leaf.',
          price: 1150,
          imageUrl: '/src/assets/images/dish_gold_dessert_1796042340095.jpg',
          isVeg: true,
          isAvailable: true,
          isFeatured: true,
          prepTimeMinutes: 15,
        },
        {
          restaurantId,
          categoryId: catMap.get('desserts') ?? null,
          name: 'Madagascar Vanilla Mille-Feuille',
          slug: 'madagascar-vanilla-mille-feuille',
          description:
            'Caramelized inverted puff pastry layered with bourbon vanilla diplomat cream and toasted Bronte pistachio praline.',
          price: 890,
          imageUrl: null,
          isVeg: true,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 14,
        },
        {
          restaurantId,
          categoryId: catMap.get('beverages') ?? null,
          name: 'Smoked Saffron Blood Orange Elixir',
          slug: 'smoked-saffron-blood-orange-elixir',
          description:
            'Botanical cedar distillate infused with Pampore saffron, charred blood orange, and hand-carved crystal ice sphere.',
          price: 750,
          imageUrl: '/src/assets/images/dish_craft_cocktail_1796042341414.jpg',
          isVeg: true,
          isAvailable: true,
          isFeatured: true,
          prepTimeMinutes: 8,
        },
        {
          restaurantId,
          categoryId: catMap.get('beverages') ?? null,
          name: 'Single-Origin Cardamom Espresso Tonic',
          slug: 'single-origin-cardamom-espresso-tonic',
          description:
            'Washed Ethiopian heirloom espresso poured over Malabar green cardamom botanical tonic and raw demerara.',
          price: 540,
          imageUrl: null,
          isVeg: true,
          isAvailable: true,
          isFeatured: false,
          prepTimeMinutes: 6,
        },
      ];

      await db.insert(menuItems).values(seedItems).onConflictDoNothing();
    }

    // 5. Seed initial 5 QR codes if none exist yet
    const qrCount = await db
      .select({ total: count() })
      .from(qrCodes)
      .where(eq(qrCodes.restaurantId, restaurantId));

    if ((qrCount[0]?.total ?? 0) === 0) {
      await db
        .insert(qrCodes)
        .values(SEED_QR_CODES.map((qr) => ({ ...qr, restaurantId })))
        .onConflictDoNothing();
    }

    return restaurantId;
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Failed to initialize restaurant catalog.', { cause: error });
  }
}

export async function ensureSeeded(): Promise<number> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
