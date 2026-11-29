export type TravelerFlowId = 'esim' | 'hotel';

export interface EsimPlan {
  id: string;
  data: string;
  days: number;
  priceUsdtCents: number;
}

export interface EsimDestination {
  id: string;
  name: string;
  plans: EsimPlan[];
}

export interface HotelRoom {
  id: string;
  name: string;
  capacity: number;
  pricePerNightUsdtCents: number;
}

export interface DemoHotel {
  id: string;
  city: string;
  name: string;
  area: string;
  amenities: string[];
  cancellationPolicy: string;
  rooms: HotelRoom[];
}

export interface TravelerPurchase {
  id: string;
  idempotencyKey: string;
  flow: TravelerFlowId;
  itemName: string;
  summary: string;
  totalUsdtCents: number;
  status: 'completed';
  purchasedAtMs: number;
  simulation: true;
}

export interface TravelerDemoState {
  nextPurchaseNumber: number;
  purchases: TravelerPurchase[];
}

export interface TravelerPurchaseDraft {
  idempotencyKey: string;
  flow: TravelerFlowId;
  itemName: string;
  summary: string;
  totalUsdtCents: number;
  purchasedAtMs: number;
}

export const TRAVELER_DEMO_STORAGE_KEY = 'belo-traveler-demo-v1';
export const TRAVELER_TAX_BASIS_POINTS = 1_200;
export const TRAVELER_HOTEL_FEE_USDT_CENTS = 800;

export const ESIM_DESTINATIONS: EsimDestination[] = [
  {
    id: 'CO',
    name: 'Colombia',
    plans: [
      { id: 'co-1gb-7d', data: '1 GB', days: 7, priceUsdtCents: 800 },
      { id: 'co-3gb-15d', data: '3 GB', days: 15, priceUsdtCents: 1_800 },
      { id: 'co-5gb-30d', data: '5 GB', days: 30, priceUsdtCents: 3_000 },
    ],
  },
  {
    id: 'BR',
    name: 'Brasil',
    plans: [
      { id: 'br-1gb-7d', data: '1 GB', days: 7, priceUsdtCents: 1_000 },
      { id: 'br-3gb-15d', data: '3 GB', days: 15, priceUsdtCents: 2_100 },
      { id: 'br-5gb-30d', data: '5 GB', days: 30, priceUsdtCents: 3_500 },
    ],
  },
  {
    id: 'ES',
    name: 'España',
    plans: [
      { id: 'es-1gb-7d', data: '1 GB', days: 7, priceUsdtCents: 1_200 },
      { id: 'es-3gb-15d', data: '3 GB', days: 15, priceUsdtCents: 2_500 },
      { id: 'es-5gb-30d', data: '5 GB', days: 30, priceUsdtCents: 4_200 },
    ],
  },
  {
    id: 'MX',
    name: 'México',
    plans: [
      { id: 'mx-1gb-7d', data: '1 GB', days: 7, priceUsdtCents: 900 },
      { id: 'mx-3gb-15d', data: '3 GB', days: 15, priceUsdtCents: 1_900 },
      { id: 'mx-5gb-30d', data: '5 GB', days: 30, priceUsdtCents: 3_200 },
    ],
  },
  {
    id: 'AR',
    name: 'Argentina',
    plans: [
      { id: 'ar-1gb-7d', data: '1 GB', days: 7, priceUsdtCents: 900 },
      { id: 'ar-3gb-15d', data: '3 GB', days: 15, priceUsdtCents: 1_900 },
      { id: 'ar-5gb-30d', data: '5 GB', days: 30, priceUsdtCents: 3_200 },
    ],
  },
];

