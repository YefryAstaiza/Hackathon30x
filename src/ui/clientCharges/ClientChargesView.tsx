import { useId, useRef, useState } from 'react';
import {
  buildQrMatrix,
  buildQrPayloadString,
  calculateQrCreditedUsdtCents,
  type ChargeChannel,
  type ChargeRecord,
  type ClientChargeFlowId,
  formatConciliationReport,
  formatQrMoneyDisplay,
  formatReceiptSummaryText,
  QR_CURRENCIES,
  QR_NETWORK_LABELS,
  QR_PRESETS,
} from '../../domain/clientCharges';
import { type LinkCurrencyCode, parseHumanAmountToCents } from '../../domain/paymentLink';
import { formatUsdtCents } from '../../domain/receiveAbroad';
import { Icon } from '../Icon';
import type { DisplayCurrencyId } from '../shortcuts/shortcutsData';

interface ClientChargesViewProps {
  flow: ClientChargeFlowId;
  displayCurrency: DisplayCurrencyId;
  beloBalanceCents: number;
  chargeHistory: ChargeRecord[];
  onCompleteQrCharge: (record: ChargeRecord) => void;
  onOpenReceiptsLog: () => void;
  onStartExpediente: () => void;
  onGoHome: () => void;
}

export const CLIENT_CHARGE_TITLES: Record<
  ClientChargeFlowId,
  { title: string; subtitle: string; icon: 'qr' | 'receipt' }
> = {
  merchant_qr: {
    title: 'QR presencial de comercio',
    subtitle: 'Cobra en mostrador con Pix, Bre-B o QR local',
    icon: 'qr',
  },
  receipts_log: {
    title: 'Comprobantes y conciliación',
    subtitle: 'Tus cobros por Link y QR listos para respaldar',
    icon: 'receipt',
  },
};

function defaultQrCurrency(displayCurrency: DisplayCurrencyId): LinkCurrencyCode {
  switch (displayCurrency) {
    case 'brlt':
      return 'BRL';
    case 'mext':
      return 'MXN';
    case 'chlt':
      return 'CLP';
    case 'bolt':
      return 'BOB';
    case 'usdt':
      return 'COP';
    case 'colt':
    default:
      return 'COP';
  }
}

export function ClientChargesView({
  flow,
  displayCurrency,
  beloBalanceCents,
  chargeHistory,
  onCompleteQrCharge,
  onOpenReceiptsLog,
  onStartExpediente,
  onGoHome,
}: ClientChargesViewProps) {
  if (flow === 'merchant_qr') {
    return (
      <MerchantQrFlow
        initialCurrency={defaultQrCurrency(displayCurrency)}
        beloBalanceCents={beloBalanceCents}
        onCompleteQrCharge={onCompleteQrCharge}
        onOpenReceiptsLog={onOpenReceiptsLog}
        onGoHome={onGoHome}
      />
    );
  }

  return (
    <ReceiptsConciliationFlow
      chargeHistory={chargeHistory}
      onStartExpediente={onStartExpediente}
    />
  );
}

