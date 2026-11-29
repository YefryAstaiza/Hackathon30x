import { Icon } from '../Icon';

interface ProfileProps {
  onBack: () => void;
  onLogout: () => void;
  onOutOfScope: (feature: string) => void;
}

const PROFILE_OPTIONS = [
  { label: 'Datos personales', icon: 'userRound' as const },
  { label: 'Seguridad', icon: 'lock' as const },
  { label: 'Ajustes de la aplicación', icon: 'settings' as const },
];

export function Profile({ onBack, onLogout, onOutOfScope }: ProfileProps) {
  return (
    <div className="profile-screen">
      <header className="profile-header">
        <button className="profile-back" onClick={onBack} aria-label="Volver a Inicio">
          <Icon name="back" size={24} />
        </button>
        <h1>Mi perfil</h1>
      </header>

      <button className="profile-identity" onClick={() => onOutOfScope('Cambiar foto de perfil')}>
        <span className="profile-photo">
          CR
          <span className="profile-camera"><Icon name="camera" size={16} /></span>
        </span>
        <span className="profile-identity-copy">
          <strong>$camila.disena <span aria-hidden="true">👋</span></strong>
        </span>
      </button>

      <h2 className="profile-section-title">Mi perfil</h2>
      <section className="profile-options" aria-label="Opciones de perfil">
        {PROFILE_OPTIONS.map((option) => (
          <button key={option.label} onClick={() => onOutOfScope(option.label)}>
            <span className="profile-option-icon"><Icon name={option.icon} size={22} stroke={1.7} /></span>
            <span>{option.label}</span>
            <Icon name="chevron" size={21} />
          </button>
        ))}
      </section>

      <button className="profile-logout" onClick={onLogout}>Cerrar sesión</button>
      <p className="profile-version">Versión 7.26.0 R1</p>
    </div>
  );
}
