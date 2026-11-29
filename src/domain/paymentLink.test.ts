import { describe, expect, it } from 'vitest';
import {
  buildPaymentLinkUrl,
  convertLinkAmountCents,
  formatLinkMoney,
  LINK_CURRENCIES,
  PAYER_CURRENCY_ORDER,
  parseHumanAmountToCents,
  parsePaymentLinkSearch,
} from './paymentLink';

describe('Universal payment link domain', () => {
  it('parses common Spanish/LATAM amount inputs into integer cents', () => {
    expect(parseHumanAmountToCents('25.000')).toBe(2500000);
    expect(parseHumanAmountToCents('25000')).toBe(2500000);
    expect(parseHumanAmountToCents('1.728,50')).toBe(172850);
    expect(parseHumanAmountToCents('0')).toBeNull();
    expect(parseHumanAmountToCents('')).toBeNull();
    expect(parseHumanAmountToCents('abc')).toBeNull();
  });

  it('converts locked creator amount into payer currency without charging 25.000 USD for 25.000 COP', () => {
    // 25.000,00 COP -> 5,95 USD (at 4.200 COP/USD)
    expect(convertLinkAmountCents(2500000, 'COP', 'COP')).toBe(2500000);
    expect(convertLinkAmountCents(2500000, 'COP', 'USD')).toBe(595);
    expect(formatLinkMoney(595, 'USD')).toBe('US$ 5,95 USD');

    // 25.000,00 COP -> 120,24 MXN
    expect(convertLinkAmountCents(2500000, 'COP', 'MXN')).toBe(12024);
  });

  it('round-trips a real URL query string for standalone client checkout', () => {
    const url = buildPaymentLinkUrl('http://localhost:5173/', {
      recipientHandle: '$camila.disena',
      recipientName: 'Camila Andrade',
      amountCents: 2500000,
      currency: 'COP',
      concept: 'Diseño UX — Entrega 1',
    });

    const query = url.slice(url.indexOf('?'));
    const parsed = parsePaymentLinkSearch(query);
    expect(parsed).toEqual({
      recipientHandle: '$camila.disena',
      recipientName: 'Camila Andrade',
      amountCents: 2500000,
      currency: 'COP',
      concept: 'Diseño UX — Entrega 1',
    });
  });

  it('exposes real selectable providers and verification schemas per payer currency', () => {
    expect(LINK_CURRENCIES.COP.providers.map((p) => p.name)).toEqual([
      'Bancolombia',
      'PSE',
      'Bre-B',
      'Daviplata',
    ]);
    expect(LINK_CURRENCIES.USD.providers.map((p) => p.name)).toEqual([
      'Cash App',
      'FedNow Instant',
      'Transferencia ACH',
    ]);
    for (const code of PAYER_CURRENCY_ORDER) {
      expect(LINK_CURRENCIES[code].providers.length).toBeGreaterThanOrEqual(1);
    }
  });
});
