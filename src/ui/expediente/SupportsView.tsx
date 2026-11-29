import { formatMoney, parseMoney } from '../../domain/money';
import { RAILS } from '../../domain/rails';
import type { CaseDocument, DocKind, FieldKey } from '../../domain/types';
import { Collapsible } from './Collapsible';

export const DOC_ORDER: DocKind[] = ['contrato', 'factura', 'comprobante'];

export const CARDS: Record<DocKind, { emoji: string; title: string; hint: string }> = {
  contrato: { emoji: '🤝', title: '1. ¿Qué trabajo acordaste?', hint: 'Contrato o acuerdo con tu cliente.' },
  factura: {
    emoji: '🧾',
    title: '2. ¿Cuánto le cobraste?',
    hint: 'Cuenta de cobro (Colombia) o factura / invoice: la IA las reconoce como el mismo tipo de documento.',
  },
  comprobante: { emoji: '💸', title: '3. ¿Cuánto dinero te enviaron?', hint: 'Comprobante de transferencia ACH, Wire, Payoneer, SEPA o Bre-B.' },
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
}

function CardHeader({ kind, children }: { kind: DocKind; children: React.ReactNode }) {
  const card = CARDS[kind];
  return (
    <div className="doc-card-head">
      <span className="doc-emoji" aria-hidden="true">{card.emoji}</span>
      <div className="stack" style={{ gap: 6, minWidth: 0 }}>
        <strong style={{ fontSize: 16 }}>{card.title}</strong>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{children}</div>
      </div>
    </div>
  );
}

export function SupportsView({ docs, onUpload, onUploadAll, uploadingAll, onShowSnippet, onEdit, onGoToMap }: Props) {
  const loaded = DOC_ORDER.filter((k) => docs[k]).length;

  return (
    <div className="stack">
      <div className="row between">
        <span className="small" style={{ fontWeight: 600 }}>{loaded} de 3 soportes cargados</span>
        {loaded < 3 && (
          <button className="btn-soft" onClick={onUploadAll} disabled={uploadingAll}>
            {uploadingAll ? 'Cargando…' : '⚡ Cargar los 3 de ejemplo'}
          </button>
        )}
      </div>

      {DOC_ORDER.map((kind) => {
        const doc = docs[kind];
        const card = CARDS[kind];

        if (!doc) {
          return (
            <section key={kind} className="card stack pending-card" aria-label={card.title}>
              <CardHeader kind={kind}><span className="badge badge-pending">Pendiente</span></CardHeader>
              <span className="small muted">{card.hint}</span>
              <button className="btn btn-ghost" style={{ fontSize: 14 }} onClick={() => onUpload(kind)}>📎 Cargar archivo</button>
            </section>
          );
        }

        const edited = doc.fields.some((f) => f.corrected);
        return (
          <Collapsible
            key={doc.id}
            label={card.title}
            header={
              <CardHeader kind={kind}>
                <span className="badge badge-loaded">Cargado</span>
                {(doc.attachment?.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(doc.title)) && (
                  <span className="badge badge-violet">📷 Foto</span>
                )}
                {doc.rail && <span className="badge badge-violet">Riel: {RAILS[doc.rail].label}</span>}
                {edited && <span className="badge badge-edited">Editado por ti</span>}
              </CardHeader>
            }
          >
            <span className="small muted">{card.hint}</span>
            <span className="file-name">{doc.title}</span>
            <dl className="fields-grid">
              {SHOWN.map(({ key, label }) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{display(doc, key)}</dd>
                </div>
              ))}
            </dl>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn-outline" onClick={() => onShowSnippet(doc)}>
                {doc.attachment ? '📎 Ver archivo adjunto' : '👁️ Ver fragmento original'}
              </button>
              <button className="btn-outline" onClick={() => onEdit(doc)}>
                {doc.attachment ? '✏️ Ingresar datos' : '✏️ Editar / Simular otro'}
              </button>
            </div>
            <button className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => onUpload(kind)}>🔄 Reemplazar archivo</button>
          </Collapsible>
        );
      })}

      <button className="btn btn-primary" onClick={onGoToMap}>🔍 Ver mi Mapa de Respaldo →</button>
    </div>
  );
}
