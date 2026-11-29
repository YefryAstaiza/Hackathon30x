import { useEffect, useMemo, useRef, useState } from 'react';
import {
  completeGlobalTransfer,
  convertLocalCentsToUsdtCents,
  convertUsdtCentsToLocalCents,
  formatGlobalAmount,
  formatGlobalUsdt,
  getGlobalTransferCountries,
  getGlobalTransferRecipients,
  readGlobalTransferState,
  SEPA_COUNTRY,
  VENEZUELA_COUNTRY,
  writeGlobalTransferState,
  type GlobalTransferCountry,
  type GlobalTransferDraft,
  type GlobalTransferFlowId,
  type GlobalTransferRecord,
  type GlobalTransferRecipient,
} from '../../domain/globalTransferDemo';
import { Icon } from '../Icon';
import { getDisplayCurrency, type DisplayCurrencyId } from './shortcutsData';

type TransferStep = 'country' | 'amount' | 'recipient' | 'review' | 'confirm' | 'processing' | 'receipt';

interface GlobalTransferFlowProps {
  flow: GlobalTransferFlowId;
  displayCurrency: DisplayCurrencyId;
  availableBalanceUsdtCents: number;
  onBackToHub: () => void;
  onComplete: () => void;
}

function parseAmountCents(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return cents > 0n && cents <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cents) : null;
}

function convertBalanceToDisplayCents(usdtCents: number, ratePerUsdt: number): number {
  const [whole, fraction = ''] = String(ratePerUsdt).split('.');
  const numerator = BigInt(`${whole}${fraction}`);
  const denominator = 10n ** BigInt(fraction.length);
  return Number((BigInt(usdtCents) * numerator + denominator / 2n) / denominator);
}

function getStep(step: TransferStep): [number, number] {
  const steps: Record<TransferStep, number> = {
    country: 1,
    amount: 2,
    recipient: 3,
    review: 4,
    confirm: 5,
    processing: 6,
    receipt: 6,
  };
  return [steps[step], 6];
}

function getFixedCountry(flow: GlobalTransferFlowId): GlobalTransferCountry | null {
  if (flow === 'sepa') return SEPA_COUNTRY;
  if (flow === 'bolivares') return VENEZUELA_COUNTRY;
  return null;
}

