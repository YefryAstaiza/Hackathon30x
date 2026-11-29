import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BTC_ONCHAIN_FEES,
  BTC_RECIPIENTS,
  BELOTAG_CONTACTS,
  LIGHTNING_INVOICE_EXAMPLES,
  SENDER_BELOTAG_ALIAS,
  USDT_NETWORKS,
  USDT_RECIPIENTS,
  formatCryptoAmount,
  formatCryptoAmountForInput,
  formatCryptoUsd,
  getCryptoAccountBalanceDebitCents,
  getCryptoAvailableBalance,
  getCryptoMaxSendAmount,
  getCryptoReservedBalance,
  getCryptoUsdEquivalentCents,
  parseCryptoAmountToAtomic,
  quoteCryptoTransfer,
  readCryptoTransferState,
  resolveBelotagAlias,
  simulatedCryptoTransferProvider,
  writeCryptoTransferState,
  type CryptoAsset,
  type CryptoQuoteResult,
  type CryptoTransferDraft,
  type CryptoTransferQuote,
  type CryptoTransferRecord,
  type CryptoTransferState,
  type OnchainSpeed,
} from '../../domain/cryptoTransferDemo';
import { Icon } from '../Icon';
import type { HubOption } from './shortcutsData';

type CryptoOptionId = 'belotag_send' | 'usdt_send' | 'btc_send';
type CryptoStep =
  | 'select'
  | 'btc-method'
  | 'recipient'
  | 'amount'
  | 'review'
  | 'authorizing'
  | 'status'
  | 'receipt'
  | 'history';
type BtcMethod = 'lightning' | 'onchain';
type UsdtNetwork = keyof typeof USDT_NETWORKS;

interface CryptoTransferFlowProps {
  options: HubOption[];
  onClose: () => void;
  availableBalanceUsdtCents: number;
  onAccountBalanceDebitChange: (debitCents: number) => void;
}

const NETWORKS: Array<{ id: UsdtNetwork; label: string }> = [
  { id: 'tron', label: 'Tron (TRC20)' },
  { id: 'polygon', label: 'Polygon' },
  { id: 'arbitrum', label: 'Arbitrum' },
  { id: 'optimism', label: 'Optimism' },
  { id: 'ethereum', label: 'Ethereum' },
];

const SPEEDS: Array<{ id: OnchainSpeed; label: string }> = [
  { id: 'economy', label: 'Económica' },
  { id: 'standard', label: 'Estándar' },
  { id: 'priority', label: 'Prioritaria' },
];

const SETTLEMENT_WAIT_MS = 1_800;
const AUTHORIZATION_HOLD_MS = 900;

function getOptionId(value: string | null): CryptoOptionId | null {
  if (value === 'belotag_send' || value === 'usdt_send' || value === 'btc_send') return value;
  return null;
}

function getStepCopy(
  step: CryptoStep,
  optionId: CryptoOptionId | null,
  btcMethod: BtcMethod | null,
): string {
  const isBtc = optionId === 'btc_send';
  const isLightning = isBtc && btcMethod === 'lightning';
  const total = isBtc ? (isLightning ? 7 : 6) : 6;
  const stepNumber: Record<CryptoStep, number> = {
    select: 1,
    'btc-method': 2,
    recipient: isBtc ? (btcMethod ? 3 : 2) : 2,
    amount: isBtc ? (isLightning ? 4 : 3) : 3,
    review: isBtc ? (isLightning ? 5 : 4) : 4,
    authorizing: isBtc ? (isLightning ? 6 : 5) : 5,
    status: isBtc ? (isLightning ? 7 : 6) : 6,
    receipt: isBtc ? (isLightning ? 7 : 6) : 6,
    history: 1,
  };
  if (step === 'history') return 'Historial de envíos';
  return `Paso ${stepNumber[step]} de ${total}`;
}

function getQuoteErrorMessage(result: Exclude<CryptoQuoteResult, { kind: 'ready' }>): string {
  switch (result.kind) {
    case 'invalid':
      return 'Revisa los datos del envío e inténtalo de nuevo.';
    case 'below-minimum':
      return 'El monto está bajo el mínimo indicado para esta opción.';
    case 'insufficient':
      return 'El saldo disponible no alcanza para el monto y la comisión. Reduce el monto.';
    case 'network-not-accepted':
      return 'Este contacto no confirmó esa red. Elige una de las redes disponibles.';
    case 'recipient-not-found':
      return 'No encontramos ese destinatario de ejemplo. Elige uno guardado.';
    case 'invoice-expired':
      return 'La factura Lightning venció. Elige otra factura disponible.';
    case 'invoice-paid':
      return 'Esta factura ya aparece pagada. No se puede pagar otra vez.';
  }
}

function getTransferErrorMessage(result: string): string {
  if (result === 'offline') return 'No hay conexión. El envío no se inició y no se reservó saldo. Vuelve a intentarlo cuando tengas conexión.';
  if (result === 'insufficient') return 'El saldo disponible cambió y ya no alcanza. Revisa el monto y la comisión.';
  if (result === 'network-not-confirmed') return 'Confirma la red con quien recibe antes de autorizar.';
  return 'No se pudo guardar el envío de ejemplo. No vuelvas a intentarlo hasta revisar el historial.';
}

function isPendingTransfer(transfer: CryptoTransferRecord): boolean {
  return transfer.status === 'pending' || transfer.status === 'unknown';
}

