import { useId, useRef, useState } from 'react';
import { parseHumanAmountToCents } from '../../domain/paymentLink';
import {
  calculateWalletPull,
  type CredentialRow,
  formatCredentialsCopyBlock,
  formatUsdCents,
  formatUsdtCents,
  type ReceiveAbroadFlowId,
  SEPA_CREDENTIAL_ROWS,
  US_CREDENTIAL_ROWS,
} from '../../domain/receiveAbroad';
import { Icon } from '../Icon';
import { formatDisplayAmount } from '../shortcuts/shortcutsData';

interface ReceiveAbroadViewProps {
  flow: ReceiveAbroadFlowId;
  beloBalanceCents: number;
  externalBalances: { payoneer: number; airtm: number };
  onConfirmPull: (platform: 'payoneer' | 'airtm', grossCents: number, netCents: number) => void;
  onResetExternalBalance: (platform: 'payoneer' | 'airtm') => void;
  onGoHome: () => void;
  onStartExpediente: () => void;
}

export const RECEIVE_FLOW_TITLES: Record<
  ReceiveAbroadFlowId,
  { title: string; subtitle: string }
> = {
  payoneer: {
    title: 'Traer desde Payoneer',
    subtitle: 'Calcula tu acreditación neta antes de confirmar',
  },
  airtm: {
    title: 'Traer desde Airtm',
    subtitle: 'Pasa tu saldo AirUSD directo a tu billetera',
  },
  us_account: {
    title: 'Cuenta EE. UU. (USD)',
    subtitle: 'Tus credenciales para Upwork, Deel o empresas',
  },
  eu_sepa: {
    title: 'Cuenta Europa (SEPA)',
    subtitle: 'Tu IBAN para recibir euros de empresas o nómina',
  },
};

export function ReceiveAbroadView({
  flow,
  beloBalanceCents,
  externalBalances,
  onConfirmPull,
  onResetExternalBalance,
  onGoHome,
  onStartExpediente,
}: ReceiveAbroadViewProps) {
  if (flow === 'payoneer' || flow === 'airtm') {
    return (
      <WalletPullFlow
        key={flow}
        platform={flow}
        availableCents={externalBalances[flow]}
        beloBalanceCents={beloBalanceCents}
        onConfirmPull={onConfirmPull}
        onResetExternalBalance={onResetExternalBalance}
        onGoHome={onGoHome}
        onStartExpediente={onStartExpediente}
      />
    );
  }
  if (flow === 'us_account') {
    return <UsAccountFlow onStartExpediente={onStartExpediente} />;
  }
  return <EuSepaFlow onStartExpediente={onStartExpediente} />;
}

interface CompletedPullSnapshot {
  refCode: string;
  grossCents: number;
  feeCents: number;
  netCents: number;
  newBeloBalanceCents: number;
}

