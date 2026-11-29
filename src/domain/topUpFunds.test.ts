import { describe, expect, it } from 'vitest';
import {
  convertCopCentsToUsdtCents,
  convertLocalFiatCentsToUsdtCents,
  defaultCountryFromDisplayCurrency,
  LOCAL_COUNTRY_ORDER,
  mapOptionToTopUpFlow,
  parseBtcToUsdtCents,
  USDT_NETWORKS,
} from './topUpFunds';

describe('Recargar fondos domain', () => {
  it('supports all 7 LATAM local currencies and converts into USD₮ cents accurately', () => {
    expect(LOCAL_COUNTRY_ORDER).toEqual(['CO', 'BR', 'MX', 'CL', 'BO', 'AR', 'PE']);
    // 210.000,00 COP -> 50,00 USD₮
    expect(convertCopCentsToUsdtCents(21000000)).toBe(5000);
    // 285,00 BRL -> 50,00 USD₮ (at 5.70 BRL/USD₮)
    expect(convertLocalFiatCentsToUsdtCents(28500, 'BR')).toBe(5000);
    // 1.010,00 MXN -> 50,00 USD₮ (at 20.20 MXN/USD₮)
    expect(convertLocalFiatCentsToUsdtCents(101000, 'MX')).toBe(5000);
  });

  it('preselects local top-up country matching the active display currency', () => {
    expect(defaultCountryFromDisplayCurrency('mext')).toBe('MX');
    expect(defaultCountryFromDisplayCurrency('brlt')).toBe('BR');
    expect(defaultCountryFromDisplayCurrency('pert')).toBe('PE');
    expect(defaultCountryFromDisplayCurrency('usdt')).toBe('CO');
  });

  it('parses BTC amounts into credited USD₮ cents cleanly', () => {
    expect(parseBtcToUsdtCents('0,001')).toEqual({
      btcFormatted: '0,001',
      usdtCents: 9500,
    });
    expect(parseBtcToUsdtCents('0.002')).toEqual({
      btcFormatted: '0,002',
      usdtCents: 19000,
    });
    expect(parseBtcToUsdtCents('0')).toBeNull();
    expect(parseBtcToUsdtCents('abc')).toBeNull();
  });

  it('maps all Recargar fondos and Home Recargar options to their flows and networks', () => {
    expect(mapOptionToTopUpFlow('breb_local')).toBe('pesos');
    expect(mapOptionToTopUpFlow('pesos_local')).toBe('pesos');
    expect(mapOptionToTopUpFlow('usdt_deposit')).toBe('usdt');
    expect(mapOptionToTopUpFlow('cripto_in')).toBe('usdt');
    expect(mapOptionToTopUpFlow('btc_deposit')).toBe('btc');
    expect(USDT_NETWORKS.tron.address.startsWith('T')).toBe(true);
    expect(USDT_NETWORKS.polygon.address.startsWith('0x')).toBe(true);
  });
});
