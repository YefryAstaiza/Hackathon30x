import { formatDisplayAmount } from '../ui/shortcuts/shortcutsData';

export type LinkCurrencyCode = 'COP' | 'USD' | 'USDT' | 'BRL' | 'MXN' | 'CLP' | 'BOB';

export type PayerCurrencyCode = Exclude<LinkCurrencyCode, 'USDT'>;

export interface PaymentProviderOption {
  id: string;
  name: string;
  subtitle: string;
  feeBadge: string;
  speedBadge: string;
  banks?: string[];
  personTypeSelector?: boolean;
  docLabel: string;
  docPlaceholder: string;
  docNumeric?: boolean;
  contactLabel: string;
  contactPlaceholder: string;
  contactType: 'tel' | 'email' | 'text';
  securityHint: string;
}

export interface LinkCurrencyInfo {
  code: LinkCurrencyCode;
  symbol: string;
  name: string;
  countryLabel: string;
  unitsPerUsd: number;
  providers: PaymentProviderOption[];
}

export const LINK_CURRENCIES: Record<LinkCurrencyCode, LinkCurrencyInfo> = {
  USDT: {
    code: 'USDT',
    symbol: 'USD₮',
    name: 'Dólar digital (USD₮)',
    countryLabel: 'Global (USD₮)',
    unitsPerUsd: 1,
    providers: [
      {
        id: 'usdt_wallet',
        name: 'Billetera USD₮ o saldo belo',
        subtitle: 'Transferencia inmediata por red cripto o $belotag',
        feeBadge: 'Sin comisión interna',
        speedBadge: 'Inmediata',
        docLabel: 'Alias o identificación',
        docPlaceholder: 'Ej. $usuario o ID',
        contactLabel: 'Correo para comprobante',
        contactPlaceholder: 'nombre@correo.com',
        contactType: 'email',
        securityHint: 'Nunca solicitaremos tu frase semilla ni claves privadas.',
      },
    ],
  },
  COP: {
    code: 'COP',
    symbol: '$',
    name: 'Pesos colombianos',
    countryLabel: 'Colombia — Pesos (COP)',
    unitsPerUsd: 4200,
    providers: [
      {
        id: 'bancolombia',
        name: 'Bancolombia',
        subtitle: 'Botón Bancolombia (Ahorros o Corriente)',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        personTypeSelector: true,
        docLabel: 'Cédula o NIT',
        docPlaceholder: 'Ej. 1061789432',
        docNumeric: true,
        contactLabel: 'Celular registrado en Bancolombia',
        contactPlaceholder: 'Ej. 300 123 4567',
        contactType: 'tel',
        securityHint: 'Autorizarás el envío con tu Clave Dinámica en la App Bancolombia. Nunca ingreses tu clave principal aquí.',
      },
      {
        id: 'pse',
        name: 'PSE',
        subtitle: 'Débito desde cualquier banco o billetera en Colombia',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        banks: ['Davivienda', 'Banco de Bogotá', 'Nequi', 'Nu Colombia', 'BBVA Colombia', 'Scotiabank Colpatria'],
        personTypeSelector: true,
        docLabel: 'Número de documento (CC / NIT)',
        docPlaceholder: 'Ej. 1061789432',
        docNumeric: true,
        contactLabel: 'Correo registrado en PSE',
        contactPlaceholder: 'correo@ejemplo.com',
        contactType: 'email',
        securityHint: 'Verificamos tu identidad en PSE antes de redirigirte a la sucursal oficial de tu banco.',
      },
      {
        id: 'bre_b',
        name: 'Bre-B',
        subtitle: 'Pago inmediato con llave interoperable',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        docLabel: 'Cédula de ciudadanía',
        docPlaceholder: 'Ej. 1061789432',
        docNumeric: true,
        contactLabel: 'Tu llave Bre-B o celular',
        contactPlaceholder: 'Ej. @laura o 310 456 7890',
        contactType: 'text',
        securityHint: 'Confirmarás la operación desde la entidad donde tienes registrada tu llave Bre-B.',
      },
      {
        id: 'daviplata',
        name: 'Daviplata',
        subtitle: 'Pago directo desde tu billetera Daviplata',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        docLabel: 'Número de Cédula',
        docPlaceholder: 'Ej. 1061789432',
        docNumeric: true,
        contactLabel: 'Número celular Daviplata',
        contactPlaceholder: 'Ej. 310 456 7890',
        contactType: 'tel',
        securityHint: 'Te enviaremos una notificación de aprobación a tu celular registrado en Daviplata.',
      },
    ],
  },
  USD: {
    code: 'USD',
    symbol: 'US$',
    name: 'Dólares estadounidenses',
    countryLabel: 'EE. UU. — Dólares (USD)',
    unitsPerUsd: 1,
    providers: [
      {
        id: 'cash_app',
        name: 'Cash App',
        subtitle: 'Pago directo desde tu saldo o cuenta vinculada',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        docLabel: 'Tu $cashtag',
        docPlaceholder: 'Ej. $johnmiller',
        contactLabel: 'Correo para el comprobante',
        contactPlaceholder: 'billing@company.com',
        contactType: 'email',
        securityHint: 'Aprobarás la solicitud directamente en tu aplicación de Cash App.',
      },
      {
        id: 'fednow',
        name: 'FedNow Instant',
        subtitle: 'Transferencia bancaria instantánea en EE. UU.',
        feeBadge: 'Comisión riel: 3 USD',
        speedBadge: 'Inmediata',
        banks: ['JPMorgan Chase', 'Bank of America', 'Wells Fargo', 'Mercury', 'Citibank'],
        docLabel: 'Routing Number (ABA)',
        docPlaceholder: 'Ej. 021000021',
        docNumeric: true,
        contactLabel: 'Correo corporativo o personal',
        contactPlaceholder: 'finance@northwind.io',
        contactType: 'email',
        securityHint: 'Se registran los datos del ordenante para el respaldo documental del cobro.',
      },
      {
        id: 'ach',
        name: 'Transferencia ACH',
        subtitle: 'Cuenta bancaria personal o de empresa en EE. UU.',
        feeBadge: 'Comisión riel: 3 USD',
        speedBadge: '2–4 días hábiles',
        banks: ['Mercury', 'JPMorgan Chase', 'Bank of America', 'Relay', 'Wells Fargo'],
        docLabel: 'Routing Number (ABA)',
        docPlaceholder: 'Ej. 021000021',
        docNumeric: true,
        contactLabel: 'Correo para comprobante',
        contactPlaceholder: 'finance@northwind.io',
        contactType: 'email',
        securityHint: 'Nunca solicitamos tus credenciales bancarias; la orden se autoriza vía ACH seguro.',
      },
    ],
  },
  BRL: {
    code: 'BRL',
    symbol: 'R$',
    name: 'Reales brasileños',
    countryLabel: 'Brasil — Reales (BRL)',
    unitsPerUsd: 5.7,
    providers: [
      {
        id: 'pix',
        name: 'Pix instantáneo',
        subtitle: 'QR o Pix Copia y Pega desde cualquier banco en Brasil',
        feeBadge: 'Comisión: 0%',
        speedBadge: 'Inmediata',
        docLabel: 'CPF o CNPJ del pagador',
        docPlaceholder: 'Ej. 12345678900',
        docNumeric: true,
        contactLabel: 'Correo para el comprobante',
        contactPlaceholder: 'pagos@empresa.com.br',
        contactType: 'email',
        securityHint: 'El CPF/CNPJ valida la titularidad del pago ante el Banco Central de Brasil.',
      },
    ],
  },
  MXN: {
    code: 'MXN',
    symbol: 'MX$',
    name: 'Pesos mexicanos',
    countryLabel: 'México — Pesos (MXN)',
    unitsPerUsd: 20.2,
    providers: [
      {
        id: 'clabe_spei',
        name: 'Transferencia CLABE (SPEI)',
        subtitle: 'Desde cualquier banca móvil en México',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        banks: ['BBVA México', 'Banorte', 'Nu México', 'Santander México', 'Citibanamex'],
        docLabel: 'RFC o CURP del ordenante',
        docPlaceholder: 'Ej. XAXX010101000',
        contactLabel: 'Correo electrónico',
        contactPlaceholder: 'pagos@empresa.mx',
        contactType: 'email',
        securityHint: 'Se genera una CLABE referenciada única para conciliar tu transferencia SPEI al instante.',
      },
    ],
  },
  CLP: {
    code: 'CLP',
    symbol: 'CL$',
    name: 'Pesos chilenos',
    countryLabel: 'Chile — Pesos (CLP)',
    unitsPerUsd: 970,
    providers: [
      {
        id: 'webpay',
        name: 'Webpay (Transbank)',
        subtitle: 'Débito Redcompra o prepago local',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        banks: ['BancoEstado', 'Banco de Chile', 'Santander Chile', 'BCI'],
        docLabel: 'RUT del pagador',
        docPlaceholder: 'Ej. 12.345.678-9',
        contactLabel: 'Correo electrónico',
        contactPlaceholder: 'cliente@correo.cl',
        contactType: 'email',
        securityHint: 'Autorizarás la transacción en el portal oficial de Webpay / tu banco.',
      },
      {
        id: 'transfer_cl',
        name: 'Transferencia bancaria',
        subtitle: 'Pago directo desde cuenta corriente o CuentaRUT',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        banks: ['BancoEstado (CuentaRUT)', 'Banco de Chile', 'Santander Chile', 'Itaú Chile'],
        docLabel: 'RUT del titular',
        docPlaceholder: 'Ej. 12.345.678-9',
        contactLabel: 'Correo electrónico',
        contactPlaceholder: 'cliente@correo.cl',
        contactType: 'email',
        securityHint: 'El RUT permite verificar automáticamente tu transferencia bancaria.',
      },
    ],
  },
  BOB: {
    code: 'BOB',
    symbol: 'Bs',
    name: 'Bolivianos',
    countryLabel: 'Bolivia — Bolivianos (BOB)',
    unitsPerUsd: 6.96,
    providers: [
      {
        id: 'qr_simple_bo',
        name: 'Pago QR Simple',
        subtitle: 'Interoperable con todos los bancos de Bolivia',
        feeBadge: 'Sin comisión',
        speedBadge: 'Inmediata',
        banks: ['Banco Unión', 'Banco Nacional de Bolivia (BNB)', 'Mercantil Santa Cruz', 'BCP Bolivia'],
        docLabel: 'Carnet de Identidad (CI) o NIT',
        docPlaceholder: 'Ej. 4829104',
        docNumeric: true,
        contactLabel: 'Celular o correo',
        contactPlaceholder: 'Ej. 70012345',
        contactType: 'text',
        securityHint: 'Escanea o aprueba el cobro desde la app móvil de tu banco boliviano.',
      },
    ],
  },
};

