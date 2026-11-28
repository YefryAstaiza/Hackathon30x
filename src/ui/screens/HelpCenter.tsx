import { Icon } from '../Icon';

interface HelpCenterProps {
  onBack: () => void;
  onStartCase: () => void;
  onPaused: () => void;
  onOutOfScope: (feature: string) => void;
}

const FAQ = [
  '¿Qué es belo?',
  '¿Qué es USDT?',
  'Cómo recibir dinero desde plataformas digitales',
  '¿Cómo calculamos el rendimiento de tu plata?',
];

export function HelpCenter({ onBack, onStartCase, onPaused, onOutOfScope }: HelpCenterProps) {
  return (
    <div className="stack">
      <div className="topbar">
        <button className="icon-btn plain" onClick={onBack} aria-label="Volver"><Icon name="back" /></button>
      </div>
      <h1 className="title">Centro de ayuda</h1>

      <section className="hero stack">
        <h2 style={{ margin: 0, fontSize: 19 }}>¿Algo no cuadra con un cobro?</h2>
        <p className="subtitle" style={{ margin: 0 }}>
          Antes de escribir a soporte, arma tu caso: qué esperabas, qué llegó y qué documento lo muestra.
          Llegas con todo ordenado.
        </p>
        <button className="btn" onClick={onStartCase}>Armar mi caso</button>
      </section>

      <button className="card row list-btn" onClick={onPaused}>
        <div className="doc-kind"><Icon name="shield" /></div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>Si tu cuenta se pausa</div>
          <div className="muted small">Qué hacer y dónde escribir</div>
        </div>
        <Icon name="chevron" />
      </button>

      <p className="section-label">Preguntas frecuentes</p>
      <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {FAQ.map((q) => (
          <button key={q} className="list-item list-btn" onClick={() => onOutOfScope(q)}>
            <span style={{ flex: 1 }}>{q}</span>
            <span style={{ color: 'var(--violet)' }}><Icon name="chevron" /></span>
          </button>
        ))}
      </section>

      <button className="btn btn-ghost" onClick={() => onOutOfScope('Chat con soporte')}>
        <Icon name="chat" size={18} /> Contacta a soporte
      </button>
    </div>
  );
}
