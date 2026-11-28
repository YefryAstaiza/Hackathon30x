import { Fragment, useState } from 'react';
import { FIELD_LABELS } from '../../domain/explanations';
import { RAILS } from '../../domain/rails';
import type { CaseDocument, ExtractedField, PayerKind } from '../../domain/types';
import { Icon } from '../Icon';

function HighlightedText({ doc, focusKey }: { doc: CaseDocument; focusKey: string | null }) {
  const sorted = [...doc.fields].sort((a, b) => a.fragment.start - b.fragment.start);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  sorted.forEach((f) => {
    if (f.fragment.start < cursor) return;
    parts.push(<Fragment key={`t${cursor}`}>{doc.text.slice(cursor, f.fragment.start)}</Fragment>);
    parts.push(
      <mark key={f.key} className={focusKey === f.key ? 'focus' : ''}>
        {doc.text.slice(f.fragment.start, f.fragment.end)}
      </mark>,
    );
    cursor = f.fragment.end;
  });
  parts.push(<Fragment key="end">{doc.text.slice(cursor)}</Fragment>);
  return <div className="doc-text" aria-label={`Texto original de ${doc.title}`}>{parts}</div>;
}

const PAYER_KINDS: Array<{ value: PayerKind; label: string }> = [
  { value: 'empresa', label: 'Una empresa' },
  { value: 'persona', label: 'Una persona' },
  { value: 'propia', label: 'Una cuenta mía' },
];

interface DocReviewProps {
  doc: CaseDocument;
  onField: (key: ExtractedField['key'], value: string) => void;
  onPayerKind: (kind: PayerKind) => void;
}

function DocReview({ doc, onField, onPayerKind }: DocReviewProps) {
  const [focusKey, setFocusKey] = useState<string | null>(null);
  return (
    <section className="card stack">
      <div className="row">
        <span className="doc-kind"><Icon name="doc" /></span>
        <div>
          <strong>{doc.title}</strong>
          {doc.rail && <div className="muted tiny">Llegó por: {RAILS[doc.rail].label}</div>}
        </div>
      </div>
      <HighlightedText doc={doc} focusKey={focusKey} />
      {doc.fields.map((f) => (
        <div key={f.key} className="reading">
          <label htmlFor={`${doc.id}-${f.key}`} className="small" style={{ fontWeight: 600 }}>
            {FIELD_LABELS[f.key]}
          </label>
          <div className="stack" style={{ gap: 4 }}>
            <input
              id={`${doc.id}-${f.key}`}
              className="input"
              value={f.value}
              onFocus={() => setFocusKey(f.key)}
              onBlur={() => setFocusKey(null)}
              onChange={(e) => onField(f.key, e.target.value)}
            />
            {f.corrected && <span className="tiny" style={{ color: 'var(--violet)', fontWeight: 600 }}>Corregido por ti</span>}
          </div>
        </div>
      ))}
      {doc.kind === 'comprobante' && (
        <div className="reading">
          <label htmlFor={`${doc.id}-payer-kind`} className="small" style={{ fontWeight: 600 }}>Quién pagó</label>
          <select
            id={`${doc.id}-payer-kind`}
            className="input"
            value={doc.payerKind ?? ''}
            onChange={(e) => onPayerKind(e.target.value as PayerKind)}
          >
            <option value="" disabled>Elige una opción</option>
            {PAYER_KINDS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
      )}
    </section>
  );
}

export function ReviewStep({ docs, onChange, onContinue }: { docs: CaseDocument[]; onChange: (docs: CaseDocument[]) => void; onContinue: () => void }) {
  function updateField(docId: string, key: ExtractedField['key'], value: string) {
    onChange(
      docs.map((d) =>
        d.id !== docId
          ? d
          : {
              ...d,
              // A human correction replaces the AI canonical form so code compares what the person wrote.
              fields: d.fields.map((f) => (f.key === key ? { ...f, value, canonical: undefined, corrected: true } : f)),
            },
      ),
    );
  }

  return (
    <div className="stack">
      <p className="subtitle">La lectura automática puede equivocarse. Toca un dato para ver de dónde salió y corrígelo si no coincide.</p>
      <div className="notice notice-gray">
        <Icon name="alert" size={18} />
        <span>Las fechas se leen como AAAA-MM-DD. Compara cada una con el texto resaltado.</span>
      </div>
      {docs.map((doc) => (
        <DocReview
          key={doc.id}
          doc={doc}
          onField={(key, value) => updateField(doc.id, key, value)}
          onPayerKind={(payerKind) => onChange(docs.map((d) => (d.id === doc.id ? { ...d, payerKind } : d)))}
        />
      ))}
      <button className="btn btn-primary" onClick={onContinue}>Ver mi mapa de respaldo</button>
    </div>
  );
}
