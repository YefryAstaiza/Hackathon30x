import { type RefObject, useId, useState } from 'react';
import {
  AUTO_BUY_ASSETS,
  AUTO_BUY_COPY,
  AUTO_BUY_STATUS_LABELS,
  type AutoBuy,
  type AutoBuyAsset,
} from '../../domain/autoBuy';
import { FREQUENCIES, FREQUENCY_LABELS, type Frequency } from '../../domain/savings';
import { Icon } from '../Icon';
import { money, parseRequiredAmount } from './amounts';
import { AmountField, ChipGroup, SheetHeader, SimulationLine } from './parts';
import { autoBuyActions, simulateEmptyBalance, simulateTopUp, useSavings } from './savingsStore';

interface Props {
  titleId: string;
  closeBtnRef: RefObject<HTMLButtonElement | null>;
  onBackToHub: () => void;
  onClose: () => void;
}

type Screen = { name: 'list' } | { name: 'form'; editId: string | null };

const assetLabel = (id: AutoBuyAsset) => AUTO_BUY_ASSETS.find((a) => a.id === id)!.label;
const DEMO_TOP_UP_CENTS = 100000;

export function AutoBuySheet({ titleId, closeBtnRef, onBackToHub, onClose }: Props) {
  const [screen, setScreen] = useState<Screen>({ name: 'list' });
  const goList = () => setScreen({ name: 'list' });
  const isList = screen.name === 'list';
  return (
    <>
      <SheetHeader
        titleId={titleId}
        closeBtnRef={closeBtnRef}
        icon="repeat"
        title={isList ? 'Compra automática' : screen.editId ? 'Editar compra' : 'Crear compra automática'}
        tag={AUTO_BUY_COPY.simulation}
        onBack={isList ? onBackToHub : goList}
        backLabel={isList ? 'Volver al selector anterior' : 'Volver a Compra automática'}
        onClose={onClose}
      />
      <div className="sheet-scroll stack" style={{ gap: 14 }}>
        {isList ? (
          <ListView onCreate={() => setScreen({ name: 'form', editId: null })} onEdit={(id) => setScreen({ name: 'form', editId: id })} />
        ) : (
          <FormView editId={screen.editId} onDone={goList} />
        )}
        <p className="tiny muted" style={{ margin: 0 }}>{AUTO_BUY_COPY.disclaimer}</p>
        <SimulationLine text={AUTO_BUY_COPY.simulation} />
      </div>
    </>
  );
}

function ListView({ onCreate, onEdit }: { onCreate: () => void; onEdit: (id: string) => void }) {
  const { savings, autoBuys } = useSavings();
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => string | null) {
    setError(fn());
  }

  return (
    <>
      <p className="hub-description">{AUTO_BUY_COPY.intro} {AUTO_BUY_COPY.balanceRule}</p>
      <div className="info-tile">
        <span className="info-tile-label">Saldo disponible</span>
        <strong>{money(savings.availableCents)}</strong>
      </div>

      {autoBuys.length === 0 && (
        <div className="notice notice-gray">
          <Icon name="repeat" size={18} stroke={2} />
          <span>{AUTO_BUY_COPY.empty}</span>
        </div>
      )}

      {error && <div className="field-error" role="alert">{error}</div>}

      {autoBuys.map((p) => (
        <PurchaseCard key={p.id} p={p} onEdit={() => onEdit(p.id)} run={run} />
      ))}

      <button type="button" className="btn btn-primary" onClick={onCreate}>
        <Icon name="plus" size={18} stroke={2} /> Crear compra automática
      </button>

      <div className="hub-helper-card stack" style={{ gap: 8 }}>
        <span className="tiny"><strong>Demo:</strong> {AUTO_BUY_COPY.demoBalance}</span>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-soft" onClick={() => simulateTopUp(DEMO_TOP_UP_CENTS)}>
            Simular recarga de saldo
          </button>
          <button type="button" className="btn-soft" onClick={simulateEmptyBalance}>
            Simular saldo en cero
          </button>
        </div>
      </div>
    </>
  );
}

function PurchaseCard({ p, onEdit, run }: { p: AutoBuy; onEdit: () => void; run: (fn: () => string | null) => void }) {
  const [confirm, setConfirm] = useState(false);
  const paused = p.status !== 'active';
  return (
    <div className="card stack" style={{ gap: 10 }}>
      <div className="row between" style={{ flexWrap: 'wrap', gap: 6 }}>
        <strong>{assetLabel(p.asset)}</strong>
        <span className={`badge ${paused ? 'badge-pending' : 'badge-loaded'}`}>{AUTO_BUY_STATUS_LABELS[p.status]}</span>
      </div>
      <span className="small">{money(p.amountCents)} · {FREQUENCY_LABELS[p.frequency]}</span>
      {p.status === 'paused_balance' && (
        <span className="tiny muted">No hay saldo suficiente. Recarga y reanuda la compra cuando quieras.</span>
      )}
      <div className="row" style={{ gap: 8 }}>
        {paused ? (
          <button type="button" className="btn-outline" onClick={() => run(() => autoBuyActions.resume(p.id))}>Reanudar</button>
        ) : (
          <button type="button" className="btn-outline" onClick={() => run(() => autoBuyActions.pause(p.id))}>Pausar</button>
        )}
        <button type="button" className="btn-outline" onClick={onEdit}>Editar</button>
        {confirm ? (
          <button
            type="button"
            className="btn-outline"
            onClick={() => run(() => autoBuyActions.remove(p.id))}
          >
            Confirmar
          </button>
        ) : (
          <button type="button" className="btn-outline" onClick={() => setConfirm(true)}>Eliminar</button>
        )}
      </div>
    </div>
  );
}

