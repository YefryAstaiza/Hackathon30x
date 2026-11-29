import { useState } from 'react';
import {
  SHORTCUT_SECTIONS,
  type HubId,
  type ShortcutAction,
} from '../shortcuts/shortcutsData';
import { Icon } from '../Icon';

interface OnboardingProps {
  onFinish: () => void;
}

const STEPS = [
  {
    title: 'Prepara tus cobros con claridad.',
    body: 'Reúne y organiza la información de un cobro desde la app.',
  },
  {
    title: 'Revisa qué respalda cada dato.',
    body: 'En Expediente de cobro, el Mapa de Respaldo muestra qué coincide, qué debes revisar y qué no tiene respaldo.',
    statuses: ['Coincide', 'Por revisar', 'Sin respaldo'],
  },
  {
    title: 'Conoce los demás módulos.',
    body: 'Avanza para conocerlos uno por uno. En Inicio, abre Atajos y toca “Ver más”. Es una simulación: no mueve dinero real.',
  },
];

const MODULE_DESCRIPTIONS: Record<HubId, string> = {
  recargar_home: 'Explora opciones de recarga de ejemplo.',
  retirar_plataformas: 'Simula traer fondos de Payoneer, Airtm o cuentas del exterior.',
  recargar_fondos: 'Simula una recarga con moneda local, USDT o BTC.',
  belopay: 'Crea un link de cobro o prueba un cobro con QR.',
  giro_global: 'Simula envíos en euros, bolívares o monedas locales configuradas.',
  pagar_latam: 'Prueba un pago Pix, con QR de ejemplo o con NFC simulado.',
  enviar_cripto: 'Prueba envíos por $belotag, USDT o BTC con datos ficticios.',
  modo_viajero: 'Explora planes eSIM, hospedajes y tarjetas de transporte de ejemplo.',
  mis_alcancias: 'Crea objetivos, separa saldo y revisa su avance en la demo.',
  cambiar_orden: 'Simula un cambio de moneda o define el orden de pago.',
  gift_cards: 'Explora el catálogo y haz compras de prueba.',
  escudo_vivo: 'Simula una llamada y activa la pausa preventiva.',
};

function describeShortcut(action: ShortcutAction): string {
  if (action.type === 'expediente') {
    return 'Prepara soportes y consulta qué datos coinciden o necesitan revisión.';
  }
  if (action.type === 'after_collection') {
    return 'Calcula cuánto retirar o dejar en belo y mira una proyección de ejemplo.';
  }
  return MODULE_DESCRIPTIONS[action.hubId];
}

const MODULES = SHORTCUT_SECTIONS.flatMap((section) =>
  section.items
    .filter((item) => item.action.type !== 'expediente')
    .map((item) => ({
    category: section.title,
    title: item.label,
    description: describeShortcut(item.action),
    icon: item.icon,
    })),
);

export function Onboarding({ onFinish }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [moduleIndex, setModuleIndex] = useState(0);
  const currentStep = STEPS[step];
  const isLastStep = step === STEPS.length - 1;
  const currentModule = MODULES[moduleIndex];
  const isLastModule = moduleIndex === MODULES.length - 1;

  function goBack() {
    if (isLastStep && moduleIndex > 0) {
      setModuleIndex((current) => current - 1);
      return;
    }
    setStep((current) => Math.max(0, current - 1));
  }

  function goNext() {
    if (!isLastStep) {
      setStep((current) => Math.min(STEPS.length - 1, current + 1));
      return;
    }
    if (!isLastModule) {
      setModuleIndex((current) => current + 1);
      return;
    }
    onFinish();
  }

  return (
    <main className="onboarding-screen" aria-label="Tutorial de bienvenida">
      <header className="onboarding-header">
        <span className="onboarding-step-count">Paso {step + 1} de {STEPS.length}</span>
        <button type="button" className="onboarding-skip" onClick={onFinish}>
          Omitir
        </button>
      </header>

      <div className="onboarding-progress" role="group" aria-label="Progreso del tutorial">
        {STEPS.map((item, index) => (
          <span
            key={item.title}
            className={`onboarding-progress-dot${index === step ? ' active' : ''}`}
            aria-current={index === step ? 'step' : undefined}
            aria-label={`Pantalla ${index + 1}`}
          />
        ))}
      </div>

      <section className="onboarding-content" aria-live="polite">
        <span className="onboarding-robot">
          <img src="/belito.png" alt="Belito, el robot de la app" />
        </span>
        <h1>{currentStep.title}</h1>
        <p>{currentStep.body}</p>
        {currentStep.statuses && (
          <ul className="onboarding-statuses" aria-label="Estados del Mapa de Respaldo">
            {currentStep.statuses.map((status) => <li key={status}>{status}</li>)}
          </ul>
        )}
        {isLastStep && currentModule && (
          <section className="onboarding-module-card" aria-label="Módulo explicado">
            <div className="onboarding-module-heading">
              <span className="onboarding-module-icon">
                <Icon name={currentModule.icon} size={23} stroke={2} />
              </span>
              <div className="onboarding-module-title">
                <span className="onboarding-module-count">
                  {currentModule.category} · Módulo {moduleIndex + 1} de {MODULES.length}
                </span>
                <h2>{currentModule.title}</h2>
              </div>
            </div>
            <p>{currentModule.description}</p>
          </section>
        )}
      </section>

      <footer className="onboarding-actions">
        <button
          type="button"
          className="onboarding-back"
          onClick={goBack}
          disabled={step === 0 && moduleIndex === 0}
        >
          Atrás
        </button>
        {isLastStep && isLastModule ? (
          <button type="button" className="onboarding-next" onClick={goNext}>
            Comenzar
          </button>
        ) : (
          <button type="button" className="onboarding-next" onClick={goNext}>
            Siguiente
          </button>
        )}
      </footer>
    </main>
  );
}
