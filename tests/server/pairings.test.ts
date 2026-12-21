import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeTestDb } from '../helpers/db';
import { makeHousehold, makeUser, makeLocation } from '../helpers/fixtures';
import { fakeProvider, sampleAnalysis } from '../helpers/fake-ai';
import { MAX_PAIRING_WINES, pairingWines, suggestForMenu } from '../../src/lib/server/pairings';
import { createWine, listCellar, type CellarRow, type WineInput } from '../../src/lib/server/wines';
import type { HouseholdCtx } from '../../src/lib/server/context';
import type { PairingCourse } from '../../src/lib/server/ai/pairing';
import { AiError } from '../../src/lib/server/ai/types';
import type { Phase } from '../../src/lib/phase';

let tdb: ReturnType<typeof makeTestDb>;
let ctx: HouseholdCtx;

function newCtx(name: string): HouseholdCtx {
  const householdId = makeHousehold(tdb, name);
  return { userId: makeUser(tdb, householdId), householdId, isAdmin: false };
}
beforeEach(() => {
  tdb = makeTestDb();
  ctx = newCtx('Foyer');
});
afterEach(() => vi.restoreAllMocks());

function mkWine(c: HouseholdCtx, over: Partial<WineInput> = {}): number {
  const w: WineInput = {
    producer: 'Domaine Y', cuvee: 'Caillerets', appellation: 'Volnay', region: null, country: null, color: 'red',
    vintage: 2019, grapes: null, formatCl: 75, acquiredYear: null,
    window: { drinkFrom: 2024, peakFrom: 2025, peakTo: 2028, drinkUntil: 2032 },
    notes: null, ...over
  };
  const loc = makeLocation(tdb, c.householdId, `Cave ${Math.random()}`);
  return createWine(tdb.db, c, w, { locationId: loc, position: 'A3', quantity: 2 }).wineId;
}
const input = (over: Record<string, unknown> = {}) => ({
  menu: 'poulet rôti', locale: 'fr' as const, currentYear: 2026, timeZone: 'Europe/Paris', dailyLimit: 0, ...over
});
const courses = (wineId: number): PairingCourse[] => [{ dish: 'Poulet rôti', wines: [{ wineId, reason: 'Fin.' }], note: null }];
const pairing = (r: PairingCourse[] | AiError) => fakeProvider(sampleAnalysis(), 'served', r);
const requests = () => tdb.db.select().from(tdb.schema.pairingRequests).all();

describe('pairingWines', () => {
  const row = (id: number, phase: Phase, bottles = 1): CellarRow =>
    ({
      wine: {
        id, producer: 'P', cuvee: null, appellation: null, region: null, country: null, color: 'red', vintage: 2019,
        grapes: null, formatCl: 75, notes: null, drinkUntil: null, createdBy: 4
      },
      phase, bottles, lots: [{ lotId: id, locationId: 1, locationName: 'Cave secrète', position: 'A3', quantity: bottles }]
    }) as unknown as CellarRow;
  const range = (from: number, n: number, phase: Phase) => Array.from({ length: n }, (_, i) => row(from + i, phase));

  it("ne transmet que les champs prévus : ni lieu, ni photo, ni auteur", () => {
    const [w] = pairingWines([row(1, 'peak', 2)]);
    expect(Object.keys(w).sort()).toEqual(
      ['appellation', 'bottles', 'color', 'country', 'cuvee', 'formatCl', 'grapes', 'id', 'notes', 'phase', 'producer', 'region', 'vintage']
    );
    expect(w).toMatchObject({ id: 1, phase: 'peak', bottles: 2 });
    expect(JSON.stringify(w)).not.toContain('Cave secrète');
  });

  it('exclut les vins épuisés et trie par identifiant', () => {
    expect(pairingWines([row(3, 'past'), row(1, 'too_young'), row(2, 'peak', 0)]).map((w) => w.id)).toEqual([1, 3]);
  });

  it('au plafond exactement, garde les vins trop jeunes', () => {
    expect(pairingWines([...range(1, 250, 'ready'), ...range(251, 50, 'too_young')])).toHaveLength(MAX_PAIRING_WINES);
  });

  it("au-delà du plafond, retire d'abord des vins trop jeunes, pas plus que nécessaire", () => {
    const out = pairingWines([...range(1, 50, 'too_young'), ...range(51, 251, 'ready')]);
    expect(out).toHaveLength(300);
    expect(out.filter((w) => w.phase === 'ready')).toHaveLength(251);
  });

  it("une grande cave entièrement jeune n'est pas vide", () => {
    expect(pairingWines(range(1, 320, 'too_young'))).toHaveLength(300);
  });

  it("s'il en reste trop, garde les 300 premiers par urgence", () => {
    const out = pairingWines([...range(1, 200, 'ready'), ...range(201, 150, 'peak')]);
    expect(out).toHaveLength(300);
    expect(out.filter((w) => w.phase === 'peak')).toHaveLength(150);
  });
});

