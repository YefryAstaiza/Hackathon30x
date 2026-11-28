import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';

interface AgentChatProps {
  onBack: () => void;
}

export function AgentChat({ onBack }: AgentChatProps) {
  const [started, setStarted] = useState(false);
  const [message, setMessage] = useState('');
  const [sentMessages, setSentMessages] = useState<string[]>([]);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (started && threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [started, sentMessages]);

  function sendMessage() {
    const trimmed = message.trim();
    if (!trimmed) return;
    setSentMessages((current) => [...current, trimmed]);
    setMessage('');
  }

  return (
    <div className="agent-chat">
      <header className="agent-chat-header">
        <button className="agent-chat-back" onClick={onBack} aria-label="Volver">
          <Icon name="back" size={25} />
        </button>
        <span className="agent-chat-robot"><img className="belito-image" src="/belito.png" alt="" /></span>
        <div className="agent-chat-name">
          <strong>belito</strong>
          <span>El equipo también puede ayudar</span>
        </div>
      </header>

      <div className="agent-chat-thread" ref={threadRef}>
        {!started && <div className="agent-chat-day">Contanos cómo te podemos ayudar 👀</div>}
        <article className="agent-chat-message">
          <div className="agent-chat-author">
            <span className="agent-chat-robot small"><img className="belito-image" src="/belito.png" alt="" /></span>
            <strong>belito • AI Agent</strong>
          </div>
          <p className="agent-chat-greeting">
            ¡Hola! <span aria-hidden="true">👋</span> Soy belito, el <strong>único soporte oficial</strong> de belo 🚀
          </p>
          <p>
            Estoy acá para responder tus dudas y ayudarte con lo que necesites, ¿listo para empezar?
          </p>
        </article>
        {started && (
          <>
            <div className="agent-chat-user-message">
              <span aria-hidden="true">👉</span> Comencemos
            </div>
            <article className="agent-chat-message agent-chat-followup">
              <div className="agent-chat-author">
                <span className="agent-chat-robot small"><img className="belito-image" src="/belito.png" alt="" /></span>
                <strong>belito • AI Agent</strong>
              </div>
              <p>
                <strong>¡Ojo con las imitaciones! 👀</strong><br />
                No estoy en <strong>WhatsApp</strong> ni <strong>Telegram</strong>. Tampoco te vamos a escribir por Instagram fuera de nuestra cuenta oficial.
                <br />Toda <strong>comunicación oficial</strong> es enviada a través de correos con el dominio <strong>@belo.app</strong>.
                <br />Toda la info y nuestras redes están siempre en <strong><u>belo.app</u></strong> 🚀
              </p>
            </article>
            <article className="agent-chat-message agent-chat-followup agent-chat-instructions">
              <p>¡Qué bueno verte por acá! ¿Cómo puedo ayudarte? 💜</p>
              <p>
                👉 <strong>Indicá el motivo de tu contacto en un solo mensaje, como en los ejemplos de abajo:</strong>
              </p>
              <ul>
                <li>¿Cómo hago para enviar <strong>pesos</strong> o la moneda local en el exterior?</li>
                <li>No recibí mi depósito en <strong>dólares</strong> realizado por un tercero.</li>
                <li>Hice un cobro con <strong>Pix</strong> y aparece en proceso.</li>
              </ul>
              <p><strong>💡 No envíes imágenes.</strong></p>
            </article>
            {sentMessages.map((sentMessage, index) => (
              <div className="agent-chat-user-message" key={`${index}-${sentMessage}`}>{sentMessage}</div>
            ))}
          </>
        )}
      </div>

      {!started ? (
        <div className="agent-chat-footer">
          <button className="agent-chat-start" onClick={() => setStarted(true)}>
            <span aria-hidden="true">👉</span> Comencemos
          </button>
        </div>
      ) : (
        <form className="agent-chat-composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
          <input
            aria-label="Escribe un mensaje"
            placeholder="Escribe un mensaje..."
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <button className="agent-chat-tool agent-chat-mic" type="button" aria-label="Grabar audio">
            <Icon name="mic" size={21} />
          </button>
          <button className="agent-chat-tool agent-chat-send" type="submit" aria-label="Enviar mensaje">
            <Icon name="send" size={21} />
          </button>
        </form>
      )}

      <nav className="support-system-nav" aria-label="Navegación del sistema">
        <span aria-hidden="true">◁</span>
        <span aria-hidden="true">○</span>
        <span aria-hidden="true">☰</span>
      </nav>
    </div>
  );
}
