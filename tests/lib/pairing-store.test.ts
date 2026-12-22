import { describe, it, expect } from 'vitest';
import { forgetPairing, joinRows, loadPairing, savePairing, type StoredPairing } from '../../src/lib/pairing-store';
import type { CellarRow } from '../../src/lib/server/wines';

function memory(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k)
  } as unknown as Storage;
}
const wine = (wineId: number) => ({ wineId, producer: `P${wineId}`, cuvee: null, vintage: 2019, reason: 'Fin.' });
const sample: StoredPairing = { menu: 'poulet rôti', courses: [{ dish: 'Poulet', wines: [wine(5)], note: null }] };

describe('savePairing / loadPairing', () => {
  it('relit ce qui a été enregistré, par utilisateur', () => {
    const s = memory();
    savePairing(s, 1, sample);
    expect(loadPairing(s, 1)).toEqual(sample);
    expect(loadPairing(s, 2)).toBeNull();
  });

  it("forgetPairing efface la proposition de cet utilisateur seulement", () => {
    const s = memory();
    savePairing(s, 1, sample);
    savePairing(s, 2, sample);
    forgetPairing(s, 1);
    expect(loadPairing(s, 1)).toBeNull();
    expect(loadPairing(s, 2)).toEqual(sample);
  });

  it('stockage absent ou qui lève : aucune exception', () => {
    const broken = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('quota'); },
      removeItem: () => { throw new Error('denied'); }
    } as unknown as Storage;
    for (const s of [null, broken]) {
      expect(() => savePairing(s, 1, sample)).not.toThrow();
      expect(() => forgetPairing(s, 1)).not.toThrow();
      expect(loadPairing(s, 1)).toBeNull();
    }
  });

  it.each([
    '{nope',
    'null',
    '[]',
    '{"courses":[]}',
    '{"menu":3,"courses":[]}',
    '{"menu":"x","courses":{}}',
    '{"menu":"x","courses":[null]}',
    '{"menu":"x","courses":[{"dish":"A"}]}',
    '{"menu":"x","courses":[{"dish":"A","wines":[null]}]}'
  ])('contenu inutilisable → null : %s', (raw) => {
    expect(loadPairing(memory({ 'apogee:pairing:1': raw }), 1)).toBeNull();
  });
});

describe('joinRows', () => {
  const row = (id: number, bottles: number) => ({ wine: { id }, phase: 'peak', bottles, lots: [] }) as unknown as CellarRow;

  it('rapproche les vins du stock à jour en gardant les ordres', () => {
    const courses = [
      { dish: 'B', wines: [wine(5), wine(2)], note: 'n' },
      { dish: 'A', wines: [wine(2)], note: null }
    ];
    const r2 = row(2, 1);
    const r5 = row(5, 3);
    const out = joinRows(courses, [r2, r5]);
    expect(out.map((c) => [c.dish, c.note, c.wines.map((w) => w.wineId)])).toEqual([['B', 'n', [5, 2]], ['A', null, [2]]]);
    expect(out[0].wines[0].row).toBe(r5);
    expect(out[1].wines[0].row).toBe(r2);
  });

  it('vin épuisé ou disparu : row null, identité gardée', () => {
    const out = joinRows([{ dish: 'A', wines: [wine(5), wine(9)], note: null }], [row(5, 0)]);
    expect(out[0].wines).toEqual([{ ...wine(5), row: null }, { ...wine(9), row: null }]);
  });
});
