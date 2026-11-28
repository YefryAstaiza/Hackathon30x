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
    title: 'Cuenta de cobro FV-0042',
    hint: 'Emitida por ti a tu cliente',
    text: [
      'CUENTA DE COBRO / INVOICE FV-0042',
      'Emisor: Camila Rojas — Diseñadora independiente, Popayán, Colombia',
      'Cliente: Northwind Studio, LLC — Austin, TX, EE. UU.',
      'Fecha de emisión: 03/03/2026',
      'Descripción: Branding y diseño de identidad visual (entrega final)',
      'Total a pagar: USD 1.800,00',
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
    title: 'Contract / Contrato',
    hint: 'Acuerdo firmado con tu cliente',
    text: [
      'SERVICES AGREEMENT / CONTRATO DE PRESTACIÓN DE SERVICIOS',
      'Between NORTHWIND STUDIOS LLC ("Client") and Camila Rojas ("Contractor").',
      'Scope: brand design services (servicios de diseño de marca).',
      'Fee: USD 1.800,00, payable upon invoice.',
      'Signed on 10/01/2026.',
      'SYNTHETIC DOCUMENT FOR DEMO PURPOSES',
    ].join('\n'),
    readings: [
      // The contract itself has a typo ("STUDIOS"): a document error, not a misreading.
      // The map should suggest asking the issuer for a corrected version.
      { key: 'pagador', snippet: 'NORTHWIND STUDIOS LLC', value: 'NORTHWIND STUDIOS LLC' },
      { key: 'concepto', snippet: 'brand design services', value: 'brand design services', canonical: 'diseño de marca' },
      { key: 'monto', snippet: 'USD 1.800,00', value: 'USD 1.800,00' },
      { key: 'fecha', snippet: '10/01/2026', value: '2026-01-10' },
    ],
  },
  {
    id: 'comprobante-payoneer',
    kind: 'comprobante',
    title: 'Acreditación: retiro desde Payoneer',
    hint: 'Payoneer → belo, menciona a tu cliente',
    intermediary: 'Payoneer',
    rail: 'payoneer',
    payerKind: 'empresa',
    text: [
      'Comprobante de acreditación',
      'Origen: retiro desde Payoneer',
      'Pago recibido en Payoneer de: Northwind Studio LLC',
      'Fecha de acreditación: 05/03/2026',
      'Monto retirado: USD 1.800,00',
      'Comisión del servicio (4%): USD 72,00',
      'Acreditado: 1.728,00 USDC',
      'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'Northwind Studio LLC', value: 'Northwind Studio LLC' },
      { key: 'fecha', snippet: '05/03/2026', value: '2026-03-05' },
      { key: 'monto', snippet: '1.728,00 USDC', value: '1.728,00 USDC' },
    ],
  },
  {
    id: 'comprobante-ach',
    kind: 'comprobante',
    title: 'Transferencia ACH',
    hint: 'Tu cliente pagó directo por ACH',
    rail: 'ach',
    payerKind: 'empresa',
    text: [
      'Transferencia ACH recibida — cuenta en dólares',
      'Ordenante: Northwind Studio LLC',
      'Fecha: 03/03/2026',
      'Monto enviado: USD 1.800,00',
      'Comisión ACH: USD 3,00',
      'Acreditado: 1.797,00 USDC',
      'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'Northwind Studio LLC', value: 'Northwind Studio LLC' },
      { key: 'fecha', snippet: '03/03/2026', value: '2026-03-03' },
      { key: 'monto', snippet: '1.797,00 USDC', value: '1.797,00 USDC' },
    ],
  },
  {
    id: 'comprobante-solo-plataforma',
    kind: 'comprobante',
    title: 'Comprobante sin cliente',
    hint: 'Solo figura la plataforma',
    intermediary: 'Payoneer',
    rail: 'payoneer',
    payerKind: 'empresa',
    text: [
      'Transferencia recibida',
      'Ordenante: Payoneer Inc.',
      'Fecha: 05/03/2026',
      'Acreditado: 1.728,00 USDC',
      'Referencia: PYN-77812',
      'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'Payoneer Inc.', value: 'Payoneer Inc.' },
      { key: 'fecha', snippet: '05/03/2026', value: '2026-03-05' },
      { key: 'monto', snippet: '1.728,00 USDC', value: '1.728,00 USDC' },
    ],
  },
  {
    id: 'comprobante-tercero',
    kind: 'comprobante',
    title: 'Pago de un tercero',
    hint: 'Pagó una persona que no es tu cliente, y de más',
    rail: 'ach',
    payerKind: 'persona',
    text: [
      'Transferencia ACH recibida — cuenta en dólares',
      'Ordenante: John Miller',
      'Fecha: 03/03/2026',
      'Monto enviado: USD 2.300,00',
      'Comisión ACH: USD 3,00',
      'Acreditado: 2.297,00 USDC',
      'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'John Miller', value: 'John Miller' },
      { key: 'fecha', snippet: '03/03/2026', value: '2026-03-03' },
      { key: 'monto', snippet: '2.297,00 USDC', value: '2.297,00 USDC' },
    ],
  },
];
