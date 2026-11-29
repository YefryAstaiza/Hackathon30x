import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { editDocument, toEditValues, type EditValues } from '../../application/editDocument';
import { relateConcept } from '../../adapters/conceptRelator';
import type { UploadSource } from '../../adapters/syntheticCases';
import { FIELD_LABELS, KIND_LABELS } from '../../domain/clarifications';
import { RAILS } from '../../domain/rails';
import type { CaseDocument, FieldKey, Fragment, PayerKind, Rail } from '../../domain/types';
import { Icon } from '../Icon';

export function Modal({
  title,
  onClose,
  disableDismiss = false,
  children,
}: {
  title: string;
  onClose: () => void;
  disableDismiss?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  const disableRef = useRef(disableDismiss);
  onCloseRef.current = onClose;
  disableRef.current = disableDismiss;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    }

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };

    const handleCancel = (e: Event) => {
      if (disableRef.current) {
        e.preventDefault();
      }
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);

    let removeFallbackClick: (() => void) | undefined;
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      const handleBackdropClick = (event: MouseEvent) => {
        if (disableRef.current) return;
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (isDialogContent) return;
        dialog.close();
      };
      dialog.addEventListener('click', handleBackdropClick);
      removeFallbackClick = () => dialog.removeEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      removeFallbackClick?.();
    };
  }, []);

  function requestModalClose() {
    if (disableDismiss) return;
    const dialog = dialogRef.current;
    if (dialog && typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="expediente-dialog no-print"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation();
      }}
      {...({ closedby: disableDismiss ? 'none' : 'any' } as Record<string, string>)}
    >
      <div className="sheet-drag-bar" style={{ paddingTop: 2 }} aria-hidden="true">
        <span className="sheet-drag-handle" />
      </div>
      <div className="modal-head">
        <h1 id={titleId} className="sheet-title" style={{ fontSize: 18 }}>
          {title}
        </h1>
        <button
          type="button"
          className="sheet-icon-btn"
          onClick={requestModalClose}
          disabled={disableDismiss}
          aria-label="Cerrar ventana"
          autoFocus
        >
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="stack" style={{ gap: 12 }}>
        {children}
      </div>
    </dialog>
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
    <Modal title="¿Cómo funciona?" onClose={onClose}>
      <ol className="steps">
        <li><strong>Sube tus 3 soportes.</strong> Adjunta tu contrato, cuenta de cobro y comprobante (en PDF o imagen); el módulo detecta automáticamente las variables clave.</li>
        <li><strong>Mira tu mapa de respaldo.</strong> Te mostramos qué coincide, qué diferencia hay que revisar y qué no tiene respaldo.</li>
        <li><strong>Aclara con 1 clic y copia la nota.</strong> Pégala en el chat de soporte de belo junto con tus archivos.</li>
      </ol>
      <div className="info-box">Esto no aprueba documentos ni desbloquea cuentas. Los archivos subidos se leen localmente en memoria mientras el expediente esté abierto; no se envían a un servidor externo y puedes corregir cualquier dato manualmente.</div>
    </Modal>
  );
}

export function SnippetModal({ doc, onClose }: { doc: CaseDocument; onClose: () => void }) {
  const attachment = doc.attachment;
  const fragments = doc.fields.flatMap((f) => (f.fragment ? [f.fragment] : []));

  return (
    <Modal title={attachment ? 'Archivo adjunto y lectura' : 'Fragmento original'} onClose={onClose}>
      <div className="file-name">{doc.title}</div>
      {attachment ? (
        <div className="stack">
          <p className="small muted" style={{ margin: 0 }}>
            Leído localmente en tu navegador sin enviar el archivo a servidores externos. Si algún valor requiere ajuste, edítalo desde “Editar datos”.
          </p>
          {doc.attachmentUrl && (
            <>
              {attachment.type.startsWith('image/') ? (
                <img
                  src={doc.attachmentUrl}
                  alt={`Vista previa de ${doc.title}`}
                  style={{ display: 'block', maxWidth: '100%', maxHeight: '40vh', objectFit: 'contain', margin: '0 auto', borderRadius: 10 }}
                />
              ) : (
                <iframe
                  src={doc.attachmentUrl}
                  title={`Vista previa de ${doc.title}`}
                  style={{ width: '100%', height: '40vh', border: '1px solid var(--line)', borderRadius: 10, background: '#fff' }}
                />
              )}
              {doc.text && (
                <div className="stack" style={{ gap: 4 }}>
                  <span className="tiny" style={{ fontWeight: 700, color: '#1E1E2D' }}>
                    Variables detectadas en el texto (resaltadas en amarillo):
                  </span>
                  <MarkedText text={doc.text} fragments={fragments} label={`Texto extraído de ${doc.title}`} />
                </div>
              )}
              <a className="btn btn-primary link-open-anchor" href={doc.attachmentUrl} download={doc.title}>
                <Icon name="download" size={18} stroke={2} />
                <span>Descargar archivo original</span>
              </a>
            </>
          )}
        </div>
      ) : (
        <>
          <MarkedText text={doc.text} fragments={fragments} label={`Texto original de ${doc.title}`} />
          <p className="tiny muted" style={{ margin: 0 }}>En amarillo, lo que se leyó para Pagador, Monto, Fecha y Servicio. Si un dato no coincide con el texto, corrígelo con “Editar datos”.</p>
        </>
      )}
    </Modal>
  );
}

