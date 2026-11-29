import { useEffect, useId, useRef, useState } from 'react';
import type {
  ChargeRecord,
  ClientChargeFlowId,
} from '../../domain/clientCharges';
import type { PaymentLinkPayload } from '../../domain/paymentLink';
import {
  mapOptionToReceiveFlow,
  type ReceiveAbroadFlowId,
} from '../../domain/receiveAbroad';
import {
  mapOptionToTopUpFlow,
  type TopUpFlowId,
} from '../../domain/topUpFunds';
import {
  CLIENT_CHARGE_TITLES,
  ClientChargesView,
} from '../clientCharges/ClientChargesView';
import { Icon } from '../Icon';
import { PaymentLinkForm } from '../paymentLink/PaymentLinkForm';
import { LatamPaymentFlow } from './LatamPaymentFlow';
import { CryptoTransferFlow } from './CryptoTransferFlow';
import {
  RECEIVE_FLOW_TITLES,
  ReceiveAbroadView,
} from '../receiveAbroad/ReceiveAbroadView';
import {
  TOPUP_FLOW_TITLES,
  TopUpFundsView,
} from '../topUp/TopUpFundsView';
import { TravelerFlow } from '../traveler/TravelerFlow';
import type { TravelerFlowId } from '../../domain/travelerDemo';
import { GlobalTransferFlow } from './GlobalTransferFlow';
import type { GlobalTransferFlowId } from '../../domain/globalTransferDemo';
import {
  DISPLAY_CURRENCIES,
  type DisplayCurrencyId,
  formatDisplayAmount,
  HUB_DEFINITIONS,
  type HubId,
  type ShortcutAction,
  SHORTCUT_SECTIONS,
} from './shortcutsData';

export type SheetRoute =
  | { view: 'catalog' }
  | { view: 'currency' }
  | { view: 'payment_link'; fromHub?: HubId; fromCatalog?: boolean }
  | { view: 'receive_abroad'; flow: ReceiveAbroadFlowId; fromHub: HubId; fromCatalog: boolean }
  | { view: 'top_up'; flow: TopUpFlowId; fromHub: HubId; fromCatalog: boolean }
  | { view: 'client_charge'; flow: ClientChargeFlowId; fromHub: HubId; fromCatalog: boolean }
  | { view: 'traveler'; flow: TravelerFlowId; fromCatalog: boolean }
  | { view: 'global_transfer'; flow: GlobalTransferFlowId; fromCatalog: boolean }
  | { view: 'hub'; hubId: HubId; fromCatalog: boolean };

interface ShortcutsSheetProps {
  route: SheetRoute;
  balanceUsdtCents: number;
  externalBalances: { payoneer: number; airtm: number };
  chargeHistory: ChargeRecord[];
  displayCurrency: DisplayCurrencyId;
  availableBalanceUsdtCents: number;
  onAccountBalanceDebitChange: (debitCents: number) => void;
  callActive: boolean;
  emergencyPaused: boolean;
  onSelectCurrency: (currency: DisplayCurrencyId) => void;
  onPullFunds: (platform: 'payoneer' | 'airtm', grossCents: number, netCents: number) => void;
  onCreditFunds: (creditedUsdtCents: number, sourceLabel: string) => void;
  onTravelerPurchaseComplete: () => void;
  onGlobalTransferComplete: () => void;
  onRecordClientCharge: (record: ChargeRecord) => void;
  onResetExternalBalance: (platform: 'payoneer' | 'airtm') => void;
  onToggleCall: () => void;
  onToggleEmergencyPause: () => void;
  onNavigate: (route: SheetRoute) => void;
  onClose: () => void;
  onStartExpediente: () => void;
  onOpenClientCheckout: (payload: PaymentLinkPayload) => void;
  onSelectHubOption: (message: string) => void;
}

const INITIAL_PAYMENT_ORDER = ['USD₮', 'Pesos', 'BTC'];

