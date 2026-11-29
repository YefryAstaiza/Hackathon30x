import { useId, useRef, useState } from 'react';
import {
  buildPaymentLinkUrl,
  CREATOR_CURRENCY_ORDER,
  formatLinkMoney,
  type LinkCurrencyCode,
  parseHumanAmountToCents,
  type PaymentLinkPayload,
} from '../../domain/paymentLink';
import { Icon } from '../Icon';
import type { DisplayCurrencyId } from '../shortcuts/shortcutsData';

function defaultCreatorCurrency(displayCurrency: DisplayCurrencyId): LinkCurrencyCode {
  switch (displayCurrency) {
    case 'colt':
      return 'COP';
    case 'brlt':
      return 'BRL';
    case 'mext':
      return 'MXN';
    case 'chlt':
      return 'CLP';
    case 'bolt':
      return 'BOB';
    case 'usdt':
    default:
      return 'COP';
  }
}

interface PaymentLinkFormProps {
  initialDisplayCurrency: DisplayCurrencyId;
  onOpenClientPreview: (payload: PaymentLinkPayload) => void;
}

export function PaymentLinkForm({ initialDisplayCurrency, onOpenClientPreview }: PaymentLinkFormProps) {
  const formId = useId();
  const amountInputRef = useRef<HTMLInputElement>(null);

  const [currency, setCurrency] = useState<LinkCurrencyCode>(() =>
    defaultCreatorCurrency(initialDisplayCurrency),
  );
  const [amountInput, setAmountInput] = useState<string>(() =>
    defaultCreatorCurrency(initialDisplayCurrency) === 'USDT' ? '1800' : '25.000',
  );
  const [concept, setConcept] = useState<string>('Diseño UX — Entrega 1');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<{ url: string; payload: PaymentLinkPayload } | null>(null);
  const [copied, setCopied] = useState(false);

  function validateAmount(value: string): number | null {
    const cents = parseHumanAmountToCents(value);
    if (cents === null) {
      setAmountError('Ingresa un monto mayor a 0 (por ejemplo 25.000 o 150,50).');
      return null;
    }
    setAmountError(null);
    return cents;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cents = validateAmount(amountInput);
    if (cents === null) {
      amountInputRef.current?.focus();
      return;
    }

    const payload: PaymentLinkPayload = {
      recipientHandle: '$camila.disena',
      recipientName: 'Camila Andrade',
      amountCents: cents,
      currency,
      concept: concept.trim() || 'Servicios profesionales',
    };

    const originPath =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'http://localhost:5173/';

    const url = buildPaymentLinkUrl(originPath, payload);
    setGenerated({ url, payload });
    setCopied(false);
  }

  async function copyUrl() {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.url);
      setCopied(true);
    } catch {
      setCopied(true);
    }
  }

  return (
    <div className="stack" style={{ gap: 14 }}>
      <p className="hub-description">
        Tú solo eliges cuánto quieres recibir; cuando tu cliente abra el link, podrá elegir su moneda y pagar con su banco local.
      </p>

      <form
        aria-labelledby={`${formId}-heading`}
        action="#generar-link"
        method="POST"
        className="stack"
        style={{ gap: 12 }}
        onSubmit={handleSubmit}
        noValidate
      >
        <span id={`${formId}-heading`} className="visually-hidden">
          Configurar link de cobro
        </span>

        <div className="link-amount-row">
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor={`${formId}-amount`}>Valor a recibir *</label>
            <input
              ref={amountInputRef}
              id={`${formId}-amount`}
              name="amount"
              type="text"
              inputMode="decimal"
              enterKeyHint="next"
              className="input"
              value={amountInput}
              aria-invalid={amountError ? 'true' : undefined}
              aria-describedby={amountError ? `${formId}-amount-err` : undefined}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (amountError) setAmountError(null);
                if (generated) setGenerated(null);
              }}
              onBlur={(e) => {
                if (e.target.value.trim()) validateAmount(e.target.value);
              }}
              required
            />
          </div>

          <div className="field" style={{ width: 126 }}>
            <label htmlFor={`${formId}-currency`}>Tu moneda</label>
            <select
              id={`${formId}-currency`}
              name="currency"
              className="input"
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value as LinkCurrencyCode);
                if (generated) setGenerated(null);
              }}
            >
              {CREATOR_CURRENCY_ORDER.map((code) => (
                <option key={code} value={code}>
                  {code === 'USDT' ? 'USD₮' : code}
                </option>
              ))}
            </select>
          </div>
        </div>

        {amountError && (
          <div id={`${formId}-amount-err`} className="field-error" role="alert">
            {amountError}
          </div>
        )}

        <div className="field">
          <label htmlFor={`${formId}-concept`}>Concepto del servicio</label>
          <input
            id={`${formId}-concept`}
            name="concept"
            type="text"
            enterKeyHint="done"
            className="input"
            value={concept}
            placeholder="Ej. Diseño de marca — Entrega 1"
            onChange={(e) => {
              setConcept(e.target.value);
              if (generated) setGenerated(null);
            }}
          />
          <span className="tiny muted">
            Quedará visible en el pago y te servirá de respaldo en Expediente de cobro.
          </span>
        </div>

        <button type="submit" className="btn btn-primary">
          <Icon name="link" size={18} stroke={2} /> Generar link de cobro
        </button>
      </form>

      {generated && (
        <section className="generated-link-card stack" aria-live="polite" style={{ gap: 10 }}>
          <div className="row between">
            <span className="currency-yield-pill">
              <Icon name="check" size={13} stroke={2.4} /> Link activo sin vencimiento previo
            </span>
            <strong className="small" style={{ color: '#6c2bd9' }}>
              {formatLinkMoney(generated.payload.amountCents, generated.payload.currency)}
            </strong>
          </div>

          <div className="generated-url-box">{generated.url}</div>

          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn-outline" onClick={copyUrl}>
              <span className="row" style={{ justifyContent: 'center', gap: 6 }}>
                <Icon name={copied ? 'check' : 'copy'} size={16} stroke={2} />
                {copied ? '¡Link copiado!' : 'Copiar link'}
              </span>
            </button>
            <a
              href={generated.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline link-open-anchor"
            >
              Abrir en otra pestaña ↗
            </a>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '11px 14px', fontSize: 14 }}
            onClick={() => onOpenClientPreview(generated.payload)}
          >
            Simular aquí cómo lo ve tu cliente →
          </button>
        </section>
      )}
    </div>
  );
}
