import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  getCryptoAccountBalanceDebitCents,
  readCryptoTransferState,
} from './domain/cryptoTransferDemo';
import {
  getTravelerAccountBalanceDebitCents,
  readTravelerDemoState,
} from './domain/travelerDemo';
import {
  getGlobalTransferAccountDebitCents,
  readGlobalTransferState,
} from './domain/globalTransferDemo';
import { BottomNav, type Tab } from './ui/BottomNav';
import { CallSimulationOverlay } from './ui/call/CallSimulationOverlay';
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
import { Onboarding } from './ui/screens/Onboarding';
import { WelcomeScreen } from './ui/screens/WelcomeScreen';
import { type SheetRoute, ShortcutsSheet } from './ui/shortcuts/ShortcutsSheet';
import {
  BASE_BALANCE_USDT_CENTS,
  type DisplayCurrencyId,
  formatDisplayAmount,
  type HubId,
} from './ui/shortcuts/shortcutsData';
import { useShieldSync } from './ui/shield/shieldStore';

type Screen = 'login' | 'welcome' | 'onboarding' | 'inicio' | 'ayuda' | 'chat' | 'perfil' | 'notificaciones' | 'pausa' | 'expediente' | 'plan' | 'despues';
type CallPhase = 'off' | 'incoming' | 'active';

const ONBOARDING_STORAGE_KEY = 'belo-onboarding-completed-v2';

function readOnboardingCompleted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

