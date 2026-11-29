import { type RefObject, useState } from 'react';
import { SHIELD_COPY } from '../../domain/shield';
import { SheetHeader } from '../savings/parts';
import { DetectorView } from './DetectorView';
import { PauseView } from './PauseView';
import { StatusView } from './StatusView';
import type { ShieldCtx, ShieldSection } from './types';

const SECTION_META: Record<ShieldSection, { title: string; icon: 'shieldCheck' | 'phoneCall' | 'lock' }> = {
  status: { title: 'Estado de protección', icon: 'shieldCheck' },
  detector: { title: 'Detector de llamadas activas', icon: 'phoneCall' },
  pause: { title: 'Pausa preventiva en 1 clic', icon: 'lock' },
};

interface Props {
  section: ShieldSection;
  titleId: string;
  closeBtnRef: RefObject<HTMLButtonElement | null>;
  callActive: boolean;
  emergencyPaused: boolean;
  onToggleCall: () => void;
  onTogglePause: () => void;
  onSection: (section: ShieldSection) => void;
  onBackToHub: () => void;
  onClose: () => void;
}

/** Sub-screens (drill, demo, confirm...) live here so the back arrow can step out of them first. */
export function ShieldSheet({
  section,
  titleId,
  closeBtnRef,
  callActive,
  emergencyPaused,
  onToggleCall,
  onTogglePause,
  onSection,
  onBackToHub,
  onClose,
}: Props) {
  const [sub, setSub] = useState<string | null>(null);
  const meta = SECTION_META[section];
  const ctx: ShieldCtx = {
    callActive,
    emergencyPaused,
    onToggleCall,
    onTogglePause,
    goSection: (s) => {
      setSub(null);
      onSection(s);
    },
  };
  // A biometric step only makes sense while paused; a confirm step only while not paused.
  const staleSub = section === 'pause' && (emergencyPaused ? sub === 'confirm' : sub === 'biometric');
  const activeSub = staleSub ? null : sub;

  return (
    <>
      <SheetHeader
        titleId={titleId}
        closeBtnRef={closeBtnRef}
        icon={meta.icon}
        title={meta.title}
        tag={SHIELD_COPY.simulation}
        onBack={activeSub ? () => setSub(null) : onBackToHub}
        backLabel={activeSub ? `Volver a ${meta.title}` : 'Volver a Escudo en vivo'}
        onClose={onClose}
      />
      <div className="sheet-scroll">
        {section === 'status' && <StatusView ctx={ctx} drill={activeSub === 'drill'} setDrill={(v) => setSub(v ? 'drill' : null)} />}
        {section === 'detector' && (
          <DetectorView ctx={ctx} demo={activeSub === 'demo'} setDemo={(v) => setSub(v ? 'demo' : null)} />
        )}
        {section === 'pause' && <PauseView ctx={ctx} sub={activeSub} setSub={setSub} />}
      </div>
    </>
  );
}
