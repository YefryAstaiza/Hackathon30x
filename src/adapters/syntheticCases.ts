import type { DocumentExtractor, SourceDocument } from '../application/ports';
import type { CaseDocument, DocKind, FieldKey } from '../domain/types';

/**
 * SYNTHETIC data only. Camila Andrade, Northwind Digital LLC and every amount are invented for the demo.
 * Each reading points to a snippet that must appear verbatim in the document text.
 */
export interface SyntheticReading {
  key: FieldKey;
  snippet: string;
  value: string;
  canonical?: string;
}

export interface SyntheticDoc extends SourceDocument {
  readings: SyntheticReading[];
}

export type CaseId = 'camila_parcial' | 'camila_bridge' | 'camila_fraude' | 'camila_limpio';

export interface SyntheticCase {
  id: CaseId;
  label: string;
  description: string;
  docs: SyntheticDoc[];
}

const UXUI = 'diseño UX/UI y desarrollo web';

function contrato(caseId: CaseId): SyntheticDoc {
  return {
    id: `${caseId}-contrato`,
    kind: 'contrato',
    title: 'Contractor_Agreement_Northwind_2026.pdf',
    text: [
      'CONTRACTOR AGREEMENT — Effective date: October 1, 2026.',
      'Section 3. Compensation: Client (Northwind Digital LLC, Austin TX) agrees to pay Contractor (Camila Andrade, Popayán, Colombia) a total fee of USD $1,800.00 for UX/UI Design & Frontend Web Development services.',
      'SYNTHETIC DOCUMENT FOR DEMO PURPOSES',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'Northwind Digital LLC', value: 'Northwind Digital LLC' },
      { key: 'monto', snippet: 'USD $1,800.00', value: 'USD $1,800.00' },
      { key: 'fecha', snippet: 'October 1, 2026', value: '2026-10-01' },
      { key: 'concepto', snippet: 'UX/UI Design & Frontend Web Development services', value: 'Diseño UX/UI y desarrollo frontend de plataforma web', canonical: UXUI },
    ],
  };
}

function cuentaDeCobro(caseId: CaseId, amount: string, concept: string): SyntheticDoc {
  return {
    id: `${caseId}-factura`,
    kind: 'factura',
    title: 'Cuenta_de_Cobro_014_Camila.pdf',
    text: [
      'CUENTA DE COBRO No. 014 — Ciudad: Popayán, Cauca. Fecha: 24/10/2026.',
      `NORTHWIND DIGITAL LLC debe a CAMILA ANDRADE la suma de ${amount} por concepto de: ${concept}.`,
      'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
    ].join('\n'),
    readings: [
      { key: 'pagador', snippet: 'NORTHWIND DIGITAL LLC', value: 'Northwind Digital LLC' },
      { key: 'monto', snippet: amount, value: amount },
      { key: 'fecha', snippet: '24/10/2026', value: '2026-10-24' },
      { key: 'concepto', snippet: concept, value: concept, canonical: UXUI },
    ],
  };
}

