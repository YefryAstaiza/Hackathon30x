import type { BackingStatus, FieldKey } from './types';

interface Clarification {
  field: FieldKey;
  label: string;
  /** The person says something is wrong: show a stop message instead of building an explanation. */
  stop?: boolean;
}

/** One-click clarifications. Fixed, reviewed copy: the person chooses; the code never decides legitimacy. */
export const CLARIFICATIONS = {
  pagador_representante: { field: 'pagador', label: 'Es el representante legal o socio pagador de la empresa cliente (adjuntaré soporte)' },
  pagador_plataforma: { field: 'pagador', label: 'Es una plataforma o procesador de nómina (Deel / Upwork / Payoneer)' },
  pagador_no_reconozco: { field: 'pagador', label: 'No reconozco a este remitente (detener y reportar a soporte de belo)', stop: true },
  monto_parcial: { field: 'monto', label: 'Pago parcial o anticipo (el resto corresponde a otro entregable o hito)' },
  monto_comision: { field: 'monto', label: 'Diferencia por comisión publicada del riel en belo (−3 USD ACH / −20 USD Wire / −4% Payoneer)' },
  monto_cambio: { field: 'monto', label: 'Diferencia por tipo de cambio o conversión de moneda' },
  monto_error: { field: 'monto', label: 'Error en el documento: solicitaré una versión corregida al emisor' },
  fecha_anticipo: { field: 'fecha', label: 'Fue un anticipo pagado antes de emitir la cuenta de cobro final' },
  fecha_demora: { field: 'fecha', label: 'Diferencia de huso horario o demora bancaria ACH (2 a 4 días hábiles)' },
  concepto_memo: { field: 'concepto', label: 'El comprobante no muestra el campo Memo, pero el servicio consta en el contrato y la cuenta de cobro' },
  concepto_enlace: { field: 'concepto', label: 'Adjuntaré el enlace al entregable o diseño como evidencia adicional' },
} as const satisfies Record<string, Clarification>;

export type ClarificationId = keyof typeof CLARIFICATIONS;

export const OPTIONS_BY_FIELD: Record<FieldKey, ClarificationId[]> = {
  pagador: ['pagador_representante', 'pagador_plataforma', 'pagador_no_reconozco'],
  monto: ['monto_parcial', 'monto_comision', 'monto_cambio', 'monto_error'],
  fecha: ['fecha_anticipo', 'fecha_demora'],
  concepto: ['concepto_memo', 'concepto_enlace'],
};

export function isStop(id: ClarificationId): boolean {
  return 'stop' in CLARIFICATIONS[id] && CLARIFICATIONS[id].stop === true;
}

export const FIELD_LABELS: Record<FieldKey, string> = {
  pagador: 'Pagador',
  monto: 'Monto',
  fecha: 'Fecha y secuencia',
  concepto: 'Servicio prestado',
};

export const STATUS_LABELS: Record<BackingStatus, string> = {
  coincide: 'Coincide',
  revisar: 'Revisar diferencia',
  sin_respaldo: 'Sin respaldo en estos archivos',
};

export const KIND_LABELS = {
  contrato: 'Contrato',
  factura: 'Cuenta de cobro',
  comprobante: 'Comprobante',
} as const;