function formatInputFromCents(cents: number): string {
  if (cents <= 0) return '';
  if (cents % 100 === 0) {
    return String(cents / 100).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  return formatDisplayAmount(cents, 1);
}

function WalletPullFlow({
  platform,
  availableCents,
  beloBalanceCents,
  onConfirmPull,
  onResetExternalBalance,
  onGoHome,
  onStartExpediente,
}: {
  platform: 'payoneer' | 'airtm';
  availableCents: number;
  beloBalanceCents: number;
  onConfirmPull: (platform: 'payoneer' | 'airtm', grossCents: number, netCents: number) => void;
  onResetExternalBalance: (platform: 'payoneer' | 'airtm') => void;
  onGoHome: () => void;
  onStartExpediente: () => void;
}) {
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const isPayoneer = platform === 'payoneer';
  const unitName = isPayoneer ? 'USD' : 'AirUSD';
  const accountHandle = isPayoneer ? 'camila.disena@correo.com' : '$camila.airtm';

  const [amountInput, setAmountInput] = useState<string>(() =>
    formatInputFromCents(availableCents),
  );
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<CompletedPullSnapshot | null>(null);

  const parsedCents = parseHumanAmountToCents(amountInput) ?? 0;
  const summary = calculateWalletPull(parsedCents, platform);

  function validate(raw: string): number | null {
    const cents = parseHumanAmountToCents(raw);
    if (cents === null) {
      setError('Ingresa un monto válido mayor a 0.');
      return null;
    }
    if (cents > availableCents) {
      setError(
        `El monto supera tu saldo disponible en ${isPayoneer ? 'Payoneer' : 'Airtm'} (${formatUsdCents(availableCents)}).`,
      );
      return null;
    }
    setError(null);
    return cents;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cents = validate(amountInput);
    if (cents === null) {
      amountRef.current?.focus();
      return;
    }
    const pullSummary = calculateWalletPull(cents, platform);
    const prefix = isPayoneer ? 'PAYO' : 'AIRTM';
    const refCode = `${prefix}-${String((cents % 8999) + 1000)}`;
    const newBeloBalanceCents = beloBalanceCents + pullSummary.netCents;

    onConfirmPull(platform, pullSummary.grossCents, pullSummary.netCents);
    setCompleted({
      refCode,
      grossCents: pullSummary.grossCents,
      feeCents: pullSummary.feeCents,
      netCents: pullSummary.netCents,
      newBeloBalanceCents,
    });
  }

  if (completed) {
    return (
      <section className="card stack" style={{ gap: 14 }} role="status">
        <div className="row" style={{ gap: 12 }}>
          <span className="checkout-success-badge" aria-hidden="true">
            <Icon name="check" size={24} stroke={2.5} />
          </span>
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>¡Fondos acreditados en belo!</h2>
            <span className="tiny muted">Comprobante {completed.refCode}</span>
          </div>
        </div>

        <dl className="fields-grid">
          <div>
            <dt>Trajiste (neto)</dt>
            <dd style={{ color: '#0b7a55' }}>+ {formatUsdtCents(completed.netCents)}</dd>
          </div>
          <div>
            <dt>Nuevo saldo en belo</dt>
            <dd style={{ color: '#6c2bd9' }}>{formatUsdtCents(completed.newBeloBalanceCents)}</dd>
          </div>
          <div>
            <dt>Salió de {isPayoneer ? 'Payoneer' : 'Airtm'}</dt>
            <dd>{formatUsdCents(completed.grossCents)}</dd>
          </div>
          <div>
            <dt>Comisión aplicada</dt>
            <dd>{completed.feeCents > 0 ? `- ${formatUsdCents(completed.feeCents)}` : 'US$ 0,00'}</dd>
          </div>
        </dl>

        <button type="button" className="btn btn-primary" onClick={onGoHome}>
          Ver mi nuevo saldo en Inicio
        </button>

        <button type="button" className="hub-expediente-cta" onClick={onStartExpediente}>
          <span className="hub-option-icon">
            <Icon name="folderCheck" size={22} stroke={2} />
          </span>
          <span style={{ flex: 1, textAlign: 'left' }}>
            <strong style={{ display: 'block', fontSize: 13.5, color: '#1E1E2D' }}>
              Pre-validar este ingreso en Expediente de cobro
            </strong>
            <span className="tiny muted">
              Verifica cómo cuadra esta comisión con tu contrato y cuenta de cobro.
            </span>
          </span>
          <span style={{ color: 'var(--violet)' }}>
            <Icon name="arrow" size={18} stroke={2} />
          </span>
        </button>
      </section>
    );
  }

  return (
    <form
      aria-labelledby={`${formId}-heading`}
      action="#traer-saldo"
      method="POST"
      className="stack"
      style={{ gap: 12 }}
      onSubmit={handleSubmit}
      noValidate
    >
      <span id={`${formId}-heading`} className="visually-hidden">
        Formulario para traer fondos desde {isPayoneer ? 'Payoneer' : 'Airtm'}
      </span>

      <div className="connected-wallet-banner">
        <div className="row between">
          <div className="row" style={{ gap: 8 }}>
            <span className="currency-yield-pill">
              <Icon name="check" size={12} stroke={2.5} /> Cuenta vinculada
            </span>
            <span className="tiny muted">{accountHandle}</span>
          </div>
        </div>
        <div className="row between" style={{ marginTop: 8 }}>
          <div>
            <div className="tiny muted">Disponible en {isPayoneer ? 'Payoneer' : 'Airtm'}</div>
            <strong style={{ fontSize: 16, color: '#1e1e2d' }}>
              {formatUsdCents(availableCents)}
            </strong>
          </div>
          {availableCents > 0 ? (
            <button
              type="button"
              className="btn-soft"
              onClick={() => {
                setAmountInput(formatInputFromCents(availableCents));
                setError(null);
              }}
            >
              Usar todo
            </button>
          ) : (
            <button
              type="button"
              className="btn-soft"
              onClick={() => {
                onResetExternalBalance(platform);
                const restored = isPayoneer ? 180000 : 45000;
                setAmountInput(formatInputFromCents(restored));
                setError(null);
              }}
            >
              Recargar ejemplo
            </button>
          )}
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${formId}-amount`}>¿Cuánto quieres traer? ({unitName}) *</label>
        <input
          ref={amountRef}
          id={`${formId}-amount`}
          name="pull_amount"
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          className="input"
          value={amountInput}
          placeholder={isPayoneer ? 'Ej. 1.800' : 'Ej. 450'}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${formId}-err` : undefined}
          onChange={(e) => {
            setAmountInput(e.target.value);
            if (error) setError(null);
          }}
          onBlur={(e) => {
            if (e.target.value.trim()) validate(e.target.value);
          }}
          required
        />
        {error && (
          <span id={`${formId}-err`} className="field-error" role="alert">
            {error}
          </span>
        )}
      </div>

      <div className="checkout-locked-total" aria-live="polite">
        <div className="row between small">
          <span className="muted">Sale de {isPayoneer ? 'Payoneer' : 'Airtm'}</span>
          <strong>{parsedCents > 0 ? formatUsdCents(summary.grossCents) : 'US$ 0,00'}</strong>
        </div>
        <div className="row between small">
          <span className="muted">{summary.feeLabel}</span>
          <span>
            {parsedCents > 0 && summary.feeCents > 0
              ? `- ${formatUsdCents(summary.feeCents)}`
              : 'US$ 0,00'}
          </span>
        </div>
        <div className="checkout-summary-row" style={{ marginTop: 4 }}>
          <span className="small" style={{ fontWeight: 600 }}>
            Se sumará a tus fondos
          </span>
          <strong style={{ fontSize: 18, color: '#6c2bd9' }}>
            {parsedCents > 0 ? `+ ${formatUsdtCents(summary.netCents)}` : '0,00 USD₮'}
          </strong>
        </div>
      </div>

      <button type="submit" className="btn btn-primary">
        Traer {parsedCents > 0 ? formatUsdtCents(summary.netCents) : 'fondos'} a mi cuenta
      </button>
    </form>
  );
}

