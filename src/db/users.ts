import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';
import { ensureSeeded } from './seed.ts';

function isConfiguredAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (configured.includes(normalized)) {
    return true;
  }
  if (normalized === 'ankitmajha777@gmail.com') {
    return true;
  }
  return false;
}

export async function getOrCreateUser(uid: string, email: string, name?: string | null) {
  try {
    const defaultRestaurantId = await ensureSeeded();
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    let targetRole = isConfiguredAdminEmail(email) ? 'admin' : 'customer';

    if (existing.length > 0) {
      const current = existing[0];
      const nextRole = current.role === 'admin' || targetRole === 'admin' ? 'admin' : 'customer';
      const nextRestaurantId = current.restaurantId ?? defaultRestaurantId;
      const updated = await db
        .update(users)
        .set({
          email,
          name: name ?? current.name,
          role: nextRole,
          restaurantId: nextRestaurantId,
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    if (targetRole !== 'admin') {
      const adminCountResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.role, 'admin'));
      if ((adminCountResult[0]?.count ?? 0) === 0) {
        targetRole = 'admin';
      }
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        name: name ?? null,
        role: targetRole,
        restaurantId: defaultRestaurantId,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          name: name ?? null,
          restaurantId: defaultRestaurantId,
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to verify user account. Please try again.', { cause: error });
  }
}
