import { type RefObject, useId, useState } from 'react';
import {
  addAutoDeposit,
  createAlcancia,
  deleteAlcancia,
  depositToAlcancia,
  FREQUENCIES,
  FREQUENCY_LABELS,
  type Frequency,
  goalProgress,
  MAX_AUTO_DEPOSITS,
  NAME_EXAMPLES,
  removeAutoDeposit,
  SAVINGS_COPY,
  SAVINGS_CURRENCIES,
  type SavingsCurrency,
  toggleYields,
  totalReservedCents,
  withdrawFromAlcancia,
} from '../../domain/savings';
import { Icon } from '../Icon';
import { money, parseOptionalAmount, parseRequiredAmount } from './amounts';
import { runSavings, useSavings } from './savingsStore';
import {
  AmountField,
  ChipGroup,
  SheetHeader,
  SimulationLine,
} from './parts';

interface Props {
  titleId: string;
  closeBtnRef: RefObject<HTMLButtonElement | null>;
  onBackToHub: () => void;
  onClose: () => void;
}

type Screen = { name: 'list' } | { name: 'create' } | { name: 'detail'; id: string };

export function SavingsSheet({ titleId, closeBtnRef, onBackToHub, onClose }: Props) {
  const { savings } = useSavings();
  const [screen, setScreen] = useState<Screen>({ name: 'list' });
  const current = screen.name === 'detail' ? savings.alcancias.find((a) => a.id === screen.id) : null;
  const effective: Screen = screen.name === 'detail' && !current ? { name: 'list' } : screen;

  const title = effective.name === 'create' ? 'Crear alcancía' : effective.name === 'detail' ? current!.name : 'Mis alcancías';
  const goList = () => setScreen({ name: 'list' });

  return (
    <>
      <SheetHeader
        titleId={titleId}
        closeBtnRef={closeBtnRef}
        icon="piggy"
        title={title}
        tag={SAVINGS_COPY.simulation}
        onBack={effective.name === 'list' ? onBackToHub : goList}
        backLabel={effective.name === 'list' ? 'Volver al selector anterior' : 'Volver a Mis alcancías'}
        onClose={onClose}
      />
      <div className="sheet-scroll stack" style={{ gap: 14 }}>
        {effective.name === 'list' && (
          <ListView
            onCreate={() => setScreen({ name: 'create' })}
            onOpen={(id) => setScreen({ name: 'detail', id })}
          />
        )}
        {effective.name === 'create' && <CreateView onDone={(id) => setScreen({ name: 'detail', id })} />}
        {effective.name === 'detail' && current && <DetailView id={current.id} onDeleted={goList} />}
        <SimulationLine text={SAVINGS_COPY.unitNote} />
      </div>
    </>
  );
}

function ProgressBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="share-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

function ListView({ onCreate, onOpen }: { onCreate: () => void; onOpen: (id: string) => void }) {
  const { savings } = useSavings();
  return (
    <>
      <p className="hub-description">{SAVINGS_COPY.intro} {SAVINGS_COPY.anyTime}</p>
      <div className="plan-figures">
        <div>
          <span className="tiny muted">Total reservado</span>
          <strong>{money(totalReservedCents(savings))}</strong>
        </div>
        <div>
          <span className="tiny muted">Saldo disponible</span>
          <strong>{money(savings.availableCents)}</strong>
        </div>
      </div>

      {savings.alcancias.length === 0 && (
        <div className="notice notice-gray">
          <Icon name="piggy" size={18} stroke={2} />
          <span>Aún no tienes alcancías. Crea una para separar dinero de tu saldo disponible.</span>
        </div>
      )}

      {savings.alcancias.map((a) => {
        const pct = goalProgress(a);
        return (
          <button key={a.id} type="button" className="hub-option-card" onClick={() => onOpen(a.id)}>
            <span className="hub-option-icon">
              <Icon name="piggy" size={22} stroke={2} />
            </span>
            <span className="hub-option-body">
              <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <span className="hub-option-title">{a.name}</span>
                {a.isExample && <span className="pill-proposed">{SAVINGS_COPY.exampleTag}</span>}
              </span>
              <span className="hub-option-subtitle">{money(a.balanceCents)}</span>
              {pct !== null && a.goalCents !== null ? (
                <>
                  <ProgressBar pct={pct} label={`Progreso de ${a.name}`} />
                  <span className="hub-option-meta">{pct}% de la meta de {money(a.goalCents)}</span>
                </>
              ) : (
                <span className="hub-option-meta">Sin meta</span>
              )}
            </span>
            <span className="hub-option-check" aria-hidden="true">
              <Icon name="chevron" size={18} stroke={2} />
            </span>
          </button>
        );
      })}

      <button type="button" className="btn btn-primary" onClick={onCreate}>
        <Icon name="plus" size={18} stroke={2} /> Crear alcancía
      </button>
    </>
  );
}

