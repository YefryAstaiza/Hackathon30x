import { useEffect, useState, type ReactNode } from 'react';
import { editDocument, toEditValues, type EditValues } from '../../application/editDocument';
import { relateConcept } from '../../adapters/conceptRelator';
import { FIELD_LABELS, KIND_LABELS } from '../../domain/clarifications';
import { RAILS } from '../../domain/rails';
import type { CaseDocument, FieldKey, Fragment, PayerKind, Rail } from '../../domain/types';

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop no-print" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn-soft" onClick={onClose} autoFocus>Cerrar</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Original text with the given fragments highlighted in yellow. */
export function MarkedText({ text, fragments, label }: { text: string; fragments: Fragment[]; label: string }) {
  const sorted = [...fragments].sort((a, b) => a.start - b.start);
  const parts: ReactNode[] = [];
  let cursor = 0;
  sorted.forEach((f, i) => {
    if (f.start < cursor) return;
    parts.push(text.slice(cursor, f.start));
    parts.push(<mark key={i}>{text.slice(f.start, f.end)}</mark>);
    cursor = f.end;
  });
  parts.push(text.slice(cursor));
  return <pre className="doc-text" aria-label={label}>{parts}</pre>;
}

export function HowItWorksModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="✨ ¿Cómo funciona?" onClose={onClose}>
      <ol className="steps">
        <li><strong>Revisa tus 3 soportes.</strong> El contrato, lo que le cobraste y lo que te enviaron. Leemos 4 datos de cada uno.</li>
        <li><strong>Mira tu mapa de respaldo.</strong> Te mostramos qué coincide, qué diferencia hay que revisar y qué no tiene respaldo.</li>
        <li><strong>Aclara con 1 clic y copia la nota.</strong> Pégala en el chat de soporte de belo junto con tus archivos.</li>
      </ol>
      <div className="info-box">Esto no aprueba documentos ni desbloquea cuentas: te ayuda a ordenar tu evidencia. Solo usamos documentos de ejemplo.</div>
    </Modal>
  );
}

export function SnippetModal({ doc, onClose }: { doc: CaseDocument; onClose: () => void }) {
  const fragments = doc.fields.flatMap((f) => (f.fragment ? [f.fragment] : []));
  return (
    <Modal title="👁️ Fragmento original" onClose={onClose}>
      <div className="file-name">{doc.title}</div>
      <MarkedText text={doc.text} fragments={fragments} label={`Texto original de ${doc.title}`} />
      <p className="tiny muted" style={{ margin: 0 }}>En amarillo, lo que se leyó para Pagador, Monto, Fecha y Servicio. Si un dato no coincide con el texto, corrígelo con “Editar”.</p>
    </Modal>
  );
}

export function CompareModal({ field, docs, onClose }: { field: FieldKey; docs: CaseDocument[]; onClose: () => void }) {
  return (
    <Modal title={`🔗 ${FIELD_LABELS[field]} en los 3 archivos`} onClose={onClose}>
      {docs.map((doc) => {
        const f = doc.fields.find((x) => x.key === field);
        return (
          <section key={doc.id} className="stack" style={{ gap: 6 }}>
            <div className="row between">
              <strong className="small">{KIND_LABELS[doc.kind]}</strong>
              <span className="file-name">{doc.title}</span>
            </div>
            <MarkedText text={doc.text} fragments={f?.fragment ? [f.fragment] : []} label={`${FIELD_LABELS[field]} en ${doc.title}`} />
            {!f && <span className="tiny muted">No se encontró este dato en el archivo.</span>}
            {f?.corrected && <span className="tiny" style={{ color: 'var(--review-ink)' }}>Editado por ti: “{f.value}”</span>}
          </section>
        );
      })}
    </Modal>
  );
}

const RAIL_OPTIONS: Rail[] = ['ach', 'wire', 'payoneer', 'sepa', 'bre_b'];
const PAYER_OPTIONS: Array<{ value: PayerKind; label: string }> = [
  { value: 'empresa', label: 'Una empresa' },
  { value: 'persona', label: 'Una persona' },
  { value: 'propia', label: 'Una cuenta mía' },
];

export function EditModal({ doc, onSave, onClose }: { doc: CaseDocument; onSave: (doc: CaseDocument) => void; onClose: () => void }) {
  const [values, setValues] = useState<EditValues>(() => toEditValues(doc));
  const set = <K extends keyof EditValues>(key: K, value: EditValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const isReceipt = doc.kind === 'comprobante';

  return (
    <Modal title="✏️ Editar / Simular otro" onClose={onClose}>
      <div className="file-name">{doc.title}</div>
      <div className="field">
        <label htmlFor="ed-pagador">Pagador</label>
        <input id="ed-pagador" className="input" value={values.pagador} onChange={(e) => set('pagador', e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="ed-monto">Monto (USD)</label>
        <input id="ed-monto" className="input" inputMode="decimal" value={values.monto} onChange={(e) => set('monto', e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="ed-fecha">Fecha</label>
        <input id="ed-fecha" type="date" className="input" value={values.fecha} onChange={(e) => set('fecha', e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="ed-concepto">Servicio / Concepto</label>
        <input id="ed-concepto" className="input" value={values.concepto} placeholder="Vacío si el archivo no lo muestra" onChange={(e) => set('concepto', e.target.value)} />
      </div>
      {isReceipt && (
        <>
          <div className="field">
            <label htmlFor="ed-riel">Riel de belo</label>
            <select id="ed-riel" className="input" value={values.rail} onChange={(e) => set('rail', e.target.value as Rail | '')}>
              <option value="">Sin indicar</option>
              {RAIL_OPTIONS.map((r) => <option key={r} value={r}>{RAILS[r].label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ed-payer">¿Quién pagó?</label>
            <select id="ed-payer" className="input" value={values.payerKind} onChange={(e) => set('payerKind', e.target.value as PayerKind | '')}>
              <option value="">Sin indicar</option>
              {PAYER_OPTIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
        </>
      )}
      <button className="btn btn-primary" onClick={() => onSave(editDocument(doc, values, relateConcept))}>Guardar y recalcular el mapa</button>
    </Modal>
  );
}
