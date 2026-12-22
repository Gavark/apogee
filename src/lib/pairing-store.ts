import type { PairingCourseView } from '$lib/server/pairings';
import type { CellarRow } from '$lib/server/wines';

/** The last answer, kept in the browser until the next request. */
export type StoredPairing = { menu: string; courses: PairingCourseView[] };

export type DisplayWine = PairingCourseView['wines'][number] & {
  /** The wine as it is in stock now. Null once finished or gone. */
  row: CellarRow | null;
};
export type DisplayCourse = { dish: string; note: string | null; wines: DisplayWine[] };

/** Per user: another account on the same browser must not see it. */
const key = (userId: number) => `apogee:pairing:${userId}`;

export function savePairing(storage: Storage | null, userId: number, p: StoredPairing): void {
  try {
    storage?.setItem(key(userId), JSON.stringify(p));
  } catch {
    // Private mode or quota: the answer is simply not remembered.
  }
}

/** Forgets this user's last answer (the sheet's close button). */
export function forgetPairing(storage: Storage | null, userId: number): void {
  try {
    storage?.removeItem(key(userId));
  } catch {
    // Nothing stored that can be removed.
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function isStoredPairing(v: unknown): v is StoredPairing {
  return (
    isObject(v) &&
    typeof v.menu === 'string' &&
    Array.isArray(v.courses) &&
    v.courses.every(
      (c) =>
        isObject(c) &&
        typeof c.dish === 'string' &&
        Array.isArray(c.wines) &&
        c.wines.every((w) => isObject(w) && typeof w.wineId === 'number')
    )
  );
}

/** Null when nothing usable is stored (absent, corrupt, or written by another version). */
export function loadPairing(storage: Storage | null, userId: number): StoredPairing | null {
  try {
    const v: unknown = JSON.parse(storage?.getItem(key(userId)) ?? 'null');
    return isStoredPairing(v) ? v : null;
  } catch {
    return null;
  }
}

/** Matches the suggested wines with the cellar as it is now, keeping both orders. */
export function joinRows(courses: PairingCourseView[], rows: CellarRow[]): DisplayCourse[] {
  const inStock = new Map(rows.filter((r) => r.bottles > 0).map((r) => [r.wine.id, r]));
  return courses.map((c) => ({
    dish: c.dish,
    note: c.note,
    wines: c.wines.map((w) => ({ ...w, row: inStock.get(w.wineId) ?? null }))
  }));
}
