import { Icon } from '../Icon';

interface HelpCenterProps {
  onBack: () => void;
  onStartCase: () => void;
  onPaused: () => void;
  onOutOfScope: (feature: string) => void;
}

export function HelpCenter({ onBack, onStartCase, onPaused, onOutOfScope }: HelpCenterProps) {
  return (
    <div className="support-screen">
      <header className="support-header">
        <div className="support-topline">
          <button className="support-back" onClick={onBack} aria-label="Volver">
            <Icon name="back" size={24} />
          </button>
          <span className="support-brand">belo<span>®</span></span>
          <div className="support-contacts" aria-label="Opciones de perfil">
            <button className="support-avatar support-avatar-robot" aria-label="Asistente"><img className="belito-image" src="/belito.png" alt="" /></button>
            <button className="support-avatar support-avatar-a" aria-label="Perfil Ana">A</button>
            <button className="support-avatar support-avatar-v" aria-label="Perfil Valeria">V</button>
            <button className="support-avatar support-avatar-close" aria-label="Cerrar" onClick={onBack}><span>×</span></button>
          </div>
        </div>
      </header>

      <main className="support-content">
        <h1>Hola Ana <span aria-hidden="true">👋</span></h1>
        <h2>¿Cómo podemos<br />ayudarte?</h2>

        <section className="support-menu" aria-label="Opciones de ayuda">
          <button onClick={() => onOutOfScope('Mensajes')}>
            <span>Mensajes</span>
            <span className="support-badge" aria-label="1 mensaje nuevo">1</span>
          </button>
          <button onClick={onPaused}>
            <span>Ayuda</span>
            <span className="support-help">?</span>
          </button>
        </section>

        <button className="support-recent" onClick={() => onStartCase()}>
          <strong>Mensaje reciente</strong>
          <div className="support-recent-body">
            <span className="support-avatar support-avatar-robot"><img className="belito-image" src="/belito.png" alt="" /></span>
            <div className="support-recent-copy">
              <b>Dificultades demostrar...</b>
              <span>Hace 17h</span>
              <small>Bela: Podés retomar esta conversa...</small>
            </div>
            <span className="support-unread" aria-label="Mensaje no leído" />
          </div>
        </button>

        <button className="support-send" onClick={() => onOutOfScope('Enviar un mensaje')}>
          <span>Envíanos un mensaje</span>
          <span className="support-send-arrow" aria-hidden="true">➤</span>
        </button>

        <section className="support-faq" aria-label="Preguntas frecuentes">
          {[
            ['¿Cómo funciona la tarjeta global Lux?', 'Información importante para que puedas gestionar tus pagos.'],
            ['Cómo pagar en Brasil con Pix', 'Pagá en tu próximo viaje a Brasil de forma simple y económica...'],
          ].map(([title, description]) => (
            <button
              key={title}
              onClick={() => onOutOfScope(title)}
            >
              <strong>{title}</strong>
              <p>{description}</p>
            </button>
          ))}
        </section>
      </main>

      <nav className="support-system-nav" aria-label="Navegación del sistema">
        <span aria-hidden="true">◁</span>
        <span aria-hidden="true">○</span>
        <span aria-hidden="true">☰</span>
      </nav>
    </div>
  );
}
