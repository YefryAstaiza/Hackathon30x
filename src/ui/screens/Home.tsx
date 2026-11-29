import { useState } from 'react';
import { Icon } from '../Icon';
import {
  BASE_BALANCE_USDT_CENTS,
  type DisplayCurrencyId,
  formatDisplayAmount,
  getDisplayCurrency,
  HOME_SHORTCUTS,
  type HubId,
  type ShortcutAction,
} from '../shortcuts/shortcutsData';

interface HomeProps {
  displayCurrency: DisplayCurrencyId;
  emergencyPaused: boolean;
  onOpenCurrencySelector: () => void;
  onStartCase: () => void;
  onPlan: () => void;
  onOpenCatalog: () => void;
  onOpenHub: (hubId: HubId) => void;
  onHelp: () => void;
  onOutOfScope: (feature: string) => void;
}

export function Home({
  displayCurrency,
  emergencyPaused,
  onOpenCurrencySelector,
  onStartCase,
  onPlan,
  onOpenCatalog,
  onOpenHub,
  onHelp,
  onOutOfScope,
}: HomeProps) {
  const [hidden, setHidden] = useState(false);

  const currency = getDisplayCurrency(displayCurrency);
  const formattedBalance = formatDisplayAmount(BASE_BALANCE_USDT_CENTS, currency.ratePerUsdt);
  const isCompactAmount = !hidden && formattedBalance.length >= 11;

  function handleShortcut(action: ShortcutAction) {
    if (action.type === 'expediente') onStartCase();
    else onOpenHub(action.hubId);
  }

  return (
    <div className="stack">
      <header className="row between">
        <div className="row">
          <div className="avatar" aria-hidden="true">CR</div>
          <span className="handle">$camila.disena</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="icon-btn" onClick={onHelp} aria-label="Centro de ayuda">
            <Icon name="help" />
          </button>
          <button type="button" className="icon-btn" onClick={() => onOutOfScope('Notificaciones')} aria-label="Notificaciones">
            <Icon name="bell" />
          </button>
        </div>
      </header>

      {emergencyPaused && (
        <button
          type="button"
          className="home-shield-banner"
          onClick={() => onOpenHub('escudo_vivo')}
        >
          <span className="doc-kind" style={{ width: 36, height: 36 }}>
            <Icon name="lock" size={18} stroke={2} />
          </span>
          <span style={{ flex: 1, textAlign: 'left' }}>
            <strong style={{ display: 'block', fontSize: 13 }}>Pausa preventiva activa</strong>
            <span className="tiny muted">Tus envíos salientes están protegidos. Toca para gestionar.</span>
          </span>
          <Icon name="chevron" size={18} />
        </button>
      )}

      <section className="card stack" aria-label="Fondos disponibles">
        <div className="row between">
          <span className="muted">Fondos disponibles</span>
          <button
            type="button"
            className="pill pill-currency"
            onClick={onOpenCurrencySelector}
            aria-label={`Moneda de visualización: ${currency.code}. Cambiar moneda`}
          >
            <span>{currency.code}</span>
            <Icon name="chevronDown" size={14} stroke={2.2} />
          </button>
        </div>
        <div className="stack" style={{ gap: 4 }}>
          <div className="row between">
            <span className={`amount ${isCompactAmount ? 'amount-compact' : ''}`}>
              {hidden ? '••••••' : formattedBalance}
            </span>
            <button
              type="button"
              className="icon-btn plain"
              onClick={() => setHidden((h) => !h)}
              aria-label={hidden ? 'Mostrar saldo' : 'Ocultar saldo'}
            >
              <Icon name={hidden ? 'eyeOff' : 'eye'} />
            </button>
          </div>
          {!hidden && displayCurrency !== 'usdt' && (
            <span className="tiny muted">
              Equivalente aprox. de 1.728,00 USD₮ · Sin convertir tus fondos
            </span>
          )}
        </div>
        <div>
          <button
            type="button"
            className="pill pill-mint pill-btn"
            onClick={() => onOpenHub('mis_alcancias')}
          >
            <Icon name="trend" size={16} /> Activa tus rendimientos
          </button>
        </div>
      </section>

      <button type="button" className="card row list-btn" onClick={() => onOpenHub('retirar_plataformas')}>
        <div className="doc-kind"><Icon name="link" /></div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>Fondos desde EE. UU.</div>
          <div className="muted small">Comparte un link y recibe fondos al instante.</div>
        </div>
        <Icon name="chevron" />
      </button>

      <button type="button" className="card row list-btn" onClick={onPlan}>
        <div className="doc-kind"><Icon name="trend" /></div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>Planea tu cobro</div>
          <div className="muted small">Compara cuánto cuesta cada forma de pago y qué te llega.</div>
        </div>
        <Icon name="chevron" />
      </button>

      <div className="row between" style={{ marginTop: 4 }}>
        <h2 style={{ margin: 0, fontSize: 17, color: '#1E1E2D' }}>Atajos</h2>
        <button type="button" className="link small" onClick={onOpenCatalog}>
          Ver más
        </button>
      </div>

      <div className="shortcut-grid">
        {HOME_SHORTCUTS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="shortcut"
            onClick={() => handleShortcut(s.action)}
          >
            <span className="shortcut-card">
              {s.isNew && <span className="badge-new">Nuevo</span>}
              <Icon name={s.icon} size={28} stroke={2} />
            </span>
            <span className="shortcut-label">{s.label}</span>
          </button>
        ))}
      </div>

      <p className="slogan">Hacelo fácil, hacelo con <strong>belo</strong></p>
    </div>
  );
}
