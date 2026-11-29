import { useState } from 'react';
import {
  evaluateSend,
  type FlowId,
  frictionGate,
  type FrictionAnswers,
  FRICTION_SECONDS,
  SHIELD_COPY,
  SHIELD_FLOWS,
  SHIELD_SIGNALS,
  type YesNo,
} from '../../domain/shield';
import { Icon } from '../Icon';
import { Pills, Source, SwitchRow, Tile } from './parts';
import { changeFlowAlert, logShieldEvent, useNow, useShield } from './shieldStore';
import type { ShieldCtx } from './types';

/** Example scenario used by the demo: a new destination and an unusual amount. */
const EXAMPLE_SCENARIO = { newDestination: true, unusualAmount: true, outsidePattern: false };

type Run =
  | { step: 'pick' }
  | { step: 'friction'; flow: FlowId; startedAt: number }
  | { step: 'result'; text: string };

interface Props {
  ctx: ShieldCtx;
  demo: boolean;
  setDemo: (v: boolean) => void;
}

export function DetectorView({ ctx, demo, setDemo }: Props) {
  const { settings } = useShield();
  const [flow, setFlow] = useState<FlowId>('envios_cripto');
  const [run, setRun] = useState<Run>({ step: 'pick' });
  const [answers, setAnswers] = useState<FrictionAnswers>({});
  const now = useNow(demo && run.step === 'friction', 250);

  function startDemo() {
    const result = evaluateSend({ flow, callActive: ctx.callActive, scenario: EXAMPLE_SCENARIO, settings });
    if (ctx.emergencyPaused) {
      setRun({ step: 'result', text: 'Pausa activa: este envío de ejemplo estaría bloqueado.' });
      return;
    }
    if (!result.needsFriction) {
      setRun({
        step: 'result',
        text: 'Sin alertas con tus ajustes actuales: este envío de ejemplo seguiría sin pausa. Revisa las señales y el interruptor de llamada.',
      });
      return;
    }
    setAnswers({});
    logShieldEvent('alert_shown', SHIELD_FLOWS.find((f) => f.id === flow)?.label);
    logShieldEvent('friction_started');
    setRun({ step: 'friction', flow, startedAt: Date.now() });
  }

  if (!demo) {
    return (
      <div className="shd-stack">
        <Pills />
        <Tile>
          <h2 className="shd-h3">Cómo funcionaría</h2>
          <div className="shd-steps">
            <div className="shd-step">
              <span className="shd-step-n">1</span>
              <span>Detectaría que estás en una llamada. Aquí lo simulas con un interruptor.</span>
            </div>
            <div className="shd-step">
              <span className="shd-step-n">2</span>
              <span>Antes de un envío, te mostraría un aviso en Giro global, Envíos de cripto y Retiros.</span>
            </div>
            <div className="shd-step">
              <span className="shd-step-n">3</span>
              <span>Te pediría una espera corta y dos preguntas, y podrías pausar tu cuenta.</span>
            </div>
          </div>
          <Source>{SHIELD_COPY.disclaimer}</Source>
        </Tile>

        <Tile>
          <h2 className="shd-h3">Llamada simulada</h2>
          <SwitchRow
            label="Simular llamada telefónica activa"
            hint="Es el mismo interruptor de Escudo en vivo."
            checked={ctx.callActive}
            onChange={ctx.onToggleCall}
          />
        </Tile>

        <Tile>
          <h2 className="shd-h3">Alertas por flujo</h2>
          <div role="group" aria-label="Alertas por flujo">
            {SHIELD_FLOWS.map((f) => (
              <SwitchRow
                key={f.id}
                label={f.label}
                checked={settings.flowAlerts[f.id]}
                onChange={() => changeFlowAlert(f.id)}
              />
            ))}
          </div>
          <Source>Giro global y Enviar cripto muestran el aviso de llamada de verdad en esta app.</Source>
        </Tile>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setRun({ step: 'pick' });
            setDemo(true);
          }}
        >
          <Icon name="send" size={18} stroke={2} /> Probar un envío durante una llamada
        </button>
      </div>
    );
  }

  if (run.step === 'pick') {
    return (
      <div className="shd-stack">
        <Pills />
        <Tile>
          <h2 className="shd-h3">Envío de ejemplo</h2>
          <p className="shd-p">250 USD₮ a un destino nuevo. Nada se envía de verdad.</p>
          <div className="chips" role="group" aria-label="Flujo a probar">
            {SHIELD_FLOWS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`chip ${flow === f.id ? 'on' : ''}`}
                aria-pressed={flow === f.id}
                onClick={() => setFlow(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <p className="shd-p">
            Llamada simulada: <strong>{ctx.callActive ? 'activa' : 'inactiva'}</strong>
          </p>
          {!ctx.callActive && (
            <SwitchRow label="Simular llamada telefónica activa" checked={ctx.callActive} onChange={ctx.onToggleCall} />
          )}
        </Tile>
        <button type="button" className="btn btn-primary" onClick={startDemo}>
          Empezar envío de ejemplo
        </button>
      </div>
    );
  }

  if (run.step === 'result') {
    return (
      <div className="shd-stack">
        <Pills />
        <Tile tone="soft">
          <p className="shd-p">{run.text}</p>
        </Tile>
        <button type="button" className="btn btn-primary" onClick={() => setRun({ step: 'pick' })}>
          Probar de nuevo
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setDemo(false)}>
          Volver al detector
        </button>
      </div>
    );
  }

  const gate = frictionGate({ startedAt: run.startedAt, now, answers });
  const reasons = evaluateSend({ flow: run.flow, callActive: ctx.callActive, scenario: EXAMPLE_SCENARIO, settings }).reasons;
  const ask = (key: keyof FrictionAnswers, label: string) => (
    <div className="stack" style={{ gap: 6 }} role="group" aria-label={label}>
      <span className="shd-p"><strong>{label}</strong></span>
      <div className="shd-yesno">
        {(['si', 'no'] as YesNo[]).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={answers[key] === v}
            onClick={() => setAnswers({ ...answers, [key]: v })}
          >
            {v === 'si' ? 'Sí' : 'No'}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="shd-stack">
      <Pills />
      <Tile tone="alert">
        <div className="row" style={{ gap: 8 }} role="alert">
          <Icon name="alert" size={20} stroke={2} />
          <strong>{SHIELD_COPY.warningLine}</strong>
        </div>
        <Source>{SHIELD_COPY.sourceSecurity}</Source>
      </Tile>

      <Tile>
        <h2 className="shd-h3">Por qué ves esta pausa</h2>
        <ul className="shd-list shd-list-ok">
          {reasons.map((r) => (
            <li key={r}>{SHIELD_SIGNALS.find((s) => s.id === r)?.label}</li>
          ))}
        </ul>
      </Tile>

      <Tile>
        <h2 className="shd-h3">Reflexiona antes de seguir</h2>
        {ask('telefono', SHIELD_COPY.questions.telefono)}
        {ask('pin', SHIELD_COPY.questions.pin)}
        {gate.caution && <p className="shd-p" role="status">{SHIELD_COPY.cautionNote}</p>}
      </Tile>

      <Tile>
        <p className="shd-p" aria-live="polite">
          {gate.remainingSec > 0 ? `Espera ${gate.remainingSec} s de ${FRICTION_SECONDS}` : 'Espera terminada'}
        </p>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!gate.canContinue}
          onClick={() => {
            logShieldEvent('friction_continued');
            setRun({ step: 'result', text: 'Continuaste. Es una simulación: no se envió nada.' });
          }}
        >
          Continuar
        </button>
        <button
          type="button"
          className="shd-btn-danger"
          onClick={() => {
            logShieldEvent('friction_cancelled');
            setDemo(false);
            setRun({ step: 'pick' });
            ctx.goSection('pause');
          }}
        >
          Cancelar y pausar mi cuenta
        </button>
      </Tile>
    </div>
  );
}