export function ShortcutsSheet({
  route,
  balanceUsdtCents,
  externalBalances,
  chargeHistory,
  displayCurrency,
  availableBalanceUsdtCents,
  onAccountBalanceDebitChange,
  callActive,
  emergencyPaused,
  onSelectCurrency,
  onPullFunds,
  onCreditFunds,
  onTravelerPurchaseComplete,
  onGlobalTransferComplete,
  onRecordClientCharge,
  onResetExternalBalance,
  onToggleCall,
  onToggleEmergencyPause,
  onNavigate,
  onClose,
  onStartExpediente,
  onOpenClientCheckout,
  onSelectHubOption,
}: ShortcutsSheetProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<string[]>(INITIAL_PAYMENT_ORDER);

  // Focus management: focus close button on initial open and restore focus to invoker on unmount.
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  // Reset selected option when switching hub
  useEffect(() => {
    if (route.view === 'hub') {
      const firstOption = HUB_DEFINITIONS[route.hubId].options[0];
      setSelectedOptionId(
        route.hubId === 'pagar_latam' ||
        route.hubId === 'enviar_cripto' ||
        route.hubId === 'modo_viajero' ||
        route.hubId === 'giro_global'
          ? null
          : firstOption
            ? firstOption.id
            : null,
      );
      sheetRef.current?.scrollTo?.({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [route]);

  function requestClose() {
    if (closing) return;
    setClosing(true);
  }

  useEffect(() => {
    if (!closing) return;
    const el = sheetRef.current;
    const animations = el ? el.getAnimations() : [];
    if (animations.length === 0) {
      onClose();
      return;
    }
    let cancelled = false;
    Promise.race([
      Promise.allSettled(animations.map((a) => a.finished)),
      new Promise((resolve) => setTimeout(resolve, 280)),
    ]).then(() => {
      if (!cancelled) onClose();
    });
    return () => {
      cancelled = true;
    };
  }, [closing, onClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (route.view === 'traveler') {
        onNavigate({ view: 'hub', hubId: 'modo_viajero', fromCatalog: route.fromCatalog });
      } else if (route.view === 'global_transfer') {
        onNavigate({ view: 'hub', hubId: 'giro_global', fromCatalog: route.fromCatalog });
      } else if (
        route.view === 'receive_abroad' ||
        route.view === 'top_up' ||
        route.view === 'client_charge'
      ) {
        onNavigate({ view: 'hub', hubId: route.fromHub, fromCatalog: route.fromCatalog });
      } else if (route.view === 'payment_link' && route.fromHub) {
        onNavigate({ view: 'hub', hubId: route.fromHub, fromCatalog: Boolean(route.fromCatalog) });
      } else if (route.view === 'hub' && route.fromCatalog) {
        onNavigate({ view: 'catalog' });
      } else {
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function handleShortcutAction(action: ShortcutAction) {
    if (action.type === 'expediente') {
      onStartExpediente();
      return;
    }
    onNavigate({ view: 'hub', hubId: action.hubId, fromCatalog: true });
  }

  function rotatePaymentOrder() {
    setPaymentOrder(([first, ...rest]) => [...rest, first]);
  }

  const hub = route.view === 'hub' ? HUB_DEFINITIONS[route.hubId] : null;
  const activeOption =
    hub?.options.find((o) => o.id === selectedOptionId) ??
    (hub?.id === 'pagar_latam' ||
    hub?.id === 'enviar_cripto' ||
    hub?.id === 'modo_viajero' ||
    hub?.id === 'giro_global' ? undefined : hub?.options[0]);

  return (
    <div
      className="sheet-backdrop no-print"
      data-closing={closing ? '' : undefined}
      onClick={requestClose}
    >
      <div
        ref={sheetRef}
        className={`shortcuts-sheet ${route.view === 'catalog' ? 'shortcuts-sheet-full' : ''}`}
        role="dialog"
        aria-labelledby={titleId}
        data-closing={closing ? '' : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-drag-bar" aria-hidden="true">
          <span className="sheet-drag-handle" />
        </div>

        {route.view === 'catalog' && (
          <>
            <header className="sheet-header">
              <h1 id={titleId} className="sheet-title">Atajos</h1>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar panel de atajos"
              >
                <Icon name="close" size={20} />
              </button>
            </header>

            <div className="sheet-scroll">
              {SHORTCUT_SECTIONS.map((section) => (
                <section key={section.id} className="shortcut-block">
                  <div className="shortcut-block-head">
                    <h2 className="shortcut-block-title">{section.title}</h2>
                    <span className="shortcut-block-tag">{section.profileTag}</span>
                  </div>
                  <div className="shortcut-grid shortcut-grid-4 catalog-shortcut-grid">
                    {section.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="shortcut catalog-shortcut"
                        onClick={() => handleShortcutAction(item.action)}
                      >
                        <span className="shortcut-card catalog-shortcut-card">
                          {item.isNew && <span className="badge-new catalog-shortcut-badge">Nuevo</span>}
                          <Icon name={item.icon} size={28} stroke={2} />
                        </span>
                        <span className="shortcut-label catalog-shortcut-label">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}

        {route.view === 'currency' && (
          <>
            <header className="sheet-header">
              <div>
                <h1 id={titleId} className="sheet-title">Moneda de visualización</h1>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar selector de moneda"
              >
                <Icon name="close" size={20} />
              </button>
            </header>

            <div className="sheet-scroll stack" style={{ gap: 14 }}>
              <div className="notice notice-violet" style={{ padding: '10px 12px' }}>
                <Icon name="shieldCheck" size={18} stroke={2} />
                <span>
                  Solo cambia la moneda en la que ves tu saldo disponible.
                </span>
              </div>

              {(
                [
                  { key: 'principales', label: 'Principales' },
                  { key: 'latam', label: 'Latinoamérica' },
                ] as const
              ).map((grp) => (
                <section key={grp.key} className="stack" style={{ gap: 8 }}>
                  <h2 className="shortcut-block-title" style={{ padding: '0 2px' }}>{grp.label}</h2>
                  {DISPLAY_CURRENCIES.filter((c) => c.group === grp.key).map((c) => {
                    const isSelected = c.id === displayCurrency;
                    const preview = formatDisplayAmount(availableBalanceUsdtCents, c.ratePerUsdt);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="hub-option-card"
                        aria-pressed={isSelected}
                        onClick={() => {
                          onSelectCurrency(c.id);
                          requestClose();
                        }}
                      >
                        <span className="currency-code-badge">{c.code}</span>
                        <span className="hub-option-body">
                          <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                            <span className="hub-option-title">{c.name}</span>
                            {c.yieldRate && (
                              <span className="currency-yield-pill">
                                <Icon name="trend" size={12} stroke={2.2} /> {c.yieldRate}
                              </span>
                            )}
                          </span>
                          <span className="hub-option-subtitle">
                            {c.id === 'usdt' ? `${preview} ${c.code}` : `≈ ${preview} ${c.code}`}
                          </span>
                        </span>
                        <span className="hub-option-check" aria-hidden="true">
                          {isSelected ? <Icon name="check" size={18} stroke={2} /> : <Icon name="chevron" size={18} stroke={2} />}
                        </span>
                      </button>
                    );
                  })}
                </section>
              ))}
            </div>
          </>
        )}

        {route.view === 'payment_link' && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10 }}>
                {route.fromHub && (
                  <button
                    type="button"
                    className="sheet-icon-btn"
                    onClick={() =>
                      onNavigate({
                        view: 'hub',
                        hubId: route.fromHub!,
                        fromCatalog: Boolean(route.fromCatalog),
                      })
                    }
                    aria-label="Volver al selector anterior"
                  >
                    <Icon name="back" size={20} />
                  </button>
                )}
                <span className="hub-header-icon">
                  <Icon name="link" size={24} stroke={2} />
                </span>
                <div>
                  <h1 id={titleId} className="sheet-title">Cobrar con Link</h1>
                  <span className="hub-consolidated-tag">Un solo link para cualquier país</span>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar generador de link"
              >
                <Icon name="close" size={20} />
              </button>
            </header>

            <div className="sheet-scroll">
              <PaymentLinkForm
                initialDisplayCurrency={displayCurrency}
                onOpenClientPreview={(payload) => onOpenClientCheckout(payload)}
              />
            </div>
          </>
        )}

        {route.view === 'receive_abroad' && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                <button
                  type="button"
                  className="sheet-icon-btn"
                  onClick={() =>
                    onNavigate({
                      view: 'hub',
                      hubId: route.fromHub,
                      fromCatalog: route.fromCatalog,
                    })
                  }
                  aria-label="Volver a Recibir del exterior"
                >
                  <Icon name="back" size={20} />
                </button>
                <span className="hub-header-icon">
                  <Icon
                    name={
                      route.flow === 'us_account'
                        ? 'landmark'
                        : route.flow === 'eu_sepa'
                          ? 'globe'
                          : route.flow === 'airtm'
                            ? 'coins'
                            : 'briefcase'
                    }
                    size={24}
                    stroke={2}
                  />
                </span>
                <div style={{ minWidth: 0 }}>
                  <h1 id={titleId} className="sheet-title">
                    {RECEIVE_FLOW_TITLES[route.flow].title}
                  </h1>
                  <span className="hub-consolidated-tag">
                    {RECEIVE_FLOW_TITLES[route.flow].subtitle}
                  </span>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar panel"
              >
                <Icon name="close" size={20} />
              </button>
            </header>

            <div className="sheet-scroll">
              <ReceiveAbroadView
                flow={route.flow}
                beloBalanceCents={balanceUsdtCents}
                externalBalances={externalBalances}
                onConfirmPull={onPullFunds}
                onResetExternalBalance={onResetExternalBalance}
                onGoHome={requestClose}
                onStartExpediente={onStartExpediente}
              />
            </div>
          </>
        )}

        {route.view === 'top_up' && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                <button
                  type="button"
                  className="sheet-icon-btn"
                  onClick={() =>
                    onNavigate({
                      view: 'hub',
                      hubId: route.fromHub,
                      fromCatalog: route.fromCatalog,
                    })
                  }
                  aria-label="Volver a Recargar fondos"
                >
                  <Icon name="back" size={20} />
                </button>
                <span className="hub-header-icon">
                  <Icon
                    name={TOPUP_FLOW_TITLES[route.flow].icon}
                    size={24}
                    stroke={2}
                  />
                </span>
                <div style={{ minWidth: 0 }}>
                  <h1 id={titleId} className="sheet-title">
                    {TOPUP_FLOW_TITLES[route.flow].title}
                  </h1>
                  <span className="hub-consolidated-tag">
                    {TOPUP_FLOW_TITLES[route.flow].subtitle}
                  </span>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar panel"
              >
                <Icon name="close" size={20} />
              </button>
            </header>

            <div className="sheet-scroll">
              <TopUpFundsView
                flow={route.flow}
                displayCurrency={displayCurrency}
                beloBalanceCents={balanceUsdtCents}
                onCreditFunds={onCreditFunds}
                onGoHome={requestClose}
              />
            </div>
          </>
        )}

        {route.view === 'client_charge' && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                <button
                  type="button"
                  className="sheet-icon-btn"
                  onClick={() =>
                    onNavigate({
                      view: 'hub',
                      hubId: route.fromHub,
                      fromCatalog: route.fromCatalog,
                    })
                  }
                  aria-label="Volver a Cobrar a clientes"
                >
                  <Icon name="back" size={20} />
                </button>
                <span className="hub-header-icon">
                  <Icon
                    name={CLIENT_CHARGE_TITLES[route.flow].icon}
                    size={24}
                    stroke={2}
                  />
                </span>
                <div style={{ minWidth: 0 }}>
                  <h1 id={titleId} className="sheet-title">
                    {CLIENT_CHARGE_TITLES[route.flow].title}
                  </h1>
                  <span className="hub-consolidated-tag">
                    {CLIENT_CHARGE_TITLES[route.flow].subtitle}
                  </span>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar panel"
              >
                <Icon name="close" size={20} />
              </button>
            </header>

            <div className="sheet-scroll">
              <ClientChargesView
                flow={route.flow}
                displayCurrency={displayCurrency}
                beloBalanceCents={balanceUsdtCents}
                chargeHistory={chargeHistory}
                onCompleteQrCharge={onRecordClientCharge}
                onOpenReceiptsLog={() =>
                  onNavigate({
                    view: 'client_charge',
                    flow: 'receipts_log',
                    fromHub: route.fromHub,
                    fromCatalog: route.fromCatalog,
                  })
                }
                onStartExpediente={onStartExpediente}
                onGoHome={requestClose}
              />
            </div>
          </>
        )}

        {route.view === 'traveler' && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                <span className="hub-header-icon">
                  <Icon name={route.flow === 'esim' ? 'smartphoneNfc' : 'bed'} size={24} stroke={2} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <h1 id={titleId} className="sheet-title">
                    {route.flow === 'esim' ? 'Comprar eSIM' : 'Hospedajes'}
                  </h1>
                  <span className="hub-consolidated-tag">Compra de ejemplo · Simulación</span>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar Modo Viajero"
              >
                <Icon name="close" size={20} />
              </button>
            </header>
            <div className="sheet-scroll">
              <TravelerFlow
                key={route.flow}
                flow={route.flow}
                displayCurrency={displayCurrency}
                availableBalanceUsdtCents={availableBalanceUsdtCents}
                onBackToHub={() =>
                  onNavigate({ view: 'hub', hubId: 'modo_viajero', fromCatalog: route.fromCatalog })
                }
                onGoToTopUp={() =>
                  onNavigate({
                    view: 'top_up',
                    flow: 'usdt',
                    fromHub: 'modo_viajero',
                    fromCatalog: route.fromCatalog,
                  })
                }
                onPurchaseComplete={onTravelerPurchaseComplete}
              />
            </div>
          </>
        )}

        {route.view === 'global_transfer' && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                <span className="hub-header-icon">
                  <Icon name="globe" size={24} stroke={2} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <h1 id={titleId} className="sheet-title">{HUB_DEFINITIONS.giro_global.title}</h1>
                  <span className="hub-consolidated-tag">Giro de ejemplo · Simulación</span>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar Giro global"
              >
                <Icon name="close" size={20} />
              </button>
            </header>
            <div className="sheet-scroll">
              <GlobalTransferFlow
                key={route.flow}
                flow={route.flow}
                displayCurrency={displayCurrency}
                availableBalanceUsdtCents={availableBalanceUsdtCents}
                onBackToHub={() =>
                  onNavigate({ view: 'hub', hubId: 'giro_global', fromCatalog: route.fromCatalog })
                }
                onComplete={onGlobalTransferComplete}
              />
            </div>
          </>
        )}

        {route.view === 'hub' && hub && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                {(route.fromCatalog || hub.id === 'giro_global') && (
                  <button
                    type="button"
                    className="sheet-icon-btn"
                    onClick={() =>
                      route.fromCatalog
                        ? onNavigate({ view: 'catalog' })
                        : requestClose()
                    }
                    aria-label={route.fromCatalog ? 'Volver a todos los atajos' : 'Volver al inicio'}
                  >
                    <Icon name="back" size={20} />
                  </button>
                )}
                <span className="hub-header-icon">
                  <Icon name={hub.icon} size={24} stroke={2} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <h1 id={titleId} className="sheet-title">{hub.title}</h1>
                    {hub.isNew && <span className="badge-inline-new">Nuevo</span>}
                  </div>
                  <span className="hub-consolidated-tag">{hub.consolidatedBadge}</span>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar selector"
              >
                <Icon name="close" size={20} />
              </button>
            </header>

            <div className="sheet-scroll stack" style={{ gap: 12 }}>
              {hub.id === 'pagar_latam' ? (
                <LatamPaymentFlow options={hub.options} onClose={requestClose} />
              ) : hub.id === 'enviar_cripto' ? (
                <CryptoTransferFlow
                  options={hub.options}
                  onClose={requestClose}
                  availableBalanceUsdtCents={availableBalanceUsdtCents}
                  onAccountBalanceDebitChange={onAccountBalanceDebitChange}
                />
              ) : (
                <>
              <p className="hub-description">{hub.description}</p>

              {hub.id === 'escudo_vivo' && (
                <button
                  type="button"
                  className="call-toggle"
                  aria-pressed={callActive}
                  onClick={onToggleCall}
                >
                  <span className="row" style={{ gap: 8 }}>
                    <span style={{ color: 'var(--violet)', display: 'grid' }}>
                      <Icon name="phoneCall" size={18} stroke={2} />
                    </span>
                    <span>Simular llamada telefónica activa</span>
                  </span>
                  <span className="switch" aria-hidden="true" />
                </button>
              )}

              {hub.protectsOnCall && callActive && (
                <div className="alert-box stack" style={{ gap: 8 }} role="alert">
                  <div>
                    <strong>Escudo en vivo: estás en una llamada activa.</strong> belo nunca te llamará para pedirte giros de prueba, devoluciones ni movimientos urgentes. Si un desconocido te guía por teléfono, corta antes de transferir.
                  </div>
                  {hub.id !== 'escudo_vivo' && !emergencyPaused && (
                    <button
                      type="button"
                      className="btn-emergency-inline"
                      onClick={onToggleEmergencyPause}
                    >
                      <Icon name="lock" size={16} stroke={2} /> Pausar envíos por prevención (1 clic)
                    </button>
                  )}
                </div>
              )}

              {hub.id === 'escudo_vivo' && (
                <div className={`escudo-status-card ${emergencyPaused ? 'paused' : ''}`}>
                  <div className="row between">
                    <div className="row" style={{ gap: 10 }}>
                      <span className="hub-option-icon">
                        <Icon name={emergencyPaused ? 'lock' : 'shieldCheck'} size={22} stroke={2} />
                      </span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>
                          {emergencyPaused ? 'Pausa preventiva activada' : 'Cuenta protegida en tiempo real'}
                        </div>
                        <div className="muted tiny">
                          {emergencyPaused
                            ? 'Los envíos y retiros salientes están congelados temporalmente.'
                            : 'Monitoreando señales de riesgo sin acceder al audio de tus llamadas.'}
                        </div>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn ${emergencyPaused ? 'btn-ghost' : 'btn-primary'}`}
                    style={{ padding: '12px 16px', fontSize: 14 }}
                    onClick={onToggleEmergencyPause}
                  >
                    <Icon name={emergencyPaused ? 'shieldCheck' : 'lock'} size={18} stroke={2} />
                    {emergencyPaused
                      ? 'Reactivar envíos de mi cuenta'
                      : 'Activar pausa preventiva de emergencia (1 clic)'}
                  </button>
                </div>
              )}

              <div className="stack" style={{ gap: 8 }} role="group" aria-label={`Opciones agrupadas en ${hub.title}`}>
                {hub.options.map((opt) => {
                  const isDirectDrilldown =
                    hub.id === 'giro_global' ||
                    hub.id === 'modo_viajero' ||
                    hub.id === 'retirar_plataformas' ||
                    hub.id === 'recargar_fondos' ||
                    hub.id === 'recargar_home' ||
                    hub.id === 'belopay';
                  const isSelected = !isDirectDrilldown && activeOption?.id === opt.id;
                  const metaText =
                    opt.id === 'monedas_pago'
                      ? `Orden actual: 1° ${paymentOrder[0]} · 2° ${paymentOrder[1]} · 3° ${paymentOrder[2]}`
                      : opt.meta;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className="hub-option-card"
                      aria-pressed={isDirectDrilldown ? undefined : isSelected}
                      onClick={() => {
                        if (isDirectDrilldown) {
                          if (hub.id === 'giro_global') {
                            const transferFlow =
                              opt.id === 'sepa_eur'
                                ? 'sepa'
                                : opt.id === 'bolivares'
                                  ? 'bolivares'
                                  : opt.id === 'latam_50'
                                    ? 'latam'
                                    : null;
                            if (transferFlow) {
                              onNavigate({
                                view: 'global_transfer',
                                flow: transferFlow,
                                fromCatalog: route.fromCatalog,
                              });
                              return;
                            }
                          }
                          if (hub.id === 'modo_viajero') {
                            if (opt.id === 'esim_global') {
                              onNavigate({
                                view: 'traveler',
                                flow: 'esim',
                                fromCatalog: route.fromCatalog,
                              });
                              return;
                            }
                            if (opt.id === 'belo_travel') {
                              onNavigate({
                                view: 'traveler',
                                flow: 'hotel',
                                fromCatalog: route.fromCatalog,
                              });
                              return;
                            }
                            onSelectHubOption(`${hub.title} → ${opt.title}`);
                            requestClose();
                            return;
                          }
                          if (opt.id === 'payment_link') {
                            onNavigate({
                              view: 'payment_link',
                              fromHub: hub.id,
                              fromCatalog: route.fromCatalog,
                            });
                            return;
                          }
                          if (opt.id === 'merchant_qr' || opt.id === 'receipts_log') {
                            onNavigate({
                              view: 'client_charge',
                              flow: opt.id,
                              fromHub: hub.id,
                              fromCatalog: route.fromCatalog,
                            });
                            return;
                          }
                          const receiveFlow = mapOptionToReceiveFlow(opt.id);
                          if (receiveFlow) {
                            onNavigate({
                              view: 'receive_abroad',
                              flow: receiveFlow,
                              fromHub: hub.id,
                              fromCatalog: route.fromCatalog,
                            });
                            return;
                          }
                          const topUpFlow = mapOptionToTopUpFlow(opt.id);
                          if (topUpFlow) {
                            onNavigate({
                              view: 'top_up',
                              flow: topUpFlow,
                              fromHub: hub.id,
                              fromCatalog: route.fromCatalog,
                            });
                            return;
                          }
                        }
                        setSelectedOptionId(opt.id);
                      }}
                    >
                      <span className="hub-option-icon">
                        <Icon name={opt.icon} size={24} stroke={2} />
                      </span>
                      <span className="hub-option-body">
                        <span className="hub-option-title">{opt.title}</span>
                        <span className="hub-option-subtitle">{opt.subtitle}</span>
                        {metaText && <span className="hub-option-meta">{metaText}</span>}
                      </span>
                      <span className="hub-option-check" aria-hidden="true">
                        {isSelected ? <Icon name="check" size={18} stroke={2} /> : <Icon name="chevron" size={18} stroke={2} />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {hub.id === 'cambiar_orden' && activeOption?.id === 'monedas_pago' && (
                <div className="hub-helper-card row between">
                  <div className="tiny" style={{ color: '#1E1E2D' }}>
                    <strong>Prioridad al pagar:</strong> {paymentOrder.join(' → ')}
                  </div>
                  <button type="button" className="btn-soft" onClick={rotatePaymentOrder}>
                    Cambiar orden
                  </button>
                </div>
              )}

              {hub.suggestsExpediente && (
                <button
                  type="button"
                  className="hub-expediente-cta"
                  onClick={onStartExpediente}
                >
                  <span className="hub-option-icon">
                    <Icon name="folderCheck" size={22} stroke={2} />
                  </span>
                  <span style={{ flex: 1, textAlign: 'left' }}>
                    <strong style={{ display: 'block', fontSize: 13.5, color: '#1E1E2D' }}>
                      ¿Vas a respaldar un cobro freelance?
                    </strong>
                    <span className="tiny muted">
                      Abre Expediente de cobro para pre-validar tus soportes antes de escribir a soporte.
                    </span>
                  </span>
                  <span style={{ color: 'var(--violet)' }}>
                    <Icon name="arrow" size={18} stroke={2} />
                  </span>
                </button>
              )}

              {hub.id !== 'escudo_vivo' &&
                hub.id !== 'retirar_plataformas' &&
                hub.id !== 'recargar_fondos' &&
                hub.id !== 'recargar_home' &&
                hub.id !== 'belopay' &&
                hub.id !== 'modo_viajero' &&
                hub.id !== 'giro_global' &&
                activeOption && (
                <div className="hub-footer-actions">
                  {emergencyPaused && hub.protectsOnCall ? (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => onNavigate({ view: 'hub', hubId: 'escudo_vivo', fromCatalog: route.fromCatalog })}
                    >
                      <Icon name="lock" size={18} stroke={2} /> Envíos en pausa preventiva · Revisar Escudo
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        if (hub.id === 'belopay' && activeOption.id === 'payment_link') {
                          onNavigate({
                            view: 'payment_link',
                            fromHub: hub.id,
                            fromCatalog: route.fromCatalog,
                          });
                          return;
                        }
                        const receiveFlow = mapOptionToReceiveFlow(activeOption.id);
                        if (receiveFlow) {
                          onNavigate({
                            view: 'receive_abroad',
                            flow: receiveFlow,
                            fromHub: hub.id,
                            fromCatalog: route.fromCatalog,
                          });
                          return;
                        }
                        onSelectHubOption(`${hub.title} → ${activeOption.title}`);
                        requestClose();
                      }}
                    >
                      Continuar con {activeOption.title}
                    </button>
                  )}

                  {!route.fromCatalog && (
                    <button
                      type="button"
                      className="link small"
                      style={{ alignSelf: 'center', padding: '4px 8px' }}
                      onClick={() => onNavigate({ view: 'catalog' })}
                    >
                      Ver los 12 atajos organizados →
                    </button>
                  )}
                </div>
              )}

              {hub.id === 'giro_global' && !route.fromCatalog && (
                <div className="row" style={{ justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="link small"
                    style={{ padding: '4px 8px' }}
                    onClick={() => onNavigate({ view: 'catalog' })}
                  >
                    Ver los 12 atajos organizados →
                  </button>
                </div>
              )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
