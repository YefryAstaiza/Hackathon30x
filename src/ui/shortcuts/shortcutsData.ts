import type { IconName } from '../Icon';

export type SectionCategory = 'freelancer' | 'viajes' | 'dinero';

export type HubId =
  | 'recargar_home'
  | 'retirar_plataformas'
  | 'recargar_fondos'
  | 'belopay'
  | 'giro_global'
  | 'pagar_latam'
  | 'enviar_cripto'
  | 'modo_viajero'
  | 'mis_alcancias'
  | 'cambiar_orden'
  | 'gift_cards'
  | 'escudo_vivo';

export type ShortcutAction =
  | { type: 'expediente' }
  | { type: 'after_collection' }
  | { type: 'hub'; hubId: HubId };

export interface ShortcutItem {
  id: string;
  label: string;
  icon: IconName;
  isNew?: boolean;
  action: ShortcutAction;
}

export interface ShortcutSection {
  id: SectionCategory;
  title: string;
  profileTag: string;
  items: ShortcutItem[];
}

export interface HubOption {
  id: string;
  title: string;
  subtitle: string;
  meta?: string;
  icon: IconName;
}

export interface HubDefinition {
  id: HubId;
  title: string;
  icon: IconName;
  isNew?: boolean;
  consolidatedBadge: string;
  description: string;
  protectsOnCall?: boolean;
  suggestsExpediente?: boolean;
  options: HubOption[];
}

/** 6 principales en Inicio (grilla 3 columnas × 2 filas, sin duplicar el botón central de QR). */
export const HOME_SHORTCUTS: ShortcutItem[] = [
  {
    id: 'home-giro-global',
    label: 'Giro global',
    icon: 'globe',
    action: { type: 'hub', hubId: 'giro_global' },
  },
  {
    id: 'home-enviar-usdt',
    label: 'Enviar USDT',
    icon: 'send',
    action: { type: 'hub', hubId: 'enviar_cripto' },
  },
  {
    id: 'home-pagar-latam',
    label: 'Pagar en LATAM',
    icon: 'qr',
    action: { type: 'hub', hubId: 'pagar_latam' },
  },
  {
    id: 'home-expediente',
    label: 'Expediente de cobro',
    icon: 'folder',
    isNew: true,
    action: { type: 'expediente' },
  },
  {
    id: 'home-alcancia',
    label: 'Alcancía',
    icon: 'piggy',
    action: { type: 'hub', hubId: 'mis_alcancias' },
  },
  {
    id: 'home-recargar',
    label: 'Recargar',
    icon: 'download',
    action: { type: 'hub', hubId: 'recargar_home' },
  },
];

/** 12 atajos centralizados en 3 bloques de 4 columnas (reemplazan las 24 funciones dispersas). */
export const SHORTCUT_SECTIONS: ShortcutSection[] = [
  {
    id: 'freelancer',
    title: 'Cobrar y recargar',
    profileTag: 'Freelancer',
    items: [
      {
        id: 'sec-expediente',
        label: 'Expediente de cobro',
        icon: 'folderCheck',
        isNew: true,
        action: { type: 'expediente' },
      },
      {
        id: 'sec-retirar-plataformas',
        label: 'Recibir del exterior',
        icon: 'briefcase',
        action: { type: 'hub', hubId: 'retirar_plataformas' },
      },
      {
        id: 'sec-recargar-fondos',
        label: 'Recargar fondos',
        icon: 'arrowDownToLine',
        action: { type: 'hub', hubId: 'recargar_fondos' },
      },
      {
        id: 'sec-belopay',
        label: 'Cobrar a clientes',
        icon: 'store',
        action: { type: 'hub', hubId: 'belopay' },
      },
    ],
  },
  {
    id: 'viajes',
    title: 'Cruzar fronteras y viajar',
    profileTag: 'Migrante y Turista',
    items: [
      {
        id: 'sec-giro-global',
        label: 'Giro global',
        icon: 'globe',
        action: { type: 'hub', hubId: 'giro_global' },
      },
      {
        id: 'sec-pagar-latam',
        label: 'Pagar en LATAM',
        icon: 'qr',
        action: { type: 'hub', hubId: 'pagar_latam' },
      },
      {
        id: 'sec-enviar-cripto',
        label: 'Enviar cripto',
        icon: 'send',
        action: { type: 'hub', hubId: 'enviar_cripto' },
      },
      {
        id: 'sec-modo-viajero',
        label: 'Modo Viajero',
        icon: 'plane',
        action: { type: 'hub', hubId: 'modo_viajero' },
      },
    ],
  },
  {
    id: 'dinero',
    title: 'Usar y proteger tu dinero',
    profileTag: 'Ahorro, Cambio y Seguridad',
    items: [
      {
        id: 'sec-mis-alcancias',
        label: 'Mis alcancías',
        icon: 'piggy',
        action: { type: 'hub', hubId: 'mis_alcancias' },
      },
      {
        id: 'sec-cambiar-orden',
        label: 'Cambiar y orden',
        icon: 'arrowLeftRight',
        action: { type: 'hub', hubId: 'cambiar_orden' },
      },
      {
        id: 'sec-gift-cards',
        label: 'Gift Cards',
        icon: 'gift',
        action: { type: 'hub', hubId: 'gift_cards' },
      },
      {
        id: 'sec-escudo-vivo',
        label: 'Escudo en vivo',
        icon: 'shieldCheck',
        isNew: true,
        action: { type: 'hub', hubId: 'escudo_vivo' },
      },
      {
        id: 'sec-despues-del-cobro',
        label: 'Después del cobro',
        icon: 'coins',
        isNew: true,
        action: { type: 'after_collection' },
      },
    ],
  },
];

