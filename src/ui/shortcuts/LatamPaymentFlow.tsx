import { useEffect, useRef, useState } from 'react';
import {
  createLatamQuote,
  formatLatamMoney,
  formatLatamUsdt,
  parseLatamAmountToMinor,
  readLatamDemoState,
  resetLatamDemoState,
  resolveLatamPendingPayment,
  startLatamDemoPayment,
  writeLatamDemoState,
  type LatamCurrency,
  type LatamDemoScenario,
  type LatamDemoState,
  type LatamPaymentDraft,
  type LatamQuote,
  type LatamReceipt,
} from '../../domain/latamPaymentDemo';
import { Icon } from '../Icon';
import type { HubOption } from './shortcutsData';

type LatamOptionId = 'pix_brasil' | 'qr_interoperable' | 'belo_air';
type FlowStep =
  | 'select'
  | 'pix-method'
  | 'pix-qr'
  | 'pix-key'
  | 'qr-countries'
  | 'amount'
  | 'nfc'
  | 'review'
  | 'processing'
  | 'insufficient'
  | 'pending'
  | 'result';
type AmountBackStep = 'pix-qr' | 'pix-key' | 'pix-method' | 'qr-countries';

interface LatamPaymentFlowProps {
  options: HubOption[];
  onClose: () => void;
}

interface QrMerchant {
  country: string;
  merchantName: string;
  currency: LatamCurrency;
  localMinorPerUsdt: number;
}

const PIX_QR_MERCHANT: QrMerchant = {
  country: 'Brasil',
  merchantName: 'Café Brasil',
  currency: 'BRL',
  localMinorPerUsdt: 570,
};

const PIX_KEY_MERCHANT: QrMerchant = {
  country: 'Brasil',
  merchantName: 'Mercado Sol Ltda.',
  currency: 'BRL',
  localMinorPerUsdt: 570,
};

const INTEROPERABLE_QR_MERCHANTS: QrMerchant[] = [
  { country: 'Argentina', merchantName: 'Café Palermo', currency: 'ARS', localMinorPerUsdt: 120_000 },
  { country: 'Bolivia', merchantName: 'Mercado Andino', currency: 'BOB', localMinorPerUsdt: 696 },
  { country: 'Colombia', merchantName: 'Café Bogotá', currency: 'COP', localMinorPerUsdt: 420_000 },
  { country: 'Perú', merchantName: 'Bodega Lima', currency: 'PEN', localMinorPerUsdt: 370 },
];

const NFC_MERCHANT: LatamPaymentDraft = {
  rail: 'nfc',
  merchantName: 'Café Belo Air',
  country: 'Colombia',
  currency: 'COP',
  localAmountMinor: 1_850_000,
  localMinorPerUsdt: 420_000,
  feeBasisPoints: 100,
};

const DEMO_SCENARIOS: Array<{ value: LatamDemoScenario; label: string }> = [
  { value: 'success', label: 'Pago exitoso' },
  { value: 'insufficient', label: 'Saldo insuficiente' },
  { value: 'expired', label: 'Cotización vencida' },
  { value: 'pending', label: 'Resultado pendiente' },
];

const PIX_METHODS = [
  { id: 'qr', title: 'Escanear QR', subtitle: 'Toca un QR ficticio; no se abrirá la cámara.', icon: 'qr' },
  { id: 'key', title: 'Ingresar llave Pix', subtitle: 'Usa únicamente el destinatario de ejemplo.', icon: 'send' },
] as const;

function toDraft(
  merchant: QrMerchant,
  rail: LatamPaymentDraft['rail'],
  localAmountMinor = 0,
): LatamPaymentDraft {
  return {
    rail,
    merchantName: merchant.merchantName,
    country: merchant.country,
    currency: merchant.currency,
    localAmountMinor,
    localMinorPerUsdt: merchant.localMinorPerUsdt,
    feeBasisPoints: 100,
  };
}

function qrFinderModule(x: number, y: number, left: number, top: number): boolean | null {
  const localX = x - left;
  const localY = y - top;
  if (localX < 0 || localX > 6 || localY < 0 || localY > 6) return null;
  return (
    localX === 0 ||
    localX === 6 ||
    localY === 0 ||
    localY === 6 ||
    (localX >= 2 && localX <= 4 && localY >= 2 && localY <= 4)
  );
}

