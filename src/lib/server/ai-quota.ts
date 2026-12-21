import { and, eq, gte, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import * as schema from './db/schema';
import { zonedParts } from './timezone';

type DB = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

const { labelAnalyses, pairingRequests } = schema;

/** Unix timestamp (seconds) of the start of the local day containing `now` in `timeZone`. */
function startOfLocalDay(now: Date, timeZone: string): number {
  const { y, mo, d, offsetMs } = zonedParts(now.getTime(), timeZone);
  const localMidnightAsUtc = Date.UTC(y, mo - 1, d);
  // The offset may differ at midnight (DST change that day): refine once.
  let start = localMidnightAsUtc - offsetMs;
  start = localMidnightAsUtc - zonedParts(start, timeZone).offsetMs;
  return Math.floor(start / 1000);
}

/** Billed failures (the provider answered but unusable) count; network/auth/rate-limit ones do not. */
const BILLED_ERRORS: string[] = ['invalid_response', 'refused'];

/** Billed AI calls of the household since local midnight: label analyses and pairings share one limit. */
export function countAiCallsToday(db: DB, householdId: number, timeZone: string, now: Date = new Date()): number {
  const start = startOfLocalDay(now, timeZone);
  const labels = db
    .select({ n: sql<number>`count(*)` })
    .from(labelAnalyses)
    .where(
      and(
        eq(labelAnalyses.householdId, householdId),
        or(isNotNull(labelAnalyses.result), inArray(labelAnalyses.errorCode, BILLED_ERRORS)),
        gte(labelAnalyses.createdAt, start)
      )
    )
    .get()!.n;
  const pairings = db
    .select({ n: sql<number>`count(*)` })
    .from(pairingRequests)
    .where(
      and(
        eq(pairingRequests.householdId, householdId),
        or(isNull(pairingRequests.errorCode), inArray(pairingRequests.errorCode, BILLED_ERRORS)),
        gte(pairingRequests.createdAt, start)
      )
    )
    .get()!.n;
  return labels + pairings;
}