export const HUB_DEFINITIONS: Record<HubId, HubDefinition> = {
  recargar_home: {
    id: 'recargar_home',
    title: 'Recargar',
    icon: 'download',
    consolidatedBadge: 'Unifica 5 vías de ingreso',
    description: 'Elige cómo ingresar dinero a tu cuenta sin buscar en menús separados.',
    suggestsExpediente: true,
    options: [
      {
        id: 'payoneer',
        title: 'Traer desde Payoneer',
        subtitle: 'Trae tu saldo freelance directo a USD₮.',
        meta: 'Comisión publicada: 4%',
        icon: 'briefcase',
      },
      {
        id: 'ach_usd',
        title: 'Cuenta EE. UU. (ACH / FedNow)',
        subtitle: 'Recibe transferencias en dólares desde empresas o cuentas propias.',
        meta: 'ACH / FedNow: 3 USD',
        icon: 'landmark',
      },
      {
        id: 'pesos_local',
        title: 'Recargar moneda local',
        subtitle: 'Ingresa pesos, reales, soles o bolivianos sin comisión.',
        meta: '7 países habilitados',
        icon: 'arrowDownToLine',
      },
      {
        id: 'cripto_in',
        title: 'Recargar USDT o BTC',
        subtitle: 'Deposita por red Polygon, Tron (TRC20), Arbitrum o Lightning.',
        meta: 'Multired disponible',
        icon: 'coins',
      },
    ],
  },
  retirar_plataformas: {
    id: 'retirar_plataformas',
    title: 'Recibir del exterior',
    icon: 'briefcase',
    consolidatedBadge: 'Unifica 4 vías de cobro remoto',
    description: 'Recibe pagos de plataformas freelance y cuentas bancarias del exterior directo en tu belo.',
    suggestsExpediente: true,
    options: [
      {
        id: 'payoneer_withdraw',
        title: 'Traer desde Payoneer',
        subtitle: 'Vincula tu cuenta y acredita tus fondos en minutos.',
        meta: 'Comisión publicada: 4%',
        icon: 'briefcase',
      },
      {
        id: 'airtm_withdraw',
        title: 'Traer desde Airtm',
        subtitle: 'Conecta tu billetera Airtm y pasa tu saldo directo a USD₮.',
        meta: 'Vinculación directa',
        icon: 'coins',
      },
      {
        id: 'us_account',
        title: 'Cuenta EE. UU. (ACH / FedNow / Wire)',
        subtitle: 'Datos de ruta en dólares para Upwork, Deel, empresas o nómina.',
        meta: 'ACH / FedNow: 3 USD · Wire: 20 USD',
        icon: 'landmark',
      },
      {
        id: 'eu_sepa_account',
        title: 'Cuenta Europa (SEPA)',
        subtitle: 'IBAN en euros para transferencias de empresas o cuentas propias.',
        meta: 'Comisión: 3 USD · 1–2 días hábiles',
        icon: 'globe',
      },
    ],
  },
  recargar_fondos: {
    id: 'recargar_fondos',
    title: 'Recargar fondos',
    icon: 'arrowDownToLine',
    consolidatedBadge: 'Unifica 3 tipos de depósito',
    description: 'Ingresa moneda local o criptomonedas desde un único selector.',
    options: [
      {
        id: 'breb_local',
        title: 'Recargar moneda local',
        subtitle: 'Colombia, Brasil, México, Chile, Bolivia, Argentina y Perú.',
        meta: 'Sin comisión de ingreso',
        icon: 'arrowDownToLine',
      },
      {
        id: 'usdt_deposit',
        title: 'Recargar USDT',
        subtitle: 'Dirección única para Tron (TRC20), Polygon, Arbitrum o ERC20.',
        meta: 'Acreditación rápida',
        icon: 'coins',
      },
      {
        id: 'btc_deposit',
        title: 'Recargar BTC',
        subtitle: 'Recibe Bitcoin al instante por Lightning Network o red nativa.',
        meta: 'Lightning / On-chain',
        icon: 'zap',
      },
    ],
  },
  belopay: {
    id: 'belopay',
    title: 'Cobrar a clientes',
    icon: 'store',
    consolidatedBadge: 'Cobros comerciales unificados',
    description: 'Cobra a tus clientes por link o QR en pesos, reales o cripto.',
    suggestsExpediente: true,
    options: [
      {
        id: 'payment_link',
        title: 'Link de cobro multimoneda',
        subtitle: 'Genera un enlace para cobrar ventas o servicios a distancia.',
        meta: 'Pesos, reales o USD₮',
        icon: 'link',
      },
      {
        id: 'merchant_qr',
        title: 'QR presencial de comercio',
        subtitle: 'Muestra tu código en mostrador y recibe confirmación inmediata.',
        meta: 'Liquidación instantánea',
        icon: 'qr',
      },
      {
        id: 'receipts_log',
        title: 'Comprobantes y conciliación',
        subtitle: 'Descarga el detalle de tus ventas listo para contabilidad.',
        meta: 'Historial de cobros',
        icon: 'receipt',
      },
    ],
  },
  giro_global: {
    id: 'giro_global',
    title: 'Giro global',
    icon: 'globe',
    consolidatedBadge: 'Reemplaza la lista "Cruza fronteras"',
    description: 'Un solo flujo con selector de destino para enviar moneda local al exterior.',
    protectsOnCall: true,
    options: [
      {
        id: 'sepa_eur',
        title: 'Enviar Euros (SEPA)',
        subtitle: 'Transferencias a cuentas propias, nómina o empresas en Europa.',
        meta: 'Zona Euro · SEPA',
        icon: 'landmark',
      },
      {
        id: 'bolivares',
        title: 'Enviar Bolívares',
        subtitle: 'Envío directo con acreditación rápida en moneda local.',
        meta: 'Tipo de cambio en vivo',
        icon: 'globe',
      },
      {
        id: 'latam_50',
        title: 'Enviar Pesos / Reales a +50 países',
        subtitle: 'Giros internacionales en moneda local a cuentas bancarias y billeteras.',
        meta: '+50 destinos activos',
        icon: 'send',
      },
    ],
  },
  pagar_latam: {
    id: 'pagar_latam',
    title: 'Pagar en LATAM',
    icon: 'qr',
    consolidatedBadge: 'Pix, QR y simulación NFC',
    description: 'Prueba pagos en comercios de Brasil y otros países de LATAM con saldo demo en USDT.',
    options: [
      {
        id: 'pix_brasil',
        title: 'Pagar con Pix (Brasil)',
        subtitle: 'Escanea un QR de ejemplo o usa una llave de ejemplo.',
        meta: 'Sistema de pagos de Brasil',
        icon: 'qr',
      },
      {
        id: 'qr_interoperable',
        title: 'QR interoperable (AR, BO, CO, PE)',
        subtitle: 'Prueba un QR de ejemplo de Argentina, Bolivia, Colombia o Perú.',
        meta: 'Comercios y montos ficticios',
        icon: 'scan',
      },
      {
        id: 'belo_air',
        title: 'belo air (NFC)',
        subtitle: 'Simula un pago acercando el celular a un comercio.',
        meta: 'Simulación NFC',
        icon: 'smartphoneNfc',
      },
    ],
  },
  enviar_cripto: {
    id: 'enviar_cripto',
    title: 'Enviar cripto',
    icon: 'send',
    consolidatedBadge: 'Destinatarios y redes guardados',
    description: 'Recorre el envío a contactos y destinos de ejemplo. No conecta billeteras ni blockchains.',
    protectsOnCall: true,
    options: [
      {
        id: 'belotag_send',
        title: 'Enviar por $belotag',
        subtitle: 'Envía a un alias de ejemplo y revisa destinatario, monto y comisión antes de autorizar.',
        meta: 'Saldo e historial propios',
        icon: 'zap',
      },
      {
        id: 'usdt_send',
        title: 'Enviar USDT',
        subtitle: 'Confirma qué red acepta el destinatario antes de revisar el envío.',
        meta: 'Tron · Polygon · Arbitrum · Optimism · Ethereum',
        icon: 'send',
      },
      {
        id: 'btc_send',
        title: 'Enviar BTC',
        subtitle: 'Elige una factura Lightning o un destinatario guardado para On-chain.',
        meta: 'Lightning / On-chain',
        icon: 'coins',
      },
    ],
  },
  modo_viajero: {
    id: 'modo_viajero',
    title: 'Modo Viajero',
    icon: 'plane',
    consolidatedBadge: 'Unifica 3 servicios para turistas',
    description: 'Conectividad, alojamiento y movilidad agrupados para tu próximo destino.',
    options: [
      {
        id: 'esim_global',
        title: 'Comprar eSIM',
        subtitle: 'Activa planes de datos en +150 países sin cambiar tu tarjeta SIM.',
        meta: 'Instalación digital en 1 min',
        icon: 'smartphoneNfc',
      },
      {
        id: 'belo_travel',
        title: 'Hospedajes 60% OFF (belo Travel)',
        subtitle: 'Reserva hoteles y estadías con tarifas preferenciales pagando desde belo.',
        meta: 'Hasta 60% de ahorro',
        icon: 'bed',
      },
      {
        id: 'uber_travel',
        title: 'Gift Card Transporte',
        subtitle: 'Saldo prepago para movilidad y viajes. Categoría de ejemplo en este prototipo.',
        meta: 'Categoría de ejemplo',
        icon: 'gift',
      },
    ],
  },
  mis_alcancias: {
    id: 'mis_alcancias',
    title: 'Mis alcancías',
    icon: 'piggy',
    consolidatedBadge: 'Unifica metas y compra recurrente',
    description: 'Separa tus ahorros por objetivo y automatiza tus compras periódicas.',
    options: [
      {
        id: 'metas_rendimiento',
        title: 'Metas de ahorro y rendimientos',
        subtitle: 'Crea alcancías para tus objetivos (Impuestos, Viaje, Reserva), con meta opcional, y rendimientos si los activas.',
        meta: 'Rendimientos opcionales',
        icon: 'piggy',
      },
      {
        id: 'compra_automatica',
        title: 'Compra automática',
        subtitle: 'Programa compras recurrentes semanales o mensuales de USD₮ o BTC.',
        meta: 'Ahorro en piloto automático',
        icon: 'repeat',
      },
    ],
  },
  cambiar_orden: {
    id: 'cambiar_orden',
    title: 'Cambiar y orden',
    icon: 'arrowLeftRight',
    consolidatedBadge: 'Unifica conversión y prioridad de pago',
    description: 'Cambia entre tus monedas o define qué moneda se usa primero al pagar.',
    options: [
      {
        id: 'intercambiar',
        title: 'Intercambiar monedas',
        subtitle: 'Cambia entre USD₮, pesos y BTC y revisa la cotización antes de confirmar.',
        meta: 'Cotización de ejemplo',
        icon: 'arrowLeftRight',
      },
      {
        id: 'monedas_pago',
        title: 'Monedas de pago (Orden de descuento)',
        subtitle: 'Elige en qué orden se usan tus saldos al pagar con QR o tarjeta.',
        meta: 'Actual: 1° USD₮ · 2° Pesos · 3° BTC',
        icon: 'coins',
      },
    ],
  },
  gift_cards: {
    id: 'gift_cards',
    title: 'Gift Cards',
    icon: 'gift',
    consolidatedBadge: 'Unifica 4 accesos de tarjetas y beneficios',
    description: 'Compra tarjetas de regalo con tus monedas. El catálogo es de Bitrefill.',
    options: [
      {
        id: 'gc_uber',
        title: 'Gift Card Transporte',
        subtitle: 'Saldo prepago para movilidad y viajes. Categoría de ejemplo en este prototipo.',
        meta: 'Categoría de ejemplo',
        icon: 'gift',
      },
      {
        id: 'gc_steam',
        title: 'Gift Card Entretenimiento',
        subtitle: 'Juegos y contenido digital. Categoría de ejemplo en este prototipo.',
        meta: 'Categoría de ejemplo',
        icon: 'sparkles',
      },
      {
        id: 'gc_otras',
        title: 'Otras Gift Cards',
        subtitle: 'Supermercado, hogar, vestimenta, gastronomía, viajes y gaming.',
        meta: 'Más de 10.000 tarjetas en Bitrefill',
        icon: 'store',
      },
      {
        id: 'beneficios_belo',
        title: 'Beneficios belo',
        subtitle: 'Qué publica belo sobre beneficios y límites al comprar con cripto.',
        meta: 'Pendiente de validar con belo',
        icon: 'trend',
      },
    ],
  },
  escudo_vivo: {
    id: 'escudo_vivo',
    title: 'Escudo en vivo',
    icon: 'shieldCheck',
    isNew: true,
    consolidatedBadge: 'Seguridad contextual proactiva',
    description: 'Protección en tiempo real frente a ingeniería social durante llamadas y pausa de emergencia en 1 clic.',
    protectsOnCall: true,
    options: [
      {
        id: 'detector_llamadas',
        title: 'Detector de llamadas activas',
        subtitle: 'Propuesta: avisos antes de enviar cuando simulas una llamada activa. No accede al audio.',
        meta: 'Propuesta · simulación',
        icon: 'phoneCall',
      },
      {
        id: 'pausa_emergencia',
        title: 'Pausa preventiva en 1 clic',
        subtitle: 'Propuesta: congela temporalmente retiros y envíos salientes. Hoy la pausa se pide a soporte.',
        meta: 'Reanudar con biometría (simulada)',
        icon: 'lock',
      },
    ],
  },
};

