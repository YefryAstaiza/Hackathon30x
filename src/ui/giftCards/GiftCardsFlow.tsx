import { useState } from 'react';
import {
  DAILY_LIMIT_NO_ACCOUNT_CENTS,
  EXAMPLE_DENOMINATIONS_CENTS,
  GIFT_COPY,
  GIFT_SOURCE,
  brandsForOption,
  createGiftGroup,
  getBrand,
  purchaseGiftCard,
  spentTodayCents,
  type GiftPurchase,
} from '../../domain/giftCards';
import { formatMoney } from '../../domain/money';
import { Icon } from '../Icon';
import { debitWallet, getBalances, useWallet } from '../wallet/walletStore';
import { GiftGroupView } from './GiftGroupView';
import { getGiftState, setGiftState, useGiftState } from './giftStore';
import './giftCards.css';

const money = (c: number) => formatMoney({ cents: c, currency: 'USD' }).replace('USD', 'USD₮');

type View = 'catalog' | 'success' | 'mine' | 'group';

export function GiftCardsFlow({ optionId }: { optionId: string }) {
  if (optionId === 'beneficios_belo') return <BenefitsView />;
  return <Catalog optionId={optionId} />;
}

function Catalog({ optionId }: { optionId: string }) {
  const brands = brandsForOption(optionId);
  const balances = useWallet();
  const { history, group } = useGiftState();
  const [view, setView] = useState<View>('catalog');
  const [brandId, setBrandId] = useState(brands.length === 1 ? brands[0].id : '');
  const [amount, setAmount] = useState<number>(EXAMPLE_DENOMINATIONS_CENTS[0]);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<GiftPurchase | null>(null);

  const brand = getBrand(brandId);
  const balance = balances.usdt ?? 0;
  const back = () => {
    setError(null);
    setView('catalog');
  };

  if (view === 'success' && last) return <Success purchase={last} onBack={back} onMine={() => setView('mine')} />;
  if (view === 'mine') return <Mine history={history} onBack={back} />;
  if (view === 'group') {
    return (
      <GiftGroupView
        onBack={back}
        onDone={(p) => {
          setLast(p);
          setView('success');
        }}
      />
    );
  }

  const buy = () => {
    const r = purchaseGiftCard({ balances: getBalances(), history: getGiftState().history, brandId, amountCents: amount });
    if (!r.ok) {
      setError(r.message);
      return;
    }
    const paid = debitWallet('usdt', amount);
    if (!paid.ok) {
      setError(GIFT_COPY.noBalance);
      return;
    }
    setGiftState({ history: r.history });
    setLast(r.purchase);
    setError(null);
    setView('success');
  };

  const startGroup = () => {
    const r = createGiftGroup({ history: getGiftState().history, brandId, amountCents: amount });
    if (!r.ok) {
      setError(r.message);
      return;
    }
    setGiftState({ group: r.group });
    setError(null);
    setView('group');
  };

  return (
    <div className="gift-stack">
      <section className="gift-tile gift-balance">
        <span className="gift-muted">Tu saldo</span>
        <strong>{money(balance)}</strong>
      </section>

      <section className="gift-tile">
        <h2 className="gift-h3">1. Elige la categoría</h2>
        <div className="gift-grid" role="group" aria-label="Categorías">
          {brands.map((b) => (
            <button
              key={b.id}
              type="button"
              className="gift-choice"
              aria-pressed={brandId === b.id}
              onClick={() => {
                setBrandId(b.id);
                setError(null);
              }}
            >
              <strong>{b.name}</strong>
              <span className="gift-fine">
                {b.optionId === 'gc_otras' ? 'Rubro publicado' : b.category}
              </span>
            </button>
          ))}
        </div>
        <p className="gift-fine">{GIFT_COPY.brandsNote}</p>
      </section>

      <section className="gift-tile">
        <h2 className="gift-h3">2. Elige el monto</h2>
        <div className="gift-grid gift-grid-3" role="group" aria-label="Montos">
          {EXAMPLE_DENOMINATIONS_CENTS.map((c) => (
            <button
              key={c}
              type="button"
              className="gift-choice gift-choice-amount"
              aria-pressed={amount === c}
              onClick={() => {
                setAmount(c);
                setError(null);
              }}
            >
              <strong>{money(c)}</strong>
              <span className="gift-fine">ejemplo</span>
            </button>
          ))}
        </div>
        <p className="gift-fine">{GIFT_COPY.amountsNote}</p>
      </section>

      <section className="gift-tile">
        <h2 className="gift-h3">3. Resumen</h2>
        <dl className="gift-summary">
          <div><dt>Gift card</dt><dd>{brand ? brand.name : 'Elige una categoría'}</dd></div>
          <div><dt>Precio</dt><dd>{money(amount)}</dd></div>
          <div><dt>Pagas desde tu saldo</dt><dd>{money(amount)}</dd></div>
          <div><dt>Te quedaría</dt><dd>{money(Math.max(0, balance - amount))}</dd></div>
        </dl>
        <p className="gift-fine">{GIFT_COPY.feeNote} {GIFT_COPY.payNote}</p>
        <p className="gift-fine">
          {GIFT_COPY.limitNote} Hoy llevas {money(spentTodayCents(history))} de {money(DAILY_LIMIT_NO_ACCOUNT_CENTS)}.
        </p>
        {error && <div className="gift-error" role="alert">{error}</div>}
        <button type="button" className="btn btn-primary" disabled={!brand} onClick={buy}>
          Confirmar compra
        </button>
      </section>

      <section className="gift-tile gift-tile-proposed">
        <div className="gift-pills">
          <span className="pill-proposed">{GIFT_COPY.proposedPill}</span>
          <span className="gift-sim">{GIFT_COPY.simulation}</span>
        </div>
        <strong>{GIFT_COPY.group.title}</strong>
        <p className="gift-fine">{GIFT_COPY.group.lead}</p>
        <button type="button" className="btn btn-ghost" disabled={!brand} onClick={startGroup}>
          <Icon name="gift" size={18} stroke={2} /> Armar regalo en grupo
        </button>
        {group && (
          <button type="button" className="link small" onClick={() => setView('group')}>
            Seguir con el regalo en grupo abierto
          </button>
        )}
      </section>

      <div className="gift-links">
        <button type="button" className="link small" onClick={() => setView('mine')}>
          Mis gift cards ({history.length}) →
        </button>
      </div>
      <p className="gift-fine">{GIFT_COPY.catalogNote}</p>
      <p className="gift-fine">{GIFT_SOURCE}</p>
    </div>
  );
}

