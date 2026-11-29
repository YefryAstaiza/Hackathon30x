import { useEffect, useState } from 'react';
import { SCAM_SCRIPT, SHIELD_COPY } from '../../domain/shield';
import { Pills, Source, Tile } from './parts';
import { logShieldEvent } from './shieldStore';

export function ScamDrill({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const done = step >= SCAM_SCRIPT.length;

  useEffect(() => {
    if (done) logShieldEvent('drill_done');
  }, [done]);

  if (done) {
    return (
      <div className="shd-stack">
        <Pills />
        <Tile tone="soft">
          <h2 className="shd-h2">Las 3 señales rojas</h2>
          <ul className="shd-list shd-list-no">
            {SCAM_SCRIPT.map((l) => (
              <li key={l.id}>
                <span>
                  <strong>{l.flag?.title}.</strong> {l.flag?.rule}
                </span>
              </li>
            ))}
          </ul>
          <Source>{SHIELD_COPY.sourceSecurity}</Source>
          <Source>{SHIELD_COPY.sourcePin}</Source>
        </Tile>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            setStep(0);
            setRevealed(false);
          }}
        >
          Repetir simulacro
        </button>
        <button type="button" className="btn btn-primary" onClick={onBack}>
          Volver
        </button>
      </div>
    );
  }

  const line = SCAM_SCRIPT[step];
  return (
    <div className="shd-stack">
      <Pills />
      <Tile tone="dashed">
        <h2 className="shd-h3">Simulacro: alguien dice ser de belo</h2>
        <p className="shd-p">Guion de ejemplo. Nadie te está llamando de verdad.</p>
        {SCAM_SCRIPT.slice(0, step + 1).map((l) => (
          <div key={l.id} className="shd-bubble shd-bubble-caller">
            {l.text}
          </div>
        ))}
      </Tile>
      {revealed ? (
        <>
          <Tile tone="alert">
            <h2 className="shd-h3">Señal roja: {line.flag?.title}</h2>
            <p className="shd-p">{line.flag?.rule}</p>
            <Source>{SHIELD_COPY.sourceSecurity}</Source>
          </Tile>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setRevealed(false);
              setStep(step + 1);
            }}
          >
            {step === SCAM_SCRIPT.length - 1 ? 'Ver resumen' : 'Siguiente mensaje'}
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => setRevealed(true)}>
          ¿Qué señal roja hay aquí?
        </button>
      )}
    </div>
  );
}
