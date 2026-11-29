import { deriveProtectionState, SHIELD_COPY } from '../../domain/shield';
import { Icon } from '../Icon';
import { useShield } from './shieldStore';
import './shield.css';

const TITLES = {
  protegida: 'Protegida',
  llamada: 'En llamada: precaución',
  pausa: 'Pausa activa',
} as const;

interface Props {
  callActive: boolean;
  emergencyPaused: boolean;
  onOpenStatus: () => void;
  onOpenPause: () => void;
}

/** Status card of the Escudo en vivo hub: the header opens the status view, the big button opens the pause flow. */
export function ShieldStatusCard({ callActive, emergencyPaused, onOpenStatus, onOpenPause }: Props) {
  const { settings } = useShield();
  const state = deriveProtectionState({ callActive, paused: emergencyPaused, settings });
  return (
    <div className={`escudo-status-card ${emergencyPaused ? 'paused' : ''}`}>
      <button type="button" className="shd-card-head" onClick={onOpenStatus} aria-label="Ver estado de protección">
        <span className="row" style={{ gap: 10 }}>
          <span className="hub-option-icon">
            <Icon name={emergencyPaused ? 'lock' : state === 'llamada' ? 'phoneCall' : 'shieldCheck'} size={22} stroke={2} />
          </span>
          <span>
            <span style={{ display: 'block', fontWeight: 700, fontSize: 14 }}>{TITLES[state]}</span>
            <span className="muted tiny" style={{ display: 'block' }}>
              Propuesta: señales de ejemplo, sin acceso real al audio.
            </span>
          </span>
        </span>
        <Icon name="chevron" size={18} stroke={2} />
      </button>
      <span className="shd-src">{SHIELD_COPY.simulation}</span>
      <button
        type="button"
        className={`btn ${emergencyPaused ? 'btn-ghost' : 'btn-primary'}`}
        style={{ padding: '12px 16px', fontSize: 14 }}
        onClick={onOpenPause}
      >
        <Icon name="lock" size={18} stroke={2} />
        {emergencyPaused ? 'Ver mi pausa activa' : 'Activar pausa preventiva de emergencia (1 clic)'}
      </button>
    </div>
  );
}