export const CREATOR_CURRENCY_ORDER: LinkCurrencyCode[] = [
  'COP',
  'USDT',
  'USD',
  'MXN',
  'CLP',
  'BOB',
  'BRL',
];

export const PAYER_CURRENCY_ORDER: PayerCurrencyCode[] = [
  'COP',
  'USD',
  'BRL',
  'MXN',
  'CLP',
  'BOB',
];

export interface PaymentLinkPayload {
  recipientHandle: string;
  recipientName: string;
  amountCents: number;
  currency: LinkCurrencyCode;
  concept: string;
}

/** Parses human numeric input such as "25000", "25.000", or "1800,50" into integer cents. */
export function parseHumanAmountToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '');
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

/** Converts `amountCents` from `from` currency into integer cents of `to` currency without drift when equal. */
export function convertLinkAmountCents(
  amountCents: number,
  from: LinkCurrencyCode,
  to: LinkCurrencyCode,
): number {
  if (from === to) return amountCents;
  const fromRate = LINK_CURRENCIES[from].unitsPerUsd;
  const toRate = LINK_CURRENCIES[to].unitsPerUsd;
  const inUsdCents = amountCents / fromRate;
  return Math.max(1, Math.round(inUsdCents * toRate));
}

export function formatLinkMoney(amountCents: number, code: LinkCurrencyCode): string {
  const formatted = formatDisplayAmount(amountCents, 1);
  return code === 'USDT' ? `${formatted} USD₮` : `${LINK_CURRENCIES[code].symbol} ${formatted} ${code}`;
}

