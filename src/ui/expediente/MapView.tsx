import { useState } from 'react';
import type { ContextAlert } from '../../domain/alerts';
import { CLARIFICATIONS, type ClarificationId, FIELD_LABELS, isStop, OPTIONS_BY_FIELD, STATUS_LABELS } from '../../domain/clarifications';
import { RULES_CHECKED_ON } from '../../domain/rails';
import { buildSupportNote } from '../../domain/supportCase';
import type { BackingRow, BackingStatus, CaseDocument, FieldKey } from '../../domain/types';
import { Icon } from '../Icon';
import { Collapsible } from './Collapsible';

const CHECKED_ON = RULES_CHECKED_ON.split('-').reverse().join('/');

interface Props {
  docs: CaseDocument[];
  rows: BackingRow[];
  alerts: ContextAlert[];
  clarifications: Partial<Record<FieldKey, ClarificationId>>;
  onClarify: (field: FieldKey, id: ClarificationId | undefined) => void;
  onCompare: (field: FieldKey) => void;
}

function MapRow({ row, alerts, chosen, onClarify, onCompare }: {
  row: BackingRow;
  alerts: ContextAlert[];
  chosen?: ClarificationId;
  onClarify: (id: ClarificationId | undefined) => void;
  onCompare: () => void;
}) {
  const hasWarning = alerts.some((a) => a.tone === 'warning');
  return (
    <Collapsible
      label={FIELD_LABELS[row.field]}
      className={`map-card ${row.status}`}
      header={
        <div className="stack" style={{ gap: 6 }}>
          <div className="row between" style={{ alignItems: 'flex-start', gap: 8 }}>
            <div className="muted small">{FIELD_LABELS[row.field]}</div>
            <span className={`status-pill st-${row.status}`}>
              <span className={`status-dot dot-${row.status}`} aria-hidden="true" />
              {STATUS_LABELS[row.status]}
            </span>
          </div>
          <div style={{ fontWeight: 700, fontSize: 15.5, overflowWrap: 'anywhere' }}>{row.reference}</div>
          {hasWarning && (
            <span className="badge" style={{ background: 'var(--alert-bg)', color: 'var(--alert-ink)', alignSelf: 'flex-start' }}>
              <Icon name="alert" size={12} stroke={2.2} /> Alerta: toca para revisar
            </span>
          )}
        </div>
      }
    >
      <div className="tiny muted">Referencia: tu cuenta de cobro</div>

      {row.chain && (
        <div className="chain" aria-label="Cadena del pago">
          {row.chain.map((node, i) => (
            <span key={node} className="row" style={{ gap: 6 }}>
              {i > 0 && <span className="muted" aria-hidden="true">→</span>}
              <span className={`chain-node ${node === 'belo' ? 'belo' : ''}`}>{node}</span>
            </span>
          ))}
        </div>
      )}

      <div>
        {row.evidence.map((e) => (
          <div key={e.docId} className="evidence">
            <span
              style={{ color: e.matches ? 'var(--ok-ink)' : 'var(--review-ink)', display: 'grid', marginTop: 1 }}
              aria-hidden="true"
            >
              <Icon name={e.matches ? 'check' : 'alert'} size={15} stroke={2.2} />
            </span>
            <span><strong>{e.docTitle}:</strong> {e.value}</span>
          </div>
        ))}
      </div>

      {row.differences.length > 0 && (
        <ul className="diff-list">{row.differences.map((d) => <li key={d}>{d}</li>)}</ul>
      )}

      {row.feeMatch && (
        <div className="rule-box">
          <div className="row" style={{ gap: 6, alignItems: 'flex-start' }}>
            <Icon name="zap" size={16} stroke={2} />
            <div>
              <strong>Regla determinista de belo:</strong> la diferencia de {row.feeMatch.fee} coincide exactamente con la comisión publicada.
              <div className="tiny" style={{ marginTop: 4 }}>Fuente: {row.feeMatch.source} (consultada el {CHECKED_ON}). Las tarifas pueden cambiar.</div>
            </div>
          </div>
        </div>
      )}

      {row.relatedConcept && (
        <div className="rule-box row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <Icon name="sparkles" size={16} stroke={2} />
          <span>La IA (simulada) relacionó el servicio de los 3 archivos con: <strong>{row.relatedConcept}</strong>.</span>
        </div>
      )}

      {alerts.map((a) => (
        <div key={a.kind} className={a.tone === 'warning' ? 'alert-box' : 'info-box'} role={a.tone === 'warning' ? 'alert' : 'note'}>
          <div className="row" style={{ gap: 6 }}>
            <Icon name={a.tone === 'warning' ? 'alert' : 'info'} size={16} stroke={2} />
            <strong>{a.title}</strong>
          </div>
          <p style={{ margin: '4px 0 0' }}>{a.text}</p>
          {a.source && <p className="tiny" style={{ margin: '6px 0 0' }}>Fuente: {a.source} (consultada el {CHECKED_ON}).</p>}
        </div>
      ))}

      <button type="button" className="btn-outline row" style={{ justifyContent: 'center', gap: 6 }} onClick={onCompare}>
        <Icon name="link" size={15} stroke={2} />
        <span>Ver fragmento original en los 3 archivos</span>
      </button>

      {row.status !== 'coincide' && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="small" style={{ fontWeight: 600 }}>Aclara en 1 clic:</span>
          {OPTIONS_BY_FIELD[row.field].map((id) => (
            <button
              key={id}
              type="button"
              className={`option ${isStop(id) ? 'stop' : ''}`}
              aria-pressed={chosen === id}
              onClick={() => onClarify(chosen === id ? undefined : id)}
            >
              {CLARIFICATIONS[id].label}
            </button>
          ))}
          {chosen && isStop(chosen) && (
            <div className="alert-box" role="alert">
              <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                <Icon name="lock" size={16} stroke={2} />
                <strong>Detente por prevención.</strong>
              </div>
              No muevas, devuelvas ni reenvíes ese dinero. Escribe a soporte de belo desde la app y reporta el remitente.
            </div>
          )}
        </div>
      )}
    </Collapsible>
  );
}

