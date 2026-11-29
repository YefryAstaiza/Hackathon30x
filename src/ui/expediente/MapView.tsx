import { useState } from 'react';
import type { ContextAlert } from '../../domain/alerts';
import { CLARIFICATIONS, type ClarificationId, FIELD_LABELS, isStop, OPTIONS_BY_FIELD, STATUS_LABELS } from '../../domain/clarifications';
import { RULES_CHECKED_ON } from '../../domain/rails';
import { buildSupportNote } from '../../domain/supportCase';
import type { BackingRow, BackingStatus, CaseDocument, FieldKey } from '../../domain/types';
import { Collapsible } from './Collapsible';

const CHECKED_ON = RULES_CHECKED_ON.split('-').reverse().join('/');
const STATUS_ICON: Record<BackingStatus, string> = { coincide: '🟢', revisar: '🟡', sin_respaldo: '⚪' };

interface Props {
  docs: CaseDocument[];
  rows: BackingRow[];
  alerts: ContextAlert[];
  clarifications: Partial<Record<FieldKey, ClarificationId>>;
  onClarify: (field: FieldKey, id: ClarificationId | undefined) => void;
  onCompare: (field: FieldKey) => void;
}

function MapRow({ row, alerts, chosen, hasLocalAttachments, onClarify, onCompare }: {
  row: BackingRow;
  alerts: ContextAlert[];
  chosen?: ClarificationId;
  hasLocalAttachments: boolean;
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
            <span className={`status-pill st-${row.status}`}>{STATUS_ICON[row.status]} {STATUS_LABELS[row.status]}</span>
          </div>
          <div style={{ fontWeight: 700, fontSize: 16, overflowWrap: 'anywhere' }}>{row.reference}</div>
          {hasWarning && <span className="badge" style={{ background: 'var(--alert-bg)', color: 'var(--alert-ink)', alignSelf: 'flex-start' }}>🚨 Alerta: toca para ver</span>}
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
            <span aria-hidden="true">{e.matches ? '✅' : '⚠️'}</span>
            <span><strong>{e.docTitle}:</strong> {e.value}</span>
          </div>
        ))}
      </div>

      {row.differences.length > 0 && (
        <ul className="diff-list">{row.differences.map((d) => <li key={d}>{d}</li>)}</ul>
      )}

      {row.feeMatch && (
        <div className="rule-box">
          <strong>⚡ Regla determinista de belo:</strong> la diferencia de {row.feeMatch.fee} coincide exactamente con la comisión publicada.
          <div className="tiny" style={{ marginTop: 4 }}>Fuente: {row.feeMatch.source} (consultada el {CHECKED_ON}). Las tarifas pueden cambiar.</div>
        </div>
      )}

      {row.relatedConcept && (
        <div className="rule-box">🧠 La IA (simulada) relacionó el servicio de los 3 archivos con: <strong>{row.relatedConcept}</strong>.</div>
      )}

      {alerts.map((a) => (
        <div key={a.kind} className={a.tone === 'warning' ? 'alert-box' : 'info-box'} role={a.tone === 'warning' ? 'alert' : 'note'}>
          <strong>{a.tone === 'warning' ? '🚨 ' : 'ℹ️ '}{a.title}</strong>
          <p style={{ margin: '4px 0 0' }}>{a.text}</p>
          {a.source && <p className="tiny" style={{ margin: '6px 0 0' }}>Fuente: {a.source} (consultada el {CHECKED_ON}).</p>}
        </div>
      ))}

      <button className="btn-outline" onClick={onCompare}>
        {hasLocalAttachments ? '🔗 Ver los datos de los 3 archivos' : '🔗 Ver fragmento original en los 3 archivos'}
      </button>

      {row.status !== 'coincide' && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="small" style={{ fontWeight: 600 }}>Aclara en 1 clic:</span>
          {OPTIONS_BY_FIELD[row.field].map((id) => (
            <button
              key={id}
              className={`option ${isStop(id) ? 'stop' : ''}`}
              aria-pressed={chosen === id}
              onClick={() => onClarify(chosen === id ? undefined : id)}
            >
              {CLARIFICATIONS[id].label}
            </button>
          ))}
          {chosen && isStop(chosen) && (
            <div className="alert-box" role="alert">
              <strong>🛑 Detente.</strong> No muevas, devuelvas ni reenvíes ese dinero. Escribe a soporte de belo desde la app y reporta el remitente.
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
  const hasLocalAttachments = docs.some((doc) => doc.attachment);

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
      <div className="split-chips" aria-label="Quién hace qué">
        <div className="split-chip">🧠 <strong>IA semántica</strong> (simulada en el prototipo): une conceptos escritos distinto (cuenta de cobro ↔ factura / invoice).</div>
        <div className="split-chip">⚙️ <strong>Código determinista</strong>: compara montos, fechas y reglas de los rieles de belo con exactitud.</div>
        <div className="split-chip">
          👤 <strong>Persona en control</strong>: {hasLocalAttachments ? 'abre los archivos y completa manualmente los datos que quiera comparar.' : 've siempre el fragmento original y explica diferencias con 1 clic.'}
        </div>
      </div>

      <div className="summary" aria-label="Resumen del mapa">
        <div className="st-coincide"><strong>{count('coincide')}</strong>Coinciden</div>
        <div className="st-revisar"><strong>{count('revisar')}</strong>Por revisar</div>
        <div className="st-sin_respaldo"><strong>{count('sin_respaldo')}</strong>Sin respaldo</div>
      </div>

      {hasLocalAttachments && (
        <div className="info-box" role="note">
          Los archivos reales quedan en memoria mientras el expediente esté abierto; no se leen automáticamente y se pierden al salir o recargar. Completa sus datos en “Mis Soportes” para compararlos. “Sin respaldo” indica que falta ingresar un dato; no significa que el archivo se haya analizado.
        </div>
      )}

      {rows.map((row) => (
        <MapRow
          key={row.field}
          row={row}
          alerts={alerts.filter((a) => a.field === row.field)}
          chosen={clarifications[row.field]}
          hasLocalAttachments={hasLocalAttachments}
          onClarify={(id) => onClarify(row.field, id)}
          onCompare={() => onCompare(row.field)}
        />
      ))}

      <section className="card stack print-area" aria-labelledby="note-title">
        <h2 id="note-title" style={{ margin: 0, fontSize: 17 }}>📝 Nota estructurada para Soporte de belo</h2>
        <p className="small muted no-print" style={{ margin: 0 }}>Se actualiza con cada aclaración. Nada se envía automáticamente.</p>
        <pre className="note-text" aria-label="Nota para soporte">{note}</pre>
        <div className="row no-print" style={{ gap: 8 }}>
          <button className="btn btn-primary" style={{ fontSize: 14 }} onClick={copy}>{copied === 'ok' ? '✅ Copiado' : '📋 Copiar resumen para el chat de belo'}</button>
        </div>
        <button className="btn btn-ghost no-print" style={{ fontSize: 14 }} onClick={() => window.print()}>📄 Exportar PDF de respaldo</button>
        {copied === 'error' && <p className="small no-print" role="alert" style={{ margin: 0, color: 'var(--alert-ink)' }}>No pudimos copiar automáticamente. Selecciona el texto y cópialo a mano.</p>}
      </section>

      <div className="info-box">Este mapa no es una revisión de belo ni anticipa decisiones sobre tu cuenta. Solo muestra qué documento respalda cada dato.</div>
    </div>
  );
}
