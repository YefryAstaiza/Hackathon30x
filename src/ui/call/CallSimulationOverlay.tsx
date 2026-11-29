import { useEffect, useState } from 'react';
import './callSimulation.css';

export type CallSimulationPhase = 'incoming' | 'active';

export function CallSimulationOverlay({
  phase,
  signalNotice,
  onAnswer,
  onDecline,
  onHangUp,
}: {
  phase: CallSimulationPhase;
  signalNotice: string | null;
  onAnswer: () => void;
  onDecline: () => void;
  onHangUp: () => void;
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (phase !== 'active') return undefined;
    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [phase]);

  const duration = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
  const incoming = phase === 'incoming';

  return (
    <div className={`call-simulation-overlay ${incoming ? 'is-incoming' : 'is-active'}`} role="dialog" aria-modal="true" aria-label={incoming ? 'Llamada entrante simulada' : 'Llamada simulada activa'}>
      <div className="call-simulation-heading">
        <span>{incoming ? 'Llamada entrante' : 'Llamada activa'}</span>
        <span className="call-simulation-subheading">{incoming ? 'te está llamando' : duration}</span>
      </div>

      <div className={`call-simulation-avatar ${incoming ? 'is-ringing' : ''}`} aria-hidden="true">
        <svg viewBox="0 0 80 80" focusable="false">
          <circle cx="40" cy="27" r="13" />
          <path d="M15 68c1.8-15.5 11-24 25-24s23.2 8.5 25 24" />
        </svg>
      </div>

      <div className="call-simulation-caller">
        <strong>Número desconocido</strong>
        <span>Simulación de llamada</span>
      </div>

      {!incoming && (
        <div className="alert-box call-simulation-warning" role="alert">
          <strong>📞 Estás en una llamada.</strong>
          <p>
            belo jamás te llamará ni te escribirá por WhatsApp. Si alguien al teléfono te pide mover, devolver o reenviar dinero, corta y escribe a soporte desde la app.
          </p>
          <p className="tiny">Aviso simulado para la demo; la app no detecta llamadas reales.</p>
        </div>
      )}

      <div className="call-simulation-footer">
        {incoming && (
          signalNotice ? (
            <p className="call-simulation-notice" role="status">{signalNotice}</p>
          ) : (
            <p className="call-simulation-notice">El sonido y la vibración dependen de tu navegador y dispositivo.</p>
          )
        )}
        {incoming ? (
          <div className="call-simulation-actions">
            <button className="call-simulation-action" onClick={onDecline}>
              <span className="call-simulation-action-icon decline" aria-hidden="true">✕</span>
              <span>Rechazar</span>
            </button>
            <button className="call-simulation-action" onClick={onAnswer}>
              <span className="call-simulation-action-icon answer" aria-hidden="true">✓</span>
              <span>Responder</span>
            </button>
          </div>
        ) : (
          <button className="call-simulation-action" onClick={onHangUp}>
            <span className="call-simulation-action-icon decline" aria-hidden="true">✕</span>
            <span>Finalizar llamada</span>
          </button>
        )}
        <span className="call-simulation-disclaimer">Solo es una simulación; no llama a nadie.</span>
      </div>
    </div>
  );
}