function DemoQrCode({ seed }: { seed: string }) {
  const seedValue = Array.from(seed).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const modules = [];
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 21; x += 1) {
      const finder =
        qrFinderModule(x, y, 0, 0) ??
        qrFinderModule(x, y, 14, 0) ??
        qrFinderModule(x, y, 0, 14);
      const isDark = finder ?? ((x * 7 + y * 11 + seedValue) % 5 < 2);
      if (isDark) modules.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
    }
  }

  return (
    <svg className="latam-demo-qr" viewBox="0 0 21 21" aria-hidden="true">
      <rect width="21" height="21" fill="#ffffff" />
      <g fill="#1e1e2d">{modules}</g>
    </svg>
  );
}

function getStepIndicator(
  step: FlowStep,
  draft: LatamPaymentDraft | null,
  selectedOptionId: LatamOptionId | null,
): string | null {
  if (step === 'select') {
    if (selectedOptionId === 'pix_brasil') return 'Paso 1 de 5';
    if (selectedOptionId === 'qr_interoperable') return 'Paso 1 de 4';
    if (selectedOptionId === 'belo_air') return 'Paso 1 de 3';
    return 'Elige un medio de pago';
  }
  if (step === 'pix-method') return 'Paso 2 de 5';
  if (step === 'pix-qr' || step === 'pix-key') return 'Paso 3 de 5';
  if (step === 'qr-countries') return 'Paso 2 de 4';
  if (step === 'nfc') return 'Paso 2 de 3';
  if (step === 'amount') {
    return draft?.rail.startsWith('pix') ? 'Paso 4 de 5' : 'Paso 3 de 4';
  }
  if (step === 'review') {
    if (draft?.rail === 'nfc') return 'Paso 3 de 3';
    return draft?.rail.startsWith('pix') ? 'Paso 5 de 5' : 'Paso 4 de 4';
  }
  return null;
}

