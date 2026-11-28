import type { ContextAlert } from '../../domain/alerts';
import { EXPLANATIONS, FIELD_LABELS, STATUS_LABELS } from '../../domain/explanations';
import { RULES_CHECKED_ON } from '../../domain/rails';
import type { BackingRow, BackingStatus, FieldKey, UserExplanation } from '../../domain/types';
import { Icon } from '../Icon';

const PILL: Record<BackingStatus, string> = { coincide: 'pill-mint', revisar: 'pill-amber', sin_respaldo: 'pill-gray' };
const PILL_ICON = { coincide: 'check', revisar: 'alert', sin_respaldo: 'minus' } as const;

const CHECKED_ON = RULES_CHECKED_ON.split('-').reverse().join('/');

function AlertBox({ alert }: { alert: ContextAlert }) {
  return (
    <div className={`alert alert-${alert.tone}`} role={alert.tone === 'warning' ? 'alert' : 'note'}>
      <Icon name={alert.tone === 'warning' ? 'alert' : 'shield'} size={18} />
      <div>
        <strong>{alert.title}</strong>
        <p style={{ margin: '4px 0 0' }}>{alert.text}</p>
        {alert.source && <p className="tiny" style={{ margin: '6px 0 0', opacity: 0.8 }}>Fuente: {alert.source} (consultada el {CHECKED_ON}).</p>}
      </div>
    </div>
  );
}

interface Props {
  rows: BackingRow[];
  alerts: ContextAlert[];
  explanations: Partial<Record<FieldKey, UserExplanation>>;
  onExplain: (field: FieldKey, explanation: UserExplanation) => void;
  onContinue: () => void;
}

function Row({ row, alerts, explanation, onExplain }: { row: BackingRow; alerts: ContextAlert[]; explanation?: UserExplanation; onExplain: (e: UserExplanation) => void }) {
  return (
    <section className={`card stack map-row ${row.status}`} aria-label={FIELD_LABELS[row.field]}>
      <div className="row between">
        <div>
          <div className="muted small">{FIELD_LABELS[row.field]}</div>
          <div style={{ fontWeight: 700, fontSize: 17 }}>{row.declared}</div>
        </div>
        <span className={`pill ${PILL[row.status]}`}><Icon name={PILL_ICON[row.status]} size={14} stroke={3} />{STATUS_LABELS[row.status]}</span>
      </div>

      {row.chain && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="muted tiny">Cadena del pago</span>
          <div className="chain">
            {row.chain.map((node, i) => (
              <span key={node} className="row" style={{ gap: 6 }}>
                {i > 0 && <span className="muted"><Icon name="arrow" size={14} /></span>}
                <span className={`chain-node ${node === 'belo' ? 'belo' : ''}`}>{node}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {row.evidence.length > 0 && (
        <div>
          {row.evidence.map((e) => (
            <div key={`${e.docId}-${e.value}`} className="evidence">
              <span style={{ color: e.matches ? 'var(--mint-ink)' : 'var(--amber-ink)' }}>
                <Icon name={e.matches ? 'check' : 'alert'} size={16} />
              </span>
              <span><strong>{e.docTitle}:</strong> {e.value}</span>
            </div>
          ))}
        </div>
      )}

      {row.difference && <div className="notice notice-gray"><span><strong>Diferencia:</strong> {row.difference}</span></div>}

      {row.feeMatch && (
        <p className="tiny muted" style={{ margin: 0 }}>
          Fuente: {row.feeMatch.source} (tarifas publicadas por belo, consultadas el {CHECKED_ON}). Las tarifas pueden cambiar.
        </p>
      )}

      {alerts.map((a) => <AlertBox key={a.kind} alert={a} />)}

      {row.status === 'sin_respaldo' && (
        <p className="small muted" style={{ margin: 0 }}>Ningún documento elegido muestra este dato. Puedes agregar uno que lo respalde o dejarlo indicado en tu caso.</p>
      )}

      {row.status === 'revisar' && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="small" style={{ fontWeight: 600 }}>¿Tiene una explicación?</span>
          <div className="chips">
            {row.suggestions.map((kind) => (
              <button
                key={kind}
                className={`chip ${explanation?.kind === kind ? 'on' : ''}`}
                onClick={() => onExplain({ kind, text: EXPLANATIONS[kind].template })}
              >
                {EXPLANATIONS[kind].label}
              </button>
            ))}
            <button
              className={`chip ${explanation?.kind === 'otra' ? 'on' : ''}`}
              onClick={() => onExplain({ kind: 'otra', text: explanation?.kind === 'otra' ? explanation.text : '' })}
            >
              Otra explicación
            </button>
          </div>
          {explanation && (
            <textarea
              className="input"
              aria-label={`Tu explicación sobre ${FIELD_LABELS[row.field].toLowerCase()}`}
              value={explanation.text}
              placeholder="Explícalo con tus palabras"
              onChange={(e) => onExplain({ kind: explanation.kind, text: e.target.value })}
            />
          )}
          {row.suggestions.length === 0 && !alerts.some((a) => a.tone === 'warning') && (
            <p className="small muted" style={{ margin: 0 }}>
              Si es un error del documento, pide a quien lo emitió una versión corregida.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export function MapStep({ rows, alerts, explanations, onExplain, onContinue }: Props) {
  const count = (status: BackingStatus) => rows.filter((r) => r.status === status).length;

  return (
    <div className="stack">
      <div className="counts" aria-label="Resumen del mapa">
        <div className="count pill-mint"><strong>{count('coincide')}</strong>coinciden</div>
        <div className="count pill-amber"><strong>{count('revisar')}</strong>por revisar</div>
        <div className="count pill-gray"><strong>{count('sin_respaldo')}</strong>sin respaldo</div>
      </div>
      {rows.map((row) => (
        <Row key={row.field} row={row} alerts={alerts.filter((a) => a.field === row.field)} explanation={explanations[row.field]} onExplain={(e) => onExplain(row.field, e)} />
      ))}
      <div className="notice notice-gray">
        <Icon name="shield" size={18} />
        <span>Este mapa no es una revisión de belo ni anticipa decisiones sobre tu cuenta. Solo muestra qué documento respalda cada dato.</span>
      </div>
      <button className="btn btn-primary" onClick={onContinue}>Armar mi caso para soporte</button>
    </div>
  );
}
