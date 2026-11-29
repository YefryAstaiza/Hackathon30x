import { useState, type ReactNode } from 'react';
import {
  AFTER_COLLECTION_COPY as COPY,
  COACH_BUBBLES,
  DEFAULT_HORIZON,
  DEFAULT_KEEP_PERCENT,
  DEFAULT_RATE_ID,
  EXAMPLE,
  EXAMPLE_RATES,
  FAQ,
  HORIZONS,
  PROPOSED_PILL,
  RULE_COPY,
  earlyNeedAnswer,
  ruleExplanation,
  tradeoffSentence,
  withdrawalTag,
  growthSentence,
  projectGrowth,
  splitCollection,
  summarySentence,
} from '../../domain/afterCollection';
import { formatMoney, parseMoney } from '../../domain/money';
import { GOAL_COPY } from '../../domain/sharedGoal';
import { Icon } from '../Icon';
import { SharedGoalMock } from './SharedGoalMock';

const money = (cents: number) => formatMoney({ cents, currency: 'USD' });

function Coach({ children }: { children: ReactNode }) {
  return (
    <div className="coach-row">
      <span className="agent-chat-robot small"><img className="belito-image" src="/belito.png" alt="" /></span>
      <div className="coach-bubble">{children}</div>
    </div>
  );
}