export function buildPaymentLinkUrl(originAndPath: string, payload: PaymentLinkPayload): string {
  const params = new URLSearchParams();
  params.set('cobro', '1');
  params.set('u', payload.recipientHandle);
  params.set('n', payload.recipientName);
  params.set('m', String(payload.amountCents));
  params.set('c', payload.currency);
  if (payload.concept.trim()) {
    params.set('s', payload.concept.trim());
  }
  const base = originAndPath.replace(/\?.*$/, '');
  return `${base}?${params.toString()}`;
}

export function parsePaymentLinkSearch(search: string): PaymentLinkPayload | null {
  const params = new URLSearchParams(search);
  if (params.get('cobro') !== '1') return null;

  const rawCents = Number(params.get('m'));
  const rawCurrency = (params.get('c') ?? 'COP').toUpperCase() as LinkCurrencyCode;
  if (!Number.isFinite(rawCents) || rawCents <= 0 || !(rawCurrency in LINK_CURRENCIES)) {
    return null;
  }

  return {
    recipientHandle: params.get('u')?.trim() || '$camila.disena',
    recipientName: params.get('n')?.trim() || 'Camila Andrade',
    amountCents: Math.round(rawCents),
    currency: rawCurrency,
    concept: params.get('s')?.trim() || 'Servicios profesionales',
  };
}
