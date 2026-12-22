import { reload } from '$lib/offline/pending.svelte';
import { requestPairing } from '$lib/pairing-client';
import { forgetPairing, loadPairing, savePairing, type StoredPairing } from '$lib/pairing-store';
import { SessionExpiredError } from '$lib/stock-client';
import { pairingErrorMessage } from '$lib/wine-labels';

/**
 * The meal pairing request and its last answer. Outside the component, so that leaving the page
 * while the AI answers loses nothing (the answer is billed). Client only: never written during SSR.
 */
export const pairing = $state<{
  /** The text being typed. */
  menu: string;
  loading: boolean;
  error: string | null;
  last: StoredPairing | null;
}>({ menu: '', loading: false, error: null, last: null });

/** The user the state above belongs to. */
let owner: number | null = null;
/** Bumped by clearPairing: an answer to a request made before is dropped. */
let generation = 0;

function storage(): Storage | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}

/** Makes `userId` the owner of the state. Another account in this tab starts from its own last answer. */
export function usePairingFor(userId: number): void {
  if (owner === userId) return;
  owner = userId;
  const last = loadPairing(storage(), userId);
  Object.assign(pairing, { menu: last?.menu ?? '', loading: false, error: null, last });
}

/** Sends `pairing.menu`. Ignored when empty, or while another request is running. */
export async function askPairing(): Promise<void> {
  const menu = pairing.menu.trim();
  const userId = owner;
  if (pairing.loading || !menu || userId === null) return;
  pairing.loading = true;
  pairing.error = null;
  const asked = generation;

  let last: StoredPairing | null = null;
  let error: string | null = null;
  try {
    const outcome = await requestPairing(menu);
    if (outcome.ok) last = { menu, courses: outcome.courses };
    else error = pairingErrorMessage(outcome.error);
  } catch (e) {
    if (!(e instanceof SessionExpiredError)) error = pairingErrorMessage('unavailable');
  }

  // Cleared meanwhile: the user wants nothing kept, this answer included.
  if (generation !== asked) return;
  if (last) savePairing(storage(), userId, last);
  // Another account took over the tab meanwhile: this answer is not theirs.
  if (owner !== userId) return;
  pairing.loading = false;
  pairing.error = error;
  if (last) {
    pairing.last = last;
    // The cellar may have changed on another device since the page was loaded.
    reload().catch(() => {});
  }
}

/** Empties the sheet and forgets the last answer, a request still running included. */
export function clearPairing(): void {
  generation++;
  if (owner !== null) forgetPairing(storage(), owner);
  Object.assign(pairing, { menu: '', loading: false, error: null, last: null });
}
