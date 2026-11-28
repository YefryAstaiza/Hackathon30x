import { useState } from 'react';
import { Icon, type IconName } from '../Icon';

interface HomeProps {
  onStartCase: () => void;
  onHelp: () => void;
  onOutOfScope: (feature: string) => void;
}

const SHORTCUTS: Array<{ label: string; icon: IconName; isNew?: boolean }> = [
  { label: 'Giro global', icon: 'globe' },
  { label: 'Enviar USDT', icon: 'send' },
  { label: 'Pagar en LATAM', icon: 'qr' },
  { label: 'Expediente de cobro', icon: 'folder', isNew: true },
  { label: 'Alcancía', icon: 'piggy' },
  { label: 'Escanear', icon: 'scan' },
];

export function Home({ onStartCase, onHelp, onOutOfScope }: HomeProps) {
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

      <button className="card row list-btn" onClick={() => onOutOfScope('Fondos desde EE. UU.')}>
        <div className="doc-kind"><Icon name="link" /></div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>Fondos desde EE. UU.</div>
          <div className="muted small">Comparte un link y recibe fondos al instante.</div>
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
            onClick={() => (s.isNew ? onStartCase() : onOutOfScope(s.label))}
          >
            {s.isNew && <span className="badge-new">Nuevo</span>}
            <span className="shortcut-icon"><Icon name={s.icon} size={28} /></span>
            {s.label}
          </button>
        ))}
      </div>

      <p className="slogan">Hacelo fácil, hacelo con <strong>belo</strong></p>
    </div>
  );
}
