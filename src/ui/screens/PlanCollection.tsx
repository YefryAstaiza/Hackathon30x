import { useState } from 'react';
import { formatMoney, parseMoney } from '../../domain/money';
import { PLAN_CURRENCIES, hasChannels, planCollection, type Fact, type PlanChannel, type PlanCurrency, type PlanPriority, type PlanTag } from '../../domain/plan';
import { RULES_CHECKED_ON, THIRD_PARTY_USD_CAP_CENTS } from '../../domain/rails';
import type { PayerKind } from '../../domain/types';
import { Icon } from '../Icon';
import { Collapsible } from '../expediente/Collapsible';

const PAYERS: Array<{ value: PayerKind; label: string }> = [
  { value: 'empresa', label: 'Una empresa' },
  { value: 'persona', label: 'Una persona' },
  { value: 'propia', label: 'Una cuenta mía' },
];

const DEFAULT_AMOUNTS: Record<PlanCurrency, string> = { USD: '1.800,00', EUR: '1.000,00', BRL: '1.000,00' };

const CHANNELS: Array<{ value: PlanChannel; label: string }> = [
  { value: 'transfer', label: 'Por transferencia bancaria' },
  { value: 'platform', label: 'En una plataforma' },
];

const PRIORITIES: Array<{ value: PlanPriority; label: string }> = [
  { value: 'speed', label: 'Que llegue ya' },
  { value: 'cost', label: 'Pagar menos' },
];

const TAG_LABELS: Record<PlanTag, string> = { fastest: 'Más rápido', cheapest: 'Menor comisión de belo' };

function FactList({ title, facts }: { title: string; facts: Fact[] }) {
  return (
    <div className="stack" style={{ gap: 4 }}>
      <span className="small" style={{ fontWeight: 600, color: 'var(--muted)' }}>{title}</span>
      <ul className="plan-facts">
        {facts.map((x) => <li key={x.text} title={`Fuente: ${x.source}`}>{x.text}</li>)}
      </ul>
    </div>
  );
}

const CHECKED_ON = RULES_CHECKED_ON.split('-').reverse().join('/');

