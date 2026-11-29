import { useEffect, useMemo, useRef, useState } from 'react';
import type { DocumentExtractor } from '../../application/ports';
import { type CaseId, loadDocument, SYNTHETIC_CASES } from '../../adapters/syntheticCases';
import { readUploadedDocument } from '../../adapters/uploadedFileReader';
import { buildAlerts } from '../../domain/alerts';
import { buildBackingMap } from '../../domain/backingMap';
import type { ClarificationId } from '../../domain/clarifications';
import type { CaseDocument, DocKind, FieldKey } from '../../domain/types';
import { Icon } from '../Icon';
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
  embedded = false,
  helpSignal = 0,
  onOpenCatalog,
}: {
  extractor: DocumentExtractor;
  onBack: () => void;
  embedded?: boolean;
  helpSignal?: number;
  onOpenCatalog?: () => void;
}) {
  const [caseId, setCaseId] = useState<CaseId>('camila_parcial');
  const [docsByKind, setDocsByKind] = useState<Partial<Record<DocKind, CaseDocument>>>({});
  const [uploadingAll, setUploadingAll] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('soportes');
  const [clarifications, setClarifications] = useState<Partial<Record<FieldKey, ClarificationId>>>({});
  const [modal, setModal] = useState<ModalState | null>(null);
  const attachmentUrls = useRef(new Set<string>());

  useEffect(() => () => {
    attachmentUrls.current.forEach((url) => URL.revokeObjectURL(url));
    attachmentUrls.current.clear();
  }, []);

  useEffect(() => {
    if (helpSignal > 0) {
      setModal({ type: 'how' });
    }
  }, [helpSignal]);

  const docs = useMemo(() => DOC_ORDER.flatMap((k) => (docsByKind[k] ? [docsByKind[k]] : [])), [docsByKind]);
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

  async function upload(kind: DocKind, file: File): Promise<void> {
    const attachmentUrl = URL.createObjectURL(file);
    const previousUrl = docsByKind[kind]?.attachmentUrl;
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
      attachmentUrls.current.delete(previousUrl);
    }
    attachmentUrls.current.add(attachmentUrl);
    try {
      const doc = await readUploadedDocument(file, kind, caseId, extractor, attachmentUrl);
      setDocsByKind((all) => ({ ...all, [kind]: doc }));
    } catch (error) {
      attachmentUrls.current.delete(attachmentUrl);
      URL.revokeObjectURL(attachmentUrl);
      throw error;
    }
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
    <div className="stack" style={{ gap: 12 }}>
      {!embedded && (
        <>
          <div className="topbar no-print">
            <button type="button" className="btn-soft row" style={{ gap: 6 }} onClick={onBack}>
              <Icon name="back" size={16} /> Volver
            </button>
            <button
              type="button"
              className="btn-soft row"
              style={{ marginLeft: 'auto', gap: 6 }}
              onClick={() => setModal({ type: 'how' })}
            >
              <Icon name="sparkles" size={15} /> ¿Cómo funciona?
            </button>
          </div>
          <header className="stack" style={{ gap: 4 }}>
            <h1 className="mod-title">Expediente de cobro</h1>
          </header>
        </>
      )}

      <p className="hub-description no-print">
        Ordena y cruza tu contrato, cuenta de cobro y comprobante antes de enviarlos a soporte.
      </p>

      <div className="tabs no-print" role="tablist" aria-label="Vistas del expediente">
        <button
          type="button"
          className="tab"
          role="tab"
          aria-selected={tab === 'soportes'}
          onClick={() => setTab('soportes')}
        >
          1. Mis Soportes
        </button>
        <button
          type="button"
          className="tab"
          role="tab"
          aria-selected={tab === 'mapa'}
          onClick={() => setTab('mapa')}
        >
          2. Mapa de Respaldo
        </button>
      </div>

      <div className="expediente-scenario-card no-print">
        <div className="row between" style={{ gap: 6 }}>
          <span className="tiny" style={{ fontWeight: 700, color: '#1E1E2D' }}>
            Escenario de prueba
          </span>
          <span className="tiny muted">Datos sintéticos · Camila Andrade</span>
        </div>
        <div className="expediente-case-chips">
          {SYNTHETIC_CASES.map((c) => (
            <button
              key={c.id}
              type="button"
              className="case-chip"
              aria-pressed={c.id === caseId}
              onClick={() => selectCase(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <span className="tiny muted" style={{ lineHeight: 1.38 }}>
          {activeCase.description}
        </span>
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
          onOpenCatalog={onOpenCatalog}
        />
      )}

      {tab === 'mapa' && docs.length === 0 && (
        <div className="card stack" style={{ textAlign: 'center', alignItems: 'center', padding: '24px 18px' }}>
          <span className="hub-option-icon" aria-hidden="true">
            <Icon name="folder" size={24} stroke={2} />
          </span>
          <strong style={{ fontSize: 16 }}>Aún no hay soportes cargados</strong>
          <span className="small muted">
            Adjunta tus 3 documentos (o usa el ejemplo precargado) para ver qué respalda cada dato de tu cobro.
          </span>
          <button type="button" className="btn btn-primary" onClick={() => setTab('soportes')}>
            <Icon name="upload" size={18} stroke={2} /> Ir a cargar mis soportes
          </button>
        </div>
      )}

      {tab === 'mapa' && docs.length > 0 && (
        <>
          {missing > 0 && (
            <div className="info-box no-print">
              Te {missing === 1 ? 'falta 1 soporte' : `faltan ${missing} soportes`}: el mapa solo compara lo que cargaste.{' '}
              <button type="button" className="link small" onClick={() => setTab('soportes')}>
                Cargar ahora
              </button>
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