export function CompareModal({ field, docs, onClose }: { field: FieldKey; docs: CaseDocument[]; onClose: () => void }) {
  return (
    <Modal title={`${FIELD_LABELS[field]} en los 3 archivos`} onClose={onClose}>
      {docs.map((doc) => {
        const f = doc.fields.find((x) => x.key === field);
        return (
          <section key={doc.id} className="stack" style={{ gap: 6 }}>
            <div className="row between">
              <strong className="small">{KIND_LABELS[doc.kind]}</strong>
              <span className="file-name">{doc.title}</span>
            </div>
            {!doc.text ? (
              <div className="info-box">Este archivo no contiene texto legible. Edita el dato desde “Mis Soportes” para compararlo.</div>
            ) : (
              <>
                <MarkedText text={doc.text} fragments={f?.fragment ? [f.fragment] : []} label={`${FIELD_LABELS[field]} en ${doc.title}`} />
                {!f && <span className="tiny muted">No se encontró este dato en el archivo.</span>}
              </>
            )}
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

type UploadPhase = 'choose' | 'camera' | 'uploading' | 'error';

const PHOTO_TIPS = ['Buena luz, sin sombras ni reflejos', 'El documento completo dentro del marco', 'Que se lean quién paga, el monto, la fecha y el servicio'];

export function UploadModal({ kind, title, onUpload, onClose }: {
  kind: CaseDocument['kind'];
  title: string;
  onUpload: (file: File) => void | Promise<void>;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<UploadPhase>('choose');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  async function upload(file: File, from: UploadSource) {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
    if ((from === 'pdf' && !isPdf) || (from === 'foto' && !isImage)) {
      setErrorMessage(from === 'pdf' ? 'Selecciona un archivo PDF.' : 'Selecciona una imagen válida.');
      setPhase('error');
      return;
    }

    setSelectedFileName(file.name);
    setErrorMessage(null);
    setPhase('uploading');
    try {
      await onUpload(file);
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? eMessage(error) : 'No se pudo adjuntar el archivo.');
      setPhase('error');
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>, from: UploadSource) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (file) void upload(file, from);
  }

  const busy = phase === 'uploading';
  return (
    <Modal title={`Cargar: ${title}`} onClose={onClose} disableDismiss={busy}>
      <div className="notice notice-violet" style={{ padding: '10px 12px' }}>
        <Icon name="info" size={18} stroke={2} />
        <div>
          <strong>¿Qué archivo sirve?</strong> {UPLOAD_TIPS[kind]}
          <div className="tiny" style={{ marginTop: 3 }}>Adjunta un PDF o una imagen legible y completa.</div>
        </div>
      </div>

      <div className="dropzone" aria-live="polite">
        <input
          ref={pdfInputRef}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(event) => handleFileChange(event, 'pdf')}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(event) => handleFileChange(event, 'foto')}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => handleFileChange(event, 'foto')}
        />
        {phase === 'choose' && (
          <>
            <strong>Adjunta tu documento</strong>
            <span className="small muted">Selecciona un PDF o toma una foto del documento.</span>
            <div className="upload-options">
              <button type="button" className="upload-option" onClick={() => pdfInputRef.current?.click()}>
                <span className="hub-option-icon" aria-hidden="true">
                  <Icon name="doc" size={22} stroke={2} />
                </span>
                <strong>Subir PDF</strong>
                <span className="tiny muted">Si tienes el archivo</span>
              </button>
              <button type="button" className="upload-option" onClick={() => setPhase('camera')}>
                <span className="hub-option-icon" aria-hidden="true">
                  <Icon name="camera" size={22} stroke={2} />
                </span>
                <strong>Tomar foto</strong>
                <span className="tiny muted">Cámara o galería</span>
              </button>
            </div>
          </>
        )}

        {phase === 'camera' && (
          <>
            <div className="viewfinder" aria-label="Indicaciones para tomar la foto">
              <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
              <div className="paper" aria-hidden="true">
                <span style={{ width: '70%' }} /><span style={{ width: '90%' }} /><span style={{ width: '55%' }} /><span style={{ width: '80%' }} /><span style={{ width: '40%' }} />
              </div>
              <span className="viewfinder-hint">Encuadra el documento completo</span>
            </div>
            <ul className="photo-tips">{PHOTO_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
            <button type="button" className="btn btn-primary" style={{ fontSize: 14 }} onClick={() => cameraInputRef.current?.click()}>
              <Icon name="camera" size={18} stroke={2} />
              <span>Abrir cámara</span>
            </button>
            <button type="button" className="btn btn-ghost" style={{ fontSize: 14 }} onClick={() => galleryInputRef.current?.click()}>
              <Icon name="image" size={18} stroke={2} />
              <span>Elegir imagen de la galería</span>
            </button>
            <button type="button" className="link small" style={{ color: 'var(--muted)' }} onClick={() => setPhase('choose')}>
              ← Volver a las opciones
            </button>
          </>
        )}

        {phase === 'uploading' && (
          <><span className="spinner dark" aria-hidden="true" /><strong>Leyendo variables del documento…</strong><span className="file-name">{selectedFileName}</span></>
        )}
        {phase === 'error' && (
          <>
            <strong>No pudimos adjuntar el archivo.</strong>
            {errorMessage && <span className="small muted">{errorMessage}</span>}
            <button type="button" className="btn btn-ghost" style={{ fontSize: 14 }} onClick={() => { setErrorMessage(null); setPhase('choose'); }}>
              Intentar de nuevo
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

function eMessage(error: Error): string {
  return error.message;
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
    <Modal title={doc.fields.length === 0 ? 'Ingresar datos del soporte' : 'Editar datos del soporte'} onClose={onClose}>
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
      <button type="button" className="btn btn-primary" onClick={() => onSave(editDocument(doc, values, relateConcept))}>
        Guardar y recalcular el mapa
      </button>
    </Modal>
  );
}
