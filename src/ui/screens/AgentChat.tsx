import { useEffect, useId, useRef, useState } from 'react';
import { BELITO_QUICK_QUESTIONS, getBelitoReply } from '../../domain/belitoAssistant';
import { Icon } from '../Icon';

interface AgentChatProps {
  onBack: () => void;
}

type ChatMessage =
  | { id: string; sender: 'user'; text: string }
  | { id: string; sender: 'belito'; text: string; escalated: boolean; ticketCode?: string };

export function AgentChat({ onBack }: AgentChatProps) {
  const inputId = useId();
  const [started, setStarted] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const threadRef = useRef<HTMLDivElement>(null);
  const replyTimerRef = useRef<number | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (started && threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [started, messages, typing]);

  function dispatchQuestion(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    seqRef.current += 1;
    const currentSeq = seqRef.current;
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}-${currentSeq}`,
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setMessage('');
    setTyping(true);

    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
    }

    replyTimerRef.current = window.setTimeout(() => {
      const reply = getBelitoReply(trimmed, currentSeq);
      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}-${currentSeq}`,
        sender: 'belito',
        text: reply.text,
        escalated: reply.escalated,
        ticketCode: reply.ticketCode,
      };
      setMessages((prev) => [...prev, botMsg]);
      setTyping(false);
      setLiveAnnouncement(`belito respondió: ${reply.text}`);
      replyTimerRef.current = null;
    }, 420);
  }

  return (
    <div className="agent-chat">
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <header className="agent-chat-header">
        <button type="button" className="agent-chat-back" onClick={onBack} aria-label="Volver a Inicio">
          <Icon name="back" size={20} />
        </button>
        <span className="agent-chat-robot">
          <img className="belito-image" src="/belito.png" alt="" />
          <span className="agent-chat-online-dot" aria-hidden="true" />
        </span>
        <div className="agent-chat-name">
          <h1 className="agent-chat-title">belito</h1>
          <span>Soporte oficial de belo · El equipo también ayuda</span>
        </div>
      </header>

      <div className="agent-chat-thread" ref={threadRef}>
        {!started && <div className="agent-chat-day">Contanos cómo te podemos ayudar</div>}
        <article className="agent-chat-message">
          <div className="agent-chat-author">
            <span className="agent-chat-robot small"><img className="belito-image" src="/belito.png" alt="" /></span>
            <strong>belito • AI Agent</strong>
          </div>
          <p className="agent-chat-greeting">
            ¡Hola! <span aria-hidden="true">👋</span> Soy belito, el <strong>único soporte oficial</strong> de belo.
          </p>
          <p>
            Estoy acá para responder tus dudas sobre cobros, envíos, comisiones o respaldos. ¿Empezamos?
          </p>
        </article>

        {started && (
          <>
            <div className="agent-chat-user-message">
              Comencemos
            </div>

            <article className="agent-chat-message agent-chat-followup">
              <div className="agent-chat-author">
                <span className="agent-chat-robot small"><img className="belito-image" src="/belito.png" alt="" /></span>
                <strong>belito • AI Agent</strong>
              </div>
              <p>
                <strong>¡Ojo con las imitaciones!</strong> No estoy en <strong>WhatsApp</strong> ni <strong>Telegram</strong>, ni te llamaremos por teléfono. Toda comunicación oficial sale desde <strong>@belo.app</strong>.
              </p>
            </article>

            <article className="agent-chat-message agent-chat-followup agent-chat-instructions">
              <p><strong>Toca una consulta rápida o escribe tu pregunta abajo:</strong></p>
              <div className="belito-quick-list" role="group" aria-label="Consultas frecuentes sugeridas">
                {BELITO_QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="belito-quick-chip"
                    onClick={() => dispatchQuestion(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <p className="agent-chat-hint">Si consultas algo fuera de mi alcance, derivaré tu caso a soporte humano.</p>
            </article>

            {messages.map((item) =>
              item.sender === 'user' ? (
                <div className="agent-chat-user-message" key={item.id}>
                  {item.text}
                </div>
              ) : (
                <article className="agent-chat-message belito-reply-card" key={item.id}>
                  <div className="agent-chat-author">
                    <span className="agent-chat-robot small">
                      <img className="belito-image" src="/belito.png" alt="" />
                    </span>
                    <strong>belito • AI Agent</strong>
                  </div>
                  {item.escalated && (
                    <div className="belito-escalated-badge">
                      <Icon name="shieldCheck" size={13} stroke={2.2} />
                      <span>Caso {item.ticketCode} · Escalado a soporte</span>
                    </div>
                  )}
                  <p>{item.text}</p>
                </article>
              ),
            )}

            {typing && (
              <div className="belito-typing-bubble" aria-hidden="true">
                <span className="belito-dot" />
                <span className="belito-dot" />
                <span className="belito-dot" />
              </div>
            )}
          </>
        )}
      </div>

      <div className="agent-chat-bottom-bar">
        {!started ? (
          <button type="button" className="btn btn-primary agent-chat-start-btn" onClick={() => setStarted(true)}>
            Comencemos
          </button>
        ) : (
          <form
            className="agent-chat-composer"
            onSubmit={(event) => {
              event.preventDefault();
              dispatchQuestion(message);
            }}
          >
            <label htmlFor={inputId} className="visually-hidden">
              Escribe un mensaje para belito
            </label>
            <input
              id={inputId}
              placeholder="Escribe tu pregunta..."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            <button className="agent-chat-tool agent-chat-mic" type="button" aria-label="Grabar audio">
              <Icon name="mic" size={18} />
            </button>
            <button
              className="agent-chat-send-pill"
              type="submit"
              aria-label="Enviar mensaje"
            >
              <Icon name="send" size={16} stroke={2.2} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
