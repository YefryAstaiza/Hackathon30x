import { Fragment, useState } from 'react';
import { FIELD_LABELS } from '../../domain/explanations';
import type { CaseDocument, ExtractedField } from '../../domain/types';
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

function DocReview({ doc, onField }: { doc: CaseDocument; onField: (key: ExtractedField['key'], value: string) => void }) {
  const [focusKey, setFocusKey] = useState<string | null>(null);
  return (
    <section className="card stack">
      <div className="row">
        <span className="doc-kind"><Icon name="doc" /></span>
        <strong>{doc.title}</strong>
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
        <DocReview key={doc.id} doc={doc} onField={(key, value) => updateField(doc.id, key, value)} />
      ))}
      <button className="btn btn-primary" onClick={onContinue}>Ver mi mapa de respaldo</button>
    </div>
  );
}
