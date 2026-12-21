<script lang="ts">
  import { onMount } from 'svelte';
  import ForkKnife from 'phosphor-svelte/lib/ForkKnife';
  import * as m from '$paraglide/messages';
  import Button from '$lib/components/Button.svelte';
  import DrinkButton from '$lib/components/DrinkButton.svelte';
  import Field from '$lib/components/Field.svelte';
  import NetworkRequired from '$lib/components/NetworkRequired.svelte';
  import PhaseBadge from '$lib/components/PhaseBadge.svelte';
  import Sheet from '$lib/components/Sheet.svelte';
  import { network } from '$lib/offline/online.svelte';
  import { reload } from '$lib/offline/pending.svelte';
  import { requestPairing } from '$lib/pairing-client';
  import { joinRows, loadPairing, savePairing, type StoredPairing } from '$lib/pairing-store';
  import { SessionExpiredError } from '$lib/stock-client';
  import { pairingErrorMessage, wineTitle } from '$lib/wine-labels';
  import type { CellarRow } from '$lib/server/wines';

  /** `rows`: the whole cellar in stock, pending gestures applied. */
  let { rows, userId }: { rows: CellarRow[]; userId: number } = $props();

  let open = $state(false);
  let menu = $state('');
  let loading = $state(false);
  let error = $state<string | null>(null);
  /** The last answer: kept until the next one, even across pages (see pairing-store). */
  let last = $state.raw<StoredPairing | null>(null);
  const courses = $derived(last ? joinRows(last.courses, rows) : []);

  function storage(): Storage | null {
    try {
      return sessionStorage;
    } catch {
      return null;
    }
  }

  onMount(() => {
    last = loadPairing(storage(), userId);
    menu = last?.menu ?? '';
  });

  // Closing the sheet meanwhile does not cancel anything: the answer is billed, so it is kept.
  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const asked = menu.trim();
    if (loading || !asked) return;
    loading = true;
    error = null;
    try {
      const outcome = await requestPairing(asked);
      if (outcome.ok) {
        last = { menu: asked, courses: outcome.courses };
        savePairing(storage(), userId, last);
        // The cellar may have changed on another device since this page was loaded.
        reload().catch(() => {});
      } else error = pairingErrorMessage(outcome.error);
    } catch (err) {
      if (!(err instanceof SessionExpiredError)) error = pairingErrorMessage('unavailable');
    } finally {
      loading = false;
    }
  }

  const where = (row: CellarRow) =>
    row.lots
      .filter((l) => l.quantity > 0)
      .map((l) => (l.position ? `${l.locationName} · ${l.position}` : l.locationName))
      .join(', ');
</script>

<Button variant="secondary" block disabled={!network.online && !last} onclick={() => (open = true)}>
  <ForkKnife size={20} aria-hidden="true" />{m.pairing_open()}
</Button>

<Sheet {open} onclose={() => (open = false)} title={m.pairing_title()}>
  <NetworkRequired />
  {#if network.online}
    <form onsubmit={submit}>
      <Field label={m.pairing_menu_label()}>
        {#snippet children(control)}
          <textarea
            {...control}
            rows="2"
            maxlength="500"
            required
            placeholder={m.pairing_menu_placeholder()}
            bind:value={menu}
          ></textarea>
        {/snippet}
      </Field>
      <Button type="submit" block disabled={loading || !menu.trim()}>{m.pairing_submit()}</Button>
    </form>
  {/if}

  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if loading}
    <p class="muted" role="status">{m.pairing_loading()}</p>
  {:else}
    {#each courses as course, i (i)}
      <section class="course">
        <h3>{course.dish}</h3>
        {#if course.wines.length > 0}
          <ul>
            {#each course.wines as w (w.wineId)}
              <li>
                <a class="main" href="/app/wines/{w.wineId}">
                  <strong class="name">{wineTitle(w)} {w.vintage ?? m.wine_nv()}</strong>
                  {#if w.row}
                    <span class="meta stock"><PhaseBadge phase={w.row.phase} />{where(w.row)}</span>
                  {:else}
                    <span class="meta">{m.pairing_out_of_stock()}</span>
                  {/if}
                </a>
                {#if w.row}
                  <div><DrinkButton row={w.row} ondrink={() => (open = false)} /></div>
                {/if}
                {#if w.reason}<p>{w.reason}</p>{/if}
                {#if w.row?.phase === 'too_young' && w.row.wine.drinkFrom !== null}
                  <p class="warn">{m.pairing_too_young({ year: w.row.wine.drinkFrom })}</p>
                {:else if w.row?.phase === 'past'}
                  <p class="warn">{m.pairing_past()}</p>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
        {#if course.note}
          <p class="muted">{course.note}</p>
        {:else if course.wines.length === 0}
          <p class="muted">{m.pairing_none()}</p>
        {/if}
      </section>
    {/each}
  {/if}
</Sheet>

<style>
  form { display: grid; gap: var(--s-3); }
  .muted { margin: var(--s-4) 0 0; color: var(--c-text-muted); }
  .error { margin: var(--s-4) 0 0; color: var(--c-danger); font-weight: var(--fw-medium); }
  .course { margin-top: var(--s-5); }
  .course h3 { margin: 0 0 var(--s-2); font-size: var(--fs-base); overflow-wrap: anywhere; }
  .course .muted { margin-top: var(--s-2); font-size: var(--fs-sm); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s-2); }
  li {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--s-1) var(--s-3);
    padding: var(--s-3) var(--s-4);
    border: 1px solid var(--c-border);
    border-radius: var(--r-card);
  }
  .main {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--s-1);
    min-width: 0;
    min-height: var(--tap);
    color: inherit;
    text-decoration: none;
  }
  .name { overflow-wrap: anywhere; font-weight: var(--fw-semibold); }
  .meta { color: var(--c-text-muted); font-size: var(--fs-sm); overflow-wrap: anywhere; }
  .stock { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s-1) var(--s-2); }
  li p { grid-column: 1 / -1; margin: 0; font-size: var(--fs-sm); overflow-wrap: anywhere; }
  .warn { font-weight: var(--fw-medium); }
</style>
