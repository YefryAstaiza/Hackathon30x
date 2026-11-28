import { useId, useState, type ReactNode } from 'react';
import { Icon } from '../Icon';

interface Props {
  /** Always visible; tapping it expands or collapses the body. */
  header: ReactNode;
  children: ReactNode;
  label: string;
  className?: string;
  defaultOpen?: boolean;
}

export function Collapsible({ header, children, label, className = '', defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();

  return (
    <section className={`card ${className}`} aria-label={label}>
      <button className="collapse-head" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)}>
        <div className="collapse-title">{header}</div>
        <span className={`collapse-chevron ${open ? 'open' : ''}`} aria-hidden="true"><Icon name="chevron" size={20} /></span>
      </button>
      {open && <div id={bodyId} className="stack collapse-body">{children}</div>}
    </section>
  );
}
