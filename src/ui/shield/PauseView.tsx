import { useState } from 'react';
import {
  formatClock,
  formatCountdown,
  PAUSE_DURATIONS,
  type PauseDurationId,
  pauseRemainingMs,
  SHIELD_COPY,
} from '../../domain/shield';
import { Icon } from '../Icon';
import { Pills, Source, Tile } from './parts';
import { beginShieldPause, endShieldPause, useNow, useShield } from './shieldStore';
import type { ShieldCtx } from './types';

interface Props {
  ctx: ShieldCtx;
  sub: string | null;
  setSub: (s: string | null) => void;
}

function Scope() {
  return (
    <>
      <Tile>
        <h2 className="shd-h3">Se congelaría (propuesta)</h2>
        <ul className="shd-list shd-list-no">
          {SHIELD_COPY.proposalFrozen.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <h2 className="shd-h3">Seguiría disponible (propuesta)</h2>
        <ul className="shd-list shd-list-ok">
          {SHIELD_COPY.proposalStays.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </Tile>
      <Tile tone="dashed">
        <h2 className="shd-h3">Cómo es hoy en belo</h2>
        <p className="shd-p">Con la cuenta pausada, aún puedes:</p>
        <ul className="shd-list shd-list-ok">
          {SHIELD_COPY.pausedStill.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="shd-p">No puedes:</p>
        <ul className="shd-list shd-list-no">
          {SHIELD_COPY.pausedNot.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <Source>{SHIELD_COPY.sourcePause}</Source>
        <Source>{SHIELD_COPY.sourcePaused}</Source>
      </Tile>
    </>
  );
}

export function PauseView({ ctx, sub, setSub }: Props) {
  const { pause } = useShield();
  const [duration, setDuration] = useState<PauseDurationId>('1h');
  const now = useNow(ctx.emergencyPaused && Boolean(pause && pause.until !== null));
  const durationLabel = PAUSE_DURATIONS.find((d) => d.id === duration)?.label ?? '';

  if (ctx.emergencyPaused) {
    const remaining = pause ? pauseRemainingMs(pause, now) : null;

    if (sub === 'biometric') {
      return (
        <div className="shd-stack">
          <Pills />
          <Tile>
            <h2 className="shd-h2">Reanudar con biometría</h2>
            <p className="shd-p">Demo: no se lee ninguna huella real.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                endShieldPause('manual');
                ctx.onTogglePause();
                setSub(null);
              }}
            >
              <Icon name="check" size={18} stroke={2} /> Simular huella (demo)
            </button>
          </Tile>
          <Tile tone="dashed">
            <p className="shd-p">{SHIELD_COPY.todayUnpause}</p>
            <Source>{SHIELD_COPY.sourcePause}</Source>
          </Tile>
        </div>
      );
    }

    return (
      <div className="shd-stack">
        <Pills />
        <Tile tone="soft">
          <div className="shd-state shd-state-pausa" aria-live="polite">
            <span className="shd-state-icon">
              <Icon name="lock" size={24} stroke={2} />
            </span>
            <div>
              <h2 className="shd-h2">Pausa activa</h2>
              <p className="shd-p">
                {pause ? `Desde las ${formatClock(pause.startedAt)}. ` : ''}Retiros y envíos salientes congelados.
              </p>
            </div>
          </div>
          {remaining !== null ? (
            <div className="shd-clock" role="timer" aria-label="Tiempo restante de la pausa">
              {formatCountdown(remaining)}
            </div>
          ) : (
            <p className="shd-p">Dura hasta que la reanudes.</p>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setSub('biometric')}>
            Reanudar mi cuenta
          </button>
        </Tile>
        <Tile tone="dashed">
          <p className="shd-p">{SHIELD_COPY.todayUnpause}</p>
          <Source>{SHIELD_COPY.sourcePause}</Source>
        </Tile>
        <Scope />
      </div>
    );
  }

  if (sub === 'confirm') {
    return (
      <div className="shd-stack">
        <Pills />
        <Tile>
          <h2 className="shd-h2">Confirma la pausa</h2>
          <p className="shd-p">
            Se congelarían {SHIELD_COPY.proposalFrozen.join(' y ').toLowerCase()} por: <strong>{durationLabel}</strong>.
          </p>
          <p className="shd-p">Es una simulación: tu cuenta real no cambia.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              beginShieldPause(duration);
              ctx.onTogglePause();
              setSub(null);
            }}
          >
            <Icon name="lock" size={18} stroke={2} /> Confirmar pausa
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setSub(null)}>
            Volver
          </button>
        </Tile>
      </div>
    );
  }

  return (
    <div className="shd-stack">
      <Pills />
      <Scope />
      <Tile>
        <h2 className="shd-h3">¿Por cuánto tiempo?</h2>
        <div className="chips" role="group" aria-label="Duración de la pausa">
          {PAUSE_DURATIONS.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`chip ${duration === d.id ? 'on' : ''}`}
              aria-pressed={duration === d.id}
              onClick={() => setDuration(d.id)}
            >
              {d.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setSub('confirm')}>
          Revisar y confirmar
        </button>
      </Tile>
      <Tile tone="dashed">
        <p className="shd-p">{SHIELD_COPY.todayPause}</p>
        <Source>{SHIELD_COPY.sourcePause}</Source>
      </Tile>
    </div>
  );
}