function CreateView({ onDone }: { onDone: (id: string) => void }) {
  const uid = useId();
  const { savings } = useSavings();
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<SavingsCurrency>('USDT');
  const [goal, setGoal] = useState('');
  const [initial, setInitial] = useState('');
  const [errors, setErrors] = useState<{ name?: string; goal?: string; initial?: string }>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const g = parseOptionalAmount(goal);
    const i = parseOptionalAmount(initial);
    const next: typeof errors = {};
    if (g.error) next.goal = g.error;
    if (i.error) next.initial = i.error;
    if (!name.trim()) next.name = 'Ponle un nombre a tu alcancía.';
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    const newId = `alc-${savings.nextId}`;
    const error = runSavings((s) => createAlcancia(s, { name, currency, goalCents: g.cents, initialCents: i.cents }));
    if (error) {
      setErrors(error.includes('nombre') ? { name: error } : error.includes('meta') ? { goal: error } : { initial: error });
      return;
    }
    onDone(newId);
  }

  return (
    <form className="stack" style={{ gap: 14 }} onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor={`${uid}-name`}>Nombre *</label>
        <input
          id={`${uid}-name`}
          className="input"
          type="text"
          value={name}
          maxLength={40}
          placeholder="Ej. Viaje"
          aria-invalid={errors.name ? 'true' : undefined}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="chips">
          {NAME_EXAMPLES.map((n) => (
            <button key={n} type="button" className={`chip ${name === n ? 'on' : ''}`} onClick={() => setName(n)}>
              {n}
            </button>
          ))}
        </div>
        {errors.name && <div className="field-error" role="alert">{errors.name}</div>}
      </div>

      <ChipGroup label="Moneda (simulación)" options={SAVINGS_CURRENCIES} value={currency} onChange={setCurrency} />

      <AmountField
        id={`${uid}-goal`}
        label="Meta (opcional)"
        value={goal}
        onChange={setGoal}
        error={errors.goal}
        hint="Con una meta verás tu progreso."
        placeholder="Ej. 1.000"
      />
      <AmountField
        id={`${uid}-initial`}
        label="Depósito inicial (opcional)"
        value={initial}
        onChange={setInitial}
        error={errors.initial}
        hint={`Sale de tu saldo disponible: ${money(savings.availableCents)}.`}
        placeholder="Ej. 100"
      />

      <button type="submit" className="btn btn-primary">Crear alcancía</button>
    </form>
  );
}

type Panel = 'deposit' | 'withdraw' | 'auto' | null;

