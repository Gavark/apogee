import { describe, it, expect, beforeEach } from 'vitest';
import { makeTestDb } from '../helpers/db';
import { makeHousehold, makeUser, makeLocation } from '../helpers/fixtures';
import { fakeProvider, sampleAnalysis } from '../helpers/fake-ai';
import { MAX_MENU_LEN, handlePairing } from '../../src/routes/api/pairing/_logic';
import { POST } from '../../src/routes/api/pairing/+server';
import { createWine } from '../../src/lib/server/wines';
import type { HouseholdCtx } from '../../src/lib/server/context';
import { AiError } from '../../src/lib/server/ai/types';

const env = { timeZone: 'Europe/Paris', locale: 'fr' as const, currentYear: 2026, dailyLimit: 0 };
const ok = () => fakeProvider(sampleAnalysis(), 'm', [{ dish: 'Plat', wines: [], note: null }]);

let tdb: ReturnType<typeof makeTestDb>;
let ctx: HouseholdCtx;
beforeEach(() => {
  tdb = makeTestDb();
  const hid = makeHousehold(tdb);
  ctx = { userId: makeUser(tdb, hid), householdId: hid, isAdmin: false };
  createWine(
    tdb.db, ctx,
    {
      producer: 'X', cuvee: null, appellation: null, region: null, country: null, color: 'red', vintage: 2019, grapes: null,
      formatCl: 75, acquiredYear: null, window: { drinkFrom: null, peakFrom: null, peakTo: null, drinkUntil: null }, notes: null
    },
    { locationId: makeLocation(tdb, hid, 'Cave'), position: '', quantity: 1 }
  );
});

describe('handlePairing', () => {
  it.each([[null], ['x'], [[]], [{}], [{ menu: 3 }], [{ menu: '   ' }], [{ menu: 'a'.repeat(MAX_MENU_LEN + 1) }]])(
    'corps invalide → 400 : %j',
    async (body) => {
      const p = ok();
      expect(await handlePairing(tdb.db, ctx, p, body, env)).toEqual({ status: 400, body: { error: 'invalid_request' } });
      expect(p.pairingCalls).toHaveLength(0);
    }
  );

  it('accepte 500 caractères et retire les espaces autour', async () => {
    const p = ok();
    expect((await handlePairing(tdb.db, ctx, p, { menu: 'a'.repeat(500) }, env)).status).toBe(200);
    const r = await handlePairing(tdb.db, ctx, p, { menu: '  poulet rôti  ' }, env);
    expect(r).toEqual({ status: 200, body: { ok: true, courses: [{ dish: 'Plat', wines: [], note: null }], model: 'm' } });
    expect(p.pairingCalls[1].menu).toBe('poulet rôti');
  });

  it("échec de l'IA → 200 avec le code", async () => {
    const p = fakeProvider(sampleAnalysis(), 'm', new AiError('rate_limited', 429));
    expect(await handlePairing(tdb.db, ctx, p, { menu: 'x' }, env)).toEqual({ status: 200, body: { ok: false, error: 'rate_limited' } });
  });
});

describe('POST /api/pairing', () => {
  const call = (user: unknown, body: string) =>
    POST({ request: new Request('http://x/api/pairing', { method: 'POST', body }), locals: { user, locale: 'fr' } } as never);

  it('sans utilisateur → 401 JSON', async () => {
    const res = await call(null, '{"menu":"x"}');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'unauthorized' });
  });

  it('JSON illisible → 400', async () => {
    const res = await call({ id: 1, householdId: 1, isAdmin: 0, timezone: 'Europe/Paris' }, '{nope');
    expect(res.status).toBe(400);
  });
});