export function GlobalTransferFlow({
  flow,
  displayCurrency,
  availableBalanceUsdtCents,
  onBackToHub,
  onComplete,
}: GlobalTransferFlowProps) {
  const countries = useMemo(() => getGlobalTransferCountries(flow), [flow]);
  const fixedCountry = getFixedCountry(flow);
  const [step, setStep] = useState<TransferStep>('country');
  const [country, setCountry] = useState<GlobalTransferCountry | null>(fixedCountry);
  const [recipient, setRecipient] = useState<GlobalTransferRecipient | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [transfer, setTransfer] = useState<GlobalTransferRecord | null>(null);
  const [balanceBeforeTransferCents, setBalanceBeforeTransferCents] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [storedCount, setStoredCount] = useState(0);
  const display = getDisplayCurrency(displayCurrency);

  const amountLocalCents = parseAmountCents(amountInput);
  const amountUsdtCents =
    amountLocalCents !== null && country
      ? convertLocalCentsToUsdtCents(amountLocalCents, country)
      : null;
  const totalUsdtCents =
    amountUsdtCents !== null && country
      ? amountUsdtCents + country.commissionUsdtCents
      : null;
  const recipients = country ? getGlobalTransferRecipients(country.id) : [];
  const balanceDisplayCents = convertBalanceToDisplayCents(
    availableBalanceUsdtCents,
    display.ratePerUsdt,
  );
  const balanceDisplay = formatGlobalAmount(balanceDisplayCents, display.code, '');
  const [stepNumber, stepTotal] = getStep(step);

  useEffect(() => {
    try {
      setStoredCount(readGlobalTransferState(window.localStorage).transfers.length);
    } catch (readError) {
      setError(
        readError instanceof Error
          ? readError.message
          : 'No se pudo leer el historial de giros de ejemplo.',
      );
    }
  }, []);

  useEffect(() => {
    if (step !== 'processing') return;
    const timeout = window.setTimeout(() => setStep('receipt'), 650);
    return () => window.clearTimeout(timeout);
  }, [step]);

  function goBack() {
    setError(null);
    if (step === 'country') {
      onBackToHub();
    } else if (step === 'amount') {
      if (fixedCountry) onBackToHub();
      else setStep('country');
    } else if (step === 'recipient') {
      setStep('amount');
    } else if (step === 'review') {
      setStep('recipient');
    } else if (step === 'confirm') {
      setStep('review');
    } else if (step === 'receipt') {
      onBackToHub();
    }
  }

  function continueToRecipient() {
    if (!country || amountLocalCents === null || amountUsdtCents === null || totalUsdtCents === null) {
      setError('Ingresa un monto válido mayor que cero para continuar.');
      return;
    }
    if (totalUsdtCents > availableBalanceUsdtCents) {
      setError(
        `Fondos insuficientes. Te faltan ${formatGlobalUsdt(totalUsdtCents - availableBalanceUsdtCents)}.`,
      );
      return;
    }
    setError(null);
    setStep('recipient');
  }

  function continueToReview() {
    if (!recipient) {
      setError('Elige un destinatario de ejemplo para continuar.');
      return;
    }
    setError(null);
    setStep('review');
  }

  function confirmTransfer() {
    if (submittingRef.current || !country || !recipient || amountLocalCents === null || amountUsdtCents === null) {
      return;
    }
    const total = amountUsdtCents + country.commissionUsdtCents;
    if (total > availableBalanceUsdtCents) {
      setError(
        `Fondos insuficientes. Te faltan ${formatGlobalUsdt(total - availableBalanceUsdtCents)}.`,
      );
      setStep('review');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    setBalanceBeforeTransferCents(availableBalanceUsdtCents);
    const createdAtMs = Date.now();
    const draft: GlobalTransferDraft = {
      idempotencyKey: `${flow}-${country.id}-${recipient.id}-${amountLocalCents}-${createdAtMs}`,
      flow,
      countryId: country.id,
      countryName: country.name,
      currencyCode: country.currencyCode,
      recipientId: recipient.id,
      recipientName: recipient.name,
      recipientMethod: recipient.method,
      recipientAccount: recipient.accountValue,
      amountLocalCents,
      amountUsdtCents,
      commissionUsdtCents: country.commissionUsdtCents,
      totalUsdtCents: total,
      rateNumerator: country.rateNumerator,
      rateDenominator: country.rateDenominator,
      createdAtMs,
    };

    try {
      const currentState = readGlobalTransferState(window.localStorage);
      const result = completeGlobalTransfer(currentState, draft);
      if (!result.duplicate) {
        writeGlobalTransferState(window.localStorage, result.state);
      }
      setTransfer(result.transfer);
      setStoredCount(result.state.transfers.length);
      onComplete();
      setStep('processing');
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'No se pudo guardar el giro. No se descontaron fondos.',
      );
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function startAnotherTransfer() {
    setCountry(fixedCountry);
    setRecipient(null);
    setAmountInput('');
    setTransfer(null);
    setBalanceBeforeTransferCents(null);
    setError(null);
    setSubmitting(false);
    submittingRef.current = false;
    setStep('country');
  }

  const rateForOneUsdt = country
    ? formatGlobalAmount(
        convertUsdtCentsToLocalCents(100, country),
        country.currencySymbol,
        country.currencyCode,
      )
    : '';
  const remainingBalance =
    totalUsdtCents !== null
      ? Math.max(0, availableBalanceUsdtCents - totalUsdtCents)
      : availableBalanceUsdtCents;
  const insufficient =
    totalUsdtCents !== null && totalUsdtCents > availableBalanceUsdtCents;

  return (
    <section className="stack" style={{ gap: 12 }}>
      <div className="row between" style={{ alignItems: 'center' }}>
        <button type="button" className="btn-soft" onClick={goBack} disabled={step === 'processing'}>
          <Icon name="back" size={17} stroke={2} /> Volver
        </button>
        <span className="tiny muted">Paso {stepNumber} de {stepTotal}</span>
      </div>

      <div className="notice notice-violet" style={{ padding: '9px 11px' }}>
        <span className="tiny">Simulación · No se realizan transferencias reales.</span>
      </div>

      {step !== 'processing' && step !== 'receipt' && (
        <div className="hub-helper-card stack" style={{ gap: 3 }}>
          <span className="tiny muted">Fondos disponibles</span>
          <strong>{balanceDisplay}</strong>
          <span className="tiny muted">{formatGlobalUsdt(availableBalanceUsdtCents)} en USDT</span>
        </div>
      )}

      {step === 'country' && (
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <h2 className="sheet-title" style={{ fontSize: 18 }}>¿A qué país envías?</h2>
            <p className="tiny muted">Elige un destino configurado para esta demo.</p>
          </div>
          {countries.map((item) => (
            <button
              key={item.id}
              type="button"
              className="hub-option-card"
              aria-pressed={country?.id === item.id}
              onClick={() => {
                setCountry(item);
                setRecipient(null);
                setError(null);
              }}
            >
              <span className="hub-option-body">
                <span className="hub-option-title">{item.name}</span>
                <span className="hub-option-subtitle">{item.currencyCode}</span>
              </span>
              <span className="hub-option-check" aria-hidden="true">
                {country?.id === item.id ? <Icon name="check" size={18} /> : <Icon name="chevron" size={18} />}
              </span>
            </button>
          ))}
          <button type="button" className="btn btn-primary" disabled={!country} onClick={() => setStep('amount')}>
            Continuar
          </button>
        </div>
      )}

      {step === 'amount' && country && (
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <h2 className="sheet-title" style={{ fontSize: 18 }}>¿Cuánto recibirá?</h2>
            <p className="tiny muted">Ingresa el monto en {country.currencyCode}. El destino y la tasa son de ejemplo.</p>
          </div>
          <label className="stack" style={{ gap: 6 }}>
            <span className="tiny muted">Monto para enviar</span>
            <span className="row" style={{ gap: 8 }}>
              <span className="hub-helper-card" style={{ padding: '12px 10px' }}>{country.currencyCode}</span>
              <input
                className="input"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(event) => {
                  setAmountInput(event.target.value);
                  setError(null);
                }}
                placeholder="0,00"
                aria-label={`Monto en ${country.currencyCode}`}
              />
            </span>
          </label>
          {amountUsdtCents !== null && (
            <div className="hub-helper-card stack" style={{ gap: 4 }}>
              <span className="tiny muted">Equivale a enviar</span>
              <strong>{formatGlobalUsdt(amountUsdtCents)}</strong>
              <span className="tiny muted">Tasa de ejemplo: 1 USDT = {rateForOneUsdt}</span>
            </div>
          )}
          {insufficient && totalUsdtCents !== null && (
            <div className="alert-box" role="alert">
              Fondos insuficientes. Te faltan {formatGlobalUsdt(totalUsdtCents - availableBalanceUsdtCents)}.
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={amountLocalCents === null || insufficient}
            onClick={continueToRecipient}
          >
            Continuar
          </button>
        </div>
      )}

      {step === 'recipient' && country && (
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <h2 className="sheet-title" style={{ fontSize: 18 }}>¿Quién recibe?</h2>
            <p className="tiny muted">
              {flow === 'sepa'
                ? 'SEPA es una zona de pagos en euros. Un IBAN identifica una cuenta bancaria; aquí usamos uno inválido de ejemplo.'
                : flow === 'bolivares'
                  ? 'Elige una cuenta bancaria o pago móvil ficticio.'
                  : `Destinatarios ficticios para ${country.name}.`}
            </p>
          </div>
          {recipients.map((item) => (
            <button
              key={item.id}
              type="button"
              className="hub-option-card"
              aria-pressed={recipient?.id === item.id}
              onClick={() => {
                setRecipient(item);
                setError(null);
              }}
            >
              <span className="hub-option-body">
                <span className="hub-option-title">{item.name}</span>
                <span className="hub-option-subtitle">{item.method}</span>
                <span className="hub-option-meta">{item.accountLabel}: {item.accountValue}</span>
              </span>
              <span className="hub-option-check" aria-hidden="true">
                {recipient?.id === item.id ? <Icon name="check" size={18} /> : <Icon name="chevron" size={18} />}
              </span>
            </button>
          ))}
          <button type="button" className="btn btn-primary" disabled={!recipient} onClick={continueToReview}>
            Revisar giro
          </button>
        </div>
      )}

      {step === 'review' && country && recipient && amountLocalCents !== null &&
        amountUsdtCents !== null && totalUsdtCents !== null && (
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <h2 className="sheet-title" style={{ fontSize: 18 }}>Revisa el giro</h2>
            <p className="tiny muted">Revisa los importes antes de continuar.</p>
          </div>
          <div className="hub-helper-card stack" style={{ gap: 8 }}>
            <div className="row between"><span className="tiny muted">Recibe</span><strong>{recipient.name}</strong></div>
            <div className="row between"><span className="tiny muted">Destino</span><strong>{country.name}</strong></div>
            <div className="row between"><span className="tiny muted">Envías</span><strong>{formatGlobalUsdt(amountUsdtCents)}</strong></div>
            <div className="row between">
              <span className="tiny muted">Recibe en {country.currencyCode}</span>
              <strong>{formatGlobalAmount(amountLocalCents, country.currencySymbol, country.currencyCode)}</strong>
            </div>
            <div className="row between">
              <span className="tiny muted">Tasa de ejemplo</span>
              <strong>1 USDT = {rateForOneUsdt}</strong>
            </div>
            <div className="row between">
              <span className="tiny muted">Comisión de ejemplo</span>
              <strong>{formatGlobalUsdt(country.commissionUsdtCents)}</strong>
            </div>
            <div className="row between">
              <span className="tiny muted">Total que sale</span>
              <strong>{formatGlobalUsdt(totalUsdtCents)}</strong>
            </div>
            <div className="row between">
              <span className="tiny muted">Saldo antes</span>
              <strong>{formatGlobalUsdt(availableBalanceUsdtCents)}</strong>
            </div>
            <div className="row between">
              <span className="tiny muted">Saldo después</span>
              <strong>{formatGlobalUsdt(remainingBalance)}</strong>
            </div>
            <span className="tiny muted">{country.estimatedTime}</span>
          </div>
          <p className="tiny muted">Las tasas, comisiones y tiempos son valores fijos de ejemplo.</p>
          {insufficient && (
            <div className="alert-box" role="alert">
              Fondos insuficientes. Te faltan {formatGlobalUsdt(totalUsdtCents - availableBalanceUsdtCents)}.
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={insufficient}
            onClick={() => setStep('confirm')}
          >
            Continuar a confirmar
          </button>
        </div>
      )}

      {step === 'confirm' && country && recipient && amountLocalCents !== null &&
        amountUsdtCents !== null && totalUsdtCents !== null && (
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <h2 className="sheet-title" style={{ fontSize: 18 }}>Confirma el giro</h2>
            <p className="tiny muted">Vas a enviar fondos a un destinatario de ejemplo.</p>
          </div>
          <div className="hub-helper-card stack" style={{ gap: 6 }}>
            <strong>{recipient.name}</strong>
            <span className="tiny muted">{recipient.method}</span>
            <strong>{formatGlobalAmount(amountLocalCents, country.currencySymbol, country.currencyCode)}</strong>
            <span className="tiny muted">Se descontarán {formatGlobalUsdt(totalUsdtCents)} de tus fondos disponibles.</span>
          </div>
          {error && <div className="alert-box" role="alert">{error}</div>}
          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting || insufficient}
            onClick={confirmTransfer}
          >
            {submitting ? 'Procesando…' : `Confirmar envío · ${formatGlobalUsdt(totalUsdtCents)}`}
          </button>
        </div>
      )}

      {step === 'processing' && (
        <div className="hub-helper-card stack" style={{ gap: 8, textAlign: 'center' }} role="status">
          <strong>Procesando giro de ejemplo…</strong>
          <span className="tiny muted">Espera un momento, no vuelvas a enviar.</span>
        </div>
      )}

      {step === 'receipt' && transfer && (
        <div className="stack" style={{ gap: 10 }}>
          <div className="hub-helper-card stack" style={{ gap: 7 }}>
            <span className="tiny muted">Giro completado · Simulación</span>
            <h2 className="sheet-title" style={{ fontSize: 20 }}>Envío completado</h2>
            <div className="row between"><span className="tiny muted">Destinatario</span><strong>{transfer.recipientName}</strong></div>
            <div className="row between"><span className="tiny muted">Destino</span><strong>{transfer.countryName}</strong></div>
            <div className="row between">
              <span className="tiny muted">Recibe</span>
              <strong>{formatGlobalAmount(
                transfer.amountLocalCents,
                country?.currencySymbol ?? '',
                transfer.currencyCode,
              )}</strong>
            </div>
            <div className="row between"><span className="tiny muted">Total debitado</span><strong>{formatGlobalUsdt(transfer.totalUsdtCents)}</strong></div>
            <div className="row between">
              <span className="tiny muted">Fondos disponibles</span>
              <strong>{formatGlobalUsdt(
                Math.max(0, (balanceBeforeTransferCents ?? availableBalanceUsdtCents) - transfer.totalUsdtCents),
              )}</strong>
            </div>
            <span className="tiny muted">Comprobante de ejemplo {transfer.id}</span>
            <strong className="tiny">No válido como prueba de pago</strong>
          </div>
          <span className="tiny muted">Este registro queda guardado en la demo. Giros en el historial: {storedCount}.</span>
          <button type="button" className="btn btn-primary" onClick={onBackToHub}>Volver al inicio</button>
          <button type="button" className="btn btn-ghost" onClick={startAnotherTransfer}>Hacer otro giro</button>
        </div>
      )}

      {error && step !== 'confirm' && (
        <div className="alert-box" role="alert">{error}</div>
      )}
    </section>
  );
}
