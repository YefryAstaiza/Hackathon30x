import { useId, useState } from 'react';
import {
  checkTargetRate,
  EXCHANGE_COPY,
  EXCHANGE_DAILY_LIMIT_USDT_CENTS,
  executeExchange,
  formatMinor,
  parseAmountToMinor,
  quoteExchange,
  simulatedRate,
  toUsdtCents,
} from '../../domain/exchange';
import { Icon } from '../Icon';
import { creditWallet, debitWallet, getBalances, useWallet } from '../wallet/walletStore';
import { currencyOf, EXAMPLE_RATES, EXCHANGE_CURRENCIES } from './currencies';
import './exchange.css';

interface ExchangeScreenProps {
  onDone: () => void;
}

interface Receipt {
  from: string;
  to: string;
  sendMinor: number;
  receiveMinor: number;
}

function decimalsOf(id: string): number {
  return EXAMPLE_RATES[id]?.decimals ?? 2;
}

function formatRate(n: number): string {
  return n.toLocaleString('es-AR', { maximumFractionDigits: 8 });
}

export function ExchangeScreen({ onDone }: ExchangeScreenProps) {
  const uid = useId();
  const balances = useWallet();
  const [from, setFrom] = useState('usdt');
  const [to, setTo] = useState('colt');
  const [amount, setAmount] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [touched, setTouched] = useState(false);

  const fromDec = decimalsOf(from);
  const balance = balances[from] ?? 0;
  const sendMinor = parseAmountToMinor(amount, fromDec);
  const quote = sendMinor && sendMinor > 0 ? quoteExchange({ from, to, sendMinor, rates: EXAMPLE_RATES }) : null;

  let error: string | null = null;
  if (touched || amount) {
    if (!amount.trim()) error = 'Ingresa cuánto quieres cambiar.';
    else if (sendMinor === null || sendMinor <= 0) error = `Ingresa un monto mayor a 0, con hasta ${fromDec} decimales.`;
    else if (sendMinor > balance) error = `No alcanza. Tienes ${formatMinor(balance, fromDec)} ${currencyOf(from).code}.`;
    else if (toUsdtCents(sendMinor, EXAMPLE_RATES[from]) > EXCHANGE_DAILY_LIMIT_USDT_CENTS) {
      error = 'Supera el límite de intercambio publicado: 5.000 USD₮ por día.';
    } else if (quote && !quote.ok && quote.reason === 'too_small') error = 'Es un monto muy pequeño para esta pareja de monedas.';
  }

  const fromOptions = EXCHANGE_CURRENCIES.filter((c) => (balances[c.id] ?? 0) > 0 || c.id === from);
  const held = EXCHANGE_CURRENCIES.filter((c) => (balances[c.id] ?? 0) > 0);

  function changeFrom(id: string) {
    setFrom(id);
    if (id === to) setTo(from);
    setAmount('');
    setTouched(false);
  }
  function changeTo(id: string) {
    setTo(id);
    if (id === from) setFrom(to);
    setAmount('');
    setTouched(false);
  }
  function swap() {
    setFrom(to);
    setTo(from);
    setAmount('');
    setTouched(false);
  }

  function confirm() {
    setTouched(true);
    if (!sendMinor) return;
    const r = executeExchange(getBalances(), { from, to, sendMinor }, EXAMPLE_RATES);
    if (!r.ok) return;
    debitWallet(from, r.quote.sendMinor);
    creditWallet(to, r.quote.receiveMinor);
    setReceipt({ from, to, sendMinor: r.quote.sendMinor, receiveMinor: r.quote.receiveMinor });
  }

  if (receipt) {
    const f = currencyOf(receipt.from);
    const t = currencyOf(receipt.to);
    return (
      <div className="xch stack" style={{ gap: 12 }}>
        <div className="xch-success" role="status">
          <span className="xch-success-icon"><Icon name="check" size={26} stroke={2.4} /></span>
          <h2 className="xch-h2">Listo, cambiaste tus monedas</h2>
          <p className="xch-small">Simulación con la {EXCHANGE_COPY.exampleLabel.toLowerCase()}. No se movió dinero real.</p>
        </div>
        <div className="xch-tiles">
          <div className="xch-tile">
            <span className="xch-label">Enviaste</span>
            <strong>{formatMinor(receipt.sendMinor, decimalsOf(receipt.from))} {f.code}</strong>
          </div>
          <div className="xch-tile">
            <span className="xch-label">Recibiste</span>
            <strong>{formatMinor(receipt.receiveMinor, decimalsOf(receipt.to))} {t.code}</strong>
          </div>
        </div>
        <section className="xch-box" aria-label="Tus saldos ahora">
          <h3 className="xch-h3">Tus saldos ahora</h3>
          <ul className="xch-balances">
            {held.map((c) => (
              <li key={c.id}>
                <span>{c.code}</span>
                <strong>{formatMinor(balances[c.id] ?? 0, decimalsOf(c.id))}</strong>
              </li>
            ))}
          </ul>
        </section>
        <div className="xch-actions">
          <button type="button" className="btn btn-primary" onClick={onDone}>Listo</button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setReceipt(null);
              setAmount('');
              setTouched(false);
            }}
          >
            Hacer otro cambio
          </button>
        </div>
      </div>
    );
  }

  const fromCode = currencyOf(from).code;
  const toCode = currencyOf(to).code;
  const pairRate = EXAMPLE_RATES[to].perUsdt / EXAMPLE_RATES[from].perUsdt;

  return (
    <div className="xch stack" style={{ gap: 12 }}>
      <section className="xch-box">
        <div className="xch-pair">
          <div className="field">
            <label htmlFor={`${uid}-from`}>De</label>
            <select id={`${uid}-from`} className="input" value={from} onChange={(e) => changeFrom(e.target.value)}>
              {fromOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {formatMinor(balances[c.id] ?? 0, decimalsOf(c.id))}</option>
              ))}
            </select>
          </div>
          <button type="button" className="xch-swap" onClick={swap} aria-label="Invertir monedas">
            <Icon name="arrowLeftRight" size={18} stroke={2} />
          </button>
          <div className="field">
            <label htmlFor={`${uid}-to`}>A</label>
            <select id={`${uid}-to`} className="input" value={to} onChange={(e) => changeTo(e.target.value)}>
              {EXCHANGE_CURRENCIES.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor={`${uid}-amt`}>Monto a enviar ({fromCode})</label>
          <div className="xch-amount-row">
            <input
              id={`${uid}-amt`}
              className="input"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${uid}-hint`}
              onChange={(e) => setAmount(e.target.value)}
              onBlur={() => setTouched(true)}
            />
            <button
              type="button"
              className="btn-soft"
              onClick={() => setAmount(formatMinor(balance, fromDec).replace(/\./g, ''))}
              disabled={balance <= 0}
            >
              Usar todo
            </button>
          </div>
          <span id={`${uid}-hint`} className="xch-small">
            Disponible: {formatMinor(balance, fromDec)} {fromCode}
          </span>
          {error && <span className="field-error" role="alert">{error}</span>}
        </div>
      </section>

      <section className="xch-box" aria-live="polite" aria-label="Cotización">
        <div className="xch-quote-head">
          <h3 className="xch-h3">{EXCHANGE_COPY.exampleLabel}</h3>
          <span className="xch-pill xch-pill-gray">Ejemplo</span>
        </div>
        <p className="xch-small">1 {fromCode} = {formatRate(pairRate)} {toCode}</p>
        <div className="xch-tiles">
          <div className="xch-tile">
            <span className="xch-label">Envías</span>
            <strong>{quote?.ok ? formatMinor(quote.sendMinor, fromDec) : '—'} {fromCode}</strong>
          </div>
          <div className="xch-tile">
            <span className="xch-label">Recibes</span>
            <strong>{quote?.ok ? formatMinor(quote.receiveMinor, decimalsOf(to)) : '—'} {toCode}</strong>
          </div>
        </div>
        <p className="xch-small"><strong>{EXCHANGE_COPY.feeNote}</strong></p>
        <p className="xch-source">{EXCHANGE_COPY.feeSource} {EXCHANGE_COPY.instantNote}</p>
        <p className="xch-source">{EXCHANGE_COPY.limitNote} {EXCHANGE_COPY.limitSource}</p>
        <p className="xch-source">{EXCHANGE_COPY.rateDisclaimer}</p>
      </section>

      <div className="xch-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!quote?.ok || Boolean(error)}
          onClick={confirm}
        >
          Confirmar cambio
        </button>
      </div>

      <TargetAlert key={`${from}-${to}`} fromCode={fromCode} toCode={toCode} baseRate={pairRate} />
    </div>
  );
}

function TargetAlert({ fromCode, toCode, baseRate }: { fromCode: string; toCode: string; baseRate: number }) {
  const uid = useId();
  const [targetText, setTargetText] = useState('');
  const [armed, setArmed] = useState(false);
  const [step, setStep] = useState(0);

  const targetMinor = parseAmountToMinor(targetText, 8);
  const target = targetMinor && targetMinor > 0 ? targetMinor / 1e8 : null;
  const current = simulatedRate(baseRate, step);
  const status = armed && target !== null ? checkTargetRate({ target, current }) : null;

  return (
    <section className="xch-box xch-proposal" aria-label="Alerta de cotización objetivo (propuesta)">
      <div className="xch-quote-head">
        <h3 className="xch-h3">Alerta de cotización objetivo</h3>
        <span className="xch-pill xch-pill-violet">{EXCHANGE_COPY.proposalPill}</span>
      </div>
      <p className="xch-small">{EXCHANGE_COPY.simulationLabel}. {EXCHANGE_COPY.alertProposal}</p>
      <div className="field">
        <label htmlFor={`${uid}-t`}>Avísame cuando 1 {fromCode} llegue a (en {toCode})</label>
        <input
          id={`${uid}-t`}
          className="input"
          inputMode="decimal"
          placeholder={formatRate(baseRate)}
          value={targetText}
          onChange={(e) => {
            setTargetText(e.target.value);
            setArmed(false);
            setStep(0);
          }}
        />
        {targetText && target === null && <span className="field-error" role="alert">Ingresa un número mayor a 0.</span>}
      </div>
      <div className="xch-actions xch-actions-row">
        <button
          type="button"
          className="btn-soft"
          disabled={target === null}
          onClick={() => {
            setArmed(true);
            setStep(0);
          }}
        >
          Activar alerta
        </button>
        <button type="button" className="btn-soft" disabled={!armed} onClick={() => setStep((s) => s + 1)}>
          Simular siguiente cotización
        </button>
      </div>
      {armed && status && (
        <div className={`xch-alert ${status.reached ? 'xch-alert-hit' : ''}`} role="status">
          <span className="xch-label">Cotización simulada n.º {step}</span>
          <strong>1 {fromCode} = {formatRate(current)} {toCode}</strong>
          <span className="xch-small">
            {status.reached
              ? 'Llegó a tu objetivo. Tú decides si cambias o esperas.'
              : `Aún no llega. Faltan ${formatRate(status.gap)} ${toCode}.`}
          </span>
        </div>
      )}
      <p className="xch-source">{EXCHANGE_COPY.alertNoAdvice}</p>
    </section>
  );
}
