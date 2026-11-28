import { useState } from 'react';
import type { SourceDocument } from '../../application/ports';
import { SYNTHETIC_DOCS } from '../../adapters/syntheticDocs';
import type { DocKind } from '../../domain/types';
import { Icon } from '../Icon';

const KIND_LABEL: Record<DocKind, string> = { factura: 'Cuenta de cobro o factura', contrato: 'Contrato', comprobante: 'Comprobante' };

const PASTE_EXAMPLE = [
  'Transferencia Wire recibida',
  'Ordenante: Northwind Studio LLC',
  'Fecha: 6 de marzo de 2026',
  'Acreditado: 1.780,00 USDC',
].join('\n');

interface Props {
  selected: string[];
  customDocs: SourceDocument[];
  onToggle: (id: string) => void;
  onAddCustom: (kind: DocKind, text: string) => void;
  reading: boolean;
  error: string | null;
  onRead: () => void;
}

function DocOption({ id, title, subtitle, isOn, onToggle }: { id: string; title: string; subtitle: string; isOn: boolean; onToggle: (id: string) => void }) {
  return (
    <button className={`doc-option ${isOn ? 'selected' : ''}`} onClick={() => onToggle(id)} aria-pressed={isOn}>
      <span className="doc-kind"><Icon name="doc" /></span>
      <span>
        <span style={{ display: 'block', fontWeight: 600 }}>{title}</span>
        <span className="muted small">{subtitle}</span>
      </span>
      <span className="check">{isOn && <Icon name="check" size={14} stroke={3} />}</span>
    </button>
  );
}

export function AttachStep({ selected, customDocs, onToggle, onAddCustom, reading, error, onRead }: Props) {
  const [pasting, setPasting] = useState(false);
  const [kind, setKind] = useState<DocKind>('comprobante');
  const [text, setText] = useState('');

  function add() {
    onAddCustom(kind, text);
    setText('');
    setPasting(false);
  }

  return (
    <div className="stack">
      <p className="subtitle">Una cuenta de cobro, un contrato y el comprobante de pago suelen contar toda la historia del cobro.</p>
      <div className="notice notice-violet">
        <Icon name="shield" size={18} />
        <span><strong>Prototipo:</strong> trabajas con documentos de ejemplo. No pegues ni subas documentos reales ni datos personales.</span>
      </div>

      {SYNTHETIC_DOCS.map((doc) => (
        <DocOption key={doc.id} id={doc.id} title={doc.title} subtitle={`${KIND_LABEL[doc.kind]} · ${doc.hint}`} isOn={selected.includes(doc.id)} onToggle={onToggle} />
      ))}
      {customDocs.map((doc) => (
        <DocOption key={doc.id} id={doc.id} title={doc.title} subtitle={`${KIND_LABEL[doc.kind]} · pegado por ti`} isOn={selected.includes(doc.id)} onToggle={onToggle} />
      ))}

      {!pasting ? (
        <button className="btn btn-ghost" onClick={() => setPasting(true)}>
          <Icon name="plus" size={18} /> Pegar otro documento de ejemplo
        </button>
      ) : (
        <section className="card stack">
          <div className="field">
            <label htmlFor="paste-kind">Tipo de documento</label>
            <select id="paste-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as DocKind)}>
              <option value="factura">Cuenta de cobro o factura</option>
              <option value="contrato">Contrato</option>
              <option value="comprobante">Comprobante</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="paste-text">Texto del documento (inventado)</label>
            <textarea id="paste-text" className="input" rows={6} value={text} placeholder={PASTE_EXAMPLE} onChange={(e) => setText(e.target.value)} />
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-ghost" onClick={() => setText(PASTE_EXAMPLE)}>Usar ejemplo</button>
            <button className="btn btn-primary" disabled={!text.trim()} onClick={add}>Agregar</button>
          </div>
        </section>
      )}

      {error && <p className="small" role="alert" style={{ color: 'var(--amber-ink)', margin: 0 }}>{error}</p>}
      <button className="btn btn-primary" disabled={selected.length === 0 || reading} onClick={onRead}>
        {reading ? <><span className="spinner" /> Leyendo documentos…</> : `Leer ${selected.length} documento${selected.length === 1 ? '' : 's'}`}
      </button>
      <p className="tiny muted" style={{ margin: 0, textAlign: 'center' }}>
        Lectura asistida simulada: en este prototipo la hacen reglas; en producción, un modelo de IA.
      </p>
    </div>
  );
}
