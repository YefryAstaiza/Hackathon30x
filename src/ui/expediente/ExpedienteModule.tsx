import { useEffect, useMemo, useRef, useState } from 'react';
import type { DocumentExtractor } from '../../application/ports';
import { type CaseId, loadDocument, SYNTHETIC_CASES } from '../../adapters/syntheticCases';
import { buildAlerts } from '../../domain/alerts';
import { buildBackingMap } from '../../domain/backingMap';
import type { ClarificationId } from '../../domain/clarifications';
import type { CaseDocument, DocKind, FieldKey } from '../../domain/types';
import { MapView } from './MapView';
import { CompareModal, EditModal, HowItWorksModal, SnippetModal, UploadModal } from './Modals';
import { CARDS, DOC_ORDER, SupportsView } from './SupportsView';

type Tab = 'soportes' | 'mapa';
type ModalState =
  | { type: 'how' }
  | { type: 'upload'; kind: DocKind }
  | { type: 'snippet'; doc: CaseDocument }
  | { type: 'edit'; doc: CaseDocument }
  | { type: 'compare'; field: FieldKey };

export function ExpedienteModule({
  extractor,
  onBack,
  callActive: externalCallActive,
  onToggleCall,
}: {
  extractor: DocumentExtractor;
  onBack: () => void;
  callActive?: boolean;
  onToggleCall?: () => void;
}) {
  const [caseId, setCaseId] = useState<CaseId>('camila_parcial');
  const [docsByKind, setDocsByKind] = useState<Partial<Record<DocKind, CaseDocument>>>({});
  const [uploadingAll, setUploadingAll] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('soportes');
  const [clarifications, setClarifications] = useState<Partial<Record<FieldKey, ClarificationId>>>({});
  const [internalCallActive, setInternalCallActive] = useState(false);
  const [modal, setModal] = useState<ModalState | null>(null);
  const attachmentUrls = useRef(new Set<string>());

  useEffect(() => () => {
    attachmentUrls.current.forEach((url) => URL.revokeObjectURL(url));
    attachmentUrls.current.clear();
  }, []);

  const docs = useMemo(() => DOC_ORDER.flatMap((k) => (docsByKind[k] ? [docsByKind[k]] : [])), [docsByKind]);
  const callActive = externalCallActive ?? internalCallActive;
  const toggleCall = onToggleCall ?? (() => setInternalCallActive((v) => !v));
  const rows = useMemo(() => buildBackingMap(docs), [docs]);
  const alerts = useMemo(() => buildAlerts(docs), [docs]);
  const activeCase = SYNTHETIC_CASES.find((c) => c.id === caseId)!;

  function selectCase(id: CaseId) {
    attachmentUrls.current.forEach((url) => URL.revokeObjectURL(url));
    attachmentUrls.current.clear();
    setCaseId(id);
    setDocsByKind({});
    setClarifications({});
    setLoadError(null);
    setTab('soportes');
  }

  function upload(kind: DocKind, file: File) {
    const attachmentUrl = URL.createObjectURL(file);
    const previousUrl = docsByKind[kind]?.attachmentUrl;
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
      attachmentUrls.current.delete(previousUrl);
    }
    attachmentUrls.current.add(attachmentUrl);
    const doc: CaseDocument = {
      id: `${caseId}-${kind}-${Date.now()}`,
      kind,
      title: file.name,
      attachment: file,
      attachmentUrl,
      text: '',
      fields: [],
    };
    setDocsByKind((all) => ({ ...all, [kind]: doc }));
  }

  async function uploadAll() {
    setUploadingAll(true);
    setLoadError(null);
    try {
      const missing = DOC_ORDER.filter((k) => !docsByKind[k]);
      const read = await Promise.all(missing.map((k) => loadDocument(caseId, k, extractor)));
      setDocsByKind((all) => ({ ...all, ...Object.fromEntries(read.map((d) => [d.kind, d])) }));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'No pudimos leer los documentos.');
    } finally {
      setUploadingAll(false);
    }
  }

  function saveDoc(updated: CaseDocument) {
    setDocsByKind((all) => ({ ...all, [updated.kind]: updated }));
    setModal(null);
  }

  const missing = 3 - docs.length;

  return (
    <div className="stack">
      <div className="topbar no-print">
        <button className="btn-soft" onClick={onBack}>← Volver</button>
        <button className="btn-soft" style={{ marginLeft: 'auto' }} onClick={() => setModal({ type: 'how' })}>✨ ¿Cómo funciona?</button>
      </div>
      <header className="stack" style={{ gap: 4 }}>
        <h1 className="mod-title">Expediente de cobro</h1>
        <p className="subtitle" style={{ margin: 0 }}>Ordena y revisa tus documentos antes de enviarlos a soporte</p>
      </header>

      <div className="stack no-print" style={{ gap: 6 }}>
        <span className="tiny muted">Casos de ejemplo (datos sintéticos de Camila Andrade, freelancer en Popayán)</span>
        <div className="case-bar">
          {SYNTHETIC_CASES.map((c) => (
            <button key={c.id} className="case-chip" aria-pressed={c.id === caseId} onClick={() => selectCase(c.id)}>{c.label}</button>
          ))}
        </div>
        <span className="tiny muted">{activeCase.description}</span>
      </div>

      <button className="call-toggle no-print" aria-pressed={callActive} onClick={toggleCall}>
        <span>📞 Simular llamada activa</span>
        <span className="switch" aria-hidden="true" />
      </button>
      {callActive && (
        <div className="alert-box" role="alert">
          <strong>📞 Estás en una llamada.</strong> belo jamás te llamará ni te escribirá por WhatsApp. Si alguien al teléfono te pide mover, devolver o reenviar dinero, corta y escribe a soporte desde la app.
          <p className="tiny" style={{ margin: '6px 0 0' }}>Simulación para la demo. En la app nativa, esta alerta podría activarse al detectar una llamada en curso (propuesta).</p>
        </div>
      )}

      <div className="tabs no-print" role="tablist" aria-label="Vistas del expediente">
        <button className="tab" role="tab" aria-selected={tab === 'soportes'} onClick={() => setTab('soportes')}>1. Mis Soportes</button>
        <button className="tab" role="tab" aria-selected={tab === 'mapa'} onClick={() => setTab('mapa')}>2. Mapa de Respaldo</button>
      </div>

      {loadError && <div className="alert-box" role="alert">{loadError}</div>}

      {tab === 'soportes' && (
        <SupportsView
          docs={docsByKind}
          onUpload={(kind) => setModal({ type: 'upload', kind })}
          onUploadAll={uploadAll}
          uploadingAll={uploadingAll}
          onShowSnippet={(doc) => setModal({ type: 'snippet', doc })}
          onEdit={(doc) => setModal({ type: 'edit', doc })}
          onGoToMap={() => setTab('mapa')}
        />
      )}

      {tab === 'mapa' && docs.length === 0 && (
        <div className="card stack" style={{ textAlign: 'center' }}>
          <span style={{ fontSize: 28 }} aria-hidden="true">📂</span>
          <strong>Aún no hay soportes</strong>
          <span className="small muted">Carga tus 3 documentos para ver qué respalda cada dato de tu cobro.</span>
          <button className="btn btn-primary" onClick={() => setTab('soportes')}>📎 Ir a cargar mis soportes</button>
        </div>
      )}
      {tab === 'mapa' && docs.length > 0 && (
        <>
          {missing > 0 && (
            <div className="info-box">
              Te {missing === 1 ? 'falta 1 soporte' : `faltan ${missing} soportes`}: el mapa solo compara lo que cargaste.{' '}
              <button className="link small" onClick={() => setTab('soportes')}>Cargar ahora</button>
            </div>
          )}
          <MapView
            docs={docs}
            rows={rows}
            alerts={alerts}
            clarifications={clarifications}
            onClarify={(field, id) => setClarifications((c) => ({ ...c, [field]: id }))}
            onCompare={(field) => setModal({ type: 'compare', field })}
          />
        </>
      )}

      {modal?.type === 'how' && <HowItWorksModal onClose={() => setModal(null)} />}
      {modal?.type === 'upload' && (
        <UploadModal
          kind={modal.kind}
          title={CARDS[modal.kind].title.replace(/^\d\.\s*/, '')}
          onUpload={(file) => upload(modal.kind, file)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'snippet' && <SnippetModal doc={modal.doc} onClose={() => setModal(null)} />}
      {modal?.type === 'edit' && <EditModal doc={modal.doc} onSave={saveDoc} onClose={() => setModal(null)} />}
      {modal?.type === 'compare' && <CompareModal field={modal.field} docs={docs} onClose={() => setModal(null)} />}
    </div>
  );
}
