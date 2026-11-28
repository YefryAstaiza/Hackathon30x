import { useEffect, useState, type ReactNode } from 'react';
import { editDocument, toEditValues, type EditValues } from '../../application/editDocument';
import { relateConcept } from '../../adapters/conceptRelator';
import { photoFileName, type UploadSource } from '../../adapters/syntheticCases';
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

const UPLOAD_TIPS: Record<CaseDocument['kind'], string> = {
  contrato: 'Que se vea quién te contrata, el valor acordado, la fecha y el servicio.',
  factura: 'Tu cuenta de cobro o factura: a quién le cobras, cuánto, cuándo y por qué servicio.',
  comprobante: 'El comprobante de la transferencia: quién la envió, cuánto llegó, la fecha y, si aparece, el concepto.',
};

type UploadPhase = 'choose' | 'camera' | 'uploading' | 'reading' | 'error';

const PHOTO_TIPS = ['Buena luz, sin sombras ni reflejos', 'El documento completo dentro del marco', 'Que se lean quién paga, el monto, la fecha y el servicio'];

export function UploadModal({ kind, title, exampleName, onUpload, onClose }: {
  kind: CaseDocument['kind'];
  title: string;
  exampleName: string;
  onUpload: (from: UploadSource) => Promise<void>;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<UploadPhase>('choose');
  const [source, setSource] = useState<UploadSource>('pdf');
  const photoName = photoFileName(exampleName);

  async function upload(from: UploadSource) {
    setSource(from);
    setPhase('uploading');
    await new Promise((r) => setTimeout(r, 700));
    setPhase('reading');
    try {
      await onUpload(from);
      onClose();
    } catch {
      setPhase('error');
    }
  }

  const busy = phase === 'uploading' || phase === 'reading';
  return (
    <Modal title={`📎 Cargar: ${title}`} onClose={busy ? () => undefined : onClose}>
      <div className="info-box">
        <strong>¿Qué archivo sirve?</strong> {UPLOAD_TIPS[kind]}
        <div className="tiny" style={{ marginTop: 4 }}>En la app: PDF o foto (JPG o PNG), legible y completo.</div>
      </div>

      <div className="dropzone" aria-live="polite">
        {phase === 'choose' && (
          <>
            <strong>Prototipo: no se suben archivos reales</strong>
            <span className="small muted">Elige cómo simular la carga del documento de ejemplo.</span>
            <div className="upload-options">
              <button className="upload-option" onClick={() => upload('pdf')}>
                <span aria-hidden="true">📄</span>
                <strong>Subir PDF</strong>
                <span className="tiny muted">Si tienes el archivo</span>
              </button>
              <button className="upload-option" onClick={() => setPhase('camera')}>
                <span aria-hidden="true">📷</span>
                <strong>Tomar foto</strong>
                <span className="tiny muted">Si solo lo tienes en papel</span>
              </button>
            </div>
          </>
        )}

        {phase === 'camera' && (
          <>
            <div className="viewfinder" aria-label="Visor de cámara simulado">
              <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
              <div className="paper" aria-hidden="true">
                <span style={{ width: '70%' }} /><span style={{ width: '90%' }} /><span style={{ width: '55%' }} /><span style={{ width: '80%' }} /><span style={{ width: '40%' }} />
              </div>
              <span className="viewfinder-hint">Documento detectado ✓</span>
            </div>
            <ul className="photo-tips">{PHOTO_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
            <button className="btn btn-primary" style={{ fontSize: 14 }} onClick={() => upload('foto')}>📸 Tomar foto</button>
            <button className="link small" onClick={() => upload('foto')}>🖼️ Elegir de la galería</button>
            <button className="link small" style={{ color: 'var(--muted)' }} onClick={() => setPhase('choose')}>← Volver a las opciones</button>
          </>
        )}

        {phase === 'uploading' && (
          <><span className="spinner dark" aria-hidden="true" /><strong>{source === 'foto' ? 'Subiendo foto…' : 'Subiendo archivo…'}</strong><span className="file-name">{source === 'foto' ? photoName : exampleName}</span></>
        )}
        {phase === 'reading' && (
          <>
            <span className="spinner dark" aria-hidden="true" />
            <strong>{source === 'foto' ? 'Leyendo la foto con IA (simulada)…' : 'Leyendo los 4 datos con IA (simulada)…'}</strong>
            <span className="small muted">Pagador, monto, fecha y servicio</span>
          </>
        )}
        {phase === 'error' && (
          <>
            <strong>No pudimos leer el {source === 'foto' ? 'documento en la foto' : 'archivo'}.</strong>
            {source === 'foto' && <span className="small muted">Intenta con más luz y el documento completo en el marco.</span>}
            <button className="btn btn-ghost" style={{ fontSize: 14 }} onClick={() => setPhase('choose')}>Intentar de nuevo</button>
          </>
        )}
      </div>
    </Modal>
  );
}

const RAIL_OPTIONS: Rail[] =['ach', 'wire', 'payoneer', 'sepa', 'bre_b'];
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
