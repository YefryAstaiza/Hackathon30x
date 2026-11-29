import { describe, expect, it } from 'vitest';
import {
  BASE_BALANCE_USDT_CENTS,
  DISPLAY_CURRENCIES,
  formatDisplayAmount,
  HOME_SHORTCUTS,
  HUB_DEFINITIONS,
  SHORTCUT_SECTIONS,
} from './shortcutsData';

describe('Centralized belo shortcuts', () => {
  it('exposes the 6 Home shortcuts without duplicating Escanear QR', () => {
    expect(HOME_SHORTCUTS.map((s) => s.label)).toEqual([
      'Giro global',
      'Enviar USDT',
      'Pagar en LATAM',
      'Expediente de cobro',
      'Alcancía',
      'Recargar',
    ]);
    expect(HOME_SHORTCUTS.some((s) => s.label.toLowerCase().includes('escanear'))).toBe(false);
    const expediente = HOME_SHORTCUTS.find((s) => s.label === 'Expediente de cobro');
    expect(expediente?.isNew).toBe(true);
    expect(expediente?.action).toEqual({ type: 'expediente' });
  });

  it('organizes the 13 centralized shortcuts into 3 blocks (4, 4 and 5 items)', () => {
    expect(SHORTCUT_SECTIONS).toHaveLength(3);
    expect(SHORTCUT_SECTIONS.map((s) => s.title)).toEqual([
      'Cobrar y recargar',
      'Cruzar fronteras y viajar',
      'Usar y proteger tu dinero',
    ]);
    expect(SHORTCUT_SECTIONS.map((s) => s.items.length)).toEqual([4, 4, 5]);

    const allItems = SHORTCUT_SECTIONS.flatMap((s) => s.items);
    expect(allItems).toHaveLength(13);
    const labels = allItems.map((i) => i.label);
    expect(new Set(labels).size).toBe(13);

    const newItems = allItems.filter((i) => i.isNew).map((i) => i.label);
    expect(newItems).toEqual(['Expediente de cobro', 'Escudo en vivo', 'Después del cobro']);

    expect(SHORTCUT_SECTIONS[0].items.map((i) => i.label)).toEqual([
      'Expediente de cobro',
      'Recibir del exterior',
      'Recargar fondos',
      'Cobrar a clientes',
    ]);
  });

  it('maps every hub shortcut action to a valid hub definition with options', () => {
    const allActions = [
      ...HOME_SHORTCUTS.map((s) => s.action),
      ...SHORTCUT_SECTIONS.flatMap((sec) => sec.items.map((i) => i.action)),
    ];

    for (const action of allActions) {
      if (action.type === 'hub') {
        const def = HUB_DEFINITIONS[action.hubId];
        expect(def).toBeDefined();
        expect(def.options.length).toBeGreaterThanOrEqual(2);
      }
    }

    expect(HUB_DEFINITIONS.giro_global.protectsOnCall).toBe(true);
    expect(HUB_DEFINITIONS.modo_viajero.options.map((o) => o.title)).toEqual([
      'Comprar eSIM',
      'Hospedajes 60% OFF (belo Travel)',
      'Gift Card Transporte',
    ]);
  });

  it('describes LATAM payments as a fictional demo without outdated universal-payment claims', () => {
    const latamHub = HUB_DEFINITIONS.pagar_latam;
    const copy = [
      latamHub.consolidatedBadge,
      latamHub.description,
      ...latamHub.options.flatMap((option) => [option.title, option.subtitle, option.meta ?? '']),
    ].join(' ');

    expect(copy).not.toMatch(/cualquier QR|toda la región|Conversión instantánea|Unifica 3 medios|USD₮|CPF, CNPJ/i);
    expect(latamHub.options.find((option) => option.id === 'belo_air')?.meta).toBe('Simulación NFC');
    expect(latamHub.options.find((option) => option.id === 'pix_brasil')?.subtitle).toContain('llave de ejemplo');
  });

  it('uses neutral copy without repeated simulation labels for crypto transfers', () => {
    const cryptoHub = HUB_DEFINITIONS.enviar_cripto;
    const copy = [
      cryptoHub.consolidatedBadge,
      cryptoHub.description,
      ...cryptoHub.options.flatMap((option) => [option.title, option.subtitle, option.meta ?? '']),
    ].join(' ');

    expect(cryptoHub.options.map((option) => option.id)).toEqual([
      'belotag_send',
      'usdt_send',
      'btc_send',
    ]);
    expect(copy).not.toMatch(/0% comisión|inmediato|instantánea|en segundos|gratis|selector inteligente de red/i);
    expect(copy).not.toContain('Simulación');
    expect(copy).toContain('No conecta billeteras ni blockchains');
  });

  it('formats display currencies cleanly from the 1.728,00 USD₮ base balance', () => {
    expect(DISPLAY_CURRENCIES.map((c) => c.code)).toEqual([
      'USD₮',
      'COLt',
      'BRLt',
      'EUR',
      'MEXt',
      'CHLt',
      'BOLt',
      'ARGt',
      'PERt',
    ]);
    expect(formatDisplayAmount(BASE_BALANCE_USDT_CENTS, 1)).toBe('1.728,00');
    expect(formatDisplayAmount(BASE_BALANCE_USDT_CENTS, 4200)).toBe('7.257.600,00');
  });

  it('keeps Mis alcancías copy to what belo publishes (no daily yield claim)', () => {
    const text = HUB_DEFINITIONS.mis_alcancias.options
      .flatMap((o) => [o.title, o.subtitle, o.meta ?? ''])
      .join(' ')
      .toLowerCase();
    expect(text).not.toContain('rendimiento diario');
    expect(text).not.toContain('rendimientos activos');
    expect(text).toContain('rendimientos si los activas');
  });
});
