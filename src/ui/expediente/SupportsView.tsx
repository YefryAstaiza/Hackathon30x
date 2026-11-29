import { formatMoney, parseMoney } from '../../domain/money';
import { RAILS } from '../../domain/rails';
import type { CaseDocument, DocKind, FieldKey } from '../../domain/types';
import { Icon, type IconName } from '../Icon';
import { Collapsible } from './Collapsible';

export const DOC_ORDER: DocKind[] = ['contrato', 'factura', 'comprobante'];

export const CARDS: Record<DocKind, { icon: IconName; title: string; hint: string }> = {
  contrato: {
    icon: 'briefcase',
    title: '1. ¿Qué trabajo acordaste?',
    hint: 'Contrato o acuerdo comercial con tu cliente.',
  },
  factura: {
    icon: 'doc',
    title: '2. ¿Cuánto le cobraste?',
    hint: 'Cuenta de cobro (Colombia) o factura / invoice.',
  },
  comprobante: {
    icon: 'receipt',
    title: '3. ¿Cuánto dinero te enviaron?',
    hint: 'Comprobante ACH, Wire, Payoneer, SEPA o Bre-B.',
  },
};

const SHOWN: Array<{ key: FieldKey; label: string }> = [
  { key: 'pagador', label: 'Pagador' },
  { key: 'monto', label: 'Monto (USD)' },
  { key: 'fecha', label: 'Fecha' },
  { key: 'concepto', label: 'Servicio / Concepto' },
];

function display(doc: CaseDocument, key: FieldKey): string {
  const f = doc.fields.find((x) => x.key === key);
  if (!f?.value.trim()) return '—';
  if (key === 'monto') {
    const money = parseMoney(f.value);
    return money ? formatMoney(money).replace(/^USD /, '') : f.value;
  }
  return f.value;
}

interface Props {
  docs: Partial<Record<DocKind, CaseDocument>>;
  onUpload: (kind: DocKind) => void;
  onUploadAll: () => void;
  uploadingAll: boolean;
  onShowSnippet: (doc: CaseDocument) => void;
  onEdit: (doc: CaseDocument) => void;
  onGoToMap: () => void;
  onOpenCatalog?: () => void;
}

export function SupportsView({
  docs,
  onUpload,
  onUploadAll,
  uploadingAll,
  onShowSnippet,
  onEdit,
  onGoToMap,
  onOpenCatalog,
}: Props) {
  const loaded = DOC_ORDER.filter((k) => docs[k]).length;

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row between" style={{ padding: '0 2px' }}>
        <span className="small" style={{ fontWeight: 700, color: '#1E1E2D' }}>
          {loaded} de 3 soportes cargados
        </span>
        {loaded < 3 && (
          <button
            type="button"
            className="btn-soft row"
            style={{ gap: 5, padding: '6px 12px', fontSize: 12.5 }}
            onClick={onUploadAll}
            disabled={uploadingAll}
          >
            <Icon name="zap" size={14} stroke={2.2} />
            <span>{uploadingAll ? 'Cargando…' : 'Cargar 3 de ejemplo'}</span>
          </button>
        )}
      </div>

      <div className="stack" style={{ gap: 8 }}>
        {DOC_ORDER.map((kind) => {
          const doc = docs[kind];
          const card = CARDS[kind];

          if (!doc) {
            return (
              <button
                key={kind}
                type="button"
                className="hub-option-card"
                onClick={() => onUpload(kind)}
              >
                <span className="hub-option-icon">
                  <Icon name={card.icon} size={24} stroke={2} />
                </span>
                <span className="hub-option-body">
                  <span className="hub-option-title">{card.title}</span>
                  <span className="hub-option-subtitle">{card.hint}</span>
                  <span className="hub-option-meta">Pendiente · Subir PDF o tomar foto</span>
                </span>
                <span className="hub-option-check" aria-hidden="true">
                  <Icon name="chevron" size={18} stroke={2} />
                </span>
              </button>
            );
          }

          const edited = doc.fields.some((f) => f.corrected);
          const isPhoto =
            doc.attachment?.type.startsWith('image/') ||
            /\.(jpe?g|png|webp|heic|heif)$/i.test(doc.title);

          return (
            <Collapsible
              key={doc.id}
              label={card.title}
              className="expediente-loaded-card"
              defaultOpen={Boolean(doc.attachment)}
              header={
                <div className="row" style={{ gap: 12, alignItems: 'center' }}>
                  <span className="hub-option-icon">
                    <Icon name={card.icon} size={24} stroke={2} />
                  </span>
                  <div className="hub-option-body">
                    <span className="hub-option-title">{card.title}</span>
                    <div className="row" style={{ gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
                      <span className="badge badge-loaded">Cargado</span>
                      {isPhoto && (
                        <span className="badge badge-violet">
                          <Icon name="camera" size={11} stroke={2.2} /> Foto
                        </span>
                      )}
                      {doc.rail && (
                        <span className="badge badge-violet">Riel: {RAILS[doc.rail].label}</span>
                      )}
                      {edited && <span className="badge badge-edited">Editado</span>}
                    </div>
                    <span className="hub-option-meta" style={{ wordBreak: 'break-all' }}>
                      {doc.title}
                    </span>
                  </div>
                  <span className="expediente-check-pill" aria-hidden="true">
                    <Icon name="check" size={15} stroke={2.4} />
                  </span>
                </div>
              }
            >
              <span className="small muted">{card.hint}</span>
              <dl className="fields-grid">
                {SHOWN.map(({ key, label }) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{display(doc, key)}</dd>
                  </div>
                ))}
              </dl>
              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn-outline row"
                  style={{ justifyContent: 'center', gap: 6 }}
                  onClick={() => onShowSnippet(doc)}
                >
                  <Icon name={doc.attachment ? 'doc' : 'eye'} size={15} stroke={2} />
                  <span>{doc.attachment ? 'Ver adjunto' : 'Ver fragmento'}</span>
                </button>
                <button
                  type="button"
                  className="btn-outline row"
                  style={{ justifyContent: 'center', gap: 6 }}
                  onClick={() => onEdit(doc)}
                >
                  <Icon name="edit" size={15} stroke={2} />
                  <span>{doc.fields.length === 0 ? 'Ingresar datos' : 'Editar datos'}</span>
                </button>
              </div>
              <button
                type="button"
                className="link small row"
                style={{ alignSelf: 'flex-start', gap: 5 }}
                onClick={() => onUpload(kind)}
              >
                <Icon name="upload" size={14} stroke={2} />
                <span>Reemplazar archivo</span>
              </button>
            </Collapsible>
          );
        })}
      </div>

      <div className="hub-footer-actions">
        <button type="button" className="btn btn-primary" onClick={onGoToMap}>
          Continuar a Mapa de Respaldo
        </button>
        {onOpenCatalog && (
          <button
            type="button"
            className="link small"
            style={{ alignSelf: 'center', padding: '4px 8px' }}
            onClick={onOpenCatalog}
          >
            Ver los 12 atajos organizados →
          </button>
        )}
      </div>
    </div>
  );
}
