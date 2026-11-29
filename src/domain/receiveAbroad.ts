import { publishedFee } from './rails';
import { formatDisplayAmount } from '../ui/shortcuts/shortcutsData';

export type ReceiveAbroadFlowId = 'payoneer' | 'airtm' | 'us_account' | 'eu_sepa';

export interface WalletPullSummary {
  grossCents: number;
  feeCents: number;
  netCents: number;
  feeLabel: string;
}

export function calculateWalletPull(
  grossCents: number,
  platform: 'payoneer' | 'airtm',
): WalletPullSummary {
  if (platform === 'payoneer') {
    const fee = publishedFee({ cents: grossCents, currency: 'USD' }, 'payoneer');
    const feeCents = fee ? fee.cents : Math.round(grossCents * 0.04);
    const netCents = Math.max(0, grossCents - feeCents);
    return {
      grossCents,
      feeCents,
      netCents,
      feeLabel: 'Comisión publicada (4%)',
    };
  }

  return {
    grossCents,
    feeCents: 0,
    netCents: grossCents,
    feeLabel: 'Comisión belo (0% · paridad 1:1)',
  };
}

export function formatUsdCents(cents: number): string {
  return `US$ ${formatDisplayAmount(cents, 1)}`;
}

export function formatUsdtCents(cents: number): string {
  return `${formatDisplayAmount(cents, 1)} USD₮`;
}

export interface CredentialRow {
  id: string;
  label: string;
  value: string;
  mono?: boolean;
}

export const US_CREDENTIAL_ROWS: CredentialRow[] = [
  { id: 'holder', label: 'Titular (Beneficiary)', value: 'Camila Andrade' },
  { id: 'bank', label: 'Banco en EE. UU.', value: 'Lead Bank, N.A.' },
  { id: 'routing', label: 'Routing Number (ABA)', value: '101019644', mono: true },
  { id: 'account', label: 'Account Number', value: '218490312847', mono: true },
  { id: 'type', label: 'Tipo de cuenta', value: 'Checking (Corriente)' },
  { id: 'address', label: 'Dirección del banco', value: '1801 Main St, Kansas City, MO 64108' },
];

export const SEPA_CREDENTIAL_ROWS: CredentialRow[] = [
  { id: 'holder', label: 'Titular (Account Holder)', value: 'Camila Andrade' },
  { id: 'iban', label: 'Código IBAN', value: 'DE89 3704 0044 0532 0130 00', mono: true },
  { id: 'bic', label: 'Código BIC / SWIFT', value: 'COBADEFFXXX', mono: true },
  { id: 'bank', label: 'Entidad SEPA', value: 'Banking Circle S.A. (Zona Euro)' },
];

export function formatCredentialsCopyBlock(
  title: string,
  rows: CredentialRow[],
  extraLine?: string,
): string {
  const lines = [title, ...rows.map((r) => `${r.label}: ${r.value}`)];
  if (extraLine) lines.push(extraLine);
  return lines.join('\n');
}

export function mapOptionToReceiveFlow(optionId: string): ReceiveAbroadFlowId | null {
  switch (optionId) {
    case 'payoneer_withdraw':
    case 'payoneer':
      return 'payoneer';
    case 'airtm_withdraw':
      return 'airtm';
    case 'us_account':
    case 'ach_usd':
      return 'us_account';
    case 'eu_sepa_account':
      return 'eu_sepa';
    default:
      return null;
  }
}
