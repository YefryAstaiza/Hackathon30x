import { useId, useState } from 'react';
import {
  allocatePayment,
  EXCHANGE_COPY,
  formatMinor,
  moveInOrder,
  parseAmountToMinor,
} from '../../domain/exchange';
import type { Balances } from '../../domain/wallet';
import { Icon } from '../Icon';
import { useWallet } from '../wallet/walletStore';
import { currencyOf, EXAMPLE_RATES, EXCHANGE_CURRENCIES } from './currencies';
import './exchange.css';
import { setPaymentOrder, usePaymentOrder } from './orderStore';

/** Example balances used only by the simulator when the toggle is on. */
const SAMPLE_BALANCES: Balances = { usdt: 3000, colt: 8400000, btc: 30000 };

function decimalsOf(id: string): number {
  return EXAMPLE_RATES[id]?.decimals ?? 2;
}

export function PaymentOrderScreen() {
  const uid = useId();
  const order = usePaymentOrder();
  const wallet = useWallet();
  const [useSample, setUseSample] = useState(false);
  const [purchase, setPurchase] = useState('50');

  const balances = useSample ? SAMPLE_BALANCES : wallet;
  const purchaseCents = parseAmountToMinor(purchase, 2);
  const alloc = purchaseCents && purchaseCents > 0 ? allocatePayment(order, balances, purchaseCents, EXAMPLE_RATES) : null;
  const addable = EXCHANGE_CURRENCIES.filter((c) => !order.includes(c.id));

  return (
    <div className="xch stack" style={{ gap: 12 }}>
      <section className="xch-box">
        <h2 className="xch-h3">Tu orden de descuento</h2>
        <p className="xch-small">{EXCHANGE_COPY.orderRuleNote}</p>
        <ol className="xch-order" aria-label="Orden de monedas de pago">
          {order.map((id, i) => {
            const c = currencyOf(id);
            return (
              <li key={id} className="xch-order-item">
                <span className="xch-rank" aria-hidden="true">{i + 1}°</span>
                <span className="xch-order-body">
                  <strong>{c.code}</strong>
                  <span className="xch-small">Saldo: {formatMinor(wallet[id] ?? 0, decimalsOf(id))}</span>
                </span>
                <span className="xch-order-btns">
                  <button
                    type="button"
                    className="xch-icon-btn"
                    disabled={i === 0}
                    aria-label={`Subir ${c.code} a la posición ${i}`}
                    onClick={() => setPaymentOrder(moveInOrder(order, i, 'up'))}
                  >
                    <span className="xch-rot-up"><Icon name="chevronDown" size={18} stroke={2.2} /></span>
                  </button>
                  <button
                    type="button"
                    className="xch-icon-btn"
                    disabled={i === order.length - 1}
                    aria-label={`Bajar ${c.code} a la posición ${i + 2}`}
                    onClick={() => setPaymentOrder(moveInOrder(order, i, 'down'))}
                  >
                    <Icon name="chevronDown" size={18} stroke={2.2} />
                  </button>
                  <button
                    type="button"
                    className="xch-icon-btn"
                    disabled={order.length <= 1}
                    aria-label={`Quitar ${c.code} del orden`}
                    onClick={() => setPaymentOrder(order.filter((x) => x !== id))}
                  >
                    <Icon name="close" size={16} stroke={2.2} />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
        {addable.length > 0 && (
          <div className="field">
            <label htmlFor={`${uid}-add`}>Agregar moneda al final</label>
            <select
              id={`${uid}-add`}
              className="input"
              value=""
              onChange={(e) => e.target.value && setPaymentOrder([...order, e.target.value])}
            >
              <option value="">Elegir moneda…</option>
              {addable.map((c) => (
                <option key={c.id} value={c.id}>{c.code} · {c.name}</option>
              ))}
            </select>
          </div>
        )}
        <p className="xch-source">{EXCHANGE_COPY.orderRuleSource} {EXCHANGE_COPY.independentNote} {EXCHANGE_COPY.independentSource}</p>
      </section>

      <section className="xch-box" aria-label="Simulador de pago">
        <div className="xch-quote-head">
          <h2 className="xch-h3">Simulador de pago</h2>
          <span className="xch-pill xch-pill-gray">{EXCHANGE_COPY.simulationLabel}</span>
        </div>
        <div className="field">
          <label htmlFor={`${uid}-p`}>Compra (en USD)</label>
          <input
            id={`${uid}-p`}
            className="input"
            inputMode="decimal"
            value={purchase}
            placeholder="0,00"
            aria-invalid={purchase && !alloc ? true : undefined}
            onChange={(e) => setPurchase(e.target.value)}
          />
          {purchase && !alloc && <span className="field-error" role="alert">Ingresa un monto mayor a 0, con hasta 2 decimales.</span>}
        </div>
        <label className="xch-check">
          <input type="checkbox" checked={useSample} onChange={(e) => setUseSample(e.target.checked)} />
          <span>Probar con saldos de ejemplo (30 USD₮, 10.000 COLt y 0,0003 BTC)</span>
        </label>

        {alloc && (
          <div aria-live="polite" className="stack" style={{ gap: 8 }}>
            {alloc.lines.length === 0 && (
              <p className="xch-small">No hay saldo en las monedas de tu orden. Cambia monedas primero o prueba con los saldos de ejemplo.</p>
            )}
            {alloc.lines.map((l, i) => (
              <div key={l.id} className="xch-tile xch-line">
                <span className="xch-label">{i + 1}° {currencyOf(l.id).code}</span>
                <strong>Se tomarían {formatMinor(l.takeMinor, decimalsOf(l.id))} {currencyOf(l.id).code}</strong>
                <span className="xch-small">Cubre {formatMinor(l.coversUsdtCents, 2)} USD</span>
              </div>
            ))}
            {alloc.remainingUsdtCents > 0 ? (
              <div className="xch-alert xch-alert-warn" role="status">
                <strong>Faltan {formatMinor(alloc.remainingUsdtCents, 2)} USD</strong>
                <span className="xch-small">Con estas monedas y saldos no se cubre toda la compra.</span>
              </div>
            ) : (
              alloc.lines.length > 0 && (
                <div className="xch-alert xch-alert-hit" role="status">
                  <strong>La compra queda cubierta</strong>
                  <span className="xch-small">Según este orden y estos saldos.</span>
                </div>
              )
            )}
          </div>
        )}
        <p className="xch-source">
          Cálculo con {EXCHANGE_COPY.exampleLabel.toLowerCase()}. En los pagos con Pix, belo muestra el tipo de cambio antes de confirmar.
        </p>
      </section>
    </div>
  );
}
