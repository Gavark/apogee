import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const requestPairing = vi.hoisted(() => vi.fn());
vi.mock('$app/navigation', () => ({ goto: vi.fn(async () => {}), invalidateAll: vi.fn(async () => {}) }));
vi.mock('../../src/lib/pairing-client', () => ({ requestPairing }));

import * as m from '../../src/paraglide/messages';
import { askPairing, clearPairing, pairing, usePairingFor } from '../../src/lib/pairing-state.svelte';
import { loadPairing } from '../../src/lib/pairing-store';
import { SessionExpiredError } from '../../src/lib/stock-client';

const ok = (dish: string) => ({ ok: true, model: 'm', courses: [{ dish, wines: [], note: null }] });
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

let user = 100;
let storage: Storage;
beforeEach(() => {
  const data = new Map<string, string>();
  storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k)
  } as unknown as Storage;
  vi.stubGlobal('sessionStorage', storage);
  requestPairing.mockReset();
  usePairingFor(++user);
});
afterEach(() => vi.unstubAllGlobals());

describe('pairing state', () => {
  it("une demande en cours survit au départ de la page : attente puis réponse visibles au retour", async () => {
    const d = deferred<unknown>();
    requestPairing.mockReturnValue(d.promise);
    pairing.menu = ' poulet rôti ';
    const asked = askPairing();
    usePairingFor(user); // the page is left, then mounted again
    expect(pairing).toMatchObject({ loading: true, menu: ' poulet rôti ' });
    await askPairing(); // second tap: ignored
    d.resolve(ok('Poulet'));
    await asked;
    expect(requestPairing).toHaveBeenCalledTimes(1);
    expect(requestPairing).toHaveBeenCalledWith('poulet rôti');
    expect(pairing.loading).toBe(false);
    expect(pairing.last?.courses[0].dish).toBe('Poulet');
    expect(loadPairing(storage, user)?.menu).toBe('poulet rôti');
  });

  it('clearPairing efface le texte, la réponse, le message et la mémoire', async () => {
    requestPairing.mockResolvedValueOnce(ok('Poulet'));
    pairing.menu = 'poulet';
    await askPairing();
    pairing.error = 'oups';
    clearPairing();
    expect(pairing).toMatchObject({ menu: '', last: null, error: null, loading: false });
    expect(loadPairing(storage, user)).toBeNull();
    usePairingFor(++user);
    usePairingFor(--user); // remounted later: still nothing
    expect(pairing.last).toBeNull();
  });

  it("clearPairing pendant une demande : la réponse arrivée ensuite n'est ni affichée ni gardée", async () => {
    const d = deferred<unknown>();
    requestPairing.mockReturnValue(d.promise);
    pairing.menu = 'poulet';
    const asked = askPairing();
    clearPairing();
    expect(pairing.loading).toBe(false);
    d.resolve(ok('Poulet'));
    await asked;
    expect(pairing).toMatchObject({ menu: '', last: null, error: null, loading: false });
    expect(loadPairing(storage, user)).toBeNull();
    // A new request can start right away.
    requestPairing.mockResolvedValueOnce(ok('Comté'));
    pairing.menu = 'comté';
    await askPairing();
    expect(pairing.last?.courses[0].dish).toBe('Comté');
  });

  it('un autre compte ne voit ni la réponse ni la demande du précédent', async () => {
    const d = deferred<unknown>();
    requestPairing.mockReturnValue(d.promise);
    pairing.menu = 'secret';
    const asked = askPairing();
    const first = user;
    usePairingFor(++user);
    expect(pairing).toMatchObject({ loading: false, menu: '', last: null, error: null });
    d.resolve(ok('Secret'));
    await asked;
    expect(pairing.last).toBeNull();
    expect(loadPairing(storage, user)).toBeNull();
    expect(loadPairing(storage, first)?.menu).toBe('secret');
  });

  it('un échec garde la proposition précédente et affiche son message', async () => {
    requestPairing.mockResolvedValueOnce(ok('Poulet'));
    pairing.menu = 'poulet';
    await askPairing();
    requestPairing.mockResolvedValueOnce({ ok: false, error: 'limit_reached' });
    await askPairing();
    expect(pairing.error).toBe(m.pairing_error_limit());
    expect(pairing.last?.courses[0].dish).toBe('Poulet');
    requestPairing.mockRejectedValueOnce(new Error('HTTP 500'));
    await askPairing();
    expect(pairing).toMatchObject({ error: m.pairing_error_default(), loading: false });
  });

  it('session expirée : silence (déjà redirigé) ; menu vide : aucune demande', async () => {
    requestPairing.mockRejectedValueOnce(new SessionExpiredError());
    pairing.menu = 'poulet';
    await askPairing();
    expect(pairing).toMatchObject({ error: null, loading: false });
    pairing.menu = '   ';
    await askPairing();
    expect(requestPairing).toHaveBeenCalledTimes(1);
  });

  it('sessionStorage interdit : la demande marche quand même', async () => {
    vi.stubGlobal('sessionStorage', undefined);
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get: () => { throw new Error('denied'); } });
    usePairingFor(++user);
    requestPairing.mockResolvedValueOnce(ok('Poulet'));
    pairing.menu = 'poulet';
    await askPairing();
    expect(pairing.last?.courses[0].dish).toBe('Poulet');
  });
});
