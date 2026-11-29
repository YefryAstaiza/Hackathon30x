import { useEffect, useId, useRef, useState } from 'react';
import type { PaymentLinkPayload } from '../../domain/paymentLink';
import { Icon } from '../Icon';
import { GiftCardsFlow } from '../giftCards/GiftCardsFlow';
import { ExchangeSheet } from '../exchange/ExchangeSheet';
import { usePaymentOrder } from '../exchange/orderStore';
import { currencyOf } from '../exchange/currencies';
import { PaymentLinkForm } from '../paymentLink/PaymentLinkForm';
import { AutoBuySheet } from '../savings/AutoBuySheet';
import { ShieldSheet } from '../shield/ShieldSheet';
import { ShieldStatusCard } from '../shield/ShieldStatusCard';
import type { ShieldSection } from '../shield/types';
import { SavingsSheet } from '../savings/SavingsSheet';
import {
  BASE_BALANCE_USDT_CENTS,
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
  | { view: 'gift_cards'; optionId: string; fromHub: HubId; fromCatalog: boolean }
  | { view: 'savings' | 'auto_buy'; fromHub: HubId; fromCatalog: boolean }
  | { view: 'exchange' | 'payment_order'; fromHub: HubId; fromCatalog: boolean }
  | { view: 'shield'; section: ShieldSection; fromHub: HubId; fromCatalog: boolean }
  | { view: 'hub'; hubId: HubId; fromCatalog: boolean };

interface ShortcutsSheetProps {
  route: SheetRoute;
  displayCurrency: DisplayCurrencyId;
  callActive: boolean;
  emergencyPaused: boolean;
  onSelectCurrency: (currency: DisplayCurrencyId) => void;
  onToggleCall: () => void;
  onToggleEmergencyPause: () => void;
  onNavigate: (route: SheetRoute) => void;
  onClose: () => void;
  onStartExpediente: () => void;
  onStartAfterCollection: () => void;
  onOpenClientCheckout: (payload: PaymentLinkPayload) => void;
  onSelectHubOption: (message: string) => void;
}


export function ShortcutsSheet({
  route,
  displayCurrency,
  callActive,
  emergencyPaused,
  onSelectCurrency,
  onToggleCall,
  onToggleEmergencyPause,
  onNavigate,
  onClose,
  onStartExpediente,
  onStartAfterCollection,
  onOpenClientCheckout,
  onSelectHubOption,
}: ShortcutsSheetProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  const paymentOrder = usePaymentOrder();

  // Focus management: focus close button on initial open and restore focus to invoker on unmount.
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  // Scroll back to the top when switching hub
  useEffect(() => {
    if (route.view === 'hub') {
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
      if ((route.view === 'savings' || route.view === 'auto_buy' || route.view === 'exchange' || route.view === 'payment_order' || route.view === 'shield') && route.fromHub) {
        onNavigate({ view: 'hub', hubId: route.fromHub, fromCatalog: route.fromCatalog });
      } else if (route.view === 'gift_cards') {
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
    if (action.type === 'after_collection') {
      onStartAfterCollection();
      return;
    }
    onNavigate({ view: 'hub', hubId: action.hubId, fromCatalog: true });
  }

  const hub = route.view === 'hub' ? HUB_DEFINITIONS[route.hubId] : null;

  function openShield(section: ShieldSection) {
    if (route.view !== 'hub') return;
    onNavigate({ view: 'shield', section, fromHub: 'escudo_vivo', fromCatalog: route.fromCatalog });
  }

  /** Tapping an option enters its flow directly (there is no separate "Continuar" button). */
  function openOption(optionId: string) {
    if (!hub) return;
    const option = hub.options.find((o) => o.id === optionId);
    if (!option) return;
    if (hub.id === 'escudo_vivo') {
      const fromCatalog = route.view === 'hub' ? route.fromCatalog : false;
      onNavigate({ view: 'shield', section: option.id === 'detector_llamadas' ? 'detector' : 'pause', fromHub: hub.id, fromCatalog });
      return;
    }
    if (emergencyPaused && hub.protectsOnCall) {
      onNavigate({ view: 'hub', hubId: 'escudo_vivo', fromCatalog: route.view === 'hub' ? route.fromCatalog : false });
      return;
    }
    const fromCatalog = route.view === 'hub' ? route.fromCatalog : false;
    if (hub.id === 'belopay' && option.id === 'payment_link') {
      onNavigate({ view: 'payment_link', fromHub: hub.id, fromCatalog });
      return;
    }
    if (hub.id === 'mis_alcancias') {
      onNavigate({ view: option.id === 'compra_automatica' ? 'auto_buy' : 'savings', fromHub: hub.id, fromCatalog });
      return;
    }
    if (hub.id === 'gift_cards') {
      onNavigate({ view: 'gift_cards', optionId: option.id, fromHub: hub.id, fromCatalog });
      return;
    }
    if (hub.id === 'cambiar_orden') {
      onNavigate({ view: option.id === 'intercambiar' ? 'exchange' : 'payment_order', fromHub: hub.id, fromCatalog });
      return;
    }
    onSelectHubOption(`${hub.title} → ${option.title}`);
    requestClose();
  }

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
                  Solo cambia en qué moneda lees tu saldo total (<strong>1.728,00 USD₮</strong>). Tus fondos reales no se convierten ni tienen costo.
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
                    const preview = formatDisplayAmount(BASE_BALANCE_USDT_CENTS, c.ratePerUsdt);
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

        {(route.view === 'savings' || route.view === 'auto_buy') &&
          (() => {
            const Sheet = route.view === 'savings' ? SavingsSheet : AutoBuySheet;
            return (
              <Sheet
                titleId={titleId}
                closeBtnRef={closeBtnRef}
                onBackToHub={() => onNavigate({ view: 'hub', hubId: route.fromHub, fromCatalog: route.fromCatalog })}
                onClose={requestClose}
              />
            );
          })()}

        {(route.view === 'exchange' || route.view === 'payment_order') && (
          <ExchangeSheet
            kind={route.view}
            titleId={titleId}
            closeBtnRef={closeBtnRef}
            onBackToHub={() => onNavigate({ view: 'hub', hubId: route.fromHub, fromCatalog: route.fromCatalog })}
            onClose={requestClose}
          />
        )}

        {route.view === 'shield' && (
          <ShieldSheet
            section={route.section}
            titleId={titleId}
            closeBtnRef={closeBtnRef}
            callActive={callActive}
            emergencyPaused={emergencyPaused}
            onToggleCall={onToggleCall}
            onTogglePause={onToggleEmergencyPause}
            onSection={(section) => onNavigate({ ...route, section })}
            onBackToHub={() => onNavigate({ view: 'hub', hubId: route.fromHub, fromCatalog: route.fromCatalog })}
            onClose={requestClose}
          />
        )}

        {route.view === 'gift_cards' && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                <button
                  type="button"
                  className="sheet-icon-btn"
                  onClick={() => onNavigate({ view: 'hub', hubId: route.fromHub, fromCatalog: route.fromCatalog })}
                  aria-label="Volver a Gift Cards"
                >
                  <Icon name="back" size={20} />
                </button>
                <span className="hub-header-icon">
                  <Icon name="gift" size={24} stroke={2} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <h1 id={titleId} className="sheet-title">
                    {HUB_DEFINITIONS.gift_cards.options.find((o) => o.id === route.optionId)?.title ?? 'Gift Cards'}
                  </h1>
                  <span className="hub-consolidated-tag">Simulación · datos de ejemplo</span>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="sheet-icon-btn"
                onClick={requestClose}
                aria-label="Cerrar gift cards"
              >
                <Icon name="close" size={20} />
              </button>
            </header>
            <div className="sheet-scroll">
              <GiftCardsFlow optionId={route.optionId} />
            </div>
          </>
        )}

        {route.view === 'hub' && hub && (
          <>
            <header className="sheet-header">
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                {route.fromCatalog && (
                  <button
                    type="button"
                    className="sheet-icon-btn"
                    onClick={() => onNavigate({ view: 'catalog' })}
                    aria-label="Volver a todos los atajos"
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
                <ShieldStatusCard
                  callActive={callActive}
                  emergencyPaused={emergencyPaused}
                  onOpenStatus={() => openShield('status')}
                  onOpenPause={() => openShield('pause')}
                />
              )}

              <div className="stack" style={{ gap: 8 }} role="group" aria-label={`Opciones agrupadas en ${hub.title}`}>
                {hub.options.map((opt) => {
                  const metaText =
                    opt.id === 'monedas_pago'
                      ? `Orden actual: ${paymentOrder.map((id, i) => `${i + 1}° ${currencyOf(id).code}`).join(' · ')}`
                      : opt.meta;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className="hub-option-card"
                      onClick={() => openOption(opt.id)}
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
                        <Icon name="chevron" size={18} stroke={2} />
                      </span>
                    </button>
                  );
                })}
              </div>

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

              {hub.id !== 'escudo_vivo' && (
                <div className="hub-footer-actions">
                  {emergencyPaused && hub.protectsOnCall && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => onNavigate({ view: 'hub', hubId: 'escudo_vivo', fromCatalog: route.fromCatalog })}
                    >
                      <Icon name="lock" size={18} stroke={2} /> Envíos en pausa preventiva · Revisar Escudo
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
            </div>
          </>
        )}
      </div>
    </div>
  );
}