export const DEMO_HOTELS: DemoHotel[] = [
  {
    id: 'hotel-cartagena-mar',
    city: 'Cartagena',
    name: 'Casa Brisa de Cartagena',
    area: 'Bocagrande',
    amenities: ['Wi-Fi', 'Desayuno', 'Recepción'],
    cancellationPolicy: 'Cancelación sin cargo hasta 48 horas antes de la llegada.',
    rooms: [
      { id: 'room-mar-doble', name: 'Habitación doble', capacity: 2, pricePerNightUsdtCents: 8_900 },
      { id: 'room-mar-familiar', name: 'Habitación familiar', capacity: 4, pricePerNightUsdtCents: 12_500 },
    ],
  },
  {
    id: 'hotel-cartagena-centro',
    city: 'Cartagena',
    name: 'Patio del Centro',
    area: 'Centro Histórico',
    amenities: ['Wi-Fi', 'Aire acondicionado', 'Patio'],
    cancellationPolicy: 'La reserva puede cancelarse hasta 72 horas antes de la llegada.',
    rooms: [
      { id: 'room-centro-doble', name: 'Habitación doble', capacity: 2, pricePerNightUsdtCents: 10_400 },
      { id: 'room-centro-familiar', name: 'Suite familiar', capacity: 4, pricePerNightUsdtCents: 14_800 },
    ],
  },
  {
    id: 'hotel-medellin-jardin',
    city: 'Medellín',
    name: 'Jardín Urbano',
    area: 'El Poblado',
    amenities: ['Wi-Fi', 'Cocina compartida', 'Recepción'],
    cancellationPolicy: 'La reserva puede cancelarse hasta 24 horas antes de la llegada.',
    rooms: [
      { id: 'room-jardin-doble', name: 'Habitación doble', capacity: 2, pricePerNightUsdtCents: 7_600 },
      { id: 'room-jardin-familiar', name: 'Habitación familiar', capacity: 4, pricePerNightUsdtCents: 11_300 },
    ],
  },
  {
    id: 'hotel-medellin-loma',
    city: 'Medellín',
    name: 'La Loma Estancias',
    area: 'Laureles',
    amenities: ['Wi-Fi', 'Lavandería', 'Café'],
    cancellationPolicy: 'No admite cancelación después de confirmar.',
    rooms: [
      { id: 'room-loma-doble', name: 'Habitación estándar', capacity: 2, pricePerNightUsdtCents: 6_800 },
      { id: 'room-loma-familiar', name: 'Suite familiar', capacity: 4, pricePerNightUsdtCents: 10_200 },
    ],
  },
  {
    id: 'hotel-bogota-norte',
    city: 'Bogotá',
    name: 'Norte Claro',
    area: 'Chicó',
    amenities: ['Wi-Fi', 'Desayuno', 'Gimnasio'],
    cancellationPolicy: 'La reserva puede cancelarse hasta 48 horas antes de la llegada.',
    rooms: [
      { id: 'room-norte-doble', name: 'Habitación doble', capacity: 2, pricePerNightUsdtCents: 8_200 },
      { id: 'room-norte-familiar', name: 'Suite familiar', capacity: 4, pricePerNightUsdtCents: 12_600 },
    ],
  },
  {
    id: 'hotel-madrid-plaza',
    city: 'Madrid',
    name: 'Plaza de Oliva',
    area: 'Lavapiés',
    amenities: ['Wi-Fi', 'Cocina', 'Guardaequipaje'],
    cancellationPolicy: 'Cancelación sin cargo hasta 72 horas antes de la llegada.',
    rooms: [
      { id: 'room-plaza-doble', name: 'Habitación doble', capacity: 2, pricePerNightUsdtCents: 11_800 },
      { id: 'room-plaza-familiar', name: 'Apartamento familiar', capacity: 4, pricePerNightUsdtCents: 16_400 },
    ],
  },
];

export function calculateTravelerTaxCents(subtotalUsdtCents: number): number {
  if (!Number.isSafeInteger(subtotalUsdtCents) || subtotalUsdtCents < 0) {
    throw new RangeError('El subtotal debe ser un entero no negativo.');
  }
  return Number(
    (BigInt(subtotalUsdtCents) * BigInt(TRAVELER_TAX_BASIS_POINTS) + 5_000n) / 10_000n,
  );
}

