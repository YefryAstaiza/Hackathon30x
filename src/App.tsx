import { useCallback, useEffect, useMemo, useState } from 'react';
import { SyntheticExtractor } from './adapters/syntheticExtractor';
import {
  type ChargeRecord,
  INITIAL_CHARGE_HISTORY,
} from './domain/clientCharges';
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
import { PlanCollection } from './ui/screens/PlanCollection';
import { Profile } from './ui/screens/Profile';
import { Notifications } from './ui/screens/Notifications';
import { LoginFlow } from './ui/screens/LoginFlow';
import { WelcomeScreen } from './ui/screens/WelcomeScreen';
import { type SheetRoute, ShortcutsSheet } from './ui/shortcuts/ShortcutsSheet';
import {
  BASE_BALANCE_USDT_CENTS,
  type DisplayCurrencyId,
  formatDisplayAmount,
  type HubId,
} from './ui/shortcuts/shortcutsData';

type Screen = 'login' | 'welcome' | 'inicio' | 'ayuda' | 'chat' | 'perfil' | 'notificaciones' | 'pausa' | 'expediente' | 'plan';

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
  const [balanceUsdtCents, setBalanceUsdtCents] = useState<number>(BASE_BALANCE_USDT_CENTS);
  const [externalBalances, setExternalBalances] = useState<{ payoneer: number; airtm: number }>({
    payoneer: 180000,
    airtm: 45000,
  });
  const [chargeHistory, setChargeHistory] = useState<ChargeRecord[]>(INITIAL_CHARGE_HISTORY);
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

  const handlePullFunds = useCallback(
    (platform: 'payoneer' | 'airtm', grossCents: number, netCents: number) => {
      setExternalBalances((prev) => ({
        ...prev,
        [platform]: Math.max(0, prev[platform] - grossCents),
      }));
      setBalanceUsdtCents((prev) => prev + netCents);
      setToast(`+ ${formatDisplayAmount(netCents, 1)} USD₮ sumados a tus Fondos disponibles.`);
    },
    [],
  );

  const handleCreditFunds = useCallback((creditedUsdtCents: number, sourceLabel: string) => {
    setBalanceUsdtCents((prev) => prev + creditedUsdtCents);
    setToast(`${sourceLabel}: + ${formatDisplayAmount(creditedUsdtCents, 1)} USD₮ en tus fondos.`);
  }, []);

  const handleRecordClientCharge = useCallback((record: ChargeRecord) => {
    setChargeHistory((prev) => [record, ...prev]);
    setBalanceUsdtCents((prev) => prev + record.creditedUsdtCents);
    setToast(
      `Cobro acreditado (${record.refCode}): + ${formatDisplayAmount(record.creditedUsdtCents, 1)} USD₮`,
    );
  }, []);

  const handleResetExternalBalance = useCallback((platform: 'payoneer' | 'airtm') => {
    setExternalBalances((prev) => ({
      ...prev,
      [platform]: platform === 'payoneer' ? 180000 : 45000,
    }));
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
            onPaymentCompleted={urlCheckout.openedInline ? handleRecordClientCharge : undefined}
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
            balanceUsdtCents={balanceUsdtCents}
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
          balanceUsdtCents={balanceUsdtCents}
          externalBalances={externalBalances}
          chargeHistory={chargeHistory}
          displayCurrency={displayCurrency}
          callActive={callActive}
          emergencyPaused={emergencyPaused}
          onSelectCurrency={setDisplayCurrency}
          onPullFunds={handlePullFunds}
          onCreditFunds={handleCreditFunds}
          onRecordClientCharge={handleRecordClientCharge}
          onResetExternalBalance={handleResetExternalBalance}
          onToggleCall={() => setCallActive((v) => !v)}
          onToggleEmergencyPause={toggleEmergencyPause}
          onNavigate={setSheetRoute}
          onClose={closeSheet}
          onStartExpediente={startExpediente}
          onOpenClientCheckout={openClientCheckoutInline}
          onSelectHubOption={(msg) => setToast(`Seleccionado: ${msg}`)}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
