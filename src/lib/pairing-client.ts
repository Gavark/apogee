import { goto } from '$app/navigation';
import type { PairingOutcome } from '$lib/server/pairings';
import { SessionExpiredError } from '$lib/stock-client';

/** Asks which wines of the cellar go with `menu`. Rejects on a network or HTTP failure. */
export async function requestPairing(menu: string): Promise<PairingOutcome> {
  const res = await fetch('/api/pairing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ menu })
  });
  if (res.status === 401) {
    await goto('/login');
    throw new SessionExpiredError();
  }
  if (!res.ok) throw new Error(`pairing failed: HTTP ${res.status}`);
  return (await res.json()) as PairingOutcome;
}
