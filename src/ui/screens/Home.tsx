import { useState } from 'react';
import { Icon, type IconName } from '../Icon';

interface HomeProps {
  onStartCase: () => void;
  onPlan: () => void;
  onHelp: () => void;
  onOutOfScope: (feature: string) => void;
}

type ShortcutAction = 'plan' | 'case' | null;

const SHORTCUTS: Array<{ label: string; icon: IconName; action: ShortcutAction }> = [
  { label: 'Giro global', icon: 'globe', action: null },
  { label: 'Pagar en LATAM', icon: 'qr', action: null },
  { label: 'Planea tu cobro', icon: 'trend', action: 'plan' },
  { label: 'Expediente de cobro', icon: 'folder', action: 'case' },
];

export function Home({ onStartCase, onPlan, onHelp, onOutOfScope }: HomeProps) {
  const [hidden, setHidden] = useState(false);

  return (
    <div className="stack">
      <header className="row between">
        <div className="row">
          <div className="avatar" aria-hidden="true">CR</div>
          <span className="handle">$camila.disena</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="icon-btn" onClick={onHelp} aria-label="Centro de ayuda">
            <Icon name="help" />
          </button>
          <button className="icon-btn" onClick={() => onOutOfScope('Notificaciones')} aria-label="Notificaciones">
            <Icon name="bell" />
          </button>
        </div>
      </header>

      <section className="card stack" aria-label="Fondos disponibles">
        <div className="row between">
          <span className="muted">Fondos disponibles</span>
          <span className="pill pill-gray">USD₮</span>
        </div>
        <div className="row between">
          <span className="amount">{hidden ? '••••••' : '1.728,00'}</span>
          <button className="icon-btn plain" onClick={() => setHidden((h) => !h)} aria-label={hidden ? 'Mostrar saldo' : 'Ocultar saldo'}>
            <Icon name={hidden ? 'eyeOff' : 'eye'} />
          </button>
        </div>
        <div>
          <span className="pill pill-mint"><Icon name="trend" size={16} /> Activa tus rendimientos</span>
        </div>
      </section>

      <section className="card stack" aria-labelledby="cobros-title">
        <div className="row between">
          <h2 id="cobros-title" style={{ margin: 0, fontSize: 17 }}>Tus cobros del exterior</h2>
          <span className="pill pill-violet tiny">Nuevo</span>
        </div>
        <div className="list-item">
          <div className="doc-kind"><Icon name="globe" /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600 }}>Northwind Studio</div>
            <div className="muted small">vía Payoneer · 5 mar 2026</div>
          </div>
          <div style={{ fontWeight: 700, color: 'var(--mint-ink)' }}>+1.728,00</div>
        </div>
        <div className="notice notice-gray">
          <Icon name="folder" size={18} />
          <span>Ordena ahora qué documento respalda este cobro. Si algún día te lo piden, ya lo tienes listo.</span>
        </div>
        <button className="btn btn-primary" onClick={onStartCase}>
          Armar expediente <Icon name="chevron" size={18} />
        </button>
      </section>

      <button className="card row list-btn" onClick={onPlan}>
        <div className="doc-kind"><Icon name="trend" /></div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>¿Vas a cobrar del exterior?</div>
          <div className="muted small">Compara cuánto te cuesta cada forma de pago y evita pagos devueltos.</div>
        </div>
        <Icon name="chevron" />
      </button>

      <div className="row between" style={{ marginTop: 4 }}>
        <h2 style={{ margin: 0, fontSize: 17 }}>Atajos</h2>
        <button className="link small" onClick={() => onOutOfScope('Más atajos')}>Ver más</button>
      </div>
      <div className="shortcut-grid">
        {SHORTCUTS.map((s) => (
          <button
            key={s.label}
            className="shortcut"
            onClick={() => (s.action === 'plan' ? onPlan() : s.action === 'case' ? onStartCase() : onOutOfScope(s.label))}
          >
            {s.action && <span className="badge-new">Nuevo</span>}
            <span className="shortcut-icon"><Icon name={s.icon} /></span>
            {s.label}
          </button>
        ))}
      </div>

      <p className="slogan">Hacelo fácil, hacelo con <strong>belo</strong></p>
    </div>
  );
}
