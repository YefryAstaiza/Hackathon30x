import { useEffect, useMemo, useState } from 'react';
import type { DocumentExtractor } from '../../application/ports';
import { type CaseId, loadCase, SYNTHETIC_CASES } from '../../adapters/syntheticCases';
import { buildAlerts } from '../../domain/alerts';
import { buildBackingMap } from '../../domain/backingMap';
import type { ClarificationId } from '../../domain/clarifications';
import type { CaseDocument, FieldKey } from '../../domain/types';
import { Icon } from '../Icon';
import { MapView } from './MapView';
import { CompareModal, EditModal, HowItWorksModal, SnippetModal } from './Modals';
import { SupportsView } from './SupportsView';

type Tab = 'soportes' | 'mapa';
type ModalState =
  | { type: 'how' }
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
  const [docs, setDocs] = useState<CaseDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('soportes');
  const [clarifications, setClarifications] = useState<Partial<Record<FieldKey, ClarificationId>>>({});
  const [internalCallActive, setInternalCallActive] = useState(false);
  const [modal, setModal] = useState<ModalState | null>(null);

  const callActive = externalCallActive ?? internalCallActive;
  const toggleCall = onToggleCall ?? (() => setInternalCallActive((v) => !v));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setClarifications({});
    loadCase(caseId, extractor)
      .then((read) => !cancelled && setDocs(read))
      .catch((e: unknown) => !cancelled && setLoadError(e instanceof Error ? e.message : 'No pudimos leer los documentos.'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [caseId, extractor]);

  const rows = useMemo(() => buildBackingMap(docs), [docs]);
  const alerts = useMemo(() => buildAlerts(docs), [docs]);
  const activeCase = SYNTHETIC_CASES.find((c) => c.id === caseId)!;

  function saveDoc(updated: CaseDocument) {
    setDocs((all) => all.map((d) => (d.id === updated.id ? updated : d)));
    setModal(null);
  }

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
            <button key={c.id} className="case-chip" aria-pressed={c.id === caseId} onClick={() => setCaseId(c.id)}>{c.label}</button>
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

      {loading && (
        <div className="info-box row" role="status"><Icon name="doc" size={18} /> Leyendo tus documentos con IA (simulada)…</div>
      )}
      {loadError && <div className="alert-box" role="alert">{loadError}</div>}

      {!loading && !loadError && tab === 'soportes' && (
        <SupportsView
          docs={docs}
          onShowSnippet={(doc) => setModal({ type: 'snippet', doc })}
          onEdit={(doc) => setModal({ type: 'edit', doc })}
          onGoToMap={() => setTab('mapa')}
        />
      )}
      {!loading && !loadError && tab === 'mapa' && (
        <MapView
          docs={docs}
          rows={rows}
          alerts={alerts}
          clarifications={clarifications}
          onClarify={(field, id) => setClarifications((c) => ({ ...c, [field]: id }))}
          onCompare={(field) => setModal({ type: 'compare', field })}
        />
      )}

      {modal?.type === 'how' && <HowItWorksModal onClose={() => setModal(null)} />}
      {modal?.type === 'snippet' && <SnippetModal doc={modal.doc} onClose={() => setModal(null)} />}
      {modal?.type === 'edit' && <EditModal doc={modal.doc} onSave={saveDoc} onClose={() => setModal(null)} />}
      {modal?.type === 'compare' && <CompareModal field={modal.field} docs={docs} onClose={() => setModal(null)} />}
    </div>
  );
}