describe('suggestForMenu', () => {
  it('succès : identité lue en base, trace sans le menu', async () => {
    const id = mkWine(ctx);
    const p = pairing(courses(id));
    expect(await suggestForMenu(tdb.db, ctx, p, input())).toEqual({
      ok: true,
      model: 'served',
      courses: [
        { dish: 'Poulet rôti', note: null, wines: [{ wineId: id, producer: 'Domaine Y', cuvee: 'Caillerets', vintage: 2019, reason: 'Fin.' }] }
      ]
    });
    expect(p.pairingCalls[0]).toMatchObject({ menu: 'poulet rôti', locale: 'fr', currentYear: 2026 });
    expect(p.pairingCalls[0].wines).toMatchObject([{ id, phase: 'peak', bottles: 2 }]);
    const [r] = requests();
    expect(r).toMatchObject({ householdId: ctx.householdId, userId: ctx.userId, courses: 1, model: 'served', errorCode: null });
    expect(JSON.stringify(r)).not.toMatch(/poulet/i);
  });

  it('IA non configurée → not_configured, tracé', async () => {
    mkWine(ctx);
    expect(await suggestForMenu(tdb.db, ctx, null, input())).toEqual({ ok: false, error: 'not_configured' });
    expect(requests()).toMatchObject([{ errorCode: 'not_configured' }]);
  });

  it('cave vide → empty_cellar, sans appel ni trace', async () => {
    const p = pairing([]);
    expect(await suggestForMenu(tdb.db, ctx, p, input())).toEqual({ ok: false, error: 'empty_cellar' });
    expect(p.pairingCalls).toHaveLength(0);
    expect(requests()).toHaveLength(0);
  });

  it("une analyse d'étiquette du jour consomme la limite ; 0 = illimité", async () => {
    const id = mkWine(ctx);
    tdb.db.insert(tdb.schema.labelAnalyses).values({ householdId: ctx.householdId, result: '{}' }).run();
    const p = pairing(courses(id));
    expect(await suggestForMenu(tdb.db, ctx, p, input({ dailyLimit: 1 }))).toEqual({ ok: false, error: 'limit_reached' });
    expect(p.pairingCalls).toHaveLength(0);
    expect(requests()).toMatchObject([{ errorCode: 'limit_reached' }]);
    expect((await suggestForMenu(tdb.db, ctx, p, input({ dailyLimit: 0 }))).ok).toBe(true);
  });

  it('AiError → son code, tracé', async () => {
    mkWine(ctx);
    expect(await suggestForMenu(tdb.db, ctx, pairing(new AiError('refused')), input())).toEqual({ ok: false, error: 'refused' });
    expect(requests()).toMatchObject([{ errorCode: 'refused', courses: null }]);
  });

  it("erreur inattendue → unavailable, sans fuite du message", async () => {
    mkWine(ctx);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const p = { ...pairing([]), suggestPairings: async () => { throw new Error('secret sk-123'); } };
    const out = await suggestForMenu(tdb.db, ctx, p, input());
    expect(out).toEqual({ ok: false, error: 'unavailable' });
    expect(JSON.stringify(log.mock.calls)).not.toContain('sk-123');
    expect(requests()).toMatchObject([{ errorCode: 'unavailable' }]);
  });

  it("n'envoie jamais les vins d'un autre foyer", async () => {
    const mine = mkWine(ctx);
    mkWine(newCtx('Autre'), { producer: 'Étranger' });
    const p = pairing(courses(mine));
    await suggestForMenu(tdb.db, ctx, p, input());
    expect(p.pairingCalls[0].wines.map((w) => w.id)).toEqual([mine]);
    expect(listCellar(tdb.db, ctx, {}, 2026)).toHaveLength(1);
  });
});