function CredentialsCard({
  rows,
  copiedId,
  onCopyField,
}: {
  rows: CredentialRow[];
  copiedId: string | null;
  onCopyField: (id: string, value: string) => void;
}) {
  return (
    <div className="credentials-card">
      {rows.map((row) => {
        const isCopied = copiedId === row.id;
        return (
          <div key={row.id} className="credential-row">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="tiny muted">{row.label}</div>
              <div className={row.mono ? 'credential-value mono' : 'credential-value'}>
                {row.value}
              </div>
            </div>
            <button
              type="button"
              className="credential-copy-btn"
              onClick={() => onCopyField(row.id, row.value)}
              aria-label={`Copiar ${row.label}`}
            >
              <Icon name={isCopied ? 'check' : 'copy'} size={15} stroke={2} />
              <span>{isCopied ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

function UsAccountFlow({ onStartExpediente }: { onStartExpediente: () => void }) {
  const formId = useId();
  const [rail, setRail] = useState<'ach_fednow' | 'wire'>('ach_fednow');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored in restricted contexts
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  }

  const railNote =
    rail === 'ach_fednow'
      ? 'Método: ACH / FedNow (Comisión: 3 USD · Acreditación inmediata o 2–4 días hábiles)'
      : 'Método: Domestic Wire (Comisión: 20 USD · Acreditación 1–2 días hábiles)';

  return (
    <div className="stack" style={{ gap: 12 }}>
      <p className="hub-description">
        Copia estos datos e inscríbelos en <strong>Upwork, Deel, Twitch</strong> o compártelos con la empresa en EE. UU. que te va a pagar.
      </p>

      <fieldset className="provider-fieldset">
        <legend className="provider-legend">¿Por qué vía te enviarán los dólares?</legend>
        <div className="person-type-row">
          {(
            [
              { id: 'ach_fednow', label: 'ACH / FedNow (3 USD)' },
              { id: 'wire', label: 'Wire (20 USD)' },
            ] as const
          ).map((opt) => {
            const inputId = `${formId}-${opt.id}`;
            return (
              <div
                key={opt.id}
                className={`person-type-pill ${rail === opt.id ? 'selected' : ''}`}
              >
                <input
                  id={inputId}
                  type="radio"
                  name="us_rail"
                  value={opt.id}
                  checked={rail === opt.id}
                  onChange={() => setRail(opt.id)}
                />
                <label htmlFor={inputId}>{opt.label}</label>
              </div>
            );
          })}
        </div>
      </fieldset>

      <CredentialsCard rows={US_CREDENTIAL_ROWS} copiedId={copiedId} onCopyField={copyText} />

      <button
        type="button"
        className="btn btn-primary"
        onClick={() =>
          copyText(
            'all',
            formatCredentialsCopyBlock('Datos de cuenta USD (belo)', US_CREDENTIAL_ROWS, railNote),
          )
        }
      >
        <Icon name={copiedId === 'all' ? 'check' : 'copy'} size={18} stroke={2} />
        {copiedId === 'all' ? '¡Todos los datos copiados!' : 'Copiar todos mis datos en USD'}
      </button>

      <div className="notice notice-violet" style={{ padding: '10px 12px' }}>
        <Icon name="shieldCheck" size={18} stroke={2} />
        <span>
          Recibe de cuentas propias, plataformas o terceros (hasta <strong>USD 4.000</strong> por operación de terceros). Si te paga una empresa, conserva contrato y cuenta de cobro.
        </span>
      </div>

      <button type="button" className="hub-expediente-cta" onClick={onStartExpediente}>
        <span className="hub-option-icon">
          <Icon name="folderCheck" size={22} stroke={2} />
        </span>
        <span style={{ flex: 1, textAlign: 'left' }}>
          <strong style={{ display: 'block', fontSize: 13.5, color: '#1E1E2D' }}>
            ¿Ya recibiste la transferencia?
          </strong>
          <span className="tiny muted">
            Revisa en Expediente de cobro cómo respaldar la comisión de {rail === 'ach_fednow' ? '3 USD' : '20 USD'}.
          </span>
        </span>
        <span style={{ color: 'var(--violet)' }}>
          <Icon name="arrow" size={18} stroke={2} />
        </span>
      </button>
    </div>
  );
}

function EuSepaFlow({ onStartExpediente }: { onStartExpediente: () => void }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored in restricted contexts
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  }

  return (
    <div className="stack" style={{ gap: 12 }}>
      <p className="hub-description">
        Comparte tu IBAN europeo para recibir transferencias en euros y acreditarlas automáticamente en <strong>USD₮</strong>.
      </p>

      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="currency-yield-pill">Comisión fija: 3 USD</span>
        <span className="pill pill-gray" style={{ padding: '3px 10px', fontSize: 11.5 }}>
          Acreditación: 1–2 días hábiles
        </span>
      </div>

      <CredentialsCard rows={SEPA_CREDENTIAL_ROWS} copiedId={copiedId} onCopyField={copyText} />

      <button
        type="button"
        className="btn btn-primary"
        onClick={() =>
          copyText(
            'all',
            formatCredentialsCopyBlock(
              'Datos SEPA en Euros (belo)',
              SEPA_CREDENTIAL_ROWS,
              'Red: SEPA · Solo cuentas propias, nómina o empresas.',
            ),
          )
        }
      >
        <Icon name={copiedId === 'all' ? 'check' : 'copy'} size={18} stroke={2} />
        {copiedId === 'all' ? '¡Datos SEPA copiados!' : 'Copiar todos mis datos SEPA'}
      </button>

      <div className="sepa-rule-warning">
        <strong>Regla preventiva SEPA:</strong> Solo se aceptan envíos desde <strong>cuentas bancarias a tu propio nombre, pago de nómina o empresas registradas</strong>. No la uses para recibir dinero de amigos o familiares particulares (esos envíos se rechazan).
      </div>

      <button type="button" className="hub-expediente-cta" onClick={onStartExpediente}>
        <span className="hub-option-icon">
          <Icon name="folderCheck" size={22} stroke={2} />
        </span>
        <span style={{ flex: 1, textAlign: 'left' }}>
          <strong style={{ display: 'block', fontSize: 13.5, color: '#1E1E2D' }}>
            Pre-validar contrato con empresa europea
          </strong>
          <span className="tiny muted">
            Asegúrate de que el nombre de la empresa coincida antes de enviar tus soportes.
          </span>
        </span>
        <span style={{ color: 'var(--violet)' }}>
          <Icon name="arrow" size={18} stroke={2} />
        </span>
      </button>
    </div>
  );
}