interface IncomingRingtone {
  context: AudioContext;
  oscillator: OscillatorNode;
  intervalId: number;
}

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
  const [onboardingCompleted, setOnboardingCompleted] = useState(readOnboardingCompleted);
  const [sheetRoute, setSheetRoute] = useState<SheetRoute | null>(null);
  const [balanceUsdtCents, setBalanceUsdtCents] = useState<number>(BASE_BALANCE_USDT_CENTS);
  const [externalBalances, setExternalBalances] = useState<{ payoneer: number; airtm: number }>({
    payoneer: 180000,
    airtm: 45000,
  });
  const [chargeHistory, setChargeHistory] = useState<ChargeRecord[]>(INITIAL_CHARGE_HISTORY);
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrencyId>('usdt');
  const [availableBalanceUsdtCents, setAvailableBalanceUsdtCents] = useState(BASE_BALANCE_USDT_CENTS);
  const [callPhase, setCallPhase] = useState<CallPhase>('off');
  const [signalNotice, setSignalNotice] = useState<string | null>(null);
  const incomingRingtone = useRef<IncomingRingtone | null>(null);
  const vibrationActive = useRef(false);
  const [emergencyPaused, setEmergencyPaused] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const updateAvailableBalanceFromDebit = useCallback((debitCents: number) => {
    try {
      const travelerDebit = getTravelerAccountBalanceDebitCents(
        readTravelerDemoState(window.localStorage),
      );
      const globalTransferDebit = getGlobalTransferAccountDebitCents(
        readGlobalTransferState(window.localStorage),
      );
      setAvailableBalanceUsdtCents(
        Math.max(0, balanceUsdtCents - debitCents - travelerDebit - globalTransferDebit),
      );
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo actualizar el saldo disponible.');
    }
  }, [balanceUsdtCents]);

  const handleTravelerPurchaseComplete = useCallback(() => {
    try {
      const cryptoState = readCryptoTransferState(window.localStorage);
      updateAvailableBalanceFromDebit(getCryptoAccountBalanceDebitCents(cryptoState));
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo actualizar el saldo disponible.');
    }
  }, [updateAvailableBalanceFromDebit]);

  const handleGlobalTransferComplete = useCallback(() => {
    try {
      const cryptoState = readCryptoTransferState(window.localStorage);
      updateAvailableBalanceFromDebit(getCryptoAccountBalanceDebitCents(cryptoState));
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo actualizar el saldo disponible.');
    }
  }, [updateAvailableBalanceFromDebit]);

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

  useEffect(() => {
    try {
      const state = readCryptoTransferState(window.localStorage);
      const travelerState = readTravelerDemoState(window.localStorage);
      const globalTransferState = readGlobalTransferState(window.localStorage);
      setAvailableBalanceUsdtCents(
        Math.max(
          0,
          balanceUsdtCents -
            getCryptoAccountBalanceDebitCents(state) -
            getTravelerAccountBalanceDebitCents(travelerState) -
            getGlobalTransferAccountDebitCents(globalTransferState),
        ),
      );
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo actualizar el saldo disponible de ejemplo.');
    }
  }, []);

  const stopIncomingSignals = useCallback(() => {
    const ringtone = incomingRingtone.current;
    incomingRingtone.current = null;
    if (ringtone) {
      window.clearInterval(ringtone.intervalId);
      ringtone.oscillator.stop();
      void ringtone.context.close();
    }
    if (vibrationActive.current && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
      vibrationActive.current = false;
    }
  }, []);

  const startIncomingSignals = useCallback(() => {
    setSignalNotice(null);
    if (typeof navigator.vibrate === 'function') {
      try {
        vibrationActive.current = navigator.vibrate([350, 180, 350, 900]);
      } catch {
        setSignalNotice('El navegador no permitió vibrar; la simulación visual sigue disponible.');
      }
    }

    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) {
      setSignalNotice('El sonido no está disponible en este navegador; la llamada se simula en pantalla.');
      return;
    }

    let context: AudioContext | undefined;
    try {
      const audioContext = new AudioContextConstructor();
      context = audioContext;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = 440;
      gain.gain.value = 0;
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();

      const ringOnce = () => {
        const now = audioContext.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.07, now + 0.03);
        gain.gain.setValueAtTime(0.07, now + 0.28);
        gain.gain.linearRampToValueAtTime(0, now + 0.42);
        oscillator.frequency.setValueAtTime(440, now);
        oscillator.frequency.setValueAtTime(480, now + 0.21);
      };
      ringOnce();
      const intervalId = window.setInterval(ringOnce, 1500);
      incomingRingtone.current = { context: audioContext, oscillator, intervalId };
      void audioContext.resume().catch(() => {
        stopIncomingSignals();
        setSignalNotice('El navegador bloqueó el tono; puedes responder o rechazar la llamada simulada.');
      });
    } catch {
      if (context && context.state !== 'closed') void context.close();
      setSignalNotice('No se pudo reproducir el tono; la llamada se simula en pantalla.');
    }
  }, [stopIncomingSignals]);

  const toggleCall = useCallback(() => {
    if (callPhase === 'off') {
      setCallPhase('incoming');
      startIncomingSignals();
      return;
    }
    stopIncomingSignals();
    setSignalNotice(null);
    setCallPhase('off');
  }, [callPhase, startIncomingSignals, stopIncomingSignals]);

  const answerCall = useCallback(() => {
    stopIncomingSignals();
    setSignalNotice(null);
    setCallPhase('active');
  }, [stopIncomingSignals]);

  const endCall = useCallback(() => {
    stopIncomingSignals();
    setSignalNotice(null);
    setCallPhase('off');
  }, [stopIncomingSignals]);

  useEffect(() => () => stopIncomingSignals(), [stopIncomingSignals]);

  const callActive = callPhase !== 'off';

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

  const finishOnboarding = useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // Continue in memory if browser storage is unavailable.
    }
    setOnboardingCompleted(true);
    setScreen('inicio');
  }, []);

  const handleSuccessfulLogin = useCallback(() => {
    setScreen(onboardingCompleted ? 'inicio' : 'onboarding');
  }, [onboardingCompleted]);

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

  const handlePullFunds = useCallback(
    (platform: 'payoneer' | 'airtm', grossCents: number, netCents: number) => {
      setExternalBalances((prev) => ({
        ...prev,
        [platform]: Math.max(0, prev[platform] - grossCents),
      }));
      setBalanceUsdtCents((prev) => prev + netCents);
      setAvailableBalanceUsdtCents((prev) => prev + netCents);
      setToast(`+ ${formatDisplayAmount(netCents, 1)} USD₮ sumados a tus Fondos disponibles.`);
    },
    [],
  );

  const handleCreditFunds = useCallback((creditedUsdtCents: number, sourceLabel: string) => {
    setBalanceUsdtCents((prev) => prev + creditedUsdtCents);
    setAvailableBalanceUsdtCents((prev) => prev + creditedUsdtCents);
    setToast(`${sourceLabel}: + ${formatDisplayAmount(creditedUsdtCents, 1)} USD₮ en tus fondos.`);
  }, []);

  const handleRecordClientCharge = useCallback((record: ChargeRecord) => {
    setChargeHistory((prev) => [record, ...prev]);
    setBalanceUsdtCents((prev) => prev + record.creditedUsdtCents);
    setAvailableBalanceUsdtCents((prev) => prev + record.creditedUsdtCents);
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
      <main
        className={`screen ${showNav ? 'with-nav' : ''} ${screen === 'onboarding' ? 'onboarding-shell' : ''}`}
        inert={isSheetOpen || callActive || undefined}
      >
        {screen === 'login' && (
          <LoginFlow
            onLogin={handleSuccessfulLogin}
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
        {screen === 'onboarding' && <Onboarding onFinish={finishOnboarding} />}
        {screen === 'inicio' && (
          <Home
            displayCurrency={displayCurrency}
            availableBalanceUsdtCents={availableBalanceUsdtCents}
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
            onViewTutorial={() => setScreen('onboarding')}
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
            onToggleCall={toggleCall}
          />
        )}
      </main>

      {showNav && (
        <div inert={isSheetOpen || callActive || undefined}>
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
          availableBalanceUsdtCents={availableBalanceUsdtCents}
          onAccountBalanceDebitChange={updateAvailableBalanceFromDebit}
          callActive={callActive}
          emergencyPaused={emergencyPaused}
          onSelectCurrency={setDisplayCurrency}
          onPullFunds={handlePullFunds}
          onCreditFunds={handleCreditFunds}
          onTravelerPurchaseComplete={handleTravelerPurchaseComplete}
          onGlobalTransferComplete={handleGlobalTransferComplete}
          onRecordClientCharge={handleRecordClientCharge}
          onResetExternalBalance={handleResetExternalBalance}
          onToggleCall={toggleCall}
          onToggleEmergencyPause={toggleEmergencyPause}
          onNavigate={setSheetRoute}
          onClose={closeSheet}
          onStartExpediente={startExpediente}
          onStartAfterCollection={startAfterCollection}
          onOpenClientCheckout={openClientCheckoutInline}
          onSelectHubOption={(msg) => setToast(`Seleccionado: ${msg}`)}
        />
      )}

      {callPhase !== 'off' && (
        <CallSimulationOverlay
          phase={callPhase}
          signalNotice={signalNotice}
          onAnswer={answerCall}
          onDecline={endCall}
          onHangUp={endCall}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