export function calculateHotelTotal(room: HotelRoom, nights: number): {
  subtotalUsdtCents: number;
  taxesUsdtCents: number;
  feeUsdtCents: number;
  totalUsdtCents: number;
} {
  if (!Number.isSafeInteger(nights) || nights < 1) {
    throw new RangeError('La estadía debe incluir al menos una noche.');
  }
  const subtotalBigInt = BigInt(room.pricePerNightUsdtCents) * BigInt(nights);
  if (subtotalBigInt > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('El subtotal excede el límite permitido.');
  }
  const subtotalUsdtCents = Number(subtotalBigInt);
  const taxesUsdtCents = calculateTravelerTaxCents(subtotalUsdtCents);
  const totalBigInt =
    BigInt(subtotalUsdtCents) + BigInt(taxesUsdtCents) + BigInt(TRAVELER_HOTEL_FEE_USDT_CENTS);
  if (totalBigInt > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('El total excede el límite permitido.');
  }
  return {
    subtotalUsdtCents,
    taxesUsdtCents,
    feeUsdtCents: TRAVELER_HOTEL_FEE_USDT_CENTS,
    totalUsdtCents: Number(totalBigInt),
  };
}

export function createTravelerDemoState(): TravelerDemoState {
  return { nextPurchaseNumber: 1, purchases: [] };
}

function isTravelerPurchase(value: unknown): value is TravelerPurchase {
  if (!value || typeof value !== 'object') return false;
  const purchase = value as Partial<TravelerPurchase>;
  return (
    typeof purchase.id === 'string' &&
    typeof purchase.idempotencyKey === 'string' &&
    (purchase.flow === 'esim' || purchase.flow === 'hotel') &&
    typeof purchase.itemName === 'string' &&
    typeof purchase.summary === 'string' &&
    Number.isSafeInteger(purchase.totalUsdtCents) &&
    (purchase.totalUsdtCents ?? -1) > 0 &&
    purchase.status === 'completed' &&
    Number.isSafeInteger(purchase.purchasedAtMs) &&
    purchase.simulation === true
  );
}

export function readTravelerDemoState(storage: Pick<Storage, 'getItem'>): TravelerDemoState {
  const raw = storage.getItem(TRAVELER_DEMO_STORAGE_KEY);
  if (raw === null) return createTravelerDemoState();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('No se pudo leer el historial de compras de viaje.');
  }
  if (!value || typeof value !== 'object') {
    throw new Error('El historial de compras de viaje tiene un formato inválido.');
  }
  const parsed = value as Partial<TravelerDemoState>;
  if (
    !Number.isSafeInteger(parsed.nextPurchaseNumber) ||
    (parsed.nextPurchaseNumber ?? 0) < 1 ||
    !Array.isArray(parsed.purchases) ||
    !parsed.purchases.every(isTravelerPurchase)
  ) {
    throw new Error('El historial de compras de viaje tiene un formato inválido.');
  }
  return parsed as TravelerDemoState;
}

export function writeTravelerDemoState(
  storage: Pick<Storage, 'setItem'>,
  state: TravelerDemoState,
): void {
  storage.setItem(TRAVELER_DEMO_STORAGE_KEY, JSON.stringify(state));
}

export function getTravelerAccountBalanceDebitCents(state: TravelerDemoState): number {
  return state.purchases.reduce((total, purchase) => total + purchase.totalUsdtCents, 0);
}

export function completeTravelerPurchase(
  state: TravelerDemoState,
  draft: TravelerPurchaseDraft,
): { state: TravelerDemoState; purchase: TravelerPurchase; duplicate: boolean } {
  if (
    !draft.idempotencyKey.trim() ||
    !draft.itemName.trim() ||
    !draft.summary.trim() ||
    !Number.isSafeInteger(draft.totalUsdtCents) ||
    draft.totalUsdtCents <= 0 ||
    !Number.isSafeInteger(draft.purchasedAtMs)
  ) {
    throw new RangeError('No se pudo completar la compra de ejemplo.');
  }
  const existing = state.purchases.find((purchase) => purchase.idempotencyKey === draft.idempotencyKey);
  if (existing) return { state, purchase: existing, duplicate: true };
  const purchase: TravelerPurchase = {
    ...draft,
    id: `DEMO-VIAJE-${String(state.nextPurchaseNumber).padStart(6, '0')}`,
    status: 'completed',
    simulation: true,
  };
  return {
    state: {
      nextPurchaseNumber: state.nextPurchaseNumber + 1,
      purchases: [purchase, ...state.purchases],
    },
    purchase,
    duplicate: false,
  };
}

export function formatTravelerUsdt(cents: number): string {
  const whole = Math.floor(cents / 100);
  const fraction = String(cents % 100).padStart(2, '0');
  const formattedWhole = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedWhole},${fraction} USDT`;
}
