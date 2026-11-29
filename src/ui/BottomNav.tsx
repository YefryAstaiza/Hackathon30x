import { Icon, type IconName } from './Icon';

export type Tab = 'inicio' | 'mas';

const ITEMS: Array<{ tab: Tab; label: string; icon: IconName }> = [
  { tab: 'inicio', label: 'Inicio', icon: 'home' },
  { tab: 'mas', label: 'Ayuda', icon: 'help' },
];

export function BottomNav({ active, onSelect, onQr }: { active: Tab; onSelect: (tab: Tab) => void; onQr: () => void }) {
  const button = (item: (typeof ITEMS)[number]) => (
    <button
      key={item.tab}
      className={`nav-item ${active === item.tab ? 'active' : ''}`}
      onClick={() => onSelect(item.tab)}
      aria-current={active === item.tab ? 'page' : undefined}
    >
      <Icon name={item.icon} />
      {item.label}
    </button>
  );

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {button(ITEMS[0])}
      <button className="nav-qr" onClick={onQr} aria-label="Abrir asistente">
        <img className="belito-image" src="/belito.png" alt="" />
      </button>
      {button(ITEMS[1])}
    </nav>
  );
}