function MerchantQrFlow({
  initialCurrency,
  beloBalanceCents,
  onCompleteQrCharge,
  onOpenReceiptsLog,
  onGoHome,
}: {
  initialCurrency: LinkCurrencyCode;
  beloBalanceCents: number;
  onCompleteQrCharge: (record: ChargeRecord) => void;
  onOpenReceiptsLog: () => void;
  onGoHome: () => void;
}) {
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);

  const [currency, setCurrency] = useState<LinkCurrencyCode>(initialCurrency);
  const [amountInput, setAmountInput] = useState<string>(QR_PRESETS[initialCurrency][1]);
  const [concept, setConcept] = useState<string>('Diseño express / Asesoría');
  const [copiedQr, setCopiedQr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedRecord, setCompletedRecord] = useState<{
    record: ChargeRecord;
    newBalanceCents: number;
  } | null>(null);

  const amountCents = parseHumanAmountToCents(amountInput) ?? 0;
  const creditedUsdtCents = calculateQrCreditedUsdtCents(amountCents, currency);
  const qrPayload = buildQrPayloadString('$camila.disena', amountCents, currency, concept);
  const matrix = buildQrMatrix(qrPayload);

  function handleCurrencyChange(next: LinkCurrencyCode) {
    setCurrency(next);
    setAmountInput(QR_PRESETS[next][1]);
    setError(null);
    setCopiedQr(false);
  }

  async function copyQrCode() {
    try {
      await navigator.clipboard.writeText(qrPayload);
    } catch {
      // Clipboard ignored in restricted contexts
    }
    setCopiedQr(true);
    setTimeout(() => setCopiedQr(false), 2000);
  }

  function handleSimulateScan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const validCents = parseHumanAmountToCents(amountInput);
    if (validCents === null) {
      setError('Ingresa un monto mayor a 0 para generar el cobro en mostrador.');
      amountRef.current?.focus();
      return;
    }
    setError(null);

    const usdtCents = calculateQrCreditedUsdtCents(validCents, currency);
    const refCode = `QR-${String((validCents % 89999) + 10000)}`;
    const record: ChargeRecord = {
      id: `chg-${Date.now()}`,
      refCode,
      channel: 'qr',
      dateLabel: 'Hoy · Ahora mismo',
      payerName: 'Cliente presencial verificado',
      payerDoc: currency === 'COP' ? 'CC 1061742819' : `ID ${currency}-8492`,
      concept: concept.trim() || 'Venta presencial en mostrador',
      methodLabel: `QR mostrador · ${QR_NETWORK_LABELS[currency]}`,
      paidDisplay: formatQrMoneyDisplay(validCents, currency),
      creditedUsdtCents: usdtCents,
    };

    const newBalanceCents = beloBalanceCents + usdtCents;
    onCompleteQrCharge(record);
    setCompletedRecord({ record, newBalanceCents });
  }

  if (completedRecord) {
    return (
      <section className="card stack" style={{ gap: 14 }} role="status">
        <div className="row" style={{ gap: 12 }}>
          <span className="checkout-success-badge" aria-hidden="true">
            <Icon name="check" size={24} stroke={2.5} />
          </span>
          <div>
            <h2 style={{ margin: 0, fontSize: 17 }}>¡Cobro por QR recibido!</h2>
            <span className="tiny muted">Comprobante {completedRecord.record.refCode}</span>
          </div>
        </div>

        <dl className="fields-grid">
          <div>
            <dt>Pagó el cliente</dt>
            <dd>{completedRecord.record.paidDisplay}</dd>
          </div>
          <div>
            <dt>Sumado a tus fondos</dt>
            <dd style={{ color: '#0b7a55' }}>
              + {formatUsdtCents(completedRecord.record.creditedUsdtCents)}
            </dd>
          </div>
          <div>
            <dt>Red interoperable</dt>
            <dd>{QR_NETWORK_LABELS[currency]}</dd>
          </div>
          <div>
            <dt>Nuevo saldo en belo</dt>
            <dd style={{ color: '#6c2bd9' }}>
              {formatUsdtCents(completedRecord.newBalanceCents)}
            </dd>
          </div>
        </dl>

        <button type="button" className="btn btn-primary" onClick={onGoHome}>
          Ver mi nuevo saldo en Inicio
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          style={{ padding: '12px 16px', fontSize: 14 }}
          onClick={onOpenReceiptsLog}
        >
          <Icon name="receipt" size={18} stroke={2} /> Ver en Comprobantes y conciliación
        </button>
      </section>
    );
  }

  return (
    <form
      aria-labelledby={`${formId}-title`}
      action="#cobrar-qr"
      method="POST"
      className="stack"
      style={{ gap: 12 }}
      onSubmit={handleSimulateScan}
      noValidate
    >
      <span id={`${formId}-title`} className="visually-hidden">
        Generar código QR presencial para cobrar en mostrador
      </span>

      <div className="link-amount-row">
        <div className="field" style={{ flex: 1 }}>
          <label htmlFor={`${formId}-amt`}>Monto a cobrar *</label>
          <input
            ref={amountRef}
            id={`${formId}-amt`}
            name="qr_amount"
            type="text"
            inputMode="decimal"
            enterKeyHint="next"
            className="input"
            value={amountInput}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? `${formId}-err` : undefined}
            onChange={(e) => {
              setAmountInput(e.target.value);
              if (error) setError(null);
            }}
            required
          />
        </div>
        <div className="field" style={{ width: 112 }}>
          <label htmlFor={`${formId}-cur`}>Moneda</label>
          <select
            id={`${formId}-cur`}
            name="qr_currency"
            className="input"
            value={currency}
            onChange={(e) => handleCurrencyChange(e.target.value as LinkCurrencyCode)}
          >
            {QR_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c === 'USDT' ? 'USD₮' : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="chips">
        {QR_PRESETS[currency].map((preset) => (
          <button
            key={preset}
            type="button"
            className={`chip ${amountInput === preset ? 'on' : ''}`}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => {
              setAmountInput(preset);
              setError(null);
            }}
          >
            {preset} {currency === 'USDT' ? 'USD₮' : currency}
          </button>
        ))}
      </div>

      {error && (
        <div id={`${formId}-err`} className="field-error" role="alert">
          {error}
        </div>
      )}

      <div className="field">
        <label htmlFor={`${formId}-concept`}>Concepto (para tu comprobante)</label>
        <input
          id={`${formId}-concept`}
          name="qr_concept"
          type="text"
          enterKeyHint="done"
          className="input"
          value={concept}
          onChange={(e) => setConcept(e.target.value)}
        />
      </div>

      <div className="qr-stage-card">
        <div className="qr-svg-frame" aria-label={`Código QR para cobrar ${amountInput} ${currency}`}>
          <svg width="156" height="156" viewBox="0 0 13 13" role="img" aria-label="Código QR de cobro">
            <rect width="13" height="13" fill="#ffffff" />
            {matrix.map((row, r) =>
              row.map((on, c) =>
                on ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c}
                    y={r}
                    width={0.92}
                    height={0.92}
                    rx={0.2}
                    fill={r >= 5 && r <= 7 && c >= 5 && c <= 7 ? '#6c2bd9' : '#1e1e2d'}
                  />
                ) : null,
              ),
            )}
          </svg>
        </div>

        <div style={{ textAlign: 'center' }}>
          <strong style={{ display: 'block', fontSize: 15, color: '#1e1e2d' }}>
            $camila.disena · {amountCents > 0 ? formatQrMoneyDisplay(amountCents, currency) : '0,00'}
          </strong>
          <span className="tiny muted">{QR_NETWORK_LABELS[currency]}</span>
        </div>

        <div className="row between" style={{ width: '100%', paddingTop: 6, borderTop: '1px solid var(--line)' }}>
          <span className="tiny muted">
            Recibes neto: <strong style={{ color: '#6c2bd9' }}>{formatUsdtCents(creditedUsdtCents)}</strong>
          </span>
          <button type="button" className="credential-copy-btn" onClick={copyQrCode}>
            <Icon name={copiedQr ? 'check' : 'copy'} size={14} stroke={2} />
            <span>{copiedQr ? 'Copiado' : 'Copiar código'}</span>
          </button>
        </div>
      </div>

      <button type="submit" className="btn btn-primary">
        <Icon name="scan" size={18} stroke={2} /> Simular escaneo y acreditar cobro
      </button>
    </form>
  );
}

