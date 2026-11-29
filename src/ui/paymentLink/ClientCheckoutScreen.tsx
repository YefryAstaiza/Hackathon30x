import { useEffect, useId, useRef, useState } from 'react';
import type { ChargeRecord } from '../../domain/clientCharges';
import {
  convertLinkAmountCents,
  formatLinkMoney,
  LINK_CURRENCIES,
  PAYER_CURRENCY_ORDER,
  type PayerCurrencyCode,
  type PaymentLinkPayload,
} from '../../domain/paymentLink';
import { Icon } from '../Icon';

interface ClientCheckoutScreenProps {
  payload: PaymentLinkPayload;
  onBackToApp?: () => void;
  onPaymentCompleted?: (record: ChargeRecord) => void;
}

type CheckoutStep = 'method' | 'details' | 'receipt';

interface VerificationErrors {
  docId?: string;
  payerName?: string;
  contact?: string;
}

function initialPayerCurrency(creatorCode: PaymentLinkPayload['currency']): PayerCurrencyCode {
  if (creatorCode === 'USDT') return 'COP';
  return creatorCode;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ClientCheckoutScreen({
  payload,
  onBackToApp,
  onPaymentCompleted,
}: ClientCheckoutScreenProps) {
  const formId = useId();
  const termsRef = useRef<HTMLInputElement>(null);
  const step2HeadingRef = useRef<HTMLHeadingElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const contactInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<CheckoutStep>('method');
  const [payerCurrency, setPayerCurrency] = useState<PayerCurrencyCode>(() =>
    initialPayerCurrency(payload.currency),
  );
  const [providerId, setProviderId] = useState<string>(
    () => LINK_CURRENCIES[initialPayerCurrency(payload.currency)].providers[0].id,
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);

  // Step 2 verification fields (preserved across back/next navigation)
  const [personType, setPersonType] = useState<'natural' | 'empresa'>('natural');
  const [selectedBank, setSelectedBank] = useState<string>('');
  const [docId, setDocId] = useState<string>('');
  const [payerName, setPayerName] = useState<string>('');
  const [contact, setContact] = useState<string>('');
  const [detailsErrors, setDetailsErrors] = useState<VerificationErrors>({});

  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [paidRef, setPaidRef] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const currencyInfo = LINK_CURRENCIES[payerCurrency];
  const selectedProvider =
    currencyInfo.providers.find((p) => p.id === providerId) ?? currencyInfo.providers[0];

  // Keep selected provider & bank valid when switching currency or provider
  useEffect(() => {
    if (!currencyInfo.providers.some((p) => p.id === providerId)) {
      setProviderId(currencyInfo.providers[0].id);
    }
    setSecondsLeft(15 * 60);
  }, [payerCurrency, currencyInfo.providers, providerId]);

  useEffect(() => {
    if (selectedProvider.banks && selectedProvider.banks.length > 0) {
      if (!selectedProvider.banks.includes(selectedBank)) {
        setSelectedBank(selectedProvider.banks[0]);
      }
    } else {
      setSelectedBank('');
    }
  }, [selectedProvider, selectedBank]);

  useEffect(() => {
    if (step === 'details') {
      step2HeadingRef.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    if (step === 'receipt') return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [step]);

  const convertedCents = convertLinkAmountCents(
    payload.amountCents,
    payload.currency,
    payerCurrency,
  );
  const formattedPayerTotal = formatLinkMoney(convertedCents, payerCurrency);
  const formattedCreatorTotal = formatLinkMoney(payload.amountCents, payload.currency);

  function handleMethodSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!acceptedTerms) {
      setTermsError('Acepta los términos y condiciones para continuar a la verificación del pago.');
      termsRef.current?.focus();
      return;
    }
    setTermsError(null);
    setStep('details');
  }

  function validateDetails(): VerificationErrors {
    const errs: VerificationErrors = {};
    if (docId.trim().length < 3) {
      errs.docId = `Ingresa un dato válido para ${selectedProvider.docLabel}.`;
    }
    if (payerName.trim().length < 3) {
      errs.payerName = 'Ingresa el nombre completo o la empresa que realiza el pago.';
    }
    if (contact.trim().length < 4) {
      errs.contact = `Ingresa tu ${selectedProvider.contactLabel.toLowerCase()}.`;
    } else if (selectedProvider.contactType === 'email' && !contact.includes('@')) {
      errs.contact = 'Ingresa un correo electrónico válido (ej. nombre@correo.com).';
    }
    return errs;
  }

  function handleDetailsSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const errs = validateDetails();
    setDetailsErrors(errs);
    if (errs.docId) {
      docInputRef.current?.focus();
      return;
    }
    if (errs.payerName) {
      nameInputRef.current?.focus();
      return;
    }
    if (errs.contact) {
      contactInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    const code = `BELO-${String(((payload.amountCents + convertedCents) % 90000) + 10000)}`;
    const creditedUsdtCents = convertLinkAmountCents(payload.amountCents, payload.currency, 'USDT');
    onPaymentCompleted?.({
      id: `chg-${Date.now()}`,
      refCode: code,
      channel: 'link',
      dateLabel: 'Hoy · Ahora mismo',
      payerName: payerName.trim(),
      payerDoc: docId.trim(),
      concept: payload.concept,
      methodLabel: `Link · ${selectedProvider.name}${selectedBank ? ` (${selectedBank})` : ''}`,
      paidDisplay: formattedPayerTotal,
      creditedUsdtCents,
    });
    setPaidRef(code);
    setSubmitting(false);
    setStep('receipt');
  }

  const autocompleteContact =
    selectedProvider.contactType === 'email'
      ? 'email'
      : selectedProvider.contactType === 'tel'
        ? 'tel'
        : 'off';

  return (
    <div className="stack checkout-wrap">
      {onBackToApp && (
        <div className="topbar no-print">
          <button type="button" className="btn-soft" onClick={onBackToApp}>
            ← Volver a la app de belo
          </button>
          <span className="tiny muted" style={{ marginLeft: 'auto' }}>
            Vista del cliente
          </span>
        </div>
      )}

      <header className="checkout-brand-head">
        <div className="belo-logo-box" aria-hidden="true">
          <span>belo</span>
          <span className="belo-smile" />
        </div>
        <div>
          <h1 className="sheet-title" style={{ fontSize: 21 }}>Pago a belo</h1>
          <span className="tiny muted">Checkout multimoneda verificado</span>
        </div>
      </header>

      {step !== 'receipt' && (
        <nav aria-label="Progreso del pago">
          <ol className="checkout-steps">
            <li
              className={`checkout-step-item ${step === 'method' ? 'active' : 'done'}`}
              aria-current={step === 'method' ? 'step' : undefined}
            >
              <span className="checkout-step-num">{step === 'details' ? '✓' : '1'}</span>
              <span>Moneda y medio</span>
            </li>
            <li
              className={`checkout-step-item ${step === 'details' ? 'active' : ''}`}
              aria-current={step === 'details' ? 'step' : undefined}
            >
              <span className="checkout-step-num">2</span>
              <span>Verificación y envío</span>
            </li>
          </ol>
        </nav>
      )}

      {step === 'receipt' && (
        <section className="card stack" style={{ gap: 14 }} role="status">
          <div className="row" style={{ gap: 12 }}>
            <span className="checkout-success-badge" aria-hidden="true">
              <Icon name="check" size={24} stroke={2.5} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>¡Pago verificado y enviado!</h2>
              <span className="tiny muted">Referencia {paidRef}</span>
            </div>
          </div>

          <dl className="fields-grid">
            <div>
              <dt>Pagaste</dt>
              <dd>{formattedPayerTotal}</dd>
            </div>
            <div>
              <dt>Recibe {payload.recipientHandle}</dt>
              <dd>{formattedCreatorTotal}</dd>
            </div>
            <div>
              <dt>Proveedor utilizado</dt>
              <dd>
                {selectedProvider.name}
                {selectedBank ? ` · ${selectedBank}` : ''}
              </dd>
            </div>
            <div>
              <dt>Pagador verificado</dt>
              <dd>
                {payerName.trim()} ({docId.trim()})
              </dd>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <dt>Concepto registrado</dt>
              <dd>{payload.concept}</dd>
            </div>
          </dl>

          <div className="notice notice-violet">
            <Icon name="folderCheck" size={18} stroke={2} />
            <span>
              El nombre del pagador, su identificación, el riel y el concepto quedaron registrados en el comprobante para respaldar el ingreso en belo.
            </span>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setStep('method');
              setAcceptedTerms(false);
            }}
          >
            Simular otro pago desde este link
          </button>
        </section>
      )}

      {step === 'method' && (
        <form
          aria-labelledby={`${formId}-step1-title`}
          action="#seleccionar-medio"
          method="POST"
          className="stack"
          style={{ gap: 14 }}
          onSubmit={handleMethodSubmit}
          noValidate
        >
          <span id={`${formId}-step1-title`} className="visually-hidden">
            Paso 1: Seleccionar moneda y proveedor de pago
          </span>

          <section className="card stack" style={{ gap: 10 }}>
            <div className="checkout-summary-row" style={{ borderTop: 0, paddingTop: 0 }}>
              <span className="muted small">Beneficiario</span>
              <strong className="small">
                {payload.recipientName} ({payload.recipientHandle})
              </strong>
            </div>
            <div className="checkout-summary-row">
              <span className="muted small">Concepto</span>
              <strong className="small">{payload.concept}</strong>
            </div>
            <div className="checkout-summary-row">
              <span className="muted small">Solicitado por el emisor</span>
              <strong className="small" style={{ color: '#6c2bd9' }}>
                {formattedCreatorTotal}
              </strong>
            </div>
          </section>

          <section className="card stack" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor={`${formId}-payer-currency`}>
                1. ¿En qué moneda quieres pagar?
              </label>
              <select
                id={`${formId}-payer-currency`}
                name="payer_currency"
                className="input"
                value={payerCurrency}
                onChange={(e) => setPayerCurrency(e.target.value as PayerCurrencyCode)}
              >
                {PAYER_CURRENCY_ORDER.map((code) => (
                  <option key={code} value={code}>
                    {LINK_CURRENCIES[code].countryLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="checkout-locked-total">
              <div className="row between">
                <span className="small muted">Valor exacto a pagar</span>
                <span className="tiny" style={{ color: '#6c2bd9', fontWeight: 600 }}>
                  Conversión automática
                </span>
              </div>
              <div className="checkout-total-figure">{formattedPayerTotal}</div>
              {payerCurrency !== payload.currency && (
                <div className="tiny muted">
                  Equivale exactamente a los {formattedCreatorTotal} solicitados (no editable).
                </div>
              )}
            </div>

            <fieldset className="provider-fieldset">
              <legend className="provider-legend">2. Elige un proveedor de pago</legend>
              <div className="stack" style={{ gap: 8 }}>
                {currencyInfo.providers.map((prov) => {
                  const checked = selectedProvider.id === prov.id;
                  const radioId = `${formId}-prov-${prov.id}`;
                  return (
                    <div
                      key={prov.id}
                      className={`provider-radio-card ${checked ? 'selected' : ''}`}
                    >
                      <input
                        id={radioId}
                        type="radio"
                        name="payment_provider"
                        value={prov.id}
                        checked={checked}
                        className="provider-radio-input"
                        onChange={() => setProviderId(prov.id)}
                      />
                      <label htmlFor={radioId} className="provider-radio-label">
                        <span className="provider-radio-title">{prov.name}</span>
                        <span className="provider-radio-sub">{prov.subtitle}</span>
                        <span className="provider-badges-row">
                          <span className="currency-yield-pill">{prov.feeBadge}</span>
                          <span className="pill pill-gray" style={{ padding: '2px 8px', fontSize: 11 }}>
                            {prov.speedBadge}
                          </span>
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          </section>

          <div className="stack" style={{ gap: 6 }}>
            <div className="checkout-terms-row">
              <input
                ref={termsRef}
                id={`${formId}-terms`}
                name="terms"
                type="checkbox"
                className="checkout-checkbox"
                checked={acceptedTerms}
                aria-invalid={termsError ? 'true' : undefined}
                aria-describedby={termsError ? `${formId}-terms-err` : undefined}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  if (e.target.checked && termsError) setTermsError(null);
                }}
                required
              />
              <label htmlFor={`${formId}-terms`} className="small">
                Acepto los términos y condiciones del servicio de pago.
              </label>
            </div>
            {termsError && (
              <div id={`${formId}-terms-err`} className="field-error" role="alert">
                {termsError}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary checkout-submit-btn"
            disabled={secondsLeft === 0}
            enterKeyHint="next"
          >
            <span>Continuar con {selectedProvider.name}</span>
            <span className="checkout-timer-sub">
              Cotización garantizada: {formatTimer(secondsLeft)}
            </span>
          </button>
        </form>
      )}

      {step === 'details' && (
        <form
          aria-labelledby={`${formId}-step2-title`}
          action="#confirmar-envio"
          method="POST"
          className="stack"
          style={{ gap: 14 }}
          onSubmit={handleDetailsSubmit}
          noValidate
        >
          <section className="card stack" style={{ gap: 12 }}>
            <div className="row between" style={{ alignItems: 'flex-start' }}>
              <div>
                <h2
                  ref={step2HeadingRef}
                  id={`${formId}-step2-title`}
                  tabIndex={-1}
                  style={{ margin: 0, fontSize: 17, outline: 'none' }}
                >
                  Datos para pagar con {selectedProvider.name}
                </h2>
                <span className="tiny muted">
                  Completa tus datos de verificación para enviar {formattedPayerTotal}
                </span>
              </div>
              <span className="currency-code-badge" style={{ height: 36, minWidth: 46 }}>
                {payerCurrency}
              </span>
            </div>

            {selectedProvider.personTypeSelector && (
              <fieldset className="provider-fieldset">
                <legend className="provider-legend">Tipo de pagador</legend>
                <div className="person-type-row">
                  {(
                    [
                      { value: 'natural', label: 'Persona natural' },
                      { value: 'empresa', label: 'Empresa (NIT)' },
                    ] as const
                  ).map((pt) => {
                    const ptId = `${formId}-pt-${pt.value}`;
                    return (
                      <div
                        key={pt.value}
                        className={`person-type-pill ${personType === pt.value ? 'selected' : ''}`}
                      >
                        <input
                          id={ptId}
                          type="radio"
                          name="person_type"
                          value={pt.value}
                          checked={personType === pt.value}
                          onChange={() => setPersonType(pt.value)}
                        />
                        <label htmlFor={ptId}>{pt.label}</label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {selectedProvider.banks && selectedProvider.banks.length > 0 && (
              <div className="field">
                <label htmlFor={`${formId}-bank`}>Entidad financiera *</label>
                <select
                  id={`${formId}-bank`}
                  name="bank"
                  className="input"
                  value={selectedBank}
                  onChange={(e) => setSelectedBank(e.target.value)}
                >
                  {selectedProvider.banks.map((bank) => (
                    <option key={bank} value={bank}>
                      {bank}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="field">
              <label htmlFor={`${formId}-doc`}>{selectedProvider.docLabel} *</label>
              <input
                ref={docInputRef}
                id={`${formId}-doc`}
                name="document_id"
                type="text"
                inputMode={selectedProvider.docNumeric ? 'numeric' : 'text'}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                className="input"
                placeholder={selectedProvider.docPlaceholder}
                value={docId}
                aria-invalid={detailsErrors.docId ? 'true' : undefined}
                aria-describedby={detailsErrors.docId ? `${formId}-doc-err` : undefined}
                onChange={(e) => {
                  setDocId(e.target.value);
                  if (detailsErrors.docId) {
                    setDetailsErrors((prev) => ({ ...prev, docId: undefined }));
                  }
                }}
                onBlur={() => {
                  if (docId.trim() && docId.trim().length < 3) {
                    setDetailsErrors((prev) => ({
                      ...prev,
                      docId: `Ingresa un dato válido para ${selectedProvider.docLabel}.`,
                    }));
                  }
                }}
                required
              />
              {detailsErrors.docId && (
                <span id={`${formId}-doc-err`} className="field-error" role="alert">
                  {detailsErrors.docId}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor={`${formId}-payer-name`}>
                {personType === 'empresa' && selectedProvider.personTypeSelector
                  ? 'Razón social de la empresa *'
                  : 'Nombre completo del titular *'}
              </label>
              <input
                ref={nameInputRef}
                id={`${formId}-payer-name`}
                name="payer_name"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                className="input"
                placeholder={
                  personType === 'empresa' && selectedProvider.personTypeSelector
                    ? 'Ej. Northwind Studio SAS'
                    : 'Ej. Laura Cuellar'
                }
                value={payerName}
                aria-invalid={detailsErrors.payerName ? 'true' : undefined}
                aria-describedby={detailsErrors.payerName ? `${formId}-name-err` : undefined}
                onChange={(e) => {
                  setPayerName(e.target.value);
                  if (detailsErrors.payerName) {
                    setDetailsErrors((prev) => ({ ...prev, payerName: undefined }));
                  }
                }}
                onBlur={() => {
                  if (payerName.trim() && payerName.trim().length < 3) {
                    setDetailsErrors((prev) => ({
                      ...prev,
                      payerName: 'Ingresa el nombre completo o la empresa que realiza el pago.',
                    }));
                  }
                }}
                required
              />
              {detailsErrors.payerName && (
                <span id={`${formId}-name-err`} className="field-error" role="alert">
                  {detailsErrors.payerName}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor={`${formId}-contact`}>{selectedProvider.contactLabel} *</label>
              <input
                ref={contactInputRef}
                id={`${formId}-contact`}
                name="payer_contact"
                type={selectedProvider.contactType}
                autoComplete={autocompleteContact}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                className="input"
                placeholder={selectedProvider.contactPlaceholder}
                value={contact}
                aria-invalid={detailsErrors.contact ? 'true' : undefined}
                aria-describedby={detailsErrors.contact ? `${formId}-contact-err` : undefined}
                onChange={(e) => {
                  setContact(e.target.value);
                  if (detailsErrors.contact) {
                    setDetailsErrors((prev) => ({ ...prev, contact: undefined }));
                  }
                }}
                required
              />
              {detailsErrors.contact && (
                <span id={`${formId}-contact-err`} className="field-error" role="alert">
                  {detailsErrors.contact}
                </span>
              )}
            </div>

            <div className="notice notice-violet" style={{ padding: '10px 12px' }}>
              <Icon name="shieldCheck" size={18} stroke={2} />
              <span>{selectedProvider.securityHint}</span>
            </div>
          </section>

          <div className="stack" style={{ gap: 8 }}>
            <button
              type="submit"
              className="btn btn-primary checkout-submit-btn"
              disabled={submitting || secondsLeft === 0}
            >
              <span>Confirmar y enviar {formattedPayerTotal}</span>
              <span className="checkout-timer-sub">
                Cotización garantizada: {formatTimer(secondsLeft)}
              </span>
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '12px 16px', fontSize: 14 }}
              onClick={() => setStep('method')}
            >
              ← Cambiar proveedor o moneda
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
