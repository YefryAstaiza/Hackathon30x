import { Icon } from '../Icon';

interface HelpCenterProps {
  onBack: () => void;
  onOutOfScope: (feature: string) => void;
  onViewTutorial: () => void;
}

const FAQ = [
  '¿Qué es belo?',
  '¿Qué es USDT?',
  'Monedas de referencia',
  'Cómo recibir dinero desde plataformas digitales',
  '¿Cómo calculamos el rendimiento de tu plata?',
];

export function HelpCenter({ onBack, onOutOfScope, onViewTutorial }: HelpCenterProps) {
  return (
    <div className="help-center-screen">
      <header className="help-center-header">
        <button className="help-center-back" onClick={onBack} aria-label="Volver a Inicio">
          <Icon name="back" size={20} />
        </button>
        <h1>Centro de ayuda</h1>
      </header>

      <section className="help-safety-card">
        <div className="help-safety-copy">
          <strong>Evita estafas 🕵️</strong>
          <p>Recuerda que nunca te vamos a contactar por redes sociales ni te vamos a llamar para resolver problemas.</p>
        </div>
        <button className="help-official-link" onClick={() => onOutOfScope('Canales oficiales')}>
          <span>Conoce nuestros canales oficiales</span>
          <Icon name="chevron" size={17} />
        </button>
      </section>

      <button type="button" className="help-tutorial-button" onClick={onViewTutorial}>
        Ver tutorial
      </button>

      <section className="help-faq-section" aria-labelledby="help-faq-title">
        <h2 id="help-faq-title">Preguntas frecuentes</h2>
        <div className="help-faq-list">
          {FAQ.map((question) => (
            <button key={question} onClick={() => onOutOfScope(question)}>
              <span>{question}</span>
              <Icon name="chevron" size={17} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
