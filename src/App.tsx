import { useEffect, useMemo, useState } from 'react';
import { CompositeExtractor } from './adapters/compositeExtractor';
import { BottomNav, type Tab } from './ui/BottomNav';
import { CaseFlow } from './ui/caseflow/CaseFlow';
import { HelpCenter } from './ui/screens/HelpCenter';
import { Home } from './ui/screens/Home';
import { PausedAccount } from './ui/screens/PausedAccount';
import { PlanCollection } from './ui/screens/PlanCollection';

type Screen = 'inicio' | 'ayuda' | 'pausa' | 'expediente' | 'plan';

export default function App() {
  const extractor = useMemo(() => new CompositeExtractor(), []);
  const [screen, setScreen] = useState<Screen>('inicio');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const outOfScope = (feature: string) => setToast(`${feature}: fuera del alcance de este prototipo.`);
  const showNav = screen === 'inicio';

  function selectTab(tab: Tab) {
    if (tab === 'inicio') setScreen('inicio');
    else if (tab === 'mas') setScreen('ayuda');
    else outOfScope(tab === 'fondos' ? 'Fondos' : 'Tarjetas');
  }

  return (
    <div className="phone">
      <main className={`screen ${showNav ? 'with-nav' : ''}`}>
        {screen === 'inicio' && (
          <Home
            onStartCase={() => setScreen('expediente')}
            onPlan={() => setScreen('plan')}
            onHelp={() => setScreen('ayuda')}
            onOutOfScope={outOfScope}
          />
        )}
        {screen === 'plan' && <PlanCollection onBack={() => setScreen('inicio')} onStartCase={() => setScreen('expediente')} />}
        {screen === 'ayuda' && (
          <HelpCenter
            onBack={() => setScreen('inicio')}
            onStartCase={() => setScreen('expediente')}
            onPaused={() => setScreen('pausa')}
            onOutOfScope={outOfScope}
          />
        )}
        {screen === 'pausa' && <PausedAccount onBack={() => setScreen('ayuda')} onStartCase={() => setScreen('expediente')} />}
        {screen === 'expediente' && <CaseFlow extractor={extractor} onExit={() => setScreen('inicio')} />}
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
      {showNav && <BottomNav active="inicio" onSelect={selectTab} onQr={() => outOfScope('Pagar con QR')} />}
    </div>
  );
}
