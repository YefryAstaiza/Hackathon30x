import { describe, expect, it } from 'vitest';
import { publishedFee } from './rails';

const usd1800 = { cents: 180000, currency: 'USD' as const };

describe('publishedFee', () => {
  it('applies the fixed ACH, FedNow and Wire fees', () => {
    expect(publishedFee(usd1800, 'ach')).toEqual({ cents: 300, currency: 'USD' });
    expect(publishedFee(usd1800, 'fednow')).toEqual({ cents: 300, currency: 'USD' });
    expect(publishedFee(usd1800, 'wire')).toEqual({ cents: 2000, currency: 'USD' });
  });

  it('applies the 4% Payoneer withdrawal fee', () => {
    expect(publishedFee(usd1800, 'payoneer')).toEqual({ cents: 7200, currency: 'USD' });
  });

  it('has no published fee for rails without one or for other currencies', () => {
    expect(publishedFee(usd1800, 'sepa')).toBeNull();
    expect(publishedFee({ cents: 180000, currency: 'EUR' }, 'ach')).toBeNull();
  });
});