export function MapView({ docs, rows, alerts, clarifications, onClarify, onCompare }: Props) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'error'>('idle');
  const note = buildSupportNote({ docs, rows, clarifications });
  const count = (s: BackingStatus) => rows.filter((r) => r.status === s).length;
  const hasEmptyAttachments = docs.some((doc) => doc.attachment && doc.fields.length === 0);

  async function copy() {
    try {
      await navigator.clipboard.writeText(note);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
  }

  return (
    <div className="stack">
      <div className="split-chips no-print" aria-label="Quién hace qué">
        <div className="split-chip">
          <Icon name="sparkles" size={15} stroke={2} />
          <span><strong>IA semántica</strong> (simulada): une conceptos escritos distinto (cuenta de cobro ↔ invoice).</span>
        </div>
        <div className="split-chip">
          <Icon name="zap" size={15} stroke={2} />
          <span><strong>Código determinista</strong>: compara montos, fechas y reglas publicadas por belo.</span>
        </div>
        <div className="split-chip">
          <Icon name="shieldCheck" size={15} stroke={2} />
          <span><strong>Persona en control</strong>: revisa el fragmento original y aclara diferencias en 1 clic.</span>
        </div>
      </div>

      <div className="summary no-print" aria-label="Resumen del mapa">
        <div className="st-coincide"><strong>{count('coincide')}</strong>Coinciden</div>
        <div className="st-revisar"><strong>{count('revisar')}</strong>Por revisar</div>
        <div className="st-sin_respaldo"><strong>{count('sin_respaldo')}</strong>Sin respaldo</div>
      </div>

      {hasEmptyAttachments && (
        <div className="info-box no-print" role="note">
          Uno de los archivos adjuntos no tenía texto embebido. Puedes revisar o completar sus datos desde “Mis Soportes”.
        </div>
      )}

      {rows.map((row) => (
        <MapRow
          key={row.field}
          row={row}
          alerts={alerts.filter((a) => a.field === row.field)}
          chosen={clarifications[row.field]}
          onClarify={(id) => onClarify(row.field, id)}
          onCompare={() => onCompare(row.field)}
        />
      ))}

      <section className="card stack print-area" aria-labelledby="note-title">
        <div className="row" style={{ gap: 8 }}>
          <span className="doc-kind" style={{ width: 34, height: 34, borderRadius: 10 }}>
            <Icon name="doc" size={18} stroke={2} />
          </span>
          <h2 id="note-title" style={{ margin: 0, fontSize: 16 }}>Nota estructurada para Soporte de belo</h2>
        </div>
        <p className="small muted no-print" style={{ margin: 0 }}>Se actualiza con cada aclaración. Nada se envía automáticamente.</p>
        <pre className="note-text" aria-label="Nota para soporte">{note}</pre>
        <div className="row no-print" style={{ gap: 8 }}>
          <button type="button" className="btn btn-primary" style={{ fontSize: 14 }} onClick={copy}>
            <Icon name={copied === 'ok' ? 'check' : 'copy'} size={17} stroke={2} />
            <span>{copied === 'ok' ? 'Resumen copiado' : 'Copiar resumen para soporte'}</span>
          </button>
        </div>
        <button type="button" className="btn btn-ghost no-print" style={{ fontSize: 14 }} onClick={() => window.print()}>
          <Icon name="download" size={17} stroke={2} />
          <span>Exportar PDF de respaldo</span>
        </button>
        {copied === 'error' && (
          <p className="small no-print" role="alert" style={{ margin: 0, color: 'var(--alert-ink)' }}>
            No pudimos copiar automáticamente. Selecciona el texto y cópialo a mano.
          </p>
        )}
      </section>

      <div className="info-box no-print">
        Este mapa no es una revisión de belo ni anticipa decisiones sobre tu cuenta. Solo muestra qué documento respalda cada dato.
      </div>
    </div>
  );
}
