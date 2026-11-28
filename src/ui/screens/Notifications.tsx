import { Icon } from '../Icon';

interface NotificationsProps {
  onBack: () => void;
}

export function Notifications({ onBack }: NotificationsProps) {
  return (
    <div className="notifications-screen">
      <header className="notifications-header">
        <button className="notifications-back" onClick={onBack} aria-label="Volver a Inicio">
          <Icon name="back" size={26} />
        </button>
        <h1>Notificaciones <span aria-hidden="true">🔔</span></h1>
      </header>

      <section className="notifications-empty" aria-label="Sin notificaciones">
        <Icon name="bell" size={76} stroke={1.5} />
        <h2>No tienes notificaciones</h2>
        <p>Cuando recibas notificaciones, las verás aquí</p>
      </section>
    </div>
  );
}
