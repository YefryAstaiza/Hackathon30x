import type { Currency } from '../../domain/types';

export interface DeclaredForm {
  pagador: string;
  currency: Currency;
  amount: string;
  fecha: string;
  concepto: string;
}

interface Props {
  form: DeclaredForm;
  onChange: (form: DeclaredForm) => void;
  canContinue: boolean;
  onContinue: () => void;
}

export function DeclareStep({ form, onChange, canContinue, onContinue }: Props) {
  const set = <K extends keyof DeclaredForm>(key: K, value: DeclaredForm[K]) => onChange({ ...form, [key]: value });

  return (
    <div className="stack">
      <p className="subtitle">Escribe los datos tal como los vas a declarar. Después los comparamos con tus documentos.</p>
      <div className="card stack">
        <div className="field">
          <label htmlFor="pagador">¿Quién te pagó?</label>
          <input id="pagador" className="input" value={form.pagador} onChange={(e) => set('pagador', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="monto">¿Cuánto facturaste?</label>
          <div className="row" style={{ gap: 8 }}>
            <select
              aria-label="Moneda"
              className="input"
              style={{ width: 96 }}
              value={form.currency}
              onChange={(e) => set('currency', e.target.value as Currency)}
            >
              <option>USD</option>
              <option>EUR</option>
              <option>COP</option>
            </select>
            <input id="monto" className="input" inputMode="decimal" value={form.amount} onChange={(e) => set('amount', e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="fecha">Fecha de la factura</label>
          <input id="fecha" type="date" className="input" value={form.fecha} onChange={(e) => set('fecha', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="concepto">¿Por qué te pagó?</label>
          <input id="concepto" className="input" value={form.concepto} onChange={(e) => set('concepto', e.target.value)} />
        </div>
      </div>
      {!canContinue && <p className="small" role="alert" style={{ color: 'var(--amber-ink)', margin: 0 }}>Completa los cuatro datos. El monto debe tener un formato como 1.800,00.</p>}
      <button className="btn btn-primary" disabled={!canContinue} onClick={onContinue}>Continuar</button>
    </div>
  );
}
