import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const goto = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('$app/navigation', () => ({ goto, invalidateAll: vi.fn(async () => {}) }));

import { requestPairing } from '../../src/lib/pairing-client';
import { SessionExpiredError } from '../../src/lib/stock-client';

const respond = (status: number, body: unknown = {}) => {
  const f = vi.fn(async (..._args: unknown[]) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', f);
  return f;
};
beforeEach(() => goto.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe('requestPairing', () => {
  it("envoie le menu en JSON et rend l'issue", async () => {
    const outcome = { ok: false, error: 'limit_reached' };
    const f = respond(200, outcome);
    expect(await requestPairing('poulet rôti')).toEqual(outcome);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/pairing');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body as string)).toEqual({ menu: 'poulet rôti' });
  });

  it('401 → connexion et SessionExpiredError', async () => {
    respond(401);
    await expect(requestPairing('x')).rejects.toBeInstanceOf(SessionExpiredError);
    expect(goto).toHaveBeenCalledWith('/login');
  });

  it.each([400, 500])('HTTP %i → rejette sans redirection', async (status) => {
    respond(status);
    await expect(requestPairing('x')).rejects.toThrow(`HTTP ${status}`);
    expect(goto).not.toHaveBeenCalled();
  });
});
