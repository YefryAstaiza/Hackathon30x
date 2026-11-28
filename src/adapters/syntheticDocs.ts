import type { SourceDocument } from '../application/ports';
import type { FieldKey } from '../domain/types';

/**
 * SYNTHETIC documents only. Names, companies and numbers are invented for the demo.
 * Each reading points to a snippet that must appear verbatim in the text.
 */
export interface SyntheticReading {
  key: FieldKey;
  snippet: string;
  value: string;
  canonical?: string;
}

export interface SyntheticDoc extends SourceDocument {
  readings: SyntheticReading[];
  hint: string;
}

export const SYNTHETIC_DOCS: SyntheticDoc[] = [
  {
    id: 'factura-0042',
    kind: 'factura',
    title: 'Factura FV-0042',
    hint: 'Emitida por ti a tu cliente',
    text: [
      'CUENTA DE COBRO / FACTURA FV-0042',
      'Emisor: Camila Rojas — Diseñadora independiente, Popayán, Colombia',
      'Cliente: Northwind Studio, LLC — Austin, TX, EE. UU.',
      'Fecha de emisión: 03/03/2026',
      'Descripción: Branding y diseño de identidad visual (entrega final)',
      'Total a pagar: USD 1.800,00',
      'Forma de pago: transferencia internacional',
      'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'Northwind Studio, LLC', value: 'Northwind Studio, LLC' },
      // Deliberate misreading for the demo: the text says 03/03/2026; the person must correct it.
      { key: 'fecha', snippet: '03/03/2026', value: '2026-03-08' },
      {
        key: 'concepto',
        snippet: 'Branding y diseño de identidad visual',
        value: 'Branding y diseño de identidad visual',
        canonical: 'diseño de marca',
      },
      { key: 'monto', snippet: 'USD 1.800,00', value: 'USD 1.800,00' },
    ],
  },
  {
    id: 'contrato-nw',
    kind: 'contrato',
    title: 'Contrato de servicios',
    hint: 'Acuerdo firmado con tu cliente',
    text: [
      'CONTRATO DE PRESTACIÓN DE SERVICIOS',
      'Entre NORTHWIND STUDIOS LLC ("el Cliente") y Camila Rojas ("la Contratista").',
      'Objeto: servicios de diseño de marca para el lanzamiento 2026.',
      'Valor total: USD 1.800,00, pagadero contra entrega de factura.',
      'Firmado el 10/01/2026.',
      'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
    ].join('\n'),
    readings: [
      // The contract itself has a typo ("STUDIOS"): a document error, not a misreading.
      // The map should suggest asking the issuer for a corrected version.
      { key: 'pagador', snippet: 'NORTHWIND STUDIOS LLC', value: 'NORTHWIND STUDIOS LLC' },
      {
        key: 'concepto',
        snippet: 'servicios de diseño de marca',
        value: 'servicios de diseño de marca',
        canonical: 'diseño de marca',
      },
      { key: 'monto', snippet: 'USD 1.800,00', value: 'USD 1.800,00' },
      { key: 'fecha', snippet: '10/01/2026', value: '2026-01-10' },
    ],
  },
  {
    id: 'comprobante-payoneer',
    kind: 'comprobante',
    title: 'Comprobante Payoneer',
    hint: 'La plataforma muestra a tu cliente',
    intermediary: 'Payoneer',
    text: [
      'Payoneer — Payment receipt',
      'Payment received from: Northwind Studio LLC',
      'Paid via Payoneer on behalf of the client',
      'Date: March 5, 2026',
      'Gross amount: US$ 1,800.00',
      'Payoneer fee: US$ 35.00',
      'Net amount credited: US$ 1,765.00',
      'SYNTHETIC DOCUMENT FOR DEMO PURPOSES',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'Northwind Studio LLC', value: 'Northwind Studio LLC' },
      { key: 'fecha', snippet: 'March 5, 2026', value: '2026-03-05' },
      { key: 'monto', snippet: 'US$ 1,765.00', value: 'US$ 1,765.00' },
    ],
  },
  {
    id: 'comprobante-solo-plataforma',
    kind: 'comprobante',
    title: 'Comprobante sin cliente',
    hint: 'Solo figura la plataforma',
    intermediary: 'Payoneer',
    text: [
      'Transferencia recibida',
      'Ordenante: Payoneer Inc.',
      'Fecha: 05/03/2026',
      'Monto acreditado: USD 1.765,00',
      'Referencia: PYN-77812',
      'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'Payoneer Inc.', value: 'Payoneer Inc.' },
      { key: 'fecha', snippet: '05/03/2026', value: '2026-03-05' },
      { key: 'monto', snippet: 'USD 1.765,00', value: 'USD 1.765,00' },
    ],
  },
];