function Success({ purchase, onBack, onMine }: { purchase: GiftPurchase; onBack: () => void; onMine: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(purchase.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="gift-stack">
      <section className="gift-tile gift-tile-ok" role="status">
        <div className="gift-row">
          <strong>Compra simulada</strong>
          <Icon name="check" size={20} stroke={2.4} />
        </div>
        <span className="gift-muted">
          {purchase.brandName} · {money(purchase.amountCents)}
          {purchase.kind === 'group' ? ' · regalo en grupo' : ''}
        </span>
      </section>

      <section className="gift-tile">
        <span className="gift-demo-tag">Demostración</span>
        <code className="gift-code" aria-label="Código de ejemplo">{purchase.code}</code>
        <p className="gift-fine">{GIFT_COPY.demoCode}</p>
        <button type="button" className="btn btn-ghost" onClick={copy}>
          <Icon name="copy" size={18} stroke={2} /> {copied ? 'Copiado' : 'Copiar código'}
        </button>
      </section>

      <section className="gift-tile">
        <h2 className="gift-h3">{GIFT_COPY.redeemTitle}</h2>
        <ol className="gift-steps">
          {GIFT_COPY.redeemSteps.map((s) => <li key={s}>{s}</li>)}
        </ol>
      </section>

      <section className="gift-tile">
        <p className="gift-fine">{GIFT_COPY.claimNote}</p>
        <p className="gift-fine">{GIFT_COPY.thirdParty}</p>
        <p className="gift-fine">{GIFT_SOURCE}</p>
      </section>

      <button type="button" className="btn btn-primary" onClick={onMine}>Ver mis gift cards</button>
      <button type="button" className="btn btn-ghost" onClick={onBack}>Comprar otra</button>
    </div>
  );
}

function Mine({ history, onBack }: { history: GiftPurchase[]; onBack: () => void }) {
  return (
    <div className="gift-stack">
      <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={onBack}>
        ← Volver al catálogo
      </button>
      <h2 className="gift-h2">Mis gift cards</h2>
      <p className="gift-fine">Solo de esta sesión. Los códigos son de demostración.</p>
      {history.length === 0 && (
        <section className="gift-tile"><p className="gift-muted">{GIFT_COPY.emptyHistory}</p></section>
      )}
      {history.map((p) => (
        <section key={p.id} className="gift-tile">
          <div className="gift-row">
            <strong>{p.brandName}</strong>
            <span className="gift-muted">{money(p.amountCents)}</span>
          </div>
          <code className="gift-code gift-code-sm">{p.code}</code>
          <span className="gift-fine">
            {p.kind === 'group' ? 'Regalo en grupo (propuesta)' : 'Compra propia'} · código de demostración
          </span>
        </section>
      ))}
    </div>
  );
}

function BenefitsView() {
  const b = GIFT_COPY.benefits;
  return (
    <div className="gift-stack">
      <section className="gift-tile gift-tile-pending">
        <strong>Pendiente de validar con belo</strong>
        <p className="gift-muted">{b.pending}</p>
      </section>
      <section className="gift-tile">
        <h2 className="gift-h3">Lo que sí publica belo</h2>
        <ul className="gift-bullets">
          {b.published.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>
      <section className="gift-tile">
        <p className="gift-fine">{b.otherPrograms}</p>
        <p className="gift-fine">{GIFT_SOURCE}</p>
      </section>
    </div>
  );
}