export const BASE_BALANCE_USDT_CENTS = 172800;

export type DisplayCurrencyId =
  | 'usdt'
  | 'colt'
  | 'brlt'
  | 'eur'
  | 'mext'
  | 'chlt'
  | 'bolt'
  | 'argt'
  | 'pert';

export interface DisplayCurrency {
  id: DisplayCurrencyId;
  code: string;
  name: string;
  group: 'principales' | 'latam';
  ratePerUsdt: number;
  yieldRate?: string;
}

export const DISPLAY_CURRENCIES: DisplayCurrency[] = [
  { id: 'usdt', code: 'USD₮', name: 'Dólar digital (Tether USD)', group: 'principales', ratePerUsdt: 1, yieldRate: '10%' },
  { id: 'colt', code: 'COLt', name: 'Pesos colombianos', group: 'principales', ratePerUsdt: 4200, yieldRate: '14,24%' },
  { id: 'brlt', code: 'BRLt', name: 'Reales (Pix)', group: 'principales', ratePerUsdt: 5.7, yieldRate: '17,30%' },
  { id: 'eur', code: 'EUR', name: 'Euros', group: 'principales', ratePerUsdt: 0.93 },
  { id: 'mext', code: 'MEXt', name: 'Pesos mexicanos', group: 'latam', ratePerUsdt: 20.2, yieldRate: '4,50%' },
  { id: 'chlt', code: 'CHLt', name: 'Pesos chilenos', group: 'latam', ratePerUsdt: 970, yieldRate: '2,50%' },
  { id: 'bolt', code: 'BOLt', name: 'Bolivianos', group: 'latam', ratePerUsdt: 6.96, yieldRate: '2,50%' },
  { id: 'argt', code: 'ARGt', name: 'Pesos argentinos', group: 'latam', ratePerUsdt: 1150 },
  { id: 'pert', code: 'PERt', name: 'Soles peruanos', group: 'latam', ratePerUsdt: 3.75, yieldRate: '2,50%' },
];

export function getDisplayCurrency(id: DisplayCurrencyId): DisplayCurrency {
  return DISPLAY_CURRENCIES.find((c) => c.id === id) ?? DISPLAY_CURRENCIES[0];
}

export function formatDisplayAmount(usdtCents: number, ratePerUsdt: number): string {
  const convertedCents = Math.round(usdtCents * ratePerUsdt);
  const abs = Math.abs(convertedCents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const wholeFormatted = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${convertedCents < 0 ? '-' : ''}${wholeFormatted},${frac}`;
}
