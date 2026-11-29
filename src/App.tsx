import { useCallback, useEffect, useMemo, useState } from 'react';
import { SyntheticExtractor } from './adapters/syntheticExtractor';
import {
  buildPaymentLinkUrl,
  parsePaymentLinkSearch,
  type PaymentLinkPayload,
} from './domain/paymentLink';
import { BottomNav, type Tab } from './ui/BottomNav';
import { ExpedienteModule } from './ui/expediente/ExpedienteModule';
import { ClientCheckoutScreen } from './ui/paymentLink/ClientCheckoutScreen';
import { AgentChat } from './ui/screens/AgentChat';
import { HelpCenter } from './ui/screens/HelpCenter';
import { Home } from './ui/screens/Home';
import { PausedAccount } from './ui/screens/PausedAccount';
import { AfterCollection } from './ui/screens/AfterCollection';
import { PlanCollection } from './ui/screens/PlanCollection';
import { Profile } from './ui/screens/Profile';
import { Notifications } from './ui/screens/Notifications';
import { LoginFlow } from './ui/screens/LoginFlow';
import { WelcomeScreen } from './ui/screens/WelcomeScreen';
import { type SheetRoute, ShortcutsSheet } from './ui/shortcuts/ShortcutsSheet';
import type { DisplayCurrencyId, HubId } from './ui/shortcuts/shortcutsData';
import { useShieldSync } from './ui/shield/shieldStore';

type Screen = 'login' | 'welcome' | 'inicio' | 'ayuda' | 'chat' | 'perfil' | 'notificaciones' | 'pausa' | 'expediente' | 'plan' | 'despues';

export default function App() {
  const extractor = useMemo(() => new SyntheticExtractor(), []);
  const [urlCheckout, setUrlCheckout] = useState<{
    payload: PaymentLinkPayload;
    openedInline: boolean;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const parsed = parsePaymentLinkSearch(window.location.search);
    return parsed ? { payload: parsed, openedInline: false } : null;
  });

  const [screen, setScreen] = useState<Screen>('login');
  const [sheetRoute, setSheetRoute] = useState<SheetRoute | null>(null);
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrencyId>('usdt');
  const [callActive, setCallActive] = useState(false);
  const [emergencyPaused, setEmergencyPaused] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parsePaymentLinkSearch(window.location.search);
      setUrlCheckout(parsed ? { payload: parsed, openedInline: false } : null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  useShieldSync({
    callActive,
    emergencyPaused,
    onExpire: () => {
      setEmergencyPaused(false);
      setToast('La pausa preventiva terminó por tiempo.');
    },
  });

  const outOfScope = useCallback(
    (feature: string) => setToast(`${feature}: fuera del alcance de este prototipo.`),
    [],
  );

  const closeSheet = useCallback(() => setSheetRoute(null), []);

  const openHub = useCallback((hubId: HubId) => {
    setSheetRoute({ view: 'hub', hubId, fromCatalog: false });
  }, []);

  const startExpediente = useCallback(() => {
    setSheetRoute(null);
    setScreen('expediente');
  }, []);

  const startPlan = useCallback(() => {
    setSheetRoute(null);
    setScreen('plan');
  }, []);

  const startAfterCollection = useCallback(() => {
    setSheetRoute(null);
    setScreen('despues');
  }, []);

  const openClientCheckoutInline = useCallback((payload: PaymentLinkPayload) => {
    setSheetRoute(null);
    const url = buildPaymentLinkUrl(`${window.location.origin}${window.location.pathname}`, payload);
    window.history.pushState({}, '', url);
    setUrlCheckout({ payload, openedInline: true });
  }, []);

  const exitClientCheckout = useCallback(() => {
    window.history.pushState({}, '', window.location.pathname);
    setUrlCheckout(null);
  }, []);

  const toggleEmergencyPause = useCallback(() => {
    setEmergencyPaused((prev) => {
      const next = !prev;
      setToast(
        next
          ? 'Pausa preventiva activada: envíos salientes protegidos.'
          : 'Pausa preventiva desactivada.',
      );
      return next;
    });
  }, []);

  if (urlCheckout) {
    return (
      <div className="phone">
        <main className="screen">
          <ClientCheckoutScreen
            payload={urlCheckout.payload}
            onBackToApp={urlCheckout.openedInline ? exitClientCheckout : undefined}
          />
        </main>
      </div>
    );
  }

  const showNav = screen === 'inicio';
  const isSheetOpen = sheetRoute !== null;

  function selectTab(tab: Tab) {
    if (tab === 'inicio') setScreen('inicio');
    else setScreen('ayuda');
  }

  return (
    <div className="phone">
      <main className={`screen ${showNav ? 'with-nav' : ''}`} inert={isSheetOpen || undefined}>
        {screen === 'login' && (
          <LoginFlow
            onLogin={() => setScreen('inicio')}
            onBack={() => setScreen('welcome')}
            onForgotCode={() => outOfScope('Recuperar clave')}
          />
        )}
        {screen === 'welcome' && (
          <WelcomeScreen
            onLogin={() => setScreen('login')}
            onCreateAccount={() => outOfScope('Crear cuenta')}
          />
        )}
        {screen === 'inicio' && (
          <Home
            displayCurrency={displayCurrency}
            emergencyPaused={emergencyPaused}
            onOpenCurrencySelector={() => setSheetRoute({ view: 'currency' })}
            onStartCase={startExpediente}
            onPlan={startPlan}
            onOpenCatalog={() => setSheetRoute({ view: 'catalog' })}
            onOpenHub={openHub}
            onOpenProfile={() => setScreen('perfil')}
            onNotifications={() => setScreen('notificaciones')}
          />
        )}
        {screen === 'plan' && <PlanCollection onBack={() => setScreen('inicio')} onStartCase={startExpediente} />}
        {screen === 'despues' && <AfterCollection onBack={() => setScreen('inicio')} />}
        {screen === 'ayuda' && (
          <HelpCenter
            onBack={() => setScreen('inicio')}
            onOutOfScope={outOfScope}
          />
        )}
        {screen === 'chat' && <AgentChat onBack={() => setScreen('inicio')} />}
        {screen === 'perfil' && (
          <Profile
            onBack={() => setScreen('inicio')}
            onLogout={() => setScreen('welcome')}
            onOutOfScope={outOfScope}
          />
        )}
        {screen === 'notificaciones' && <Notifications onBack={() => setScreen('inicio')} />}
        {screen === 'pausa' && <PausedAccount onBack={() => setScreen('ayuda')} onStartCase={startExpediente} />}
        {screen === 'expediente' && (
          <ExpedienteModule
            extractor={extractor}
            onBack={() => setScreen('inicio')}
            callActive={callActive}
            onToggleCall={() => setCallActive((v) => !v)}
          />
        )}
      </main>

      {showNav && (
        <div inert={isSheetOpen || undefined}>
          <BottomNav active="inicio" onSelect={selectTab} onQr={() => setScreen('chat')} />
        </div>
      )}

      {sheetRoute && (
        <ShortcutsSheet
          route={sheetRoute}
          displayCurrency={displayCurrency}
          callActive={callActive}
          emergencyPaused={emergencyPaused}
          onSelectCurrency={setDisplayCurrency}
          onToggleCall={() => setCallActive((v) => !v)}
          onToggleEmergencyPause={toggleEmergencyPause}
          onNavigate={setSheetRoute}
          onClose={closeSheet}
          onStartExpediente={startExpediente}
          onStartAfterCollection={startAfterCollection}
          onOpenClientCheckout={openClientCheckoutInline}
          onSelectHubOption={(msg) => setToast(`Seleccionado: ${msg}`)}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
