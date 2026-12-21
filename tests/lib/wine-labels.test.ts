import { describe, it, expect } from 'vitest';
import * as m from '../../src/paraglide/messages';
import { confidenceLabel, pairingErrorMessage, verdictLabel } from '../../src/lib/wine-labels';

describe('confidenceLabel', () => {
  it('une confiance absente est neutre, pas « faible »', () => {
    const labels = new Set([
      confidenceLabel('low'),
      confidenceLabel('medium'),
      confidenceLabel('high'),
      confidenceLabel(null)
    ]);
    expect(labels.size).toBe(4);
  });
});

describe('verdictLabel', () => {
  it('chaque verdict a son propre libellé', () => {
    const labels = new Set((['early', 'right', 'late'] as const).map(verdictLabel));
    expect(labels.size).toBe(3);
  });
});

describe('pairingErrorMessage', () => {
  it.each([
    ['limit_reached', m.pairing_error_limit],
    ['refused', m.pairing_error_refused],
    ['invalid_response', m.pairing_error_invalid],
    ['empty_cellar', m.pairing_error_empty],
    ['not_configured', m.ai_est_error_not_configured],
    ['auth', m.ai_est_error_auth],
    ['rate_limited', m.ai_est_error_rate_limited],
    ['unavailable', m.pairing_error_default],
    ['code_inconnu', m.pairing_error_default]
  ])('%s a son message', (code, message) => {
    expect(message()).toBeTruthy();
    expect(pairingErrorMessage(code)).toBe(message());
  });
});
