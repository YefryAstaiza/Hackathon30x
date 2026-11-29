import type { ReactNode, RefObject } from 'react';
import { Icon, type IconName } from '../Icon';

interface SheetHeaderProps {
  titleId: string;
  closeBtnRef: RefObject<HTMLButtonElement | null>;
  icon: IconName;
  title: string;
  tag: string;
  onBack: () => void;
  backLabel: string;
  onClose: () => void;
}

export function SheetHeader({ titleId, closeBtnRef, icon, title, tag, onBack, backLabel, onClose }: SheetHeaderProps) {
  return (
    <header className="sheet-header">
      <div className="row" style={{ gap: 10, minWidth: 0 }}>
        <button type="button" className="sheet-icon-btn" onClick={onBack} aria-label={backLabel}>
          <Icon name="back" size={20} />
        </button>
        <span className="hub-header-icon">
          <Icon name={icon} size={24} stroke={2} />
        </span>
        <div style={{ minWidth: 0 }}>
          <h1 id={titleId} className="sheet-title">{title}</h1>
          <span className="hub-consolidated-tag">{tag}</span>
        </div>
      </div>
      <button ref={closeBtnRef} type="button" className="sheet-icon-btn" onClick={onClose} aria-label="Cerrar">
        <Icon name="close" size={20} />
      </button>
    </header>
  );
}

interface AmountFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  hint?: ReactNode;
  placeholder?: string;
}

export function AmountField({ id, label, value, onChange, error, hint, placeholder }: AmountFieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        className="input"
        value={value}
        placeholder={placeholder}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <span className="tiny muted">{hint}</span>}
      {error && (
        <div id={`${id}-err`} className="field-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ id: T; label: string }>;
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <div className="stack" style={{ gap: 6 }} role="group" aria-label={label}>
      <span className="small muted" style={{ fontWeight: 600 }}>{label}</span>
      <div className="chips">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`chip ${value === o.id ? 'on' : ''}`}
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SimulationLine({ text }: { text: string }) {
  return <p className="tiny muted" style={{ margin: 0, textAlign: 'center' }}>{text}</p>;
}