export function AfterCollection({ onBack }: { onBack: () => void }) {
  const [receivedRaw, setReceivedRaw] = useState('');
  const [keepPercent, setKeepPercent] = useState(DEFAULT_KEEP_PERCENT);
  const [months, setMonths] = useState<number>(DEFAULT_HORIZON);
  const [rateId, setRateId] = useState<string>(DEFAULT_RATE_ID);
  const [faqId, setFaqId] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const received = parseMoney(`USD ${receivedRaw}`);
  const receivedInvalid = receivedRaw.trim() !== '' && received === null;
  const isExample = received === null;
  const receivedCents = received?.cents ?? EXAMPLE.receivedCents;

  const { withdrawCents, keepCents } = splitCollection(receivedCents, keepPercent);
  const rate = EXAMPLE_RATES.find((r) => r.id === rateId) ?? EXAMPLE_RATES[1];
  const growth = projectGrowth(keepCents, rate.percent, months);
  const tradeoffLine = tradeoffSentence(keepCents, rate.id, months);
  const faq = FAQ.find((f) => f.id === faqId) ?? null;

  if (sharing) {
    return <SharedGoalMock targetCents={keepCents > 0 ? keepCents : 150000} onBack={() => setSharing(false)} />;
  }

  return (
    <div className="stack">
      <div className="topbar">
        <button type="button" className="icon-btn plain" onClick={onBack} aria-label="Volver"><Icon name="back" /></button>
      </div>
      <h1 className="title">Después del cobro</h1>

      <Coach>{COACH_BUBBLES.greeting}</Coach>

      <section className="card stack">
        <div className="field">
          <label htmlFor="after-received">1. {COPY.receivedLabel}</label>
          <input
            id="after-received"
            className="input"
            inputMode="decimal"
            placeholder={COPY.receivedPlaceholder}
            value={receivedRaw}
            aria-invalid={receivedInvalid || undefined}
            onChange={(e) => setReceivedRaw(e.target.value)}
          />
          {receivedInvalid && <span className="small" role="alert" style={{ color: 'var(--amber-ink)' }}>{COPY.invalidAmount}</span>}
        </div>
        {isExample && <span className="pill-proposed">{EXAMPLE.label}</span>}
      </section>

      <section className="card stack" aria-label="Retirar o dejar en belo">
        <label htmlFor="after-keep" style={{ fontWeight: 600 }}>2. {COPY.keepHeading}</label>
        <input
          id="after-keep"
          type="range"
          min={0}
          max={100}
          step={5}
          value={keepPercent}
          aria-valuetext={`Retiras ${money(withdrawCents)} y dejas ${money(keepCents)} en belo`}
          onChange={(e) => setKeepPercent(Number(e.target.value))}
        />
        <div className="plan-figures">
          <div><span className="small muted">{COPY.withdrawLabel}</span><strong>{money(withdrawCents)}</strong></div>
          <div><span className="small muted">{COPY.keepLabel}</span><strong>{money(keepCents)}</strong></div>
        </div>
        <span className="small">{summarySentence(receivedCents, withdrawCents, keepCents)}</span>
        <span className="tiny muted">{COPY.keepHint}</span>
      </section>

      <section className="card stack" aria-label="Cómo podría crecer">
        <strong>3. {COPY.growHeading}</strong>
        <div className="field">
          <span className="small muted" id="after-horizon">{COPY.horizonLabel}</span>
          <div className="chips" role="group" aria-labelledby="after-horizon">
            {HORIZONS.map((m) => (
              <button key={m} type="button" className={`chip${months === m ? ' on' : ''}`} aria-pressed={months === m} onClick={() => setMonths(m)}>
                {m} meses
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="small muted" id="after-rate">{COPY.rateLabel}</span>
          <div className="chips" role="group" aria-labelledby="after-rate">
            {EXAMPLE_RATES.map((r) => (
              <button key={r.id} type="button" className={`chip${rateId === r.id ? ' on' : ''}`} aria-pressed={rateId === r.id} onClick={() => setRateId(r.id)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="stack" style={{ gap: 8 }} aria-live="polite" aria-label={growthSentence(keepCents, rate.percent, months)}>
          <div className="info-tile accent">
            <span className="info-tile-label">Si el rendimiento fuera {rate.percent}% anual</span>
            <div className="plan-figures" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
              <div><span className="tiny muted">Hoy</span><strong style={{ fontSize: 15 }}>{money(growth.startCents)}</strong></div>
              <div><span className="tiny muted">En {months} meses</span><strong style={{ fontSize: 15 }}>{money(growth.endCents)}</strong></div>
              <div><span className="tiny muted">Ganarías</span><strong style={{ fontSize: 15 }}>{money(growth.gainCents)}</strong></div>
            </div>
          </div>

          <div className="info-tile">
            <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <span className="pill-proposed">{RULE_COPY.proposalPill}</span>
              <span className="info-tile-label">Regla: {withdrawalTag(rate.id)}</span>
            </span>
            <strong className="small">{ruleExplanation(rate.id, months)}</strong>
          </div>

          <div className="info-tile">
            <span className="info-tile-label">{RULE_COPY.earlyQuestion}</span>
            <span className="small">{earlyNeedAnswer(rate.id, months)}</span>
          </div>

          {tradeoffLine && (
            <div className="info-tile">
              <span className="info-tile-label">Para decidir</span>
              <span className="small">{tradeoffLine}</span>
            </div>
          )}

          <span className="tiny muted">{COPY.rateDisclaimer} {RULE_COPY.proposalNote}</span>
        </div>

        <Coach>{COACH_BUBBLES.lessonRate}</Coach>
        <Coach>{COACH_BUBBLES.lessonWithdraw}</Coach>
      </section>

      <section className="card stack" aria-label={COPY.askHeading}>
        <strong>4. {COPY.askHeading}</strong>
        <div className="chips">
          {FAQ.map((f) => (
            <button key={f.id} type="button" className={`chip${faqId === f.id ? ' on' : ''}`} aria-pressed={faqId === f.id} onClick={() => setFaqId(f.id)}>
              {f.question}
            </button>
          ))}
        </div>
        {faq && (
          <div className="stack" style={{ gap: 8 }} aria-live="polite">
            <div className="coach-user">{faq.question}</div>
            <Coach>
              {faq.answer}
              <span className="tiny muted" style={{ display: 'block', marginTop: 6 }}>{faq.source}</span>
            </Coach>
          </div>
        )}
      </section>

      <button type="button" className="mock-entry stack" onClick={() => setSharing(true)}>
        <strong>{COPY.shareTitle}</strong>
        <span className="small muted">{COPY.shareText}</span>
        <span className="row" style={{ gap: 8 }}>
          <span className="pill-proposed">{PROPOSED_PILL}</span>
          <span className="tiny muted">{GOAL_COPY.mockNote}</span>
        </span>
      </button>

      <p className="tiny muted" style={{ margin: 0 }}>{COPY.note}</p>
      <p className="tiny muted" style={{ margin: 0 }}>{COPY.hypothesis}</p>
    </div>
  );
}
