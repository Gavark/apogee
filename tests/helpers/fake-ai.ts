import type { PairingCourse, PairingInput } from '../../src/lib/server/ai/pairing';
import { AiError, type AiProvider, type AnalyzeInput, type LabelAnalysis } from '../../src/lib/server/ai/types';

export function sampleAnalysis(overrides: Partial<LabelAnalysis> = {}): LabelAnalysis {
  return {
    isWineLabel: true,
    producer: 'Château Margaux',
    cuvee: null,
    appellation: 'Margaux',
    region: 'Bordeaux',
    country: 'France',
    color: 'red',
    vintage: 2015,
    grapes: 'Cabernet Sauvignon, Merlot',
    formatCl: 75,
    window: { drinkFrom: 2025, peakFrom: 2030, peakTo: 2045, drinkUntil: 2060 },
    confidence: 'high',
    rationale: 'Grand cru classé, millésime réputé.',
    ...overrides
  };
}

/** A provider that returns `result` (labels) and `pairing`, or throws them when they are an AiError. Records every call. */
export function fakeProvider(
  result: LabelAnalysis | AiError,
  servedModel = 'fake-model',
  pairing: PairingCourse[] | AiError = []
): AiProvider & { calls: AnalyzeInput[]; pairingCalls: PairingInput[] } {
  const calls: AnalyzeInput[] = [];
  const pairingCalls: PairingInput[] = [];
  return {
    name: 'fake',
    model: 'fake-model',
    calls,
    pairingCalls,
    async analyzeLabel(input: AnalyzeInput) {
      calls.push(input);
      if (result instanceof AiError) throw result;
      return { analysis: result, model: servedModel };
    },
    async suggestPairings(input: PairingInput) {
      pairingCalls.push(input);
      if (pairing instanceof AiError) throw pairing;
      return { courses: pairing, model: servedModel };
    }
  };
}
