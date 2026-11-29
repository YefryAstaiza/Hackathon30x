import type { RateTable } from '../../domain/exchange';
import { DISPLAY_CURRENCIES } from '../shortcuts/shortcutsData';

export interface ExchangeCurrency {
  id: string;
  code: string;
  name: string;
}

/** Team MOCK example rate for BTC (1 BTC = 65.000 USD₮). Not a real or published belo rate. */
export const BTC_EXAMPLE_USDT_PER_BTC = 65000;

export const EXCHANGE_CURRENCIES: ExchangeCurrency[] = [
  ...DISPLAY_CURRENCIES.map((c) => ({ id: c.id as string, code: c.code, name: c.name })),
  { id: 'btc', code: 'BTC', name: 'Bitcoin' },
];

export const EXAMPLE_RATES: RateTable = {
  ...Object.fromEntries(DISPLAY_CURRENCIES.map((c) => [c.id, { decimals: 2, perUsdt: c.ratePerUsdt }])),
  btc: { decimals: 8, perUsdt: 1 / BTC_EXAMPLE_USDT_PER_BTC },
};

export function currencyOf(id: string): ExchangeCurrency {
  return EXCHANGE_CURRENCIES.find((c) => c.id === id) ?? { id, code: id.toUpperCase(), name: id };
}
