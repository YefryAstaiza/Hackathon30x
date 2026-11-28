import { SYNTHETIC_DOCS } from '../../adapters/syntheticDocs';
import { Icon } from '../Icon';

const KIND_LABEL = { factura: 'Factura', contrato: 'Contrato', comprobante: 'Comprobante' } as const;

interface Props {
  selected: string[];
  onToggle: (id: string) => void;
  reading: boolean;
  error: string | null;
  onRead: () => void;
}

export function AttachStep({ selected, onToggle, reading, error, onRead }: Props) {
  return (
    <div className="stack">
      <p className="subtitle">Una factura, un contrato y el comprobante de pago suelen contar toda la historia del cobro.</p>
      <div className="notice notice-violet">
        <Icon name="shield" size={18} />
        <span><strong>Prototipo:</strong> trabajas con documentos de ejemplo. No subas archivos reales ni datos personales.</span>
      </div>
      {SYNTHETIC_DOCS.map((doc) => {
        const isOn = selected.includes(doc.id);
        return (
          <button
            key={doc.id}
            className={`doc-option ${isOn ? 'selected' : ''}`}
            onClick={() => onToggle(doc.id)}
            aria-pressed={isOn}
          >
            <span className="doc-kind"><Icon name="doc" /></span>
            <span>
              <span style={{ display: 'block', fontWeight: 600 }}>{doc.title}</span>
              <span className="muted small">{KIND_LABEL[doc.kind]} · {doc.hint}</span>
            </span>
            <span className="check">{isOn && <Icon name="check" size={14} stroke={3} />}</span>
          </button>
        );
      })}
      {error && <p className="small" role="alert" style={{ color: 'var(--amber-ink)', margin: 0 }}>{error}</p>}
      <button className="btn btn-primary" disabled={selected.length === 0 || reading} onClick={onRead}>
        {reading ? <><span className="spinner" /> Leyendo documentos…</> : `Leer ${selected.length} documento${selected.length === 1 ? '' : 's'}`}
      </button>
    </div>
  );
}
