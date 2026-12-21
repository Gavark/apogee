import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from '$lib/server/db/schema';
import type { HouseholdCtx } from '$lib/server/context';
import { suggestForMenu } from '$lib/server/pairings';
import type { AiProvider } from '$lib/server/ai/types';

type DB = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

export const MAX_MENU_LEN = 500;

export async function handlePairing(
  db: DB,
  ctx: HouseholdCtx,
  provider: AiProvider | null,
  body: unknown,
  env: { timeZone: string; locale: 'fr' | 'en'; currentYear: number; dailyLimit: number }
): Promise<{ status: number; body: unknown }> {
  const raw = typeof body === 'object' && body !== null ? (body as { menu?: unknown }).menu : undefined;
  const menu = typeof raw === 'string' ? raw.trim() : '';
  if (!menu || menu.length > MAX_MENU_LEN) return { status: 400, body: { error: 'invalid_request' } };
  return { status: 200, body: await suggestForMenu(db, ctx, provider, { menu, ...env }) };
}
