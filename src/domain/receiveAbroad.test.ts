import { describe, expect, it } from 'vitest';
import {
  calculateWalletPull,
  formatCredentialsCopyBlock,
  mapOptionToReceiveFlow,
  SEPA_CREDENTIAL_ROWS,
  US_CREDENTIAL_ROWS,
} from './receiveAbroad';

describe('Recibir del exterior domain', () => {
  it('calculates exact 4% published Payoneer fee matching Camila 1.800 -> 1.728 USD₮ case', () => {
    const res = calculateWalletPull(180000, 'payoneer');
    expect(res.grossCents).toBe(180000);
    expect(res.feeCents).toBe(7200);
    expect(res.netCents).toBe(172800);
  });

  it('calculates 1:1 Airtm transfer with 0% extra belo fee', () => {
    const res = calculateWalletPull(45000, 'airtm');
    expect(res.feeCents).toBe(0);
    expect(res.netCents).toBe(45000);
  });

  it('maps all 4 Recibir del exterior options to their interactive flows', () => {
    expect(mapOptionToReceiveFlow('payoneer_withdraw')).toBe('payoneer');
    expect(mapOptionToReceiveFlow('airtm_withdraw')).toBe('airtm');
    expect(mapOptionToReceiveFlow('us_account')).toBe('us_account');
    expect(mapOptionToReceiveFlow('eu_sepa_account')).toBe('eu_sepa');
  });

  it('formats US and SEPA credential blocks with ABA/Account and IBAN/BIC', () => {
    const usBlock = formatCredentialsCopyBlock('USD', US_CREDENTIAL_ROWS);
    expect(usBlock).toContain('Routing Number (ABA): 101019644');
    expect(usBlock).toContain('Account Number: 218490312847');

    const sepaBlock = formatCredentialsCopyBlock('EUR', SEPA_CREDENTIAL_ROWS);
    expect(sepaBlock).toContain('DE89 3704 0044 0532 0130 00');
    expect(sepaBlock).toContain('COBADEFFXXX');
  });
});