export function PlanCollection({ onBack, onStartCase }: { onBack: () => void; onStartCase: () => void }) {
  const [currency, setCurrency] = useState<PlanCurrency>('USD');
  const [amount, setAmount] = useState('');
  const [payer, setPayer] = useState<PayerKind>('empresa');
  const [priority, setPriority] = useState<PlanPriority>('speed');
  const [channel, setChannel] = useState<PlanChannel>('transfer');
  const money = parseMoney(`${currency} ${amount}`);
  const options = money ? planCollection({ amount: money, payerKind: payer, priority, channel }) : [];
  // Who pays matters in USD only above the third-party cap, and in EUR at any amount (SEPA); only for bank transfers. Otherwise the question would do nothing.
  const askPayer =
    channel === 'transfer' &&
    ((currency === 'USD' && money !== null && money.cents > THIRD_PARTY_USD_CAP_CENTS) || currency === 'EUR');
  const changeCurrency = (next: PlanCurrency) => {
    setCurrency(next);
    setAmount('');
  };

  return (
    <div className="stack">
      <div className="topbar">
        <button type="button" className="icon-btn plain" onClick={onBack} aria-label="Volver"><Icon name="back" /></button>
      </div>
      <h1 className="title">Planea tu cobro</h1>
      <p className="subtitle">Antes de pasarle tus datos a tu cliente, mira cuánto cuesta cada forma de pago y qué te llega.</p>

      <section className="card stack">
        <div className="field">
          <span className="small" style={{ fontWeight: 600, color: 'var(--muted)' }}>¿En qué moneda te van a pagar?</span>
          <div className="chips" role="radiogroup" aria-label="En qué moneda te van a pagar">
            {PLAN_CURRENCIES.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={currency === c}
                className={`chip ${currency === c ? 'on' : ''}`}
                onClick={() => changeCurrency(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <span className="tiny muted">Si te pagan en otra moneda (pesos, etc.), belo no publica aún comisiones ni tiempos comparables. Consúltalo con belo antes de cobrar.</span>
        </div>
        {hasChannels(currency) && (
        <div className="field">
          <span className="small" style={{ fontWeight: 600, color: 'var(--muted)' }}>¿Dónde te paga tu cliente?</span>
          {channel === 'platform' && (
            <span className="tiny muted">Estas opciones aplican si tu cliente ya te pagó dentro de la plataforma y retiras tu saldo a belo.</span>
          )}
          <div className="chips" role="radiogroup" aria-label="Dónde te paga tu cliente">
            {CHANNELS.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={channel === c.value}
                className={`chip ${channel === c.value ? 'on' : ''}`}
                onClick={() => setChannel(c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        )}
        {options.length > 1 && (
        <div className="field">
          <span className="small" style={{ fontWeight: 600, color: 'var(--muted)' }}>¿Qué te importa más?</span>
          <div className="chips" role="radiogroup" aria-label="Qué te importa más">
            {PRIORITIES.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={priority === p.value}
                className={`chip ${priority === p.value ? 'on' : ''}`}
                onClick={() => setPriority(p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        )}
        <div className="field">
          <label htmlFor="plan-amount">¿Cuánto vas a cobrar? ({currency})</label>
          <input id="plan-amount" className="input" inputMode="decimal" placeholder={`Ej. ${DEFAULT_AMOUNTS[currency]}`} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        {askPayer && (
        <div className="field">
          <span className="small" style={{ fontWeight: 600, color: 'var(--muted)' }}>¿Quién te va a pagar?</span>
          <span className="tiny muted">{currency === 'EUR' ? 'En euros, quién paga cambia si la transferencia SEPA se acredita.' : 'Con este monto, quién paga cambia qué opciones se acreditan.'}</span>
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
        )}
      </section>

      {!money && amount.trim() === '' && <p className="small muted" style={{ margin: 0 }}>Escribe cuánto vas a cobrar y verás las opciones.</p>}
      {!money && amount.trim() !== '' && <p className="small" role="alert" style={{ margin: 0, color: 'var(--amber-ink)' }}>Escribe un monto como {DEFAULT_AMOUNTS[currency]}.</p>}

      {options.map((o) => (
        <Collapsible
          key={o.rail}
          label={o.label}
          className={`stack plan-option ${o.returned ? 'returned' : ''}`}
          header={
            <div className="stack" style={{ gap: 8 }}>
              <div className="row between">
                <strong style={{ fontSize: 17 }}>{o.label.charAt(0).toUpperCase() + o.label.slice(1)}</strong>
                {o.returned && <span className="pill pill-amber"><Icon name="alert" size={14} stroke={3} />No se acredita</span>}
              </div>
              {o.tags.length > 0 && (
                <div className="chips">{o.tags.map((t) => <span key={t} className="pill pill-mint">{TAG_LABELS[t]}</span>)}</div>
              )}
              <div className="plan-figures">
                <div><span className="muted tiny">Comisión de belo</span><strong>{formatMoney(o.fee)}</strong></div>
                <div><span className="muted tiny">Te llega</span><strong>{o.returned ? '—' : o.netComputed ? `${formatMoney(o.net).replace('USD ', '')} USDC` : 'No se calcula'}</strong>
                  {!o.returned && !o.netComputed && <span className="tiny muted">Depende del tipo de cambio</span>}</div>
              </div>
              <span className="small muted">{o.speed.text}</span>
            </div>
          }
        >
          {o.notes.map((n) => (
            <div key={n.text} className="evidence" title={`Fuente: ${n.source}`}><span className="muted"><Icon name="alert" size={16} /></span><span>{n.text}</span></div>
          ))}
          <FactList title="Ventajas" facts={o.pros} />
          <FactList title="A tener en cuenta" facts={o.cons} />
        </Collapsible>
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
