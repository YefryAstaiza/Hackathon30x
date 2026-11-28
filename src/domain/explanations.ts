import type { BackingStatus, ExplanationKind, FieldKey } from './types';

export const EXPLANATIONS: Record<ExplanationKind, { label: string; template: string }> = {
  comision_intermediario: {
    label: 'Comisión de la plataforma',
    template: 'La plataforma de pago descontó una comisión antes de acreditar el dinero.',
  },
  conversion_moneda: {
    label: 'Conversión de moneda',
    template: 'El pago se hizo en otra moneda y se convirtió antes de llegar.',
  },
  plazo_acreditacion: {
    label: 'Tiempo de acreditación',
    template: 'El dinero se acreditó unos días después de emitir la factura.',
  },
  anticipo: {
    label: 'Anticipo',
    template: 'El cliente pagó por adelantado, antes de la fecha de la factura.',
  },
  pago_parcial: {
    label: 'Pago parcial',
    template: 'Este pago es una parte del total facturado; el resto llega después.',
  },
  pago_via_intermediario: {
    label: 'Pagó a través de una plataforma',
    template: 'Mi cliente me pagó a través de una plataforma de pagos, por eso figura como ordenante.',
  },
};

export const FIELD_LABELS: Record<FieldKey, string> = {
  pagador: 'Pagador',
  monto: 'Monto',
  fecha: 'Fecha',
  concepto: 'Concepto',
};

export const STATUS_LABELS: Record<BackingStatus, string> = {
  coincide: 'Coincide',
  revisar: 'Revisar diferencia',
  sin_respaldo: 'Sin respaldo en estos archivos',
};
