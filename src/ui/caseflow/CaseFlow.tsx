import { useMemo, useState } from 'react';
import type { DocumentExtractor, SourceDocument } from '../../application/ports';
import { detectRail } from '../../adapters/heuristicExtractor';
import { SYNTHETIC_DOCS } from '../../adapters/syntheticDocs';
import { buildAlerts } from '../../domain/alerts';
import { buildBackingMap } from '../../domain/backingMap';
import { parseMoney } from '../../domain/money';
import type { CaseDocument, DeclaredPayment, DocKind, FieldKey, UserExplanation } from '../../domain/types';
import { Icon } from '../Icon';
import { AttachStep } from './AttachStep';
import { DeclareStep, type DeclaredForm } from './DeclareStep';
import { MapStep } from './MapStep';
import { ReviewStep } from './ReviewStep';
import { SupportStep } from './SupportStep';

const STEP_TITLES = [
  '¿Qué cobro quieres respaldar?',
  'Elige tus documentos',
  'Revisa lo que leímos',
  'Tu mapa de respaldo',
  'Tu caso, listo para soporte',
];

const INITIAL_FORM: DeclaredForm = {
  pagador: 'Northwind Studio LLC',
  currency: 'USD',
  amount: '1.800,00',
  fecha: '2026-03-03',
  concepto: 'diseño de marca',
};

export function toDeclared(form: DeclaredForm): DeclaredPayment | null {
  const monto = parseMoney(`${form.currency} ${form.amount}`);
  if (!monto || !form.pagador.trim() || !form.fecha || !form.concepto.trim()) return null;
  return { pagador: form.pagador.trim(), monto, fecha: form.fecha, concepto: form.concepto.trim() };
}

export function CaseFlow({ extractor, onExit }: { extractor: DocumentExtractor; onExit: () => void }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<DeclaredForm>(INITIAL_FORM);
  const [selected, setSelected] = useState<string[]>(['factura-0042', 'contrato-nw', 'comprobante-payoneer']);
  const [customDocs, setCustomDocs] = useState<SourceDocument[]>([]);
  const [docs, setDocs] = useState<CaseDocument[]>([]);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Partial<Record<FieldKey, UserExplanation>>>({});
  const [question, setQuestion] = useState('¿Necesitan algún documento adicional sobre este cobro?');

  const declared = toDeclared(form);
  const rows = useMemo(() => (declared ? buildBackingMap(declared, docs) : []), [declared, docs]);
  const alerts = useMemo(() => (declared ? buildAlerts(declared, docs) : []), [declared, docs]);

  async function readDocuments() {
    setReading(true);
    setReadError(null);
    try {
      const bundled: SourceDocument[] = SYNTHETIC_DOCS.map(({ readings: _readings, hint: _hint, ...source }) => source);
      const sources = [...bundled, ...customDocs].filter((d) => selected.includes(d.id));
      const read = await Promise.all(sources.map(async (source) => ({ ...source, fields: await extractor.extract(source) })));
      setDocs(read);
      setStep(2);
    } catch (error) {
      setReadError(error instanceof Error ? error.message : 'No pudimos leer los documentos.');
    } finally {
      setReading(false);
    }
  }

  function addCustom(kind: DocKind, text: string) {
    const id = `pegado-${customDocs.length + 1}`;
    const rail = kind === 'comprobante' ? detectRail(text) : undefined;
    const doc: SourceDocument = {
      id,
      kind,
      text,
      title: `Documento pegado ${customDocs.length + 1}`,
      rail,
      intermediary: rail === 'payoneer' ? 'Payoneer' : undefined,
    };
    setCustomDocs((d) => [...d, doc]);
    setSelected((s) => [...s, id]);
  }

  function goBack() {
    if (step === 0) onExit();
    else setStep((s) => s - 1);
  }

  return (
    <div className="stack">
      <div className="topbar">
        <button className="icon-btn plain" onClick={goBack} aria-label="Volver"><Icon name="back" /></button>
        <span className="muted small" style={{ marginLeft: 'auto' }}>Paso {step + 1} de 5</span>
      </div>
      <div className="progress" aria-hidden="true">
        {STEP_TITLES.map((t, i) => <span key={t} className={i <= step ? 'done' : ''} />)}
      </div>
      <h1 className="title">{STEP_TITLES[step]}</h1>

      {step === 0 && (
        <DeclareStep form={form} onChange={setForm} canContinue={!!declared} onContinue={() => setStep(1)} />
      )}
      {step === 1 && (
        <AttachStep
          selected={selected}
          customDocs={customDocs}
          onAddCustom={addCustom}
          onToggle={(id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))}
          reading={reading}
          error={readError}
          onRead={readDocuments}
        />
      )}
      {step === 2 && <ReviewStep docs={docs} onChange={setDocs} onContinue={() => setStep(3)} />}
      {step === 3 && declared && (
        <MapStep
          rows={rows}
          alerts={alerts}
          explanations={explanations}
          onExplain={(field, explanation) => setExplanations((e) => ({ ...e, [field]: explanation }))}
          onContinue={() => setStep(4)}
        />
      )}
      {step === 4 && declared && (
        <SupportStep
          declared={declared}
          rows={rows}
          explanations={explanations}
          question={question}
          onQuestion={setQuestion}
          onDone={onExit}
        />
      )}
    </div>
  );
}
