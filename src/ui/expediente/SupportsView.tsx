import { formatMoney, parseMoney } from '../../domain/money';
import { RAILS } from '../../domain/rails';
import type { CaseDocument, DocKind, FieldKey } from '../../domain/types';

const CARDS: Record<DocKind, { emoji: string; title: string; hint: string }> = {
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
  docs: CaseDocument[];
  onShowSnippet: (doc: CaseDocument) => void;
  onEdit: (doc: CaseDocument) => void;
  onGoToMap: () => void;
}

export function SupportsView({ docs, onShowSnippet, onEdit, onGoToMap }: Props) {
  return (
    <div className="stack">
      {docs.map((doc) => {
        const card = CARDS[doc.kind];
        const edited = doc.fields.some((f) => f.corrected);
        return (
          <section key={doc.id} className="card stack" aria-label={card.title}>
            <div className="doc-card-head">
              <span className="doc-emoji" aria-hidden="true">{card.emoji}</span>
              <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                <strong style={{ fontSize: 16 }}>{card.title}</strong>
                <span className="small muted">{card.hint}</span>
              </div>
            </div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span className="file-name">{doc.title}</span>
              <span className="badge badge-loaded">Cargado</span>
              {doc.rail && <span className="badge badge-violet">Riel: {RAILS[doc.rail].label}</span>}
              {edited && <span className="badge badge-edited">Editado por ti</span>}
            </div>
            <dl className="fields-grid">
              {SHOWN.map(({ key, label }) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{display(doc, key)}</dd>
                </div>
              ))}
            </dl>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn-outline" onClick={() => onShowSnippet(doc)}>👁️ Ver fragmento original</button>
              <button className="btn-outline" onClick={() => onEdit(doc)}>✏️ Editar / Simular otro</button>
            </div>
          </section>
        );
      })}
      <button className="btn btn-primary" onClick={onGoToMap}>🔍 Ver mi Mapa de Respaldo →</button>
    </div>
  );
}
