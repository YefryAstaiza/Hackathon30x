import type { ReactNode } from 'react';
import { SHIELD_COPY } from '../../domain/shield';
import './shield.css';

export function Pills() {
  return (
    <div className="shd-pills">
      <span className="shd-pill">{SHIELD_COPY.proposalPill}</span>
      <span className="shd-pill shd-pill-gray">{SHIELD_COPY.simulation}</span>
    </div>
  );
}

export function Tile({ children, tone }: { children: ReactNode; tone?: 'soft' | 'alert' | 'dashed' }) {
  return <section className={`shd-tile ${tone ? `shd-tile-${tone}` : ''}`}>{children}</section>;
}

export function Source({ children }: { children: ReactNode }) {
  return <p className="shd-src">{children}</p>;
}

export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="shd-switch-row" onClick={onChange}>
      <span className="shd-switch-text">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <span className="shd-switch" aria-hidden="true" />
    </button>
  );
}
