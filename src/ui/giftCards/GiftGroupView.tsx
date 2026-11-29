import { useState } from 'react';
import {
  GIFT_COPY,
  contributeToGiftGroup,
  getBrand,
  isGiftGroupComplete,
  recordGroupPurchase,
  type GiftPurchase,
} from '../../domain/giftCards';
import { formatMoney, parseMoney } from '../../domain/money';
import { GOAL_COPY, OWNER_ID, addParticipant, goalProgress } from '../../domain/sharedGoal';
import { Icon } from '../Icon';
import { debitWallet, getBalances } from '../wallet/walletStore';
import { getGiftState, setGiftState, useGiftState } from './giftStore';
import './giftCards.css';

const money = (c: number) => formatMoney({ cents: c, currency: 'USD' }).replace('USD', 'USD₮');

export function GiftGroupView({ onBack, onDone }: { onBack: () => void; onDone: (p: GiftPurchase) => void }) {
  const { group } = useGiftState();
  const [tag, setTag] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const [who, setWho] = useState(OWNER_ID);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!group) {
    return (
      <div className="gift-stack">
        <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={onBack}>
          ← Volver
        </button>
        <p className="gift-muted">No hay un regalo en grupo abierto.</p>
      </div>
    );
  }

  const brand = getBrand(group.brandId);
  const progress = goalProgress(group.goal);
  const complete = isGiftGroupComplete(group);
  const selected = group.goal.participants.some((p) => p.id === who) ? who : OWNER_ID;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const r = addParticipant(group.goal, tag);
    if (!r.ok) {
      setTagError(r.message);
      return;
    }
    setGiftState({ group: { ...group, goal: r.state } });
    setTag('');
    setTagError(null);
  };

  const pay = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseMoney(`USD ${amount}`);
    const cents = parsed?.cents ?? Number.NaN;
    const r = contributeToGiftGroup({ balances: getBalances(), group, participantId: selected, cents });
    if (!r.ok) {
      setError(r.message);
      return;
    }
    if (selected === OWNER_ID) debitWallet('usdt', cents);
    setGiftState({ group: r.group });
    setAmount('');
    setError(null);
  };

  const finish = () => {
    const r = recordGroupPurchase(getGiftState().history, group);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    setGiftState({ history: r.history, group: null });
    onDone(r.purchase);
  };

  return (
    <div className="gift-stack">
      <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={onBack}>
        ← Volver al catálogo
      </button>
      <div className="gift-pills">
        <span className="pill-proposed">{GIFT_COPY.proposedPill}</span>
        <span className="gift-sim">{GIFT_COPY.simulation}</span>
      </div>
      <h2 className="gift-h2">{GIFT_COPY.group.title}</h2>
      <p className="gift-muted">{GIFT_COPY.group.lead}</p>

      <section className="gift-tile">
        <div className="gift-row">
          <strong>{brand?.name ?? 'Gift card'}</strong>
          <span className="gift-muted">Meta {money(group.goal.targetCents)}</span>
        </div>
        <div
          className="share-bar"
          role="progressbar"
          aria-label="Avance del regalo"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
        >
          <span style={{ width: `${progress.percent}%` }} />
        </div>
        <span className="gift-muted">
          Reunido {money(progress.totalCents)} · faltan {money(progress.remainingCents)}
        </span>
      </section>

      <section className="gift-tile">
        <h3 className="gift-h3">Quiénes aportan</h3>
        <ul className="gift-list">
          {group.goal.participants.map((p) => (
            <li key={p.id} className="gift-row">
              <span>{p.label}</span>
              <span className="gift-muted">{money(p.contributedCents)}</span>
            </li>
          ))}
        </ul>
        <form className="gift-form" onSubmit={add}>
          <label htmlFor="gift-tag" className="gift-label">Agregar un $belotag de ejemplo</label>
          <div className="gift-inline">
            <input
              id="gift-tag"
              className="input"
              placeholder={GOAL_COPY.tagPlaceholder}
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              aria-invalid={tagError ? true : undefined}
            />
            <button type="submit" className="btn btn-ghost gift-btn-sm">Agregar</button>
          </div>
          {tagError && <span className="field-error" role="alert">{tagError}</span>}
        </form>
      </section>

      {!complete && (
        <section className="gift-tile">
          <h3 className="gift-h3">Aportar</h3>
          <form className="gift-form" onSubmit={pay}>
            <label htmlFor="gift-who" className="gift-label">Quién aporta</label>
            <select id="gift-who" className="input" value={selected} onChange={(e) => setWho(e.target.value)}>
              {group.goal.participants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === OWNER_ID ? 'Tú (descuenta de tu saldo)' : `${p.label} (ejemplo)`}
                </option>
              ))}
            </select>
            <label htmlFor="gift-amount" className="gift-label">Monto en USD₮</label>
            <div className="gift-inline">
              <input
                id="gift-amount"
                className="input"
                inputMode="decimal"
                placeholder="10,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={error ? true : undefined}
              />
              <button type="submit" className="btn btn-primary gift-btn-sm">Aportar</button>
            </div>
            {error && <span className="field-error" role="alert">{error}</span>}
          </form>
          <p className="gift-fine">{GIFT_COPY.group.paidNote}</p>
        </section>
      )}

      {complete && (
        <section className="gift-tile gift-tile-ok">
          <div className="gift-row">
            <strong>Meta alcanzada</strong>
            <Icon name="check" size={18} stroke={2.4} />
          </div>
          <button type="button" className="btn btn-primary" onClick={finish}>
            Completar la compra (simulada)
          </button>
          {error && <span className="field-error" role="alert">{error}</span>}
        </section>
      )}

      <p className="gift-fine">{GIFT_COPY.group.note}</p>
    </div>
  );
}