export function CryptoTransferFlow({
  options,
  onClose,
  availableBalanceUsdtCents,
  onAccountBalanceDebitChange,
}: CryptoTransferFlowProps) {
  const [step, setStep] = useState<CryptoStep>('select');
  const [selectedOptionId, setSelectedOptionId] = useState<CryptoOptionId | null>(null);
  const [btcMethod, setBtcMethod] = useState<BtcMethod | null>(null);
  const [state, setState] = useState<CryptoTransferState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [aliasInput, setAliasInput] = useState('');
  const [selectedBelotagId, setSelectedBelotagId] = useState<string | null>(null);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [invoiceExpiresAtMs, setInvoiceExpiresAtMs] = useState<number | undefined>();
  const [selectedNetwork, setSelectedNetwork] = useState<UsdtNetwork | null>(null);
  const [selectedSpeed, setSelectedSpeed] = useState<OnchainSpeed>('standard');
  const [networkConfirmed, setNetworkConfirmed] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [quote, setQuote] = useState<CryptoTransferQuote | null>(null);
  const [activeTransferId, setActiveTransferId] = useState<string | null>(null);
  const [historyReturnStep, setHistoryReturnStep] = useState<CryptoStep>('select');
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimer = useRef<number | null>(null);
  const holdInterval = useRef<number | null>(null);
  const holdStartedAt = useRef(0);
  const processingRef = useRef(false);

  useEffect(() => {
    try {
      const current = readCryptoTransferState(window.localStorage);
      setState(current);
      onAccountBalanceDebitChange(getCryptoAccountBalanceDebitCents(current));
      const pending = current.transfers.find(isPendingTransfer);
      if (pending) setActiveTransferId(pending.id);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'No se pudo cargar el historial de envíos demo.');
    }
  }, [onAccountBalanceDebitChange]);

  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  useEffect(
    () => () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
      if (holdInterval.current !== null) window.clearInterval(holdInterval.current);
    },
    [],
  );

  const activeOption = options.find((option) => option.id === selectedOptionId);
  const selectedContact = BELOTAG_CONTACTS.find((contact) => contact.id === selectedBelotagId) ?? null;
  const selectedUsdtRecipient = USDT_RECIPIENTS.find((recipient) => recipient.id === selectedRecipientId) ?? null;
  const selectedBtcRecipient = BTC_RECIPIENTS.find((recipient) => recipient.id === selectedRecipientId) ?? null;
  const selectedInvoice = LIGHTNING_INVOICE_EXAMPLES.find((invoice) => invoice.id === selectedInvoiceId) ?? null;
  const activeTransfer = state?.transfers.find((transfer) => transfer.id === activeTransferId) ?? null;
  const pendingTransfer = state?.transfers.find(isPendingTransfer) ?? null;
  const currentAsset: CryptoAsset = selectedOptionId === 'btc_send' ? 'BTC' : 'USDT';
  const availableAtomic = !state
    ? 0
    : currentAsset === 'USDT'
      ? availableBalanceUsdtCents
      : getCryptoAvailableBalance(state, currentAsset);
  const reservedAtomic = state ? getCryptoReservedBalance(state, currentAsset) : 0;

  function withAvailableAccountBalance(currentState: CryptoTransferState): CryptoTransferState {
    const usdtReserved = getCryptoReservedBalance(currentState, 'USDT');
    return {
      ...currentState,
      balances: {
        ...currentState.balances,
        usdtCents: availableBalanceUsdtCents + usdtReserved,
      },
    };
  }

  const persistState = useCallback((nextState: CryptoTransferState): boolean => {
    try {
      writeCryptoTransferState(window.localStorage, nextState);
      setState(nextState);
      onAccountBalanceDebitChange(getCryptoAccountBalanceDebitCents(nextState));
      setLoadError(null);
      return true;
    } catch {
      setLoadError('No pudimos guardar el estado del módulo en este navegador. No repitas el envío; revisa el historial.');
      return false;
    }
  }, [onAccountBalanceDebitChange]);

  function clearDraft() {
    setFlowError(null);
    setAmountError(null);
    setAliasInput('');
    setSelectedBelotagId(null);
    setSelectedRecipientId(null);
    setSelectedInvoiceId(null);
    setInvoiceExpiresAtMs(undefined);
    setSelectedNetwork(null);
    setSelectedSpeed('standard');
    setNetworkConfirmed(false);
    setAmountInput('');
    setQuote(null);
  }

  function continueFromSelection() {
    if (!selectedOptionId || pendingTransfer) return;
    clearDraft();
    if (selectedOptionId === 'btc_send') setStep('btc-method');
    else setStep('recipient');
  }

  function selectBelotagContact(contactId: string) {
    setSelectedBelotagId(contactId);
    setFlowError(null);
  }

  function searchBelotagAlias() {
    const result = resolveBelotagAlias(aliasInput, SENDER_BELOTAG_ALIAS);
    if (result.kind === 'recipient') {
      setSelectedBelotagId(result.recipient.id);
      setFlowError(null);
    } else if (result.kind === 'self') {
      setSelectedBelotagId(null);
      setFlowError('Ese es tu propio alias. Elige otra persona de ejemplo.');
    } else {
      setSelectedBelotagId(null);
      setFlowError('No encontramos ese alias de ejemplo. Revisa el texto o elige alguien de Recientes.');
    }
  }

  function selectLightningInvoice(invoiceId: string) {
    const invoice = LIGHTNING_INVOICE_EXAMPLES.find((item) => item.id === invoiceId);
    if (!invoice || invoice.state === 'expired' || invoice.state === 'paid') return;
    setSelectedInvoiceId(invoice.id);
    setInvoiceExpiresAtMs(
      invoice.state === 'available' ? Date.now() + invoice.expiryMinutes * 60_000 : undefined,
    );
    setFlowError(null);
  }

  function continueFromRecipient() {
    if (selectedOptionId === 'belotag_send' && selectedContact) {
      setStep('amount');
      return;
    }
    if (selectedOptionId === 'usdt_send' && selectedUsdtRecipient && selectedNetwork) {
      setStep('amount');
      return;
    }
    if (selectedOptionId === 'btc_send' && btcMethod === 'lightning' && selectedInvoice) {
      setAmountInput(formatCryptoAmountForInput('BTC', selectedInvoice.amountSats));
      setStep('amount');
      return;
    }
    if (selectedOptionId === 'btc_send' && btcMethod === 'onchain' && selectedBtcRecipient) {
      setStep('amount');
    }
  }

  function getCurrentFee(asset: CryptoAsset): number {
    if (selectedOptionId === 'belotag_send') return 25;
    if (selectedOptionId === 'usdt_send' && selectedNetwork) {
      return USDT_NETWORKS[selectedNetwork].feeCents;
    }
    if (selectedOptionId === 'btc_send' && btcMethod === 'lightning') return 100;
    if (selectedOptionId === 'btc_send' && btcMethod === 'onchain') {
      return BTC_ONCHAIN_FEES[selectedSpeed].feeSats;
    }
    return asset === 'USDT' ? 0 : 0;
  }

  function buildDraft(amountAtomic: number): CryptoTransferDraft | null {
    if (!state || !selectedOptionId) return null;
    const idempotencyKey = `send-${state.nextTransferNumber}`;
    if (selectedOptionId === 'belotag_send' && selectedContact) {
      return {
        idempotencyKey,
        rail: 'belotag',
        recipientId: selectedContact.id,
        amountAtomic,
      };
    }
    if (selectedOptionId === 'usdt_send' && selectedUsdtRecipient && selectedNetwork) {
      return {
        idempotencyKey,
        rail: 'usdt',
        recipientId: selectedUsdtRecipient.id,
        amountAtomic,
        network: selectedNetwork,
        networkConfirmed: false,
      };
    }
    if (selectedOptionId === 'btc_send' && btcMethod === 'lightning' && selectedInvoice) {
      return {
        idempotencyKey,
        rail: 'btc-lightning',
        recipientId: selectedInvoice.recipientId,
        invoiceId: selectedInvoice.id,
        invoiceExpiresAtMs,
        amountAtomic: selectedInvoice.amountSats,
      };
    }
    if (selectedOptionId === 'btc_send' && btcMethod === 'onchain' && selectedBtcRecipient) {
      return {
        idempotencyKey,
        rail: 'btc-onchain',
        recipientId: selectedBtcRecipient.id,
        amountAtomic,
        network: 'bitcoin',
        speed: selectedSpeed,
      };
    }
    return null;
  }

  function continueToReview() {
    if (!state) return;
    const asset: CryptoAsset = selectedOptionId === 'btc_send' ? 'BTC' : 'USDT';
    const amountAtomic =
      selectedOptionId === 'btc_send' && btcMethod === 'lightning'
        ? selectedInvoice?.amountSats ?? 0
        : parseCryptoAmountToAtomic(asset, amountInput);
    if (amountAtomic === null || amountAtomic === 0) {
      setAmountError('Escribe un monto mayor que cero con los decimales permitidos.');
      return;
    }
    const draft = buildDraft(amountAtomic);
    if (!draft) {
      setAmountError('Completa los datos del destinatario y vuelve a intentarlo.');
      return;
    }
    const quoteState = asset === 'USDT' ? withAvailableAccountBalance(state) : state;
    const result = quoteCryptoTransfer(draft, quoteState, Date.now());
    if (result.kind !== 'ready') {
      setAmountError(getQuoteErrorMessage(result));
      return;
    }
    setQuote(result.quote);
    setAmountError(null);
    setFlowError(null);
    setStep('review');
  }

  function useMaximumAmount() {
    if (!state || (selectedOptionId === 'btc_send' && btcMethod === 'lightning')) return;
    const fee = getCurrentFee(currentAsset);
    setAmountInput(formatCryptoAmountForInput(
      currentAsset,
      getCryptoMaxSendAmount(
        currentAsset === 'USDT' ? withAvailableAccountBalance(state) : state,
        currentAsset,
        fee,
      ),
    ));
    setAmountError(null);
  }

  const applyStatusResult = useCallback((
    result: ReturnType<typeof simulatedCryptoTransferProvider.checkStatus>,
  ) => {
    if (!persistState(result.state)) return;
    if (result.kind === 'completed' || result.kind === 'already-completed') {
      setActiveTransferId(result.transfer.id);
      setStep('receipt');
    } else if (result.kind === 'not-found') {
      setFlowError('No encontramos ese envío en el historial local. No intentes repetirlo.');
    } else if (result.kind === 'already-failed') {
      setActiveTransferId(result.transfer.id);
      setStep('receipt');
    } else {
      setActiveTransferId(result.transfer.id);
      setFlowError(
        result.kind === 'unknown'
          ? 'No pudimos confirmar el resultado. El saldo sigue reservado; no repitas el envío.'
          : null,
      );
      setStep('status');
    }
  }, [persistState]);

  const queryTransferStatus = useCallback((transferId: string) => {
    if (!state || processingRef.current) return;
    processingRef.current = true;
    setFlowError(null);
    const result = simulatedCryptoTransferProvider.checkStatus(
      state,
      transferId,
      Date.now(),
      navigator.onLine,
    );
    applyStatusResult(result);
    processingRef.current = false;
  }, [state, applyStatusResult]);

  useEffect(() => {
    if (step !== 'status' || !activeTransfer || !isPendingTransfer(activeTransfer) || !isOnline) return;
    const wait = Math.max(0, activeTransfer.completesAtMs - Date.now()) + 100;
    const timeout = window.setTimeout(() => queryTransferStatus(activeTransfer.id), wait);
    return () => window.clearTimeout(timeout);
  }, [step, activeTransfer, isOnline, queryTransferStatus]);

  function openHistory(returnTo: CryptoStep) {
    setHistoryReturnStep(returnTo);
    setStep('history');
  }

  function goBack() {
    setFlowError(null);
    setAmountError(null);
    if (step === 'btc-method') setStep('select');
    else if (step === 'recipient') setStep(selectedOptionId === 'btc_send' ? 'btc-method' : 'select');
    else if (step === 'amount') setStep('recipient');
    else if (step === 'review') setStep('amount');
    else if (step === 'history') setStep(historyReturnStep);
    else if (step === 'receipt') setStep('select');
  }

  async function processSend() {
    if (processingRef.current || !state || !quote) return;
    processingRef.current = true;
    setFlowError(null);
    setStep('authorizing');
    await new Promise((resolve) => window.setTimeout(resolve, 350));

    try {
      const storedState = readCryptoTransferState(window.localStorage);
      const currentState = quote.asset === 'USDT'
        ? withAvailableAccountBalance(storedState)
        : storedState;
      const finalQuote: CryptoTransferQuote = {
        ...quote,
        draft: { ...quote.draft, networkConfirmed: quote.draft.rail === 'usdt' ? networkConfirmed : quote.draft.networkConfirmed },
      };
      const result = simulatedCryptoTransferProvider.send(
        currentState,
        finalQuote,
        Date.now(),
        navigator.onLine,
      );

      if (result.kind === 'offline') {
        setFlowError(getTransferErrorMessage('offline'));
        setStep('review');
        return;
      }
      if (result.kind === 'insufficient') {
        setFlowError(getTransferErrorMessage('insufficient'));
        setStep('amount');
        return;
      }
      if (result.kind === 'network-not-confirmed') {
        setFlowError(getTransferErrorMessage('network-not-confirmed'));
        setStep('review');
        return;
      }
      if (result.kind === 'already-pending') {
        if (persistState(result.state)) {
          setActiveTransferId(result.transfer.id);
          setStep('status');
        } else {
          setStep('review');
          setFlowError(getTransferErrorMessage('storage'));
        }
        return;
      }
      if (result.kind === 'already-completed') {
        if (persistState(result.state)) {
          setActiveTransferId(result.transfer.id);
          setStep('receipt');
        } else {
          setStep('review');
          setFlowError(getTransferErrorMessage('storage'));
        }
        return;
      }
      if (result.kind === 'already-failed' || result.kind === 'failed') {
        if (result.kind === 'failed' && !persistState(result.state)) {
          setStep('review');
          setFlowError(getTransferErrorMessage('storage'));
          return;
        }
        setActiveTransferId(result.transfer.id);
        setStep('receipt');
        return;
      }
      if (!persistState(result.state)) {
        setStep('review');
        setFlowError(getTransferErrorMessage('storage'));
        return;
      }
      setActiveTransferId(result.transfer.id);
      setStep('status');
      if (result.kind === 'completed') {
        window.setTimeout(() => setStep('receipt'), SETTLEMENT_WAIT_MS);
      }
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : 'No se pudo iniciar el envío de prueba.');
      setStep('review');
    } finally {
      processingRef.current = false;
    }
  }

  function startHold() {
    if (holdTimer.current !== null || processingRef.current) return;
    holdStartedAt.current = Date.now();
    setHoldProgress(0);
    holdInterval.current = window.setInterval(() => {
      setHoldProgress(Math.min(100, Math.round(((Date.now() - holdStartedAt.current) / AUTHORIZATION_HOLD_MS) * 100)));
    }, 60);
    holdTimer.current = window.setTimeout(() => {
      if (holdInterval.current !== null) window.clearInterval(holdInterval.current);
      holdInterval.current = null;
      holdTimer.current = null;
      setHoldProgress(100);
      void processSend();
    }, AUTHORIZATION_HOLD_MS);
  }

  function cancelHold() {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    if (holdInterval.current !== null) window.clearInterval(holdInterval.current);
    holdTimer.current = null;
    holdInterval.current = null;
    if (!processingRef.current) setHoldProgress(0);
  }

  function activeRecipientName(): string {
    if (selectedOptionId === 'belotag_send') return selectedContact?.name ?? '';
    if (selectedOptionId === 'usdt_send') return selectedUsdtRecipient?.name ?? '';
    if (btcMethod === 'lightning') return selectedInvoice?.recipientName ?? '';
    return selectedBtcRecipient?.name ?? '';
  }

  function activeDestination(): string {
    if (selectedOptionId === 'belotag_send') return selectedContact?.alias ?? '';
    if (selectedOptionId === 'usdt_send') return selectedUsdtRecipient?.destination ?? '';
    if (btcMethod === 'lightning') return 'Factura local · no válida fuera de esta app';
    return selectedBtcRecipient?.destination ?? '';
  }

  function activeNetworkLabel(): string {
    if (selectedOptionId === 'belotag_send') return 'belo tag · interno';
    if (selectedOptionId === 'usdt_send') {
      return NETWORKS.find((network) => network.id === selectedNetwork)?.label ?? '';
    }
    if (btcMethod === 'lightning') return 'Lightning';
    return 'Bitcoin on-chain';
  }

  const stepCopy = getStepCopy(step, selectedOptionId, btcMethod);

  return (
    <div className="crypto-transfer-flow">
      {loadError && <p className="crypto-transfer-error" role="alert">{loadError}</p>}

      {state === null ? (
        <section className="crypto-transfer-step">
          <p>Preparando el saldo e historial de este módulo…</p>
        </section>
      ) : (
        <>
          {step !== 'select' && (
            <div className="crypto-transfer-step-indicator">
              <button type="button" className="crypto-transfer-back" onClick={goBack} aria-label="Volver al paso anterior">
                <Icon name="back" size={18} />
                <span>Volver</span>
              </button>
              <span>{stepCopy}</span>
            </div>
          )}

          {flowError && <p className="crypto-transfer-error" role="alert">{flowError}</p>}

          {step === 'select' && (
            <section className="crypto-transfer-step" aria-label="Elige qué enviar">
              <p className="hub-description">Elige un tipo de envío. Las comisiones, montos y tiempos son valores de prueba.</p>
              {pendingTransfer && (
                <div className="crypto-transfer-pending-notice" role="status">
                  <strong>Hay un envío pendiente de confirmación.</strong>
                  <span>El monto total sigue reservado. Consulta el estado antes de intentar otro envío.</span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setActiveTransferId(pendingTransfer.id);
                      setStep('status');
                    }}
                  >
                    Consultar estado
                  </button>
                </div>
              )}
              <div className="stack crypto-transfer-options" role="group" aria-label="Tipos de envío">
                {options.map((option) => {
                  const isSelected = selectedOptionId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className="hub-option-card"
                      aria-pressed={isSelected}
                      disabled={Boolean(pendingTransfer)}
                      onClick={() => {
                        setSelectedOptionId(getOptionId(option.id));
                        setFlowError(null);
                      }}
                    >
                      <span className="hub-option-icon"><Icon name={option.icon} size={24} stroke={2} /></span>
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
              <div className="crypto-transfer-actions crypto-transfer-review-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!activeOption || Boolean(pendingTransfer)}
                  onClick={continueFromSelection}
                >
                  {activeOption ? `Continuar con ${activeOption.title}` : 'Elige una opción para continuar'}
                </button>
                <button type="button" className="crypto-transfer-history-link" onClick={() => openHistory('select')}>
                  Ver historial
                </button>
              </div>
            </section>
          )}

          {step === 'btc-method' && (
            <section className="crypto-transfer-step" aria-label="Elige cómo enviar BTC">
              <h2>¿Cómo quieres enviar BTC?</h2>
              <p className="hub-description">Lightning está pensada para pagos rápidos. On-chain usa la red principal de Bitcoin.</p>
              <div className="stack crypto-transfer-choice-list" role="group" aria-label="Método de envío BTC">
                <button
                  type="button"
                  className="crypto-transfer-choice"
                  aria-pressed={btcMethod === 'lightning'}
                  onClick={() => setBtcMethod('lightning')}
                >
                  <strong>Lightning</strong>
                  <span>Elige una factura de ejemplo con monto, descripción y vencimiento.</span>
                </button>
                <button
                  type="button"
                  className="crypto-transfer-choice"
                  aria-pressed={btcMethod === 'onchain'}
                  onClick={() => setBtcMethod('onchain')}
                >
                  <strong>On-chain</strong>
                  <span>Elige un destinatario guardado y una velocidad de comisión de ejemplo.</span>
                </button>
              </div>
              <div className="crypto-transfer-actions">
                <button type="button" className="btn btn-primary" disabled={!btcMethod} onClick={() => setStep('recipient')}>
                  {btcMethod ? `Continuar con ${btcMethod === 'lightning' ? 'Lightning' : 'On-chain'}` : 'Elige una opción para continuar'}
                </button>
              </div>
            </section>
          )}

          {step === 'recipient' && selectedOptionId === 'belotag_send' && (
            <section className="crypto-transfer-step" aria-label="Elige un contacto de belo tag">
              <h2>¿A quién quieres enviar?</h2>
              <div className="field">
                <label htmlFor="crypto-belotag-alias">Buscar un alias de ejemplo</label>
                <div className="crypto-transfer-alias-row">
                  <input
                    id="crypto-belotag-alias"
                    className="input"
                    type="text"
                    autoComplete="off"
                    placeholder="$mateo.rivera"
                    value={aliasInput}
                    onChange={(event) => {
                      setAliasInput(event.target.value);
                      setFlowError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') searchBelotagAlias();
                    }}
                  />
                  <button type="button" className="btn btn-ghost" onClick={searchBelotagAlias}>Buscar</button>
                </div>
              </div>
              <div className="stack crypto-transfer-choice-list" role="group" aria-label="Recientes">
                <strong>Recientes</strong>
                {BELOTAG_CONTACTS.map((contact) => (
                  <button
                    key={contact.id}
                    type="button"
                    className="crypto-transfer-choice"
                    aria-pressed={selectedBelotagId === contact.id}
                    onClick={() => selectBelotagContact(contact.id)}
                  >
                    <strong>{contact.name}</strong>
                    <span>{contact.alias}</span>
                  </button>
                ))}
              </div>
              {selectedContact && (
                <div className="crypto-transfer-recipient-confirmation" role="status">
                  Enviarás a <strong>{selectedContact.name}</strong> · {selectedContact.alias}
                </div>
              )}
              <div className="crypto-transfer-actions">
                <button type="button" className="btn btn-primary" disabled={!selectedContact} onClick={continueFromRecipient}>
                  {selectedContact ? `Continuar con ${selectedContact.name}` : 'Elige un contacto'}
                </button>
              </div>
            </section>
          )}

          {step === 'recipient' && selectedOptionId === 'usdt_send' && (
            <section className="crypto-transfer-step" aria-label="Elige destinatario y red USDT">
              <h2>Elige destinatario y red</h2>
              <p className="hub-description">La red es el camino por donde viaja tu dinero. Debe ser una que el destinatario acepte. No la deducimos por el formato de la dirección.</p>
              <div className="stack crypto-transfer-choice-list" role="group" aria-label="Destinatarios guardados">
                {USDT_RECIPIENTS.map((recipient) => (
                  <button
                    key={recipient.id}
                    type="button"
                    className="crypto-transfer-choice"
                    aria-pressed={selectedRecipientId === recipient.id}
                    onClick={() => {
                      setSelectedRecipientId(recipient.id);
                      setSelectedNetwork(null);
                      setNetworkConfirmed(false);
                    }}
                  >
                    <strong>{recipient.name}</strong>
                    <span>{recipient.destination}</span>
                    <span>Redes confirmadas: {recipient.acceptsNetworks.map((network) => NETWORKS.find((item) => item.id === network)?.label).filter(Boolean).join(', ')}</span>
                  </button>
                ))}
              </div>
              {selectedUsdtRecipient && (
                <div className="stack crypto-transfer-network-list" role="group" aria-label="Redes USDT">
                  <strong>Redes de ejemplo para {selectedUsdtRecipient.name}</strong>
                  {NETWORKS.map((network) => {
                    const isAccepted = selectedUsdtRecipient.acceptsNetworks.includes(network.id);
                    const feeConfig = USDT_NETWORKS[network.id as keyof typeof USDT_NETWORKS];
                    return (
                      <button
                        key={network.id}
                        type="button"
                        className="crypto-transfer-network"
                        aria-pressed={selectedNetwork === network.id}
                        disabled={!isAccepted}
                        onClick={() => {
                          setSelectedNetwork(network.id);
                          setNetworkConfirmed(false);
                        }}
                      >
                        <span>
                          <strong>{network.label}</strong>
                          <small>
                            {isAccepted
                              ? `Comisión demo: ${formatCryptoAmount('USDT', feeConfig.feeCents)} · Mínimo: ${formatCryptoAmount('USDT', feeConfig.minimumCents)} · ${feeConfig.estimatedTime}`
                              : `No disponible: ${selectedUsdtRecipient.name} no confirmó esta red.`}
                          </small>
                        </span>
                        {selectedNetwork === network.id && <Icon name="check" size={18} />}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="crypto-transfer-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!selectedUsdtRecipient || !selectedNetwork}
                  onClick={continueFromRecipient}
                >
                  {selectedNetwork
                    ? `Continuar con ${NETWORKS.find((network) => network.id === selectedNetwork)?.label}`
                    : 'Elige una red disponible'}
                </button>
              </div>
            </section>
          )}

          {step === 'recipient' && selectedOptionId === 'btc_send' && btcMethod === 'lightning' && (
            <section className="crypto-transfer-step" aria-label="Elige una factura Lightning de ejemplo">
              <h2>Elige una factura de ejemplo</h2>
              <p className="hub-description">Una factura contiene el monto solicitado y su vencimiento. No se pega ni se escanea ninguna factura real.</p>
              <div className="stack crypto-transfer-choice-list" role="group" aria-label="Facturas Lightning">
                {LIGHTNING_INVOICE_EXAMPLES.map((invoice) => {
                  const unavailable = invoice.state === 'expired' || invoice.state === 'paid';
                  const detail =
                    invoice.state === 'expired'
                      ? 'Vencida · no se puede pagar'
                      : invoice.state === 'paid'
                        ? 'Ya pagada · no se puede pagar otra vez'
                        : invoice.state === 'no-route'
                        ? 'El intento fallará por falta de ruta y no descontará saldo'
                          : `Vence en ${invoice.expiryMinutes} min`;
                  return (
                    <button
                      key={invoice.id}
                      type="button"
                      className="crypto-transfer-choice"
                      aria-pressed={selectedInvoiceId === invoice.id}
                      disabled={unavailable}
                      onClick={() => selectLightningInvoice(invoice.id)}
                    >
                      <strong>{invoice.recipientName} · {formatCryptoAmount('BTC', invoice.amountSats)}</strong>
                      <span>{invoice.description}</span>
                      <span>{detail} · Factura local, no válida en Lightning real</span>
                    </button>
                  );
                })}
              </div>
              {selectedInvoice && (
                <div className="crypto-transfer-recipient-confirmation" role="status">
                  Factura: <strong>{selectedInvoice.description}</strong> · Monto fijo:{' '}
                  {formatCryptoAmount('BTC', selectedInvoice.amountSats)}
                </div>
              )}
              <div className="crypto-transfer-actions">
                <button type="button" className="btn btn-primary" disabled={!selectedInvoice} onClick={continueFromRecipient}>
                  {selectedInvoice ? 'Continuar con factura de ejemplo' : 'Elige una factura disponible'}
                </button>
              </div>
            </section>
          )}

          {step === 'recipient' && selectedOptionId === 'btc_send' && btcMethod === 'onchain' && (
            <section className="crypto-transfer-step" aria-label="Elige un destinatario Bitcoin">
              <h2>¿A quién quieres enviar?</h2>
              <div className="stack crypto-transfer-choice-list" role="group" aria-label="Destinatarios Bitcoin guardados">
                {BTC_RECIPIENTS.map((recipient) => (
                  <button
                    key={recipient.id}
                    type="button"
                    className="crypto-transfer-choice"
                    aria-pressed={selectedRecipientId === recipient.id}
                    onClick={() => setSelectedRecipientId(recipient.id)}
                  >
                    <strong>{recipient.name}</strong>
                    <span>{recipient.destination}</span>
                  </button>
                ))}
              </div>
              <div className="stack crypto-transfer-network-list" role="group" aria-label="Velocidad de comisión Bitcoin">
                <strong>Velocidad de comisión de ejemplo</strong>
                {SPEEDS.map((speed) => (
                  <button
                    key={speed.id}
                    type="button"
                    className="crypto-transfer-network"
                    aria-pressed={selectedSpeed === speed.id}
                    onClick={() => setSelectedSpeed(speed.id)}
                  >
                    <span>
                      <strong>{speed.label}</strong>
                      <small>
                        Comisión demo: {formatCryptoAmount('BTC', BTC_ONCHAIN_FEES[speed.id].feeSats)} ·{' '}
                        {BTC_ONCHAIN_FEES[speed.id].estimatedTime}
                      </small>
                    </span>
                    {selectedSpeed === speed.id && <Icon name="check" size={18} />}
                  </button>
                ))}
              </div>
              <div className="crypto-transfer-actions">
                <button type="button" className="btn btn-primary" disabled={!selectedBtcRecipient} onClick={continueFromRecipient}>
                  {selectedBtcRecipient ? `Continuar con ${selectedBtcRecipient.name}` : 'Elige un destinatario'}
                </button>
              </div>
            </section>
          )}

          {step === 'amount' && (
            <section className="crypto-transfer-step" aria-label="Ingresa el monto del envío">
              <h2>{selectedOptionId === 'btc_send' && btcMethod === 'lightning' ? 'Monto de la factura' : '¿Cuánto quieres enviar?'}</h2>
              {selectedOptionId === 'btc_send' && btcMethod === 'lightning' ? (
                <div className="crypto-transfer-invoice-amount">
                  <strong>{formatCryptoAmount('BTC', selectedInvoice?.amountSats ?? 0)}</strong>
                  <span>Monto fijado por la factura. No se puede cambiar.</span>
                </div>
              ) : (
                <div className="field">
                  <label htmlFor="crypto-transfer-amount">Monto en {currentAsset}</label>
                  <div className="crypto-transfer-amount-row">
                    <input
                      id="crypto-transfer-amount"
                      className="input"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={currentAsset === 'USDT' ? 'Ej. 25,00' : 'Ej. 0,00012500'}
                      value={amountInput}
                      aria-invalid={Boolean(amountError)}
                      onChange={(event) => {
                        setAmountInput(event.target.value);
                        setAmountError(null);
                        setQuote(null);
                      }}
                    />
                    <button type="button" className="btn btn-ghost" onClick={useMaximumAmount}>Máx.</button>
                  </div>
                </div>
              )}
              {amountError && <p className="crypto-transfer-error" role="alert">{amountError}</p>}
              <div className="crypto-transfer-balance-details">
                <span>Disponible: <strong>{formatCryptoAmount(currentAsset, availableAtomic)}</strong></span>
                {reservedAtomic > 0 && <span>Reservado: {formatCryptoAmount(currentAsset, reservedAtomic)}</span>}
                {amountInput && parseCryptoAmountToAtomic(currentAsset, amountInput) !== null && (
                  <span>Equivalente aproximado: {formatCryptoUsd(getCryptoUsdEquivalentCents(
                    currentAsset,
                    parseCryptoAmountToAtomic(currentAsset, amountInput) ?? 0,
                  ))}</span>
                )}
              </div>
              {selectedOptionId === 'btc_send' && btcMethod === 'lightning' && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled
                  title="El monto lo fija la factura Lightning"
                >
                  Máx. · la factura fija el monto
                </button>
              )}
              <p className="crypto-transfer-subtle">
                Comisiones, límites, saldos y tiempos son valores de prueba; no son una cotización real.
              </p>
              <div className="crypto-transfer-actions">
                <button type="button" className="btn btn-primary" onClick={continueToReview}>
                  Revisar envío
                </button>
              </div>
            </section>
          )}

          {step === 'review' && quote && (
            <section className="crypto-transfer-step" aria-label="Revisar envío">
              <h2>Revisa antes de autorizar</h2>
              <dl className="crypto-transfer-review-list">
                <div><dt>Recibe</dt><dd>{activeRecipientName()}</dd></div>
                <div><dt>Destino</dt><dd>{activeDestination()}</dd></div>
                <div><dt>Red</dt><dd>{activeNetworkLabel()}</dd></div>
                <div><dt>Monto que recibe</dt><dd>{formatCryptoAmount(quote.asset, quote.amountAtomic)}</dd></div>
                <div><dt>Comisión</dt><dd>{formatCryptoAmount(quote.asset, quote.feeAtomic)}</dd></div>
                <div className="crypto-transfer-review-total"><dt>Total que sale</dt><dd>{formatCryptoAmount(quote.asset, quote.totalAtomic)}</dd></div>
                <div><dt>Equivalente aproximado</dt><dd>{formatCryptoUsd(quote.usdEquivalentCents)}</dd></div>
                <div><dt>Tiempo</dt><dd>{quote.estimatedTime}</dd></div>
                <div><dt>Saldo disponible antes</dt><dd>{formatCryptoAmount(quote.asset, availableAtomic)}</dd></div>
                <div><dt>Saldo disponible después</dt><dd>{formatCryptoAmount(quote.asset, Math.max(0, availableAtomic - quote.totalAtomic))}</dd></div>
                {quote.draft.rail === 'usdt' && (
                  <div>
                    <dt>Comisión estimada</dt>
                    <dd>Importe de prueba; las tarifas reales varían según la red y sus condiciones.</dd>
                  </div>
                )}
              </dl>
              {quote.draft.rail === 'usdt' && (
                <>
                  <label className="crypto-transfer-network-confirmation">
                    <input
                      type="checkbox"
                      checked={networkConfirmed}
                      onChange={(event) => setNetworkConfirmed(event.target.checked)}
                    />
                    <span>Confirmé la red con quien recibe</span>
                  </label>
                  <p className="crypto-transfer-warning" role="note">
                    En un envío real, una dirección o red equivocada puede ocasionar la pérdida del dinero.
                  </p>
                </>
              )}
              {selectedOptionId === 'btc_send' && btcMethod === 'lightning' && (
                <p className="crypto-transfer-subtle">
                  La factura vence {selectedInvoice?.expiryMinutes} min después de elegirla. Si vence o ya se pagó, no se puede volver a pagar.
                </p>
              )}
              <div className="crypto-transfer-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={quote.draft.rail === 'usdt' && !networkConfirmed}
                  onClick={() => setStep('authorizing')}
                >
                  Autorizar envío
                </button>
              </div>
            </section>
          )}

          {step === 'authorizing' && (
            <section className="crypto-transfer-step" aria-label="Autoriza el envío">
              <h2>Autoriza este envío</h2>
              <p className="hub-description">No te pediremos PIN, claves privadas ni frase semilla.</p>
              <button
                type="button"
                className="crypto-transfer-hold-button"
                aria-describedby="crypto-transfer-hold-help"
                disabled={processingRef.current}
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onClick={(event) => {
                  if (event.detail === 0) void processSend();
                }}
              >
                {processingRef.current ? 'Procesando envío…' : 'Mantén presionado para enviar'}
                <span className="crypto-transfer-hold-progress" aria-hidden="true">
                  <span style={{ width: `${holdProgress}%` }} />
                </span>
              </button>
              <p id="crypto-transfer-hold-help" className="crypto-transfer-subtle">
                Mantén el botón presionado. Con teclado, enfócalo y actívalo con Enter o Espacio.
              </p>
            </section>
          )}

          {step === 'status' && (
            <section className="crypto-transfer-state" role="status" aria-live="polite">
              <span className="crypto-transfer-state-icon"><Icon name="send" size={22} /></span>
              <h2>
                {activeTransfer?.status === 'unknown'
                  ? 'Resultado pendiente'
                  : activeTransfer?.status === 'completed'
                    ? 'Envío completado'
                    : 'Envío pendiente de confirmación'}
              </h2>
              <p>
                {activeTransfer?.status === 'unknown'
                  ? 'No conocemos todavía el resultado. El saldo sigue reservado; no repitas este envío.'
                  : activeTransfer?.status === 'completed'
                    ? 'El envío quedó confirmado y el saldo de este módulo se actualizó.'
                    : 'El envío está pendiente de confirmación. El monto sigue reservado hasta conocer el resultado.'}
              </p>
              {activeTransfer && (
                <dl className="crypto-transfer-review-list">
                  <div><dt>Referencia</dt><dd>{activeTransfer.id} · identificador local, no consultable en blockchain</dd></div>
                  <div><dt>Destinatario</dt><dd>{activeTransfer.recipientName}</dd></div>
                  {activeTransfer.reservedAtomic > 0 && (
                    <div><dt>Reservado</dt><dd>{formatCryptoAmount(activeTransfer.asset, activeTransfer.reservedAtomic)}</dd></div>
                  )}
                  {activeTransfer.status === 'completed' && (
                    <div><dt>Descontado</dt><dd>{formatCryptoAmount(activeTransfer.asset, activeTransfer.totalAtomic)}</dd></div>
                  )}
                  <div><dt>Disponible</dt><dd>{formatCryptoAmount(activeTransfer.asset, getCryptoAvailableBalance(state, activeTransfer.asset))}</dd></div>
                </dl>
              )}
              {!isOnline && <p className="crypto-transfer-error" role="alert">Sin conexión: el saldo queda reservado hasta poder consultar el resultado.</p>}
              <div className="crypto-transfer-actions">
                {activeTransfer?.status === 'completed' ? (
                  <button type="button" className="btn btn-primary" onClick={() => setStep('receipt')}>Ver comprobante</button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => activeTransferId && queryTransferStatus(activeTransferId)}>
                    Consultar estado
                  </button>
                )}
                <button type="button" className="crypto-transfer-history-link" onClick={() => openHistory('status')}>
                  Ver historial
                </button>
              </div>
            </section>
          )}

          {step === 'receipt' && activeTransfer && (
            <section className="crypto-transfer-state" aria-live="polite">
              <span className="crypto-transfer-state-icon"><Icon name={activeTransfer.status === 'completed' ? 'check' : 'alert'} size={24} /></span>
              <h2>{activeTransfer.status === 'completed' ? 'Envío completado' : 'Envío no completado'}</h2>
              <p>Este comprobante no representa una transacción real.</p>
              <dl className="crypto-transfer-review-list">
                <div><dt>Comprobante</dt><dd>{activeTransfer.id} · referencia local</dd></div>
                <div><dt>Destinatario</dt><dd>{activeTransfer.recipientName}</dd></div>
                <div><dt>Red</dt><dd>{activeTransfer.network}</dd></div>
                <div><dt>Monto</dt><dd>{formatCryptoAmount(activeTransfer.asset, activeTransfer.amountAtomic)}</dd></div>
                <div><dt>Comisión</dt><dd>{formatCryptoAmount(activeTransfer.asset, activeTransfer.feeAtomic)}</dd></div>
                <div><dt>Total</dt><dd>{formatCryptoAmount(activeTransfer.asset, activeTransfer.totalAtomic)}</dd></div>
                <div><dt>Estado</dt><dd>{activeTransfer.status === 'completed' ? 'Completado' : 'Fallido antes del envío'}</dd></div>
              </dl>
              {activeTransfer.status === 'failed' && activeTransfer.rail === 'btc-lightning' && (
                <p className="crypto-transfer-warning">
                  No se encontró una ruta Lightning. El envío falló y no se descontó saldo.
                </p>
              )}
              <p className="crypto-transfer-warning">No válido como prueba de pago. No se exporta ni comparte.</p>
              <div className="crypto-transfer-actions crypto-transfer-receipt-actions">
                <button type="button" className="btn btn-ghost" onClick={onClose}>Volver al inicio</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    clearDraft();
                    setSelectedOptionId(null);
                    setBtcMethod(null);
                    setActiveTransferId(null);
                    setStep('select');
                  }}
                >
                  Hacer otro envío
                </button>
              </div>
            </section>
          )}

          {step === 'history' && (
            <section className="crypto-transfer-step" aria-label="Historial de envíos de ejemplo">
              <h2>Historial de envíos</h2>
              <p className="crypto-transfer-subtle">El historial se guarda en este navegador.</p>
              {state.transfers.length === 0 ? (
                <p className="hub-description">Todavía no hay envíos de ejemplo.</p>
              ) : (
                <div className="stack crypto-transfer-history-list">
                  {state.transfers.map((transfer) => (
                    <article key={transfer.id} className="crypto-transfer-history-item">
                      <div className="row between">
                        <strong>{transfer.recipientName}</strong>
                      </div>
                      <span>{formatCryptoAmount(transfer.asset, transfer.amountAtomic)} · {transfer.network}</span>
                      <span>{transfer.status === 'completed' ? 'Completado' : transfer.status === 'failed' ? 'Fallido' : 'Pendiente'}</span>
                      <span>Referencia local: {transfer.id} · no verificable en blockchain</span>
                      {isPendingTransfer(transfer) && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => {
                            setActiveTransferId(transfer.id);
                            setStep('status');
                            queryTransferStatus(transfer.id);
                          }}
                        >
                          Consultar estado
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
              <div className="crypto-transfer-actions">
                <button type="button" className="btn btn-primary" onClick={goBack}>Volver</button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