function FormView({ editId, onDone }: { editId: string | null; onDone: () => void }) {
  const uid = useId();
  const { savings, autoBuys } = useSavings();
  const editing = editId ? autoBuys.find((p) => p.id === editId) ?? null : null;
  const [step, setStep] = useState<1 | 2 | 3>(editing ? 2 : 1);
  const [asset, setAsset] = useState<AutoBuyAsset>(editing?.asset ?? 'USDT');
  const [amount, setAmount] = useState(editing ? String(editing.amountCents / 100).replace('.', ',') : '');
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? 'weekly');
  const [error, setError] = useState<string | null>(null);

  const meta = AUTO_BUY_ASSETS.find((a) => a.id === asset)!;
  const parsed = parseRequiredAmount(amount);

  function toSummary(e: React.FormEvent) {
    e.preventDefault();
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setStep(3);
  }

  function confirm() {
    const input = { asset, amountCents: parsed.cents, frequency };
    const err = editId ? autoBuyActions.edit(editId, input) : autoBuyActions.create(input);
    if (err) {
      setError(err);
      return;
    }
    onDone();
  }

  const covered = parsed.cents !== null && parsed.cents <= savings.availableCents;

  return (
    <>
      <span className="section-label" style={{ margin: 0 }}>Paso {step} de 3</span>

      {step === 1 && (
        <div className="stack" style={{ gap: 12 }}>
          <ChipGroup label="¿Qué quieres comprar?" options={AUTO_BUY_ASSETS} value={asset} onChange={setAsset} />
          {meta.volatile && (
            <div className="notice notice-violet" role="note">
              <Icon name="alert" size={18} stroke={2} />
              <span>{AUTO_BUY_COPY.volatility}</span>
            </div>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setStep(2)}>Continuar</button>
        </div>
      )}

      {step === 2 && (
        <form className="stack" style={{ gap: 12 }} onSubmit={toSummary} noValidate>
          <div className="info-tile accent"><span className="info-tile-label">Compras</span><strong>{meta.label}</strong></div>
          <AmountField
            id={`${uid}-amt`}
            label="Monto de cada compra (USD₮ equivalente)"
            value={amount}
            onChange={(v) => { setAmount(v); setError(null); }}
            error={error}
            hint={`Saldo disponible: ${money(savings.availableCents)}. ${AUTO_BUY_COPY.editable}`}
            placeholder="Ej. 50"
          />
          <ChipGroup
            label="Frecuencia"
            options={FREQUENCIES.map((f) => ({ id: f, label: f === 'daily' ? 'Diaria' : FREQUENCY_LABELS[f] }))}
            value={frequency}
            onChange={setFrequency}
          />
          <div className="row" style={{ gap: 8 }}>
            {!editing && <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>Atrás</button>}
            <button type="submit" className="btn btn-primary">Ver resumen</button>
          </div>
        </form>
      )}

      {step === 3 && parsed.cents !== null && (
        <div className="stack" style={{ gap: 12 }}>
          <dl className="fields-grid">
            <div><dt>Compras</dt><dd>{meta.label}</dd></div>
            <div><dt>Monto</dt><dd>{money(parsed.cents)}</dd></div>
            <div><dt>Frecuencia</dt><dd>{frequency === 'daily' ? 'Diaria' : FREQUENCY_LABELS[frequency]}</dd></div>
            <div><dt>Saldo disponible</dt><dd>{money(savings.availableCents)}</dd></div>
          </dl>
          {meta.volatile && (
            <div className="notice notice-violet" role="note">
              <Icon name="alert" size={18} stroke={2} />
              <span>{AUTO_BUY_COPY.volatility}</span>
            </div>
          )}
          {!covered && (
            <div className="notice notice-gray" role="status">
              <Icon name="alert" size={18} stroke={2} />
              <span>Tu saldo no cubre este monto. La compra quedará «{'Pausada: saldo insuficiente'}» hasta que recargues.</span>
            </div>
          )}
          {error && <div className="field-error" role="alert">{error}</div>}
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setStep(2)}>Atrás</button>
            <button type="button" className="btn btn-primary" onClick={confirm}>
              {editing ? 'Guardar cambios' : 'Confirmar compra automática'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
