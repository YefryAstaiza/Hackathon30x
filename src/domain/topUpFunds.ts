import { type DisplayCurrencyId, formatDisplayAmount } from '../ui/shortcuts/shortcutsData';

export type TopUpFlowId = 'pesos' | 'usdt' | 'btc';

export type LocalCountryId = 'CO' | 'BR' | 'MX' | 'CL' | 'BO' | 'AR' | 'PE';
export type UsdtNetworkId = 'polygon' | 'tron' | 'arbitrum' | 'ethereum';
export type BtcNetworkId = 'lightning' | 'onchain';

export const USD_PER_BTC = 95000;

export interface LocalDepositMethod {
  id: string;
  label: string;
  banks?: string[];
  copyLabel?: string;
  copyValue?: string;
}

export interface LocalCountryConfig {
  id: LocalCountryId;
  countryLabel: string;
  currencyCode: string;
  symbol: string;
  unitsPerUsdt: number;
  minCents: number;
  defaultPreset: string;
  presets: string[];
  methods: LocalDepositMethod[];
}

export const LOCAL_COUNTRIES: Record<LocalCountryId, LocalCountryConfig> = {
  CO: {
    id: 'CO',
    countryLabel: 'Colombia — Pesos (COP)',
    currencyCode: 'COP',
    symbol: '$',
    unitsPerUsdt: 4200,
    minCents: 1000000, // 10.000 COP
    defaultPreset: '210.000',
    presets: ['50.000', '210.000', '420.000'],
    methods: [
      {
        id: 'pse_bank',
        label: 'PSE / Mi banco',
        banks: ['Bancolombia', 'Nequi', 'Davivienda', 'Daviplata', 'Nu Colombia', 'Banco de Bogotá'],
      },
      {
        id: 'bre_b',
        label: 'Llave Bre-B',
        copyLabel: 'Tu llave Bre-B personal en belo',
        copyValue: '@camila.belo',
      },
    ],
  },
  BR: {
    id: 'BR',
    countryLabel: 'Brasil — Reales (BRL)',
    currencyCode: 'BRL',
    symbol: 'R$',
    unitsPerUsdt: 5.7,
    minCents: 1000, // 10 BRL
    defaultPreset: '285',
    presets: ['100', '285', '570'],
    methods: [
      {
        id: 'pix',
        label: 'Vía Pix instantáneo',
        copyLabel: 'Tu llave Pix para recargar en belo',
        copyValue: 'camila.disena@pix.belo.app',
      },
    ],
  },
  MX: {
    id: 'MX',
    countryLabel: 'México — Pesos (MXN)',
    currencyCode: 'MXN',
    symbol: 'MX$',
    unitsPerUsdt: 20.2,
    minCents: 10000, // 100 MXN
    defaultPreset: '1.010',
    presets: ['500', '1.010', '2.020'],
    methods: [
      {
        id: 'spei_clabe',
        label: 'Transferencia SPEI (CLABE)',
        copyLabel: 'Tu CLABE STP personal en belo',
        copyValue: '646180157042891042',
      },
    ],
  },
  CL: {
    id: 'CL',
    countryLabel: 'Chile — Pesos (CLP)',
    currencyCode: 'CLP',
    symbol: 'CL$',
    unitsPerUsdt: 970,
    minCents: 500000, // 5.000 CLP
    defaultPreset: '48.500',
    presets: ['20.000', '48.500', '97.000'],
    methods: [
      {
        id: 'webpay_cl',
        label: 'Webpay / Transferencia',
        banks: ['BancoEstado (CuentaRUT)', 'Banco de Chile', 'Santander Chile', 'BCI'],
      },
    ],
  },
  BO: {
    id: 'BO',
    countryLabel: 'Bolivia — Bolivianos (BOB)',
    currencyCode: 'BOB',
    symbol: 'Bs',
    unitsPerUsdt: 6.96,
    minCents: 3500, // 35 BOB
    defaultPreset: '348',
    presets: ['140', '348', '696'],
    methods: [
      {
        id: 'qr_simple_bo',
        label: 'Pago QR Simple',
        copyLabel: 'Código de referencia QR Simple',
        copyValue: 'BELO-BO-849201',
      },
    ],
  },
  AR: {
    id: 'AR',
    countryLabel: 'Argentina — Pesos (ARS)',
    currencyCode: 'ARS',
    symbol: 'AR$',
    unitsPerUsdt: 1150,
    minCents: 500000, // 5.000 ARS
    defaultPreset: '57.500',
    presets: ['25.000', '57.500', '115.000'],
    methods: [
      {
        id: 'cvu_alias',
        label: 'Transferencia CVU / Alias',
        copyLabel: 'Tu Alias en pesos argentinos',
        copyValue: 'camila.disena.belo',
      },
    ],
  },
  PE: {
    id: 'PE',
    countryLabel: 'Perú — Soles (PEN)',
    currencyCode: 'PEN',
    symbol: 'S/',
    unitsPerUsdt: 3.75,
    minCents: 2000, // 20 PEN
    defaultPreset: '187,50',
    presets: ['100', '187,50', '375'],
    methods: [
      {
        id: 'cci_pe',
        label: 'Transferencia bancaria / CCI',
        copyLabel: 'Número CCI de recarga',
        copyValue: '00219100284910283412',
      },
    ],
  },
};