function DetailView({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const uid = useId();
  const { savings } = useSavings();
  const a = savings.alcancias.find((x) => x.id === id)!;
  const pct = goalProgress(a);
  const [panel, setPanel] = useState<Panel>(null);
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function open(p: Panel) {
    setPanel(panel === p ? null : p);
    setAmount('');
    setError(null);
    setFlash(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseRequiredAmount(amount);
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    const cents = parsed.cents;
    const err = runSavings((s) => {
      if (panel === 'deposit') return depositToAlcancia(s, id, cents);
      if (panel === 'withdraw') return withdrawFromAlcancia(s, id, cents);
      return addAutoDeposit(s, id, { amountCents: cents, frequency });
    });
    if (err) {
      setError(err);
      return;
    }
    setFlash(panel === 'deposit' ? 'Depósito realizado.' : panel === 'withdraw' ? 'Retiro realizado.' : 'Depósito automático configurado.');
    setPanel(null);
    setAmount('');
    setError(null);
  }

  const panelLabel =
    panel === 'deposit' ? 'Monto a depositar' : panel === 'withdraw' ? 'Monto a retirar' : 'Monto de cada depósito';
  const panelHint =
    panel === 'deposit'
      ? `Disponible: ${money(savings.availableCents)}`
      : panel === 'withdraw'
        ? `En esta alcancía: ${money(a.balanceCents)}. Puedes retirar todo o una parte, en cualquier momento.`
        : SAVINGS_COPY.autoDepositIntro;

  return (
    <>
      <div className="card stack" style={{ gap: 10 }}>
        <div className="row between" style={{ flexWrap: 'wrap' }}>
          <span className="tiny muted">Saldo de la alcancía</span>
          {a.isExample && <span className="pill-proposed">{SAVINGS_COPY.exampleTag}</span>}
        </div>
        <strong className="amount amount-compact">{money(a.balanceCents)}</strong>
        {pct !== null && a.goalCents !== null ? (
          <>
            <ProgressBar pct={pct} label={`Progreso de ${a.name}`} />
            <span className="tiny muted">{pct}% de la meta de {money(a.goalCents)}</span>
          </>
        ) : (
          <span className="tiny muted">Sin meta definida</span>
        )}
        <span className="tiny muted">Disponible en tu cuenta: {money(savings.availableCents)}</span>
      </div>

      {flash && <div className="notice notice-violet" role="status"><Icon name="check" size={18} stroke={2} /><span>{flash}</span></div>}

      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn-outline" aria-pressed={panel === 'deposit'} onClick={() => open('deposit')}>Depositar</button>
        <button type="button" className="btn-outline" aria-pressed={panel === 'withdraw'} onClick={() => open('withdraw')}>Retirar</button>
        <button type="button" className="btn-outline" aria-pressed={panel === 'auto'} onClick={() => open('auto')}>Depósito automático</button>
      </div>

      {panel && (
        <form className="card stack" style={{ gap: 12 }} onSubmit={submit} noValidate>
          <AmountField id={`${uid}-amt`} label={panelLabel} value={amount} onChange={(v) => { setAmount(v); setError(null); }} error={error} hint={panelHint} />
          {panel === 'auto' && (
            <ChipGroup
              label="Frecuencia"
              options={FREQUENCIES.map((f) => ({ id: f, label: FREQUENCY_LABELS[f] }))}
              value={frequency}
              onChange={setFrequency}
            />
          )}
          <button type="submit" className="btn btn-primary">
            {panel === 'deposit' ? 'Depositar' : panel === 'withdraw' ? 'Retirar' : 'Configurar depósito automático'}
          </button>
        </form>
      )}

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="shortcut-block-title">Depósitos automáticos ({a.autoDeposits.length}/{MAX_AUTO_DEPOSITS})</h2>
        {a.autoDeposits.length === 0 && <span className="tiny muted">Aún no tienes depósitos automáticos. {SAVINGS_COPY.autoDepositIntro}</span>}
        {a.autoDeposits.map((d) => (
          <div key={d.id} className="split-chip row between">
            <span>{money(d.amountCents)} · {FREQUENCY_LABELS[d.frequency]}</span>
            <button type="button" className="btn-soft" onClick={() => runSavings((s) => removeAutoDeposit(s, id, d.id))}>
              Eliminar
            </button>
          </div>
        ))}
        {savings.availableCents <= 0 && <span className="tiny muted">{SAVINGS_COPY.noBalance}</span>}
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <button
          type="button"
          className="call-toggle"
          aria-pressed={a.yieldsEnabled}
          onClick={() => runSavings((s) => toggleYields(s, id))}
        >
          <span>{SAVINGS_COPY.yieldsToggle}</span>
          <span className="switch" aria-hidden="true" />
        </button>
        <div className="info-tile accent">
          <span className="info-tile-label">{a.yieldsEnabled ? 'Rendimiento generado' : 'Rendimientos desactivados'}</span>
          <span className="small">{a.yieldsEnabled ? SAVINGS_COPY.emptyYields : 'Actívalos para ver aquí lo generado.'}</span>
        </div>
        <span className="tiny muted">{SAVINGS_COPY.yieldsCaveat}</span>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        {confirmDelete ? (
          <div className="notice notice-gray stack" style={{ gap: 8 }}>
            <span>
              ¿Eliminar «{a.name}»? {SAVINGS_COPY.deleteNote} {SAVINGS_COPY.yieldsDeleteNote}
            </span>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn-outline" onClick={() => setConfirmDelete(false)}>Cancelar</button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  runSavings((s) => deleteAlcancia(s, id));
                  onDeleted();
                }}
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>Eliminar alcancía</button>
        )}
      </section>
    </>
  );
}