export function LatamPaymentFlow({ options, onClose }: LatamPaymentFlowProps) {
  const [step, setStep] = useState<FlowStep>('select');
  const [selectedOptionId, setSelectedOptionId] = useState<LatamOptionId | null>(null);
  const [pixMethod, setPixMethod] = useState<'qr' | 'key' | null>(null);
  const [draft, setDraft] = useState<LatamPaymentDraft | null>(null);
  const [quote, setQuote] = useState<LatamQuote | null>(null);
  const [receipt, setReceipt] = useState<LatamReceipt | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [amountBackStep, setAmountBackStep] = useState<AmountBackStep>('qr-countries');
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [demoState, setDemoState] = useState<LatamDemoState | null>(null);
  const [demoScenario, setDemoScenario] = useState<LatamDemoScenario>('success');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [scenarioListOpen, setScenarioListOpen] = useState(false);
  const demoStateRef = useRef<LatamDemoState | null>(null);
  const processingRef = useRef(false);

  useEffect(() => {
    try {
      const state = readLatamDemoState(window.localStorage);
      demoStateRef.current = state;
      setDemoState(state);
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? error.message
          : 'No se pudieron leer los datos guardados de esta demo.',
      );
    }
  }, []);

  function persistState(nextState: LatamDemoState): boolean {
    try {
      writeLatamDemoState(window.localStorage, nextState);
      demoStateRef.current = nextState;
      setDemoState(nextState);
      setStorageError(null);
      return true;
    } catch {
      setStorageError('No pudimos guardar el estado de la demo en este navegador. Reintenta o reiníciala.');
      return false;
    }
  }

  function restartDemo() {
    try {
      const state = resetLatamDemoState(window.localStorage);
      demoStateRef.current = state;
      setDemoState(state);
      setStep('select');
      setSelectedOptionId(null);
      setPixMethod(null);
      setDraft(null);
      setQuote(null);
      setReceipt(null);
      setAmountInput('');
      setScanNotice(null);
      setAmountError(null);
      setFlowError(null);
      setDemoScenario('success');
      setStorageError(null);
      setOptionsOpen(false);
      setScenarioListOpen(false);
    } catch {
      setStorageError('No pudimos reiniciar la demo. Verifica el almacenamiento de este navegador.');
    }
  }

  function resetCurrentPayment() {
    setPixMethod(null);
    setDraft(null);
    setQuote(null);
    setReceipt(null);
    setAmountInput('');
    setScanNotice(null);
    setAmountError(null);
    setFlowError(null);
  }

  function continueFromSelection() {
    if (!selectedOptionId || demoState?.pendingPayment) return;
    resetCurrentPayment();
    if (selectedOptionId === 'pix_brasil') setStep('pix-method');
    else if (selectedOptionId === 'qr_interoperable') setStep('qr-countries');
    else setStep('nfc');
  }

  function goToAmount(nextDraft: LatamPaymentDraft, backStep: AmountBackStep, notice?: string) {
    setDraft(nextDraft);
    setAmountInput('');
    setQuote(null);
    setAmountBackStep(backStep);
    setAmountError(null);
    setScanNotice(notice ?? null);
    setStep('amount');
  }

  function handleQrExample(merchant: QrMerchant, rail: 'pix-qr' | 'interoperable-qr', backStep: AmountBackStep) {
    const nextDraft = toDraft(merchant, rail);
    goToAmount(
      nextDraft,
      backStep,
      `QR de ejemplo leído. Comercio: ${merchant.merchantName}. País: ${merchant.country}. Moneda: ${merchant.currency}.`,
    );
  }

  function choosePixMethod() {
    if (!pixMethod) return;
    if (pixMethod === 'qr') {
      setStep('pix-qr');
      return;
    }
    setStep('pix-key');
  }

  function continueToReview() {
    if (!draft || !demoState) return;
    const localAmountMinor = parseLatamAmountToMinor(amountInput);
    if (localAmountMinor === null) {
      setAmountError('Escribe un monto mayor que cero, por ejemplo 25.000 o 25.000,50.');
      return;
    }
    try {
      const nextDraft = { ...draft, localAmountMinor };
      setDraft(nextDraft);
      setQuote(createLatamQuote(nextDraft, demoState.nextPaymentNumber, Date.now()));
      setAmountError(null);
      setFlowError(null);
      setStep('review');
    } catch (error) {
      setAmountError(error instanceof Error ? error.message : 'No se pudo calcular la cotización.');
    }
  }

  function continueFromNfc() {
    if (!demoState) return;
    try {
      const nextQuote = createLatamQuote(NFC_MERCHANT, demoState.nextPaymentNumber, Date.now());
      setDraft(NFC_MERCHANT);
      setQuote(nextQuote);
      setFlowError(null);
      setStep('review');
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : 'No se pudo calcular la cotización.');
    }
  }

  function goBack() {
    setFlowError(null);
    setAmountError(null);
    if (step === 'pix-method' || step === 'qr-countries' || step === 'nfc') {
      setStep('select');
    } else if (step === 'pix-qr') {
      setStep('pix-method');
    } else if (step === 'pix-key') {
      setStep('pix-method');
    } else if (step === 'amount') {
      setScanNotice(null);
      setStep(amountBackStep);
    } else if (step === 'review') {
      if (draft?.rail === 'nfc') setStep('nfc');
      else setStep('amount');
    } else if (step === 'insufficient') {
      setStep(draft?.rail === 'nfc' ? 'nfc' : 'amount');
    } else if (step === 'pending') {
      setStep('select');
    }
  }

  async function processConfirmation() {
    if (processingRef.current || !quote) return;
    processingRef.current = true;
    setFlowError(null);
    setStep('processing');
    await new Promise((resolve) => window.setTimeout(resolve, 650));

    try {
      const currentState = readLatamDemoState(window.localStorage);
      demoStateRef.current = currentState;
      setDemoState(currentState);
      const result = startLatamDemoPayment(currentState, quote, demoScenario, Date.now());

      if (result.kind === 'expired') {
        setQuote(result.refreshedQuote);
        setDemoScenario('success');
        setFlowError('La cotización venció. Actualizamos la tasa; revísala y confirma de nuevo.');
        setStep('review');
      } else if (result.kind === 'insufficient') {
        setFlowError('No alcanza el saldo demo. No se realizó ningún pago. Reduce el monto o reinicia la demo.');
        setStep('insufficient');
      } else if (result.kind === 'already-pending') {
        if (persistState(result.state)) {
          setFlowError('Ya hay un pago pendiente. Consulta su estado antes de iniciar otro.');
          setStep('pending');
        } else {
          setStep('review');
        }
      } else if (result.kind === 'pending') {
        if (persistState(result.state)) setStep('pending');
        else setStep('review');
      } else {
        if (result.kind === 'success' && !persistState(result.state)) {
          setStep('review');
          return;
        }
        setReceipt(result.receipt);
        setStep('result');
      }
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : 'No se pudo completar el pago de demo.');
      setStep('review');
    } finally {
      processingRef.current = false;
    }
  }

  async function queryPendingStatus() {
    if (processingRef.current) return;
    processingRef.current = true;
    setFlowError(null);
    setStep('processing');
    await new Promise((resolve) => window.setTimeout(resolve, 650));

    try {
      const currentState = readLatamDemoState(window.localStorage);
      const result = resolveLatamPendingPayment(currentState, Date.now());
      if (result.kind === 'success') {
        if (!persistState(result.state)) {
          setStep('pending');
          return;
        }
        setReceipt(result.receipt);
        setStep('result');
      } else if (result.kind === 'insufficient') {
        if (persistState(result.state)) {
          setFlowError('No alcanza el saldo demo para completar este pago pendiente.');
          setStep('insufficient');
        } else {
          setStep('pending');
        }
      } else {
        setDemoState(result.state);
        demoStateRef.current = result.state;
        setFlowError('No encontramos un pago pendiente. Puedes iniciar otro pago.');
        setStep('select');
      }
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : 'No se pudo consultar el estado.');
      setStep('pending');
    } finally {
      processingRef.current = false;
    }
  }

  const stepIndicator = getStepIndicator(step, draft, selectedOptionId);
  const canGoBack = ['pix-method', 'pix-qr', 'pix-key', 'qr-countries', 'amount', 'nfc', 'review', 'insufficient', 'pending'].includes(step);
  const selectedOption = options.find((option) => option.id === selectedOptionId);
  const pendingPayment = demoState?.pendingPayment ?? null;

  return (
    <div className="latam-payment-flow">
      <p className="latam-demo-disclaimer">Demo con datos ficticios. No realiza pagos reales.</p>

      <details
        className="latam-demo-options"
        open={optionsOpen}
        onToggle={(event) => setOptionsOpen(event.currentTarget.open)}
      >
        <summary>Opciones de demo</summary>
        <div className="latam-demo-options-panel">
          <label id="latam-demo-scenario-label">Resultado del próximo pago</label>
          <button
            type="button"
            id="latam-demo-scenario"
            className="input latam-demo-scenario-trigger"
            aria-expanded={scenarioListOpen}
            aria-controls="latam-demo-scenario-options"
            aria-haspopup="true"
            onClick={() => setScenarioListOpen((open) => !open)}
            disabled={step === 'processing'}
          >
            <span>{DEMO_SCENARIOS.find((scenario) => scenario.value === demoScenario)?.label}</span>
            <Icon name="chevron" size={16} />
          </button>
          <div
            id="latam-demo-scenario-options"
            className="latam-demo-scenario-options"
            role="group"
            aria-labelledby="latam-demo-scenario-label"
            hidden={!scenarioListOpen}
          >
            {DEMO_SCENARIOS.map((scenario) => (
              <button
                key={scenario.value}
                type="button"
                className="latam-demo-scenario-option"
                aria-pressed={demoScenario === scenario.value}
                onClick={() => {
                  setDemoScenario(scenario.value);
                  setScenarioListOpen(false);
                }}
                disabled={step === 'processing'}
              >
                {scenario.label}
              </button>
            ))}
          </div>
          <button type="button" className="latam-demo-reset" onClick={restartDemo} disabled={step === 'processing'}>
            Reiniciar demo
          </button>
          <span>Reinicia el saldo demo, los comprobantes y cualquier pago pendiente.</span>
        </div>
      </details>

      {storageError && <p className="latam-flow-error" role="alert">{storageError}</p>}
      {demoState === null ? (
        <div className="latam-payment-step">
          <p>Preparando los datos locales de la demo…</p>
          {storageError && (
            <button type="button" className="btn btn-ghost" onClick={restartDemo}>Reiniciar demo</button>
          )}
        </div>
      ) : (
        <>
          {(stepIndicator || canGoBack) && (
            <div className="latam-step-indicator">
              {canGoBack && (
                <button type="button" className="latam-step-back" onClick={goBack} aria-label="Volver al paso anterior">
                  <Icon name="back" size={18} />
                  <span>Volver</span>
                </button>
              )}
              {stepIndicator && <span>{stepIndicator}</span>}
            </div>
          )}

          {flowError && <p className="latam-flow-error" role="alert">{flowError}</p>}

          {step === 'select' && (
            <section className="latam-payment-step" aria-label="Elige cómo pagar">
              <p className="hub-description">
                Elige un medio de pago para probarlo con datos ficticios. Tu saldo demo es{' '}
                <strong>{formatLatamUsdt(demoState.balanceUsdtCents)}</strong>.
              </p>
              {pendingPayment && (
                <div className="latam-pending-notice" role="status">
                  <strong>Tienes un pago pendiente de confirmación.</strong>
                  <span>No lo repitas; consulta su estado primero.</span>
                  <button type="button" className="btn btn-primary" onClick={queryPendingStatus}>
                    Consultar estado
                  </button>
                </div>
              )}
              <div className="stack latam-payment-methods" role="group" aria-label="Medios de pago">
                {options.map((option) => {
                  const isSelected = selectedOptionId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className="hub-option-card"
                      aria-pressed={isSelected}
                      disabled={Boolean(pendingPayment)}
                      onClick={() => setSelectedOptionId(option.id as LatamOptionId)}
                    >
                      <span className="hub-option-icon">
                        <Icon name={option.icon} size={24} stroke={2} />
                      </span>
                      <span className="hub-option-body">
                        <span className="hub-option-title">{option.title}</span>
                        <span className="hub-option-subtitle">{option.subtitle}</span>
                        {option.meta && <span className="hub-option-meta">{option.meta}</span>}
                      </span>
                      <span className="hub-option-check" aria-hidden="true">
                        {isSelected ? <Icon name="check" size={18} stroke={2} /> : <Icon name="chevron" size={18} stroke={2} />}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="latam-flow-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!selectedOption || Boolean(pendingPayment)}
                  onClick={continueFromSelection}
                >
                  {selectedOption ? `Continuar con ${selectedOption.title}` : 'Elige una opción para continuar'}
                </button>
              </div>
            </section>
          )}

          {step === 'pix-method' && (
            <section className="latam-payment-step">
              <p className="hub-description">Pix es un sistema de pagos de Brasil. Elige cómo simular el pago.</p>
              <div className="stack latam-payment-methods" role="group" aria-label="Forma de pago Pix">
                {PIX_METHODS.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    className="hub-option-card"
                    aria-pressed={pixMethod === method.id}
                    onClick={() => setPixMethod(method.id)}
                  >
                    <span className="hub-option-icon"><Icon name={method.icon} size={24} stroke={2} /></span>
                    <span className="hub-option-body">
                      <span className="hub-option-title">{method.title}</span>
                      <span className="hub-option-subtitle">{method.subtitle}</span>
                    </span>
                    <span className="hub-option-check" aria-hidden="true">
                      {pixMethod === method.id ? <Icon name="check" size={18} stroke={2} /> : <Icon name="chevron" size={18} stroke={2} />}
                    </span>
                  </button>
                ))}
              </div>
              <div className="latam-flow-actions">
                <button type="button" className="btn btn-primary" disabled={!pixMethod} onClick={choosePixMethod}>
                  {pixMethod ? `Continuar con ${pixMethod === 'qr' ? 'Escanear QR' : 'Ingresar llave Pix'}` : 'Elige una opción para continuar'}
                </button>
              </div>
            </section>
          )}

          {step === 'pix-qr' && (
            <section className="latam-payment-step">
              <h2>QR de ejemplo · Brasil</h2>
              <p className="hub-description">Tócalo para simular la lectura. No usaremos la cámara ni leeremos un QR real.</p>
              <button
                type="button"
                className="latam-qr-example"
                aria-label={`Escanear QR de ejemplo de ${PIX_QR_MERCHANT.merchantName}, Brasil`}
                onClick={() => handleQrExample(PIX_QR_MERCHANT, 'pix-qr', 'pix-qr')}
              >
                <DemoQrCode seed="pix-brasil-demo" />
                <span><strong>{PIX_QR_MERCHANT.merchantName}</strong><small>Brasil · BRL · QR ficticio</small></span>
                <Icon name="chevron" size={18} />
              </button>
            </section>
          )}

          {step === 'pix-key' && (
            <section className="latam-payment-step">
              <h2>Llave Pix de ejemplo</h2>
              <p className="hub-description">Usaremos una llave ficticia; no ingreses ni compartas datos reales.</p>
              <div className="latam-merchant-card">
                <strong>{PIX_KEY_MERCHANT.merchantName}</strong>
                <span>{PIX_KEY_MERCHANT.country} · BRL</span>
                <span>Llave de ejemplo: mercado.sol@pix.demo</span>
              </div>
              <div className="latam-flow-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => goToAmount(
                    toDraft(PIX_KEY_MERCHANT, 'pix-key'),
                    'pix-key',
                    `Llave Pix de ejemplo: ${PIX_KEY_MERCHANT.merchantName}, ${PIX_KEY_MERCHANT.country}.`,
                  )}
                >
                  Usar llave de ejemplo
                </button>
              </div>
            </section>
          )}

          {step === 'qr-countries' && (
            <section className="latam-payment-step">
              <h2>Escoge un QR de ejemplo</h2>
              <p className="hub-description">Toca un código para simular el escaneo e identificar el comercio, país y moneda. No se abre la cámara.</p>
              <div className="latam-qr-list">
                {INTEROPERABLE_QR_MERCHANTS.map((merchant) => (
                  <button
                    key={merchant.currency}
                    type="button"
                    className="latam-qr-example"
                    aria-label={`Escanear QR de ejemplo de ${merchant.merchantName}, ${merchant.country}, ${merchant.currency}`}
                    onClick={() => handleQrExample(merchant, 'interoperable-qr', 'qr-countries')}
                  >
                    <DemoQrCode seed={merchant.currency} />
                    <span>
                      <strong>{merchant.merchantName}</strong>
                      <small>{merchant.country} · {merchant.currency}</small>
                      <small>QR ficticio de ejemplo</small>
                    </span>
                    <Icon name="chevron" size={18} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 'amount' && draft && (
            <section className="latam-payment-step">
              <h2>{draft.rail === 'pix-key' ? 'Destinatario Pix de ejemplo' : scanNotice ? 'QR identificado' : 'Monto del pago'}</h2>
              {scanNotice && <p className="latam-scan-notice" role="status">{scanNotice}</p>}
              <div className="latam-merchant-card">
                <strong>{draft.merchantName}</strong>
                <span>{draft.country} · {draft.currency}</span>
                {draft.rail === 'pix-key' && <span>Llave Pix: mercado.sol@pix.demo</span>}
              </div>
              <div className="field">
                <label htmlFor="latam-payment-amount">Monto que recibe el comercio ({draft.currency})</label>
                <input
                  id="latam-payment-amount"
                  className="input"
                  type="text"
                  inputMode="decimal"
                  placeholder="Ej. 25.000"
                  value={amountInput}
                  aria-invalid={Boolean(amountError)}
                  aria-describedby={amountError ? 'latam-payment-amount-error' : undefined}
                  onChange={(event) => {
                    setAmountInput(event.target.value);
                    setAmountError(null);
                  }}
                />
                {amountError && <span id="latam-payment-amount-error" className="field-error" role="alert">{amountError}</span>}
              </div>
              <p className="tiny muted">Escribe solo un monto de prueba; no se enviará dinero.</p>
              <div className="latam-flow-actions">
                <button type="button" className="btn btn-primary" onClick={continueToReview}>
                  Revisar pago
                </button>
              </div>
            </section>
          )}

          {step === 'nfc' && (
            <section className="latam-payment-step">
              <h2>Simulación NFC</h2>
              <p className="hub-description">NFC permite pagar acercando el celular a una terminal compatible.</p>
              <div className="latam-merchant-card">
                <strong>{NFC_MERCHANT.merchantName}</strong>
                <span>{NFC_MERCHANT.country} · {NFC_MERCHANT.currency}</span>
                <span>Monto del comercio: {formatLatamMoney(NFC_MERCHANT.localAmountMinor, NFC_MERCHANT.currency)}</span>
              </div>
              <p className="latam-scan-notice">Esta simulación no usa el NFC del teléfono.</p>
              <div className="latam-flow-actions">
                <button type="button" className="btn btn-primary" onClick={continueFromNfc}>
                  Simular acercamiento
                </button>
              </div>
            </section>
          )}

          {step === 'review' && quote && (
            <section className="latam-payment-step">
              <h2>Revisa antes de confirmar</h2>
              <dl className="latam-review-list">
                <div><dt>Comercio</dt><dd>{quote.draft.merchantName}</dd></div>
                <div><dt>País y moneda</dt><dd>{quote.draft.country} · {quote.draft.currency}</dd></div>
                <div><dt>Recibe el comercio</dt><dd>{formatLatamMoney(quote.draft.localAmountMinor, quote.draft.currency)}</dd></div>
                <div>
                  <dt>Tasa demo</dt>
                  <dd>1 USDT = {formatLatamMoney(quote.draft.localMinorPerUsdt, quote.draft.currency)}</dd>
                </div>
                <div><dt>Comisión demo (1%)</dt><dd>{formatLatamUsdt(quote.feeUsdtCents)}</dd></div>
                <div><dt>Equivalente del pago</dt><dd>{formatLatamUsdt(quote.baseUsdtCents)}</dd></div>
                <div className="latam-review-total"><dt>Total que se descuenta</dt><dd>{formatLatamUsdt(quote.totalUsdtCents)}</dd></div>
                <div><dt>Saldo antes</dt><dd>{formatLatamUsdt(demoState.balanceUsdtCents)}</dd></div>
                <div>
                  <dt>Saldo después</dt>
                  <dd>
                    {quote.totalUsdtCents <= demoState.balanceUsdtCents
                      ? formatLatamUsdt(demoState.balanceUsdtCents - quote.totalUsdtCents)
                      : 'No alcanza el saldo'}
                  </dd>
                </div>
                <div><dt>Vigencia</dt><dd>60 segundos; se renueva si vence</dd></div>
              </dl>
              <p className="tiny muted">USDT es una moneda digital que busca seguir el valor del dólar.</p>
              <div className="latam-flow-actions">
                <button type="button" className="btn btn-primary" onClick={processConfirmation}>
                  Confirmar pago simulado · {formatLatamUsdt(quote.totalUsdtCents)}
                </button>
              </div>
            </section>
          )}

          {step === 'processing' && (
            <section className="latam-payment-state" role="status" aria-live="polite">
              <span className="spinner dark" aria-hidden="true" />
              <h2>Procesando pago simulado…</h2>
              <p>Espera un momento; no se está contactando a ningún servicio de pago.</p>
            </section>
          )}

          {step === 'insufficient' && (
            <section className="latam-payment-state" role="alert">
              <Icon name="alert" size={28} />
              <h2>Pago no realizado</h2>
              <p>{flowError ?? 'No alcanza el saldo demo. Reduce el monto o reinicia la demo.'}</p>
              {draft?.rail !== 'nfc' && (
                <button type="button" className="btn btn-primary" onClick={goBack}>Cambiar monto</button>
              )}
              <button type="button" className="btn btn-ghost" onClick={onClose}>Volver al inicio</button>
            </section>
          )}

          {step === 'pending' && (
            <section className="latam-payment-state" role="status">
              <Icon name="alert" size={28} />
              <h2>Pago pendiente</h2>
              <p>El resultado todavía no está confirmado. No repitas este pago; consulta su estado.</p>
              {flowError && <p className="latam-flow-error" role="alert">{flowError}</p>}
              <button type="button" className="btn btn-primary" onClick={queryPendingStatus}>Consultar estado</button>
              <button type="button" className="btn btn-ghost" onClick={onClose}>Volver al inicio</button>
            </section>
          )}

          {step === 'result' && receipt && (
            <section className="latam-payment-state" aria-live="polite">
              <span className="latam-receipt-check"><Icon name="check" size={24} stroke={2.5} /></span>
              <h2>Pago completado</h2>
              <p>Este comprobante es SIMULADO. No se movió dinero.</p>
              <dl className="latam-review-list latam-receipt-details">
                <div><dt>Comprobante</dt><dd>{receipt.id} · SIMULADO</dd></div>
                <div><dt>Comercio</dt><dd>{receipt.quote.draft.merchantName}</dd></div>
                <div><dt>Recibió</dt><dd>{formatLatamMoney(receipt.quote.draft.localAmountMinor, receipt.quote.draft.currency)}</dd></div>
                <div><dt>Total demo</dt><dd>{formatLatamUsdt(receipt.quote.totalUsdtCents)}</dd></div>
                <div><dt>Saldo demo restante</dt><dd>{formatLatamUsdt(demoState.balanceUsdtCents)}</dd></div>
              </dl>
              <div className="latam-result-actions">
                <button type="button" className="btn btn-ghost" onClick={onClose}>Volver al inicio</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    resetCurrentPayment();
                    setSelectedOptionId(null);
                    setStep('select');
                  }}
                >
                  Hacer otro pago
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