export const LOCAL_COUNTRY_ORDER: LocalCountryId[] = ['CO', 'BR', 'MX', 'CL', 'BO', 'AR', 'PE'];

export function defaultCountryFromDisplayCurrency(displayCurrency: DisplayCurrencyId): LocalCountryId {
  switch (displayCurrency) {
    case 'brlt':
      return 'BR';
    case 'mext':
      return 'MX';
    case 'chlt':
      return 'CL';
    case 'bolt':
      return 'BO';
    case 'argt':
      return 'AR';
    case 'pert':
      return 'PE';
    case 'colt':
    case 'usdt':
    case 'eur':
    default:
      return 'CO';
  }
}

export interface UsdtNetworkInfo {
  id: UsdtNetworkId;
  label: string;
  eta: string;
  address: string;
}

export const USDT_NETWORKS: Record<UsdtNetworkId, UsdtNetworkInfo> = {
  polygon: {
    id: 'polygon',
    label: 'Polygon (Recomendada)',
    eta: 'Menos de 1 minuto',
    address: '0x71C9E84f2A109bB34e9D102c88F41b3E65919A4B',
  },
  tron: {
    id: 'tron',
    label: 'Tron (TRC20)',
    eta: '1 a 2 minutos',
    address: 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL',
  },
  arbitrum: {
    id: 'arbitrum',
    label: 'Arbitrum One',
    eta: 'Menos de 1 minuto',
    address: '0x71C9E84f2A109bB34e9D102c88F41b3E65919A4B',
  },
  ethereum: {
    id: 'ethereum',
    label: 'Ethereum (ERC20)',
    eta: '3 a 5 minutos',
    address: '0x71C9E84f2A109bB34e9D102c88F41b3E65919A4B',
  },
};

export const BTC_ADDRESSES: Record<BtcNetworkId, { label: string; eta: string; address: string }> = {
  lightning: {
    label: 'Lightning Network (Instantánea)',
    eta: 'En segundos',
    address: 'lnbc10u1p3xnhl2pp5j8025967e8wcc600ks24k9a2',
  },
  onchain: {
    label: 'Red Bitcoin (On-chain)',
    eta: '15 a 30 minutos',
    address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
  },
};

/** Converts local fiat cents of `countryId` into credited USD₮ cents. */
export function convertLocalFiatCentsToUsdtCents(
  localCents: number,
  countryId: LocalCountryId,
): number {
  if (localCents <= 0) return 0;
  const rate = LOCAL_COUNTRIES[countryId].unitsPerUsdt;
  return Math.max(1, Math.round(localCents / rate));
}

/** Backwards-compatible helper for COP tests/callers. */
export function convertCopCentsToUsdtCents(copCents: number): number {
  return convertLocalFiatCentsToUsdtCents(copCents, 'CO');
}

/** Parses BTC decimal string (e.g. "0,001" or "0.0025") and converts to credited USD₮ cents. */
export function parseBtcToUsdtCents(raw: string): { btcFormatted: string; usdtCents: number } | null {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,8})?$/.test(cleaned)) return null;
  const btc = Number(cleaned);
  if (!Number.isFinite(btc) || btc <= 0) return null;
  const usdtCents = Math.max(1, Math.round(btc * USD_PER_BTC * 100));
  const btcFormatted = cleaned.replace('.', ',');
  return { btcFormatted, usdtCents };
}

export function formatLocalFiatCents(localCents: number, countryId: LocalCountryId): string {
  const cfg = LOCAL_COUNTRIES[countryId];
  return `${cfg.symbol} ${formatDisplayAmount(localCents, 1)} ${cfg.currencyCode}`;
}

export function mapOptionToTopUpFlow(optionId: string): TopUpFlowId | null {
  switch (optionId) {
    case 'breb_local':
    case 'pesos_local':
      return 'pesos';
    case 'usdt_deposit':
    case 'cripto_in':
      return 'usdt';
    case 'btc_deposit':
      return 'btc';
    default:
      return null;
  }
}
