<script lang="ts">
  import Wine from 'phosphor-svelte/lib/Wine';
  import * as m from '$paraglide/messages';
  import Button from '$lib/components/Button.svelte';
  import Sheet from '$lib/components/Sheet.svelte';
  import { reload, resultFor } from '$lib/offline/pending.svelte';
  import { newOpId, sendStockOps, SessionExpiredError, undoGesture } from '$lib/stock-client';
  import { showToast } from '$lib/toast.svelte';
  import { reviewRefAfterDrink } from '$lib/verdict';
  import { askVerdict } from '$lib/verdict-sheet.svelte';
  import { wineTitle } from '$lib/wine-labels';
  import type { CellarLot, CellarRow } from '$lib/server/wines';
  import type { StockOp } from '$lib/server/stock';

  // `row` comes with the pending gestures applied (optimistic overlay): the count drops at once.
  // `ondrink` runs as soon as the gesture starts: a modal parent closes itself there, so the verdict
  // sheet and the undo toast are not inert behind it.
  type Props = { row: CellarRow; block?: boolean; ondrink?: () => void };

  let { row, block = false, ondrink }: Props = $props();

  const lots = $derived(row.lots.filter((l) => l.quantity > 0));
  let picking = $state(false);
  let busy = $state(false);

  /** Local calendar date, not UTC: a bottle opened at 00:30 belongs to today. */
  function today(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async function drink(lot: CellarLot) {
    // `busy` is set synchronously: a double tap while a send is in flight sends one operation.
    if (busy) return;
    busy = true;
    picking = false;
    // Read now: once the last bottle is gone, the parent may have dropped the row (and this button).
    const { wine } = row;
    ondrink?.();
    const op: StockOp = { opId: newOpId(), kind: 'consume', lotId: lot.lotId, consumedOn: today() };
    let queued = false;
    try {
      const [r] = await sendStockOps([op]);
      // The undo uses no component state: the toast outlives this button
      // (a finished wine leaves the list, and the button with it).
      const undo = { label: m.wine_toast_undo(), run: () => void undoGesture(op) };
      queued = r.status === 'queued';
      const ref = reviewRefAfterDrink(op, r);
      if (ref) {
        const message = queued ? m.offline_saved() : m.drink_toast({ wine: wineTitle(wine) });
        // The verdict sheet is a modal <dialog>: a toast shown now would be inert behind it,
        // so the toast (with its undo) waits for the sheet to close.
        askVerdict({
          title: `${wineTitle(wine)} ${wine.vintage ?? m.wine_nv()}`,
          ref,
          verdict: null,
          note: null,
          onclosed: () => {
            // The sheet may stay open a while: the server can have rejected the queued consume since.
            const late = queued ? resultFor(op.opId) : undefined;
            if (late?.status === 'rejected') showToast(late.reason === 'empty_lot' ? m.drink_empty_lot() : m.wine_err_op());
            else showToast(message, undo);
          }
        });
      } else if (r.status === 'rejected') {
        showToast(r.reason === 'empty_lot' ? m.drink_empty_lot() : m.wine_err_op());
      }
    } catch (e) {
      if (!(e instanceof SessionExpiredError)) showToast(m.wine_err_network());
    } finally {
      // Queued: nothing changed on the server yet, the overlay already shows it.
      if (!queued) await reload();
      busy = false;
    }
  }

  const onclick = () => (lots.length === 1 ? drink(lots[0]) : (picking = true));
</script>

<Button {block} size={block ? 'md' : 'sm'} disabled={busy || lots.length === 0} {onclick}>
  <Wine size={block ? 20 : 18} aria-hidden="true" />{m.wine_drink()}
</Button>

<Sheet open={picking} onclose={() => (picking = false)} title={m.wine_drink_which()}>
  <ul class="pick">
    {#each lots as lot (lot.lotId)}
      <li>
        <Button variant="secondary" block disabled={busy} onclick={() => drink(lot)}>
          {lot.locationName}{lot.position ? ` · ${lot.position}` : ''} ({lot.quantity})
        </Button>
      </li>
    {/each}
  </ul>
</Sheet>

<style>
  .pick { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s-2); }
</style>
