import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import * as schema from './db/schema';
import type { HouseholdCtx } from './context';
import { countAiCallsToday } from './ai-quota';
import { homeSections, listCellar, type CellarRow } from './wines';
import type { PairingWine } from './ai/pairing';
import { AiError, type AiErrorCode, type AiProvider } from './ai/types';

type DB = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

/** Bounds the size (and the cost) of one request. */
export const MAX_PAIRING_WINES = 300;

export type PairingCourseView = {
  dish: string;
  /** Best match first. The identity names a wine that has since left the cellar. */
  wines: { wineId: number; producer: string | null; cuvee: string | null; vintage: number | null; reason: string }[];
  note: string | null;
};

export type PairingOutcome =
  | { ok: true; courses: PairingCourseView[]; model: string }
  | { ok: false; error: AiErrorCode | 'limit_reached' | 'empty_cellar' };

/**
 * The wines in stock, as sent to the AI: no location, photo nor user data. Above the cap, wines still
 * too young go first, then the least urgent ones.
 */
export function pairingWines(rows: CellarRow[]): PairingWine[] {
  let kept = rows.filter((r) => r.bottles > 0);
  if (kept.length > MAX_PAIRING_WINES) {
    const byUrgency = homeSections(kept).flatMap((s) => s.rows);
    const young = (r: CellarRow) => r.phase === 'too_young';
    kept = [...byUrgency.filter((r) => !young(r)), ...byUrgency.filter(young)].slice(0, MAX_PAIRING_WINES);
  }
  return kept
    .map(({ wine: w, phase, bottles }) => ({
      id: w.id,
      producer: w.producer,
      cuvee: w.cuvee,
      appellation: w.appellation,
      region: w.region,
      country: w.country,
      color: w.color,
      vintage: w.vintage,
      grapes: w.grapes,
      formatCl: w.formatCl,
      phase,
      bottles,
      notes: w.notes
    }))
    .sort((a, b) => a.id - b.id);
}

export async function suggestForMenu(
  db: DB,
  ctx: HouseholdCtx,
  provider: AiProvider | null,
  input: { menu: string; locale: 'fr' | 'en'; currentYear: number; timeZone: string; dailyLimit: number }
): Promise<PairingOutcome> {
  const record = (row: { courses?: number; model?: string; errorCode?: string }) =>
    void db
      .insert(schema.pairingRequests)
      .values({ householdId: ctx.householdId, userId: ctx.userId, ...row })
      .run();
  const failed = (error: AiErrorCode | 'limit_reached'): PairingOutcome => {
    record({ errorCode: error });
    return { ok: false, error };
  };

  if (!provider) return failed('not_configured');

  const wines = pairingWines(listCellar(db, ctx, {}, input.currentYear));
  if (wines.length === 0) return { ok: false, error: 'empty_cellar' };

  if (input.dailyLimit > 0 && countAiCallsToday(db, ctx.householdId, input.timeZone) >= input.dailyLimit)
    return failed('limit_reached');

  let answer: Awaited<ReturnType<AiProvider['suggestPairings']>>;
  try {
    answer = await provider.suggestPairings({
      menu: input.menu,
      wines,
      locale: input.locale,
      currentYear: input.currentYear
    });
  } catch (e) {
    // Never log the message: it may echo request details.
    if (!(e instanceof AiError)) console.error('pairing failed:', e instanceof Error ? e.name : 'unknown');
    return failed(e instanceof AiError ? e.code : 'unavailable');
  }

  record({ courses: answer.courses.length, model: answer.model });
  const byId = new Map(wines.map((w) => [w.id, w]));
  return {
    ok: true,
    model: answer.model,
    courses: answer.courses.map((c) => ({
      dish: c.dish,
      note: c.note,
      wines: c.wines.flatMap(({ wineId, reason }) => {
        const w = byId.get(wineId);
        return w ? [{ wineId, producer: w.producer, cuvee: w.cuvee, vintage: w.vintage, reason }] : [];
      })
    }))
  };
}
