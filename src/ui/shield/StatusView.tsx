import {
  deriveProtectionState,
  describeEvent,
  formatClock,
  formatCountdown,
  pauseRemainingMs,
  type ProtectionState,
  SHIELD_COPY,
  SHIELD_SIGNALS,
} from '../../domain/shield';
import { Icon } from '../Icon';
import { Pills, Source, SwitchRow, Tile } from './parts';
import { ScamDrill } from './ScamDrill';
import { changeSignal, useNow, useShield } from './shieldStore';
import type { ShieldCtx } from './types';

const STATE_TEXT: Record<ProtectionState, { title: string; body: string }> = {
  protegida: { title: 'Protegida', body: 'En esta simulación no hay alertas.' },
  llamada: { title: 'En llamada: precaución', body: 'Antes de enviar dinero, haz una pausa y revisa.' },
  pausa: { title: 'Pausa activa', body: 'Retiros y envíos salientes congelados (propuesta).' },
};

interface Props {
  ctx: ShieldCtx;
  drill: boolean;
  setDrill: (v: boolean) => void;
}

export function StatusView({ ctx, drill, setDrill }: Props) {
  const { settings, pause, events } = useShield();
  const now = useNow(Boolean(pause && pause.until !== null));
  const state = deriveProtectionState({ callActive: ctx.callActive, paused: ctx.emergencyPaused, settings });
  const text = STATE_TEXT[state];
  const remaining = pause ? pauseRemainingMs(pause, now) : null;

  if (drill) return <ScamDrill onBack={() => setDrill(false)} />;

  return (
    <div className="shd-stack">
      <Pills />

      <section className={`shd-tile ${state === 'pausa' ? 'shd-tile-soft' : ''}`}>
        <div className={`shd-state shd-state-${state}`} aria-live="polite">
          <span className="shd-state-icon">
            <Icon name={state === 'pausa' ? 'lock' : state === 'llamada' ? 'phoneCall' : 'shieldCheck'} size={24} stroke={2} />
          </span>
          <div>
            <h2 className="shd-h2">{text.title}</h2>
            <p className="shd-p">{text.body}</p>
            {state === 'pausa' && remaining !== null && <p className="shd-p">Quedan {formatCountdown(remaining)}</p>}
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => ctx.goSection('pause')}>
          <Icon name="lock" size={18} stroke={2} />
          {ctx.emergencyPaused ? 'Ver mi pausa activa' : 'Activar pausa preventiva (1 clic)'}
        </button>
      </section>

      <Tile>
        <h2 className="shd-h3">Señales de ejemplo</h2>
        <p className="shd-p">La propuesta vigilaría estas señales. Actívalas o desactívalas para ver el cambio.</p>
        <div role="group" aria-label="Señales de ejemplo">
          {SHIELD_SIGNALS.map((s) => (
            <SwitchRow
              key={s.id}
              label={s.label}
              hint={s.description}
              checked={settings.signals[s.id]}
              onChange={() => changeSignal(s.id)}
            />
          ))}
        </div>
      </Tile>

      <Tile>
        <h2 className="shd-h3">Actividad reciente</h2>
        {events.length === 0 ? (
          <p className="shd-p">Aún no hay actividad. Prueba el detector o la pausa.</p>
        ) : (
          <ul className="shd-log">
            {events.slice(0, 8).map((e) => (
              <li key={e.id}>
                <time>{formatClock(e.at)}</time>
                <span>{describeEvent(e)}</span>
              </li>
            ))}
          </ul>
        )}
        <Source>Solo de esta sesión. No se guarda.</Source>
      </Tile>

      <Tile tone="soft">
        <h2 className="shd-h3">Consejos de belo</h2>
        <ul className="shd-list shd-list-ok">
          <li>{SHIELD_COPY.neverCalls}</li>
          <li>{SHIELD_COPY.neverPersonalData}</li>
          <li>{SHIELD_COPY.neverPin}</li>
        </ul>
        <Source>{SHIELD_COPY.sourceSecurity}</Source>
        <Source>{SHIELD_COPY.sourcePin}</Source>
      </Tile>

      <button type="button" className="shd-card-btn" onClick={() => setDrill(true)}>
        <Icon name="sparkles" size={22} stroke={2} />
        <span className="shd-card-text">
          <strong className="shd-h3">Simulacro de estafa</strong>
          <span className="shd-p">Un guion corto para reconocer 3 señales rojas.</span>
        </span>
        <Icon name="chevron" size={18} stroke={2} />
      </button>

      <button type="button" className="shd-card-btn" onClick={() => ctx.goSection('detector')}>
        <Icon name="phoneCall" size={22} stroke={2} />
        <span className="shd-card-text">
          <strong className="shd-h3">Detector de llamadas</strong>
          <span className="shd-p">Prueba un envío durante una llamada simulada.</span>
        </span>
        <Icon name="chevron" size={18} stroke={2} />
      </button>
    </div>
  );
}
