import { useState } from 'react';
import { formatMoney, parseMoney } from '../../domain/money';
import { planCollection } from '../../domain/plan';
import { RULES_CHECKED_ON } from '../../domain/rails';
import type { PayerKind } from '../../domain/types';
import { Icon } from '../Icon';

const PAYERS: Array<{ value: PayerKind; label: string }> = [
  { value: 'empresa', label: 'Una empresa' },
  { value: 'persona', label: 'Una persona' },
  { value: 'propia', label: 'Una cuenta mía' },
];

const CHECKED_ON = RULES_CHECKED_ON.split('-').reverse().join('/');

export function PlanCollection({ onBack, onStartCase }: { onBack: () => void; onStartCase: () => void }) {
  const [amount, setAmount] = useState('1.800,00');
  const [payer, setPayer] = useState<PayerKind>('empresa');
  const money = parseMoney(`USD ${amount}`);
  const options = money ? planCollection({ amount: money, payerKind: payer }) : [];

  return (
    <div className="stack">
      <div className="topbar">
        <button type="button" className="icon-btn plain" onClick={onBack} aria-label="Volver"><Icon name="back" /></button>
      </div>
      <h1 className="title">Planea tu cobro</h1>
      <p className="subtitle">Antes de pasarle tus datos a tu cliente, mira cuánto cuesta cada forma de pago y qué te llega.</p>

      <section className="card stack">
        <div className="field">
          <label htmlFor="plan-amount">¿Cuánto vas a cobrar? (USD)</label>
          <input id="plan-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field">
          <span className="small" style={{ fontWeight: 600, color: 'var(--muted)' }}>¿Quién te va a pagar?</span>
          <div className="chips" role="radiogroup" aria-label="Quién te va a pagar">
            {PAYERS.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={payer === p.value}
                className={`chip ${payer === p.value ? 'on' : ''}`}
                onClick={() => setPayer(p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {!money && <p className="small" role="alert" style={{ margin: 0, color: 'var(--amber-ink)' }}>Escribe un monto como 1.800,00.</p>}

      {options.map((o, i) => (
        <section key={o.rail} className={`card stack plan-option ${o.returned ? 'returned' : ''}`} aria-label={o.label}>
          <div className="row between">
            <strong style={{ fontSize: 17 }}>{o.label.charAt(0).toUpperCase() + o.label.slice(1)}</strong>
            {o.returned
              ? <span className="pill pill-amber"><Icon name="alert" size={14} stroke={3} />No se acredita</span>
              : i === 0 && options.filter((x) => !x.returned).length > 1 && <span className="pill pill-mint">Menor comisión</span>}
          </div>
          <div className="plan-figures">
            <div><span className="muted tiny">Comisión</span><strong>{formatMoney(o.fee)}</strong></div>
            <div><span className="muted tiny">Te llega</span><strong>{o.returned ? '—' : `${formatMoney(o.net).replace('USD ', '')} USDC`}</strong></div>
          </div>
          {o.notes.map((n) => (
            <div key={n} className="evidence"><span className="muted"><Icon name="alert" size={16} /></span><span>{n}</span></div>
          ))}
        </section>
      ))}

      {money && (
        <p className="tiny muted" style={{ margin: 0 }}>
          Tarifas y reglas publicadas por belo, consultadas el {CHECKED_ON}. Pueden cambiar. Esto es una comparación, no una recomendación.
        </p>
      )}

      <div className="notice notice-gray">
        <Icon name="folder" size={18} />
        <span>Cuando llegue el pago, arma su expediente: así tienes el respaldo listo si alguien te lo pide.</span>
      </div>
      <button type="button" className="btn btn-ghost" onClick={onStartCase}>Armar expediente</button>
    </div>
  );
}
