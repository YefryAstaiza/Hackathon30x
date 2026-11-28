import { useState } from 'react';
import { buildSupportCase } from '../../domain/supportCase';
import type { BackingRow, DeclaredPayment, FieldKey, UserExplanation } from '../../domain/types';
import { Icon } from '../Icon';

interface Props {
  declared: DeclaredPayment;
  rows: BackingRow[];
  explanations: Partial<Record<FieldKey, UserExplanation>>;
  question: string;
  onQuestion: (q: string) => void;
  onDone: () => void;
}

export function SupportStep({ declared, rows, explanations, question, onQuestion, onDone }: Props) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'error'>('idle');
  const text = buildSupportCase({ declared, rows, explanations, question });

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
  }

  return (
    <div className="stack">
      <p className="subtitle">Copia este mensaje y pégalo en el chat de soporte junto con tus documentos. Nada se envía automáticamente.</p>
      <div className="field">
        <label htmlFor="pregunta">¿Qué quieres preguntar?</label>
        <input id="pregunta" className="input" value={question} onChange={(e) => onQuestion(e.target.value)} />
      </div>
      <pre className="support-text" aria-label="Mensaje para soporte">{text}</pre>
      <button className="btn btn-primary" onClick={copy}>
        <Icon name={copied === 'ok' ? 'check' : 'copy'} size={18} />
        {copied === 'ok' ? 'Copiado' : 'Copiar mensaje'}
      </button>
      {copied === 'error' && (
        <p className="small" role="alert" style={{ margin: 0, color: 'var(--amber-ink)' }}>
          No pudimos copiar automáticamente. Selecciona el texto y cópialo a mano.
        </p>
      )}
      <button className="btn btn-ghost" onClick={onDone}>Volver al inicio</button>
    </div>
  );
}
