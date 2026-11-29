import { useState } from 'react';
import {
  GOAL_COPY,
  OWNER_ID,
  addParticipant,
  contribute,
  createGoal,
  displayName,
  goalProgress,
} from '../../domain/sharedGoal';
import { formatMoney, parseMoney } from '../../domain/money';
import { Icon } from '../Icon';

const money = (c: number) => formatMoney({ cents: c, currency: 'USD' });

export function SharedGoalMock({ name, targetCents, onBack }: { name?: string; targetCents: number; onBack: () => void }) {
  const [goal, setGoal] = useState(() => createGoal({ name: name?.trim() || GOAL_COPY.exampleName, targetCents }));
  const [tag, setTag] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const [who, setWho] = useState(OWNER_ID);
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);

  const progress = goalProgress(goal);
  const who2 = goal.participants.some((p) => p.id === who) ? who : OWNER_ID;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const r = addParticipant(goal, tag);
    if (!r.ok) {
      setTagError(r.message);
      return;
    }
    setGoal(r.state);
    setTag('');
    setTagError(null);
  };

  const pay = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseMoney(`USD ${amount}`);
    const r = contribute(goal, who2, parsed?.cents ?? Number.NaN);
    if (!r.ok) {
      setAmountError(r.message);
      return;
    }
    setGoal(r.state);
    setAmount('');
    setAmountError(null);
  };

  return (
    <div className="stack">
      <div className="topbar">
        <button type="button" className="icon-btn plain" onClick={onBack} aria-label="Volver a Después del cobro"><Icon name="back" /></button>
      </div>
      <h1 className="title">Meta compartida</h1>
      <span className="pill-proposed">Propuesta</span>
      <p className="tiny muted" style={{ margin: 0 }}>{GOAL_COPY.mockNote}</p>

      <section className="card stack">
        <div className="field">
          <label htmlFor="goal-name">Nombre de la meta</label>
          <input id="goal-name" className="input" value={goal.name} onChange={(e) => setGoal({ ...goal, name: e.target.value })} />
        </div>
        <div className="row between">
          <strong style={{ overflowWrap: 'anywhere' }}>{displayName(goal.name)}</strong>
          <span className="small muted">Meta {money(goal.targetCents)}</span>
        </div>
        <div
          className="share-bar"
          role="progressbar"
          aria-label="Avance hacia la meta"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
        >
          <span style={{ width: `${progress.percent}%` }} />
        </div>
        <span className="small muted">
          Llevan {money(progress.totalCents)} · {progress.percent}% · faltan {money(progress.remainingCents)}
        </span>
      </section>

      <h2 className="small" style={{ margin: 0, fontWeight: 600, color: 'var(--muted)' }}>Participantes</h2>
      <section className="card stack">
        <div className="chips">
          {goal.participants.map((p) => (
            <span key={p.id} className="chip on">{p.label} · {money(p.contributedCents)}</span>
          ))}
        </div>
        <form className="stack" onSubmit={add} noValidate>
          <div className="field">
            <label htmlFor="goal-tag">Agregar por $belotag</label>
            <input
              id="goal-tag"
              className="input"
              placeholder={GOAL_COPY.tagPlaceholder}
              value={tag}
              aria-invalid={tagError ? true : undefined}
              onChange={(e) => setTag(e.target.value)}
            />
          </div>
          {tagError && <span className="small" role="alert" style={{ color: 'var(--amber-ink)' }}>{tagError}</span>}
          <button type="submit" className="btn btn-ghost">Agregar persona de ejemplo</button>
        </form>
        <span className="tiny muted">{GOAL_COPY.note}</span>
      </section>

      <h2 className="small" style={{ margin: 0, fontWeight: 600, color: 'var(--muted)' }}>Aportar</h2>
      <form className="card stack" onSubmit={pay} noValidate>
        <div className="field">
          <label htmlFor="goal-who">¿Quién aporta?</label>
          <select id="goal-who" className="input" value={who2} onChange={(e) => setWho(e.target.value)}>
            {goal.participants.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="goal-amount">Monto (USD)</label>
          <input
            id="goal-amount"
            className="input"
            inputMode="decimal"
            placeholder="Ej. 50,00"
            value={amount}
            aria-invalid={amountError ? true : undefined}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        {amountError && <span className="small" role="alert" style={{ color: 'var(--amber-ink)' }}>{amountError}</span>}
        <button type="submit" className="btn btn-primary">Aportar</button>
      </form>

      <h2 className="small" style={{ margin: 0, fontWeight: 600, color: 'var(--muted)' }}>Aporte de cada persona</h2>
      <section className="card stack" style={{ gap: 8 }}>
        {goal.participants.map((p) => {
          const share = goal.targetCents > 0 ? Math.min(100, Math.round((p.contributedCents * 100) / goal.targetCents)) : 0;
          return (
            <div key={p.id} className="stack" style={{ gap: 4 }}>
              <div className="row between">
                <span className="small">{p.label}</span>
                <strong className="small">{money(p.contributedCents)}</strong>
              </div>
              <div className="share-bar" role="progressbar" aria-label={`Aporte de ${p.label} a la meta`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={share}>
                <span style={{ width: `${share}%` }} />
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