export const SYNTHETIC_CASES: SyntheticCase[] = [
  {
    id: 'camila_parcial',
    label: 'Pago parcial',
    description: 'Contrato por USD 1.800, cuenta de cobro por USD 1.600 (sprints 1 y 2) y un ACH que llega con −3 USD.',
    docs: [
      contrato('camila_parcial'),
      cuentaDeCobro('camila_parcial', 'USD $1,600.00', 'Entregable Sprint 1 y 2 - Diseño UX/UI plataforma web'),
      {
        id: 'camila_parcial-comprobante',
        kind: 'comprobante',
        title: 'Voucher_ACH_Transfer_Bridge.pdf',
        rail: 'ach',
        payerKind: 'empresa',
        text: [
          'ACH CREDIT RECEIVED — Date: 2026-10-25',
          'Originator: NORTHWIND DIGITAL LLC | Gross Amount Sent: USD $1,600.00 | ACH fee: USD $3.00 | Net credited: USD $1,597.00',
          'Rail: Bridge Ventures Inc. (belo USD account) | Memo/Reference: [EMPTY]',
          'SYNTHETIC DOCUMENT FOR DEMO PURPOSES',
        ].join('\n'),
        readings: [
          { key: 'pagador', snippet: 'NORTHWIND DIGITAL LLC', value: 'Northwind Digital LLC' },
          { key: 'monto', snippet: 'USD $1,597.00', value: 'USD $1,597.00' },
          { key: 'fecha', snippet: '2026-10-25', value: '2026-10-25' },
        ],
      },
    ],
  },
  {
    id: 'camila_bridge',
    label: 'Comisión ACH',
    description: 'Todo por USD 1.800; la acreditación en belo llega con 1.797 USDC por la comisión ACH.',
    docs: [
      contrato('camila_bridge'),
      cuentaDeCobro('camila_bridge', 'USD $1,800.00', 'Diseño UX/UI plataforma web - Proyecto completo'),
      {
        id: 'camila_bridge-comprobante',
        kind: 'comprobante',
        title: 'Liquidacion_Bridge_USDC_Belo.pdf',
        rail: 'ach',
        payerKind: 'empresa',
        text: [
          'Liquidación de depósito — Cuenta en dólares belo',
          'Fecha de acreditación: 2026-10-26',
          'Ordenante: Northwind Digital LLC | Vía: ACH',
          'Monto enviado: USD $1,800.00 | Comisión ACH: USD $3.00 | Acreditado: 1,797.00 USDC',
          'Referencia: Payroll / Contractor UI Design',
          'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
        ].join('\n'),
        readings: [
          { key: 'pagador', snippet: 'Northwind Digital LLC', value: 'Northwind Digital LLC' },
          { key: 'monto', snippet: '1,797.00 USDC', value: '1,797.00 USDC' },
          { key: 'fecha', snippet: '2026-10-26', value: '2026-10-26' },
          { key: 'concepto', snippet: 'Payroll / Contractor UI Design', value: 'Payroll / Contractor UI Design', canonical: UXUI },
        ],
      },
    ],
  },
  {
    id: 'camila_fraude',
    label: 'Alerta de fraude',
    description: 'Un tercero desconocido envía USD 2.400 por ACH: USD 600 más de lo cobrado y sin concepto.',
    docs: [
      contrato('camila_fraude'),
      cuentaDeCobro('camila_fraude', 'USD $1,800.00', 'Diseño UX/UI plataforma web - Proyecto completo'),
      {
        id: 'camila_fraude-comprobante',
        kind: 'comprobante',
        title: 'Transferencia_Tercero_Desconocido.pdf',
        rail: 'ach',
        payerKind: 'persona',
        text: [
          'Transferencia ACH recibida — Fecha: 2026-10-25',
          'Ordenante: Carlos Alberto Méndez (Cuenta Personal)',
          'Monto acreditado: USD $2,400.00',
          'Concepto: [vacío]',
          'DOCUMENTO SINTÉTICO PARA DEMOSTRACIÓN',
        ].join('\n'),
        readings: [
          { key: 'pagador', snippet: 'Carlos Alberto Méndez (Cuenta Personal)', value: 'Carlos Alberto Méndez (Cuenta Personal)' },
          { key: 'monto', snippet: 'USD $2,400.00', value: 'USD $2,400.00' },
          { key: 'fecha', snippet: '2026-10-25', value: '2026-10-25' },
        ],
      },
    ],
  },
  {
    id: 'camila_limpio',
    label: 'Todo coincide',
    description: 'Contrato en inglés, cuenta de cobro en español y comprobante ACH: los 4 datos se respaldan.',
    docs: [
      contrato('camila_limpio'),
      cuentaDeCobro('camila_limpio', 'USD $1,800.00', 'Diseño UX/UI y desarrollo frontend de plataforma web'),
      {
        id: 'camila_limpio-comprobante',
        kind: 'comprobante',
        title: 'Voucher_ACH_Transfer_Bridge.pdf',
        rail: 'ach',
        payerKind: 'empresa',
        text: [
          'ACH CREDIT RECEIVED — Date: 2026-10-25',
          'Originator: NORTHWIND DIGITAL LLC | Gross Amount Sent: USD $1,800.00',
          'Memo/Reference: Invoice 014 - UX/UI Design & Frontend Development',
          'SYNTHETIC DOCUMENT FOR DEMO PURPOSES',
        ].join('\n'),
        readings: [
          { key: 'pagador', snippet: 'NORTHWIND DIGITAL LLC', value: 'Northwind Digital LLC' },
          { key: 'monto', snippet: 'USD $1,800.00', value: 'USD $1,800.00' },
          { key: 'fecha', snippet: '2026-10-25', value: '2026-10-25' },
          { key: 'concepto', snippet: 'UX/UI Design & Frontend Development', value: 'UX/UI Design & Frontend Development', canonical: UXUI },
        ],
      },
    ],
  },
];

export function findSyntheticDoc(id: string): SyntheticDoc | undefined {
  return SYNTHETIC_CASES.flatMap((c) => c.docs).find((d) => d.id === id);
}

/** The example file a person can "upload" for a given case and document kind. */
export function exampleFor(caseId: CaseId, kind: DocKind): SyntheticDoc | undefined {
  return SYNTHETIC_CASES.find((c) => c.id === caseId)?.docs.find((d) => d.kind === kind);
}

export type UploadSource = 'pdf' | 'foto';

/** File name a photo of the example document would get. */
export function photoFileName(pdfName: string): string {
  return `Foto_${pdfName.replace(/\.pdf$/i, '')}.jpg`;
}

/** Simulated upload (as PDF or as a photo): reads one example document through the extractor port. */
export async function loadDocument(caseId: CaseId, kind: DocKind, extractor: DocumentExtractor, from: UploadSource = 'pdf'): Promise<CaseDocument> {
  const example = exampleFor(caseId, kind);
  if (!example) throw new Error(`No hay documento de ejemplo para ${kind} en ${caseId}`);
  const { readings: _readings, ...source } = example;
  const fields = await extractor.extract(source);
  return { ...source, title: from === 'foto' ? photoFileName(source.title) : source.title, fields };
}

/** Loads a case and reads each document through the extractor port. */
export async function loadCase(id: string, extractor: DocumentExtractor): Promise<CaseDocument[]> {
  const found = SYNTHETIC_CASES.find((c) => c.id === id);
  if (!found) throw new Error(`Caso desconocido: ${id}`);
  return Promise.all(
    found.docs.map(async ({ readings: _readings, ...source }) => ({ ...source, fields: await extractor.extract(source) })),
  );
}