function ReceiptsConciliationFlow({
  chargeHistory,
  onStartExpediente,
}: {
  chargeHistory: ChargeRecord[];
  onStartExpediente: () => void;
}) {
  const [channelFilter, setChannelFilter] = useState<'all' | ChargeChannel>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered =
    channelFilter === 'all'
      ? chargeHistory
      : chargeHistory.filter((r) => r.channel === channelFilter);

  const totalCreditedCents = filtered.reduce((sum, r) => sum + r.creditedUsdtCents, 0);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard ignored in restricted contexts
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  }

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="plan-figures">
        <div>
          <span className="tiny muted">Total conciliado</span>
          <strong style={{ color: '#6c2bd9' }}>{formatUsdtCents(totalCreditedCents)}</strong>
        </div>
        <div>
          <span className="tiny muted">Comprobantes listos</span>
          <strong>{filtered.length} cobros</strong>
        </div>
      </div>

      <div className="chips" role="group" aria-label="Filtrar comprobantes por canal">
        {(
          [
            { id: 'all', label: 'Todos' },
            { id: 'link', label: 'Por Link' },
            { id: 'qr', label: 'Por QR' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`chip ${channelFilter === tab.id ? 'on' : ''}`}
            aria-pressed={channelFilter === tab.id}
            style={{ padding: '6px 12px', fontSize: 12.5 }}
            onClick={() => setChannelFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="stack" style={{ gap: 10 }}>
        {filtered.map((rec) => {
          const isCopied = copiedId === rec.id;
          return (
            <article key={rec.id} className="receipt-log-card stack" style={{ gap: 8 }}>
              <div className="row between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 14, color: '#1e1e2d' }}>{rec.payerName}</strong>
                    <span className="pill pill-gray" style={{ padding: '2px 7px', fontSize: 10.5 }}>
                      {rec.refCode}
                    </span>
                  </div>
                  <div className="tiny muted">{rec.concept}</div>
                </div>
                <strong style={{ fontSize: 14.5, color: '#0b7a55', whiteSpace: 'nowrap' }}>
                  + {formatUsdtCents(rec.creditedUsdtCents)}
                </strong>
              </div>

              <div className="row between" style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
                <div className="tiny muted">
                  <div>{rec.methodLabel} · {rec.paidDisplay}</div>
                  <div>{rec.payerDoc} · {rec.dateLabel}</div>
                </div>
                <button
                  type="button"
                  className="credential-copy-btn"
                  onClick={() => copyText(rec.id, formatReceiptSummaryText(rec))}
                >
                  <Icon name={isCopied ? 'check' : 'copy'} size={14} stroke={2} />
                  <span>{isCopied ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <button
        type="button"
        className="btn btn-ghost"
        style={{ padding: '12px 16px', fontSize: 14 }}
        onClick={() => copyText('report', formatConciliationReport(filtered))}
      >
        <Icon name={copiedId === 'report' ? 'check' : 'copy'} size={18} stroke={2} />
        {copiedId === 'report'
          ? '¡Reporte de conciliación copiado!'
          : 'Copiar reporte para contabilidad'}
      </button>

      <button type="button" className="hub-expediente-cta" onClick={onStartExpediente}>
        <span className="hub-option-icon">
          <Icon name="folderCheck" size={22} stroke={2} />
        </span>
        <span style={{ flex: 1, textAlign: 'left' }}>
          <strong style={{ display: 'block', fontSize: 13.5, color: '#1E1E2D' }}>
            Respaldar un cobro en Expediente de cobro
          </strong>
          <span className="tiny muted">
            Cruza cualquiera de estos comprobantes con tu contrato y cuenta de cobro.
          </span>
        </span>
        <span style={{ color: 'var(--violet)' }}>
          <Icon name="arrow" size={18} stroke={2} />
        </span>
      </button>
    </div>
  );
}
