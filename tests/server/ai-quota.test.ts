import { describe, it, expect, beforeEach } from 'vitest';
import { makeTestDb } from '../helpers/db';
import { makeHousehold } from '../helpers/fixtures';
import { countAiCallsToday } from '../../src/lib/server/ai-quota';

const NOW = new Date('2026-12-20T18:00:00Z');
const ts = (iso: string) => Math.floor(Date.parse(iso) / 1000);

let tdb: ReturnType<typeof makeTestDb>;
let hid: number;
beforeEach(() => {
  tdb = makeTestDb();
  hid = makeHousehold(tdb);
});

const label = (result: string | null, errorCode: string | null = null) =>
  tdb.db.insert(tdb.schema.labelAnalyses).values({ householdId: hid, result, errorCode, createdAt: ts('2026-12-20T10:00:00Z') }).run();
const pairing = (errorCode: string | null, iso = '2026-12-20T10:00:00Z', householdId = hid) =>
  tdb.db.insert(tdb.schema.pairingRequests).values({ householdId, errorCode, createdAt: ts(iso) }).run();
const count = () => countAiCallsToday(tdb.db, hid, 'Europe/Paris', NOW);

describe('countAiCallsToday', () => {
  it('additionne étiquettes et accords facturés', () => {
    label('{}');
    label('{}');
    pairing(null);
    pairing('refused');
    pairing('invalid_response');
    expect(count()).toBe(5);
  });

  it.each(['unavailable', 'auth', 'rate_limited', 'limit_reached', 'not_configured'])(
    'un accord en échec non facturé ne compte pas : %s',
    (code) => {
      pairing(code);
      expect(count()).toBe(0);
    }
  );

  it("ignore les accords d'un autre foyer", () => {
    pairing(null, undefined, makeHousehold(tdb, 'Autre'));
    expect(count()).toBe(0);
  });

  it('repart de zéro à minuit, heure locale', () => {
    pairing(null, '2026-12-19T22:59:00Z'); // 23:59 à Paris, la veille
    pairing(null, '2026-12-19T23:01:00Z'); // 00:01 à Paris
    expect(count()).toBe(1);
  });
});
