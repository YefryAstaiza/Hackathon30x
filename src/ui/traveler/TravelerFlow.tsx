import { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateHotelTotal,
  completeTravelerPurchase,
  DEMO_HOTELS,
  ESIM_DESTINATIONS,
  formatTravelerUsdt,
  readTravelerDemoState,
  writeTravelerDemoState,
  type DemoHotel,
  type EsimDestination,
  type EsimPlan,
  type HotelRoom,
  type TravelerFlowId,
  type TravelerPurchase,
  type TravelerPurchaseDraft,
} from '../../domain/travelerDemo';
import { Icon } from '../Icon';
import {
  getDisplayCurrency,
  type DisplayCurrencyId,
} from '../shortcuts/shortcutsData';

type TravelerScreen =
  | 'esim-destination'
  | 'esim-plan'
  | 'esim-review'
  | 'hotel-search'
  | 'hotel-results'
  | 'hotel-detail'
  | 'hotel-guest'
  | 'hotel-review'
  | 'processing'
  | 'complete'
  | 'install';

interface TravelerFlowProps {
  flow: TravelerFlowId;
  displayCurrency: DisplayCurrencyId;
  availableBalanceUsdtCents: number;
  onBackToHub: () => void;
  onGoToTopUp: () => void;
  onPurchaseComplete: () => void;
}

const DEMO_GUEST = {
  name: 'Camila Ejemplo',
  email: 'camila.demo@example.invalid',
};

const HOTEL_TAX_LABEL = 'Impuestos de ejemplo (12%)';

function localDateValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function addDaysToLocalDate(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDateValue(date);
}

function getNightCount(arrival: string, departure: string): number {
  const arrivalMs = Date.parse(`${arrival}T00:00:00Z`);
  const departureMs = Date.parse(`${departure}T00:00:00Z`);
  if (!Number.isFinite(arrivalMs) || !Number.isFinite(departureMs)) return 0;
  return Math.floor((departureMs - arrivalMs) / 86_400_000);
}

function parseMoneyCents(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return cents <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cents) : null;
}

function convertUsdtCents(usdtCents: number, ratePerUsdt: number): number {
  if (!Number.isSafeInteger(usdtCents) || usdtCents < 0 || !Number.isFinite(ratePerUsdt) || ratePerUsdt <= 0) {
    throw new RangeError('No se pudo convertir el monto de ejemplo.');
  }
  const [whole, fraction = ''] = String(ratePerUsdt).split('.');
  const numerator = BigInt(`${whole}${fraction}`);
  const denominator = 10n ** BigInt(fraction.length);
  const converted = (BigInt(usdtCents) * numerator + denominator / 2n) / denominator;
  if (converted > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('El monto convertido excede el límite permitido.');
  }
  return Number(converted);
}

function convertDisplayCentsToUsdt(displayCents: number, ratePerUsdt: number): number {
  if (!Number.isSafeInteger(displayCents) || displayCents < 0 || !Number.isFinite(ratePerUsdt) || ratePerUsdt <= 0) {
    throw new RangeError('No se pudo convertir el monto de ejemplo.');
  }
  const [whole, fraction = ''] = String(ratePerUsdt).split('.');
  const numerator = BigInt(`${whole}${fraction}`);
  const denominator = 10n ** BigInt(fraction.length);
  const converted = (BigInt(displayCents) * denominator + numerator / 2n) / numerator;
  if (converted > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('El monto convertido excede el límite permitido.');
  }
  return Number(converted);
}

function formatMinorUnits(cents: number): string {
  const whole = Math.floor(cents / 100);
  const fraction = String(cents % 100).padStart(2, '0');
  const groupedWhole = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${groupedWhole},${fraction}`;
}

function getStepProgress(screen: TravelerScreen, flow: TravelerFlowId): [number, number] {
  if (flow === 'esim') {
    const steps: Record<TravelerScreen, number> = {
      'esim-destination': 1,
      'esim-plan': 2,
      'esim-review': 3,
      processing: 4,
      complete: 5,
      install: 6,
      'hotel-search': 1,
      'hotel-results': 2,
      'hotel-detail': 3,
      'hotel-guest': 4,
      'hotel-review': 5,
    };
    return [steps[screen], 6];
  }
  const steps: Record<TravelerScreen, number> = {
    'hotel-search': 1,
    'hotel-results': 2,
    'hotel-detail': 3,
    'hotel-guest': 4,
    'hotel-review': 5,
    processing: 6,
    complete: 7,
    'esim-destination': 1,
    'esim-plan': 2,
    'esim-review': 3,
    install: 4,
  };
  return [steps[screen], 7];
}

function findRoom(hotel: DemoHotel | null, roomId: string): HotelRoom | null {
  return hotel?.rooms.find((room) => room.id === roomId) ?? null;
}

function cheapestRoomForGuests(hotel: DemoHotel, guests: number): HotelRoom | null {
  return hotel.rooms
    .filter((room) => room.capacity >= guests)
    .sort((left, right) => left.pricePerNightUsdtCents - right.pricePerNightUsdtCents)[0] ?? null;
}

export function TravelerFlow({
  flow,
  displayCurrency,
  availableBalanceUsdtCents,
  onBackToHub,
  onGoToTopUp,
  onPurchaseComplete,
}: TravelerFlowProps) {
  const currency = getDisplayCurrency(displayCurrency);
  const [screen, setScreen] = useState<TravelerScreen>(() =>
    flow === 'esim' ? 'esim-destination' : 'hotel-search',
  );
  const [error, setError] = useState<string | null>(null);
  const [destinationQuery, setDestinationQuery] = useState('');
  const [destinationId, setDestinationId] = useState<string | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [deviceConfirmed, setDeviceConfirmed] = useState(false);
  const [city, setCity] = useState('');
  const [arrivalDate, setArrivalDate] = useState(() => addDaysToLocalDate(7));
  const [departureDate, setDepartureDate] = useState(() => addDaysToLocalDate(9));
  const [guestCount, setGuestCount] = useState(1);
  const [maximumNightlyPrice, setMaximumNightlyPrice] = useState('');
  const [hotelSearchError, setHotelSearchError] = useState<string | null>(null);
  const [selectedHotelId, setSelectedHotelId] = useState<string | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [purchase, setPurchase] = useState<TravelerPurchase | null>(null);
  const [processing, setProcessing] = useState(false);
  const processingRef = useRef(false);
  const processingTimer = useRef<number | null>(null);
  const mountedRef = useRef(false);
  const availableBalanceRef = useRef(availableBalanceUsdtCents);
  availableBalanceRef.current = availableBalanceUsdtCents;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (processingTimer.current !== null) window.clearTimeout(processingTimer.current);
    };
  }, []);

  const destination: EsimDestination | null =
    ESIM_DESTINATIONS.find((item) => item.id === destinationId) ?? null;
  const plan: EsimPlan | null = destination?.plans.find((item) => item.id === planId) ?? null;
  const hotel: DemoHotel | null = DEMO_HOTELS.find((item) => item.id === selectedHotelId) ?? null;
  const room = findRoom(hotel, roomId ?? '');
  const nights = getNightCount(arrivalDate, departureDate);
  const hotelTotal = room && nights > 0 ? calculateHotelTotal(room, nights) : null;
  const cities = useMemo(() => [...new Set(DEMO_HOTELS.map((item) => item.city))], []);
  const matchingDestinations = ESIM_DESTINATIONS.filter((item) =>
    item.name.toLocaleLowerCase().includes(destinationQuery.trim().toLocaleLowerCase()),
  );
  const parsedMaxPriceCents = maximumNightlyPrice.trim()
    ? parseMoneyCents(maximumNightlyPrice)
    : null;
  const maxPriceCents =
    parsedMaxPriceCents === null
      ? null
      : convertDisplayCentsToUsdt(parsedMaxPriceCents, currency.ratePerUsdt);
  const hotelResults = DEMO_HOTELS.filter((item) =>
    item.city.toLocaleLowerCase().includes(city.trim().toLocaleLowerCase()),
  ).filter((item) => {
    const lowestRoom = cheapestRoomForGuests(item, guestCount);
    return Boolean(
      lowestRoom &&
      (maximumNightlyPrice.trim() === '' ||
        (maxPriceCents !== null && lowestRoom.pricePerNightUsdtCents <= maxPriceCents)),
    );
  });
  const currentStep = getStepProgress(screen, flow);
  const today = localDateValue(new Date());
  const formatPrice = (usdtCents: number) => {
    if (currency.id === 'usdt') return formatTravelerUsdt(usdtCents);
    return `${formatMinorUnits(convertUsdtCents(usdtCents, currency.ratePerUsdt))} ${currency.code} (≈ ${formatTravelerUsdt(usdtCents)})`;
  };

  function goTo(next: TravelerScreen) {
    setError(null);
    setHotelSearchError(null);
    setScreen(next);
  }

  function goBack() {
    if (processingRef.current) return;
    if (screen === 'esim-destination' || screen === 'hotel-search' || screen === 'complete') {
      onBackToHub();
    } else if (screen === 'esim-plan') {
      goTo('esim-destination');
    } else if (screen === 'esim-review') {
      goTo('esim-plan');
    } else if (screen === 'install') {
      goTo('complete');
    } else if (screen === 'hotel-results') {
      goTo('hotel-search');
    } else if (screen === 'hotel-detail') {
      goTo('hotel-results');
    } else if (screen === 'hotel-guest') {
      goTo('hotel-detail');
    } else if (screen === 'hotel-review') {
      goTo('hotel-guest');
    }
  }

  function submitHotelSearch() {
    setHotelSearchError(null);
    if (!city.trim()) {
      setHotelSearchError('Escribe una ciudad para buscar.');
      return;
    }
    if (arrivalDate < today) {
      setHotelSearchError('La fecha de llegada no puede ser anterior a hoy.');
      return;
    }
    if (!departureDate || departureDate <= arrivalDate) {
      setHotelSearchError('La salida debe ser posterior a la llegada.');
      return;
    }
    if (maximumNightlyPrice.trim() && maxPriceCents === null) {
      setHotelSearchError('Revisa el precio máximo; usa hasta dos decimales.');
      return;
    }
    setSelectedHotelId(null);
    setRoomId(null);
    goTo('hotel-results');
  }

  function selectHotel(item: DemoHotel) {
    const firstRoom = cheapestRoomForGuests(item, guestCount);
    if (!firstRoom) {
      setHotelSearchError('No hay habitaciones para esa cantidad de huéspedes.');
      return;
    }
    setSelectedHotelId(item.id);
    setRoomId(firstRoom.id);
    goTo('hotel-detail');
  }

  function startPurchase(draft: Omit<TravelerPurchaseDraft, 'idempotencyKey' | 'purchasedAtMs'>) {
    if (processingRef.current) return;
    if (draft.totalUsdtCents > availableBalanceRef.current) {
      setError('El saldo disponible cambió. Revisa el total antes de continuar.');
      return;
    }
    processingRef.current = true;
    setProcessing(true);
    setError(null);
    setScreen('processing');
    const idempotencyKey = `traveler-${flow}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
    processingTimer.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      try {
        if (draft.totalUsdtCents > availableBalanceRef.current) {
          setError('El saldo disponible cambió y ya no alcanza. La compra no se registró.');
          setScreen(flow === 'esim' ? 'esim-review' : 'hotel-review');
          return;
        }
        const state = readTravelerDemoState(window.localStorage);
        const result = completeTravelerPurchase(state, {
          ...draft,
          idempotencyKey,
          purchasedAtMs: Date.now(),
        });
        writeTravelerDemoState(window.localStorage, result.state);
        setPurchase(result.purchase);
        onPurchaseComplete();
        setScreen('complete');
      } catch (purchaseError) {
        setError(
          purchaseError instanceof Error
            ? purchaseError.message
            : 'No se pudo registrar la compra de ejemplo. No se descontó saldo.',
        );
        setScreen(flow === 'esim' ? 'esim-review' : 'hotel-review');
      } finally {
        processingRef.current = false;
        setProcessing(false);
        processingTimer.current = null;
      }
    }, 850);
  }

  function startEsimPurchase() {
    if (!destination || !plan || !deviceConfirmed) return;
    startPurchase({
      flow: 'esim',
      itemName: `eSIM ${destination.name}`,
      summary: `${plan.data} · ${plan.days} días · ${destination.name}`,
      totalUsdtCents: plan.priceUsdtCents,
    });
  }

  function startHotelPurchase() {
    if (!hotel || !room || !hotelTotal) return;
    startPurchase({
      flow: 'hotel',
      itemName: hotel.name,
      summary: `${hotel.city} · ${arrivalDate} a ${departureDate} · ${nights} noches · ${guestCount} huéspedes · ${room.name}`,
      totalUsdtCents: hotelTotal.totalUsdtCents,
    });
  }

  function stepHeader() {
    return (
      <div className="traveler-step-header">
        <button
          type="button"
          className="traveler-back"
          onClick={goBack}
          disabled={processing}
          aria-label="Volver un paso"
        >
          <Icon name="back" size={18} />
          <span>Volver</span>
        </button>
        <span>Paso {currentStep[0]} de {currentStep[1]}</span>
      </div>
    );
  }

  function simulationLabel() {
    return <span className="traveler-simulation-label">Simulación · No se realizan compras ni reservas reales</span>;
  }

  function balanceSummary(totalUsdtCents: number) {
    const enough = availableBalanceUsdtCents >= totalUsdtCents;
    const afterUsdtCents = Math.max(0, availableBalanceUsdtCents - totalUsdtCents);
    return (
      <dl className="traveler-summary">
        <div><dt>Saldo actual</dt><dd>{formatPrice(availableBalanceUsdtCents)}</dd></div>
        <div><dt>Total</dt><dd>{formatPrice(totalUsdtCents)}</dd></div>
        <div>
          <dt>Saldo después</dt>
          <dd>{enough ? formatPrice(afterUsdtCents) : 'No alcanza'}</dd>
        </div>
        {!enough && (
          <div className="traveler-shortfall">
            <dt>Te faltan</dt>
            <dd>{formatPrice(totalUsdtCents - availableBalanceUsdtCents)}</dd>
          </div>
        )}
      </dl>
    );
  }

  function insufficientBalance(totalUsdtCents: number) {
    return availableBalanceUsdtCents < totalUsdtCents;
  }

  function topUpButton() {
    return (
      <button type="button" className="btn btn-primary" onClick={onGoToTopUp}>
        Ir a recargar
      </button>
    );
  }

  return (
    <div className="traveler-flow">
      {simulationLabel()}
      {stepHeader()}
      {error && <p className="traveler-error" role="alert">{error}</p>}

      {screen === 'esim-destination' && (
        <section className="traveler-step" aria-label="Busca un destino para eSIM">
          <h2>¿A dónde viajas?</h2>
          <p>Una eSIM es una SIM digital para tener datos sin cambiar la tarjeta del celular.</p>
          <label className="field">
            <span>Buscar destino</span>
            <input
              className="input"
              type="search"
              value={destinationQuery}
              onChange={(event) => setDestinationQuery(event.target.value)}
              placeholder="Ej. Colombia"
              autoComplete="off"
            />
          </label>
          <div className="traveler-card-list" role="list" aria-label="Destinos disponibles">
            {matchingDestinations.map((item) => (
              <button
                type="button"
                className="traveler-select-card"
                key={item.id}
                onClick={() => {
                  setDestinationId(item.id);
                  setPlanId(null);
                  setDeviceConfirmed(false);
                  goTo('esim-plan');
                }}
              >
                <span><strong>{item.name}</strong><small>Planes de datos de ejemplo</small></span>
                <Icon name="chevron" size={18} />
              </button>
            ))}
            {matchingDestinations.length === 0 && (
              <p className="traveler-empty">No encontramos ese destino. Prueba Colombia, Brasil, España, México o Argentina.</p>
            )}
          </div>
        </section>
      )}

      {screen === 'esim-plan' && destination && (
        <section className="traveler-step" aria-label="Elige un plan eSIM">
          <h2>Elige un plan para {destination.name}</h2>
          <div className="traveler-card-list">
            {destination.plans.map((item) => (
              <button
                type="button"
                className="traveler-select-card"
                aria-pressed={planId === item.id}
                key={item.id}
                onClick={() => {
                  setPlanId(item.id);
                  setDeviceConfirmed(false);
                }}
              >
                <span><strong>{item.data} · {item.days} días</strong><small>Solo datos móviles · {formatPrice(item.priceUsdtCents)}</small></span>
                <span className="traveler-radio" aria-hidden="true">{planId === item.id ? '✓' : ''}</span>
              </button>
            ))}
          </div>
          <div className="traveler-actions">
            <button type="button" className="btn btn-primary" disabled={!plan} onClick={() => goTo('esim-review')}>
              Revisar plan
            </button>
          </div>
        </section>
      )}

      {screen === 'esim-review' && destination && plan && (
        <section className="traveler-step" aria-label="Revisa tu compra de eSIM">
          <h2>Revisa tu eSIM</h2>
          <p>{destination.name} · {plan.data} de datos · {plan.days} días</p>
          <div className="traveler-info-card">
            <strong>Antes de pagar</strong>
            <span>La compatibilidad depende del modelo y la compañía del celular.</span>
            <span>iPhone: revisa Ajustes → General → Información → Bloqueo del operador.</span>
            <span>Android: busca “eSIM” en Ajustes → Redes/SIM. Los nombres pueden variar.</span>
          </div>
          <label className="traveler-check">
            <input
              type="checkbox"
              checked={deviceConfirmed}
              onChange={(event) => setDeviceConfirmed(event.target.checked)}
            />
            <span>Mi celular admite eSIM y está desbloqueado</span>
          </label>
          {balanceSummary(plan.priceUsdtCents)}
          <p className="traveler-muted">El plan y el precio son de ejemplo. Consulta las condiciones de tu operador antes de instalar una eSIM real.</p>
          <div className="traveler-actions">
            {insufficientBalance(plan.priceUsdtCents) ? (
              topUpButton()
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!deviceConfirmed || processing}
                onClick={startEsimPurchase}
              >
                Pagar {formatPrice(plan.priceUsdtCents)}
              </button>
            )}
          </div>
        </section>
      )}

      {screen === 'hotel-search' && (
        <section className="traveler-step" aria-label="Busca hospedajes">
          <h2>¿Dónde y cuándo te hospedas?</h2>
          <label className="field">
            <span>Ciudad</span>
            <input
              className="input"
              list="traveler-demo-cities"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder="Ej. Cartagena"
              autoComplete="off"
            />
            <datalist id="traveler-demo-cities">
              {cities.map((item) => <option key={item} value={item} />)}
            </datalist>
          </label>
          <div className="traveler-date-grid">
            <label className="field">
              <span>Llegada</span>
              <input className="input" type="date" min={today} value={arrivalDate} onChange={(event) => setArrivalDate(event.target.value)} />
            </label>
            <label className="field">
              <span>Salida</span>
              <input className="input" type="date" min={arrivalDate || today} value={departureDate} onChange={(event) => setDepartureDate(event.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Huéspedes</span>
            <select className="input" value={guestCount} onChange={(event) => setGuestCount(Number(event.target.value))}>
              {[1, 2, 3, 4].map((count) => <option key={count} value={count}>{count} {count === 1 ? 'huésped' : 'huéspedes'}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Precio máximo por noche ({currency.code}, opcional)</span>
            <input
              className="input"
              inputMode="decimal"
              value={maximumNightlyPrice}
              onChange={(event) => setMaximumNightlyPrice(event.target.value)}
              placeholder={`Ej. 100,00 ${currency.code}`}
            />
          </label>
          {hotelSearchError && <p className="traveler-error" role="alert">{hotelSearchError}</p>}
          <div className="traveler-actions">
            <button type="button" className="btn btn-primary" onClick={submitHotelSearch}>Buscar hospedajes</button>
          </div>
        </section>
      )}

      {screen === 'hotel-results' && (
        <section className="traveler-step" aria-label="Resultados de hospedajes">
          <h2>Hospedajes en {city}</h2>
          <p>{arrivalDate} a {departureDate} · {nights} noches · {guestCount} {guestCount === 1 ? 'huésped' : 'huéspedes'}</p>
          <label className="field traveler-filter">
            <span>Precio máximo por noche ({currency.code})</span>
            <input
              className="input"
              inputMode="decimal"
              value={maximumNightlyPrice}
              onChange={(event) => setMaximumNightlyPrice(event.target.value)}
              placeholder="Sin límite"
            />
          </label>
          {maximumNightlyPrice.trim() && maxPriceCents === null && (
            <p className="traveler-error" role="alert">Usa un precio válido, por ejemplo 100 o 100,50.</p>
          )}
          <div className="traveler-card-list">
            {hotelResults.map((item) => {
              const lowestRoom = cheapestRoomForGuests(item, guestCount);
              if (!lowestRoom) return null;
              const total = calculateHotelTotal(lowestRoom, nights);
              return (
                <button type="button" className="traveler-hotel-card" key={item.id} onClick={() => selectHotel(item)}>
                  <span className="traveler-hotel-title"><strong>{item.name}</strong><small>{item.city} · {item.area}</small></span>
                  <span className="traveler-hotel-amenities">{item.amenities.join(' · ')}</span>
                  <span>Desde {formatPrice(lowestRoom.pricePerNightUsdtCents)} / noche</span>
                  <strong>Total estimado: {formatPrice(total.totalUsdtCents)}</strong>
                  <span className="traveler-card-chevron"><Icon name="chevron" size={18} /></span>
                </button>
              );
            })}
            {hotelResults.length === 0 && (
              <p className="traveler-empty">No hay hospedajes con esos criterios. Prueba otra ciudad o ajusta el filtro.</p>
            )}
          </div>
        </section>
      )}

      {screen === 'hotel-detail' && hotel && (
        <section className="traveler-step" aria-label="Detalle del hospedaje">
          <h2>{hotel.name}</h2>
          <p>{hotel.city} · {hotel.area}</p>
          <div className="traveler-info-card">
            <strong>Servicios</strong>
            <span>{hotel.amenities.join(' · ')}</span>
            <strong>Cancelación</strong>
            <span>{hotel.cancellationPolicy}</span>
          </div>
          <h3>Elige una habitación</h3>
          <div className="traveler-card-list">
            {hotel.rooms.filter((item) => item.capacity >= guestCount).map((item) => (
              <button
                type="button"
                className="traveler-select-card"
                aria-pressed={roomId === item.id}
                key={item.id}
                onClick={() => setRoomId(item.id)}
              >
                <span>
                  <strong>{item.name}</strong>
                  <small>Hasta {item.capacity} huéspedes · {formatPrice(item.pricePerNightUsdtCents)} / noche</small>
                  <small>Total estimado: {formatPrice(calculateHotelTotal(item, nights).totalUsdtCents)}</small>
                </span>
                <span className="traveler-radio" aria-hidden="true">{roomId === item.id ? '✓' : ''}</span>
              </button>
            ))}
          </div>
          <div className="traveler-actions">
            <button type="button" className="btn btn-primary" disabled={!room} onClick={() => goTo('hotel-guest')}>
              Continuar con esta habitación
            </button>
          </div>
        </section>
      )}

      {screen === 'hotel-guest' && hotel && room && (
        <section className="traveler-step" aria-label="Datos del huésped">
          <h2>Datos del huésped</h2>
          <p>Usaremos datos ficticios; no ingreses información personal.</p>
          <div className="traveler-info-card">
            <span>Nombre</span><strong>{DEMO_GUEST.name}</strong>
            <span>Correo de ejemplo</span><strong>{DEMO_GUEST.email}</strong>
            <span>Habitación</span><strong>{room.name} · {guestCount} {guestCount === 1 ? 'huésped' : 'huéspedes'}</strong>
          </div>
          <div className="traveler-actions">
            <button type="button" className="btn btn-primary" onClick={() => goTo('hotel-review')}>
              Revisar reserva
            </button>
          </div>
        </section>
      )}

      {screen === 'hotel-review' && hotel && room && hotelTotal && (
        <section className="traveler-step" aria-label="Revisa la reserva">
          <h2>Revisa tu hospedaje</h2>
          <p>{hotel.name} · {hotel.city} · {room.name}</p>
          <dl className="traveler-summary">
            <div><dt>Llegada</dt><dd>{arrivalDate}</dd></div>
            <div><dt>Salida</dt><dd>{departureDate}</dd></div>
            <div><dt>Noches</dt><dd>{nights}</dd></div>
            <div><dt>Huéspedes</dt><dd>{guestCount}</dd></div>
            <div><dt>Precio por noche</dt><dd>{formatPrice(room.pricePerNightUsdtCents)}</dd></div>
            <div><dt>Subtotal</dt><dd>{formatPrice(hotelTotal.subtotalUsdtCents)}</dd></div>
            <div><dt>{HOTEL_TAX_LABEL}</dt><dd>{formatPrice(hotelTotal.taxesUsdtCents)}</dd></div>
            <div><dt>Cargo de servicio de ejemplo</dt><dd>{formatPrice(hotelTotal.feeUsdtCents)}</dd></div>
            <div className="traveler-total"><dt>Total</dt><dd>{formatPrice(hotelTotal.totalUsdtCents)}</dd></div>
            <div><dt>Política</dt><dd>{hotel.cancellationPolicy}</dd></div>
          </dl>
          {balanceSummary(hotelTotal.totalUsdtCents)}
          <p className="traveler-muted">Impuestos y cargos son estimaciones ficticias para esta demostración.</p>
          <div className="traveler-actions">
            {insufficientBalance(hotelTotal.totalUsdtCents) ? (
              topUpButton()
            ) : (
              <button type="button" className="btn btn-primary" disabled={processing} onClick={startHotelPurchase}>
                Reservar y pagar {formatPrice(hotelTotal.totalUsdtCents)}
              </button>
            )}
          </div>
        </section>
      )}

      {screen === 'processing' && (
        <section className="traveler-state" role="status" aria-live="polite">
          <span className="traveler-spinner" aria-hidden="true" />
          <h2>Procesando</h2>
          <p>Estamos guardando el resultado de esta compra de ejemplo.</p>
        </section>
      )}

      {screen === 'complete' && purchase && (
        <section className="traveler-step" aria-label="Comprobante de compra">
          <div className="traveler-state">
            <span className="traveler-success-icon"><Icon name="check" size={22} /></span>
            <h2>{flow === 'esim' ? 'eSIM comprada' : 'Reserva completada'}</h2>
            <p>{flow === 'esim' ? 'Estado: Comprada, sin instalar.' : 'La reserva de ejemplo quedó registrada.'}</p>
          </div>
          <div className="traveler-receipt">
            <span>Simulación</span>
            <strong>{purchase.itemName}</strong>
            <span>{purchase.summary}</span>
            <strong>Total: {formatPrice(purchase.totalUsdtCents)}</strong>
            <small>Referencia local {purchase.id}</small>
          </div>
          <p className="traveler-warning">No válido como compra o reserva. No se exporta ni comparte.</p>
          {flow === 'esim' ? (
            <div className="traveler-actions">
              <button type="button" className="btn btn-primary" onClick={() => goTo('install')}>
                Ver cómo instalar
              </button>
            </div>
          ) : (
            <div className="traveler-actions">
              <button type="button" className="btn btn-primary" onClick={onBackToHub}>
                Volver a Modo Viajero
              </button>
            </div>
          )}
        </section>
      )}

      {screen === 'install' && purchase && flow === 'esim' && (
        <section className="traveler-step" aria-label="Cómo instalar la eSIM">
          <h2>Cómo instalar una eSIM</h2>
          <p>El plan sigue en estado <strong>Comprada, sin instalar</strong>. Los nombres de los menús pueden variar según el modelo y la versión.</p>
          <div className="traveler-info-card">
            <strong>iPhone</strong>
            <span>1. Conéctate a Wi-Fi y abre Ajustes.</span>
            <span>2. Entra a Datos celulares o Red móvil y elige Añadir eSIM.</span>
            <span>3. Sigue las instrucciones del operador. Esta demo no genera QR ni código de activación.</span>
          </div>
          <div className="traveler-info-card">
            <strong>Android</strong>
            <span>1. Conéctate a Wi-Fi y abre Ajustes.</span>
            <span>2. Busca Redes e Internet, SIM o Administrador de SIM y elige Añadir eSIM.</span>
            <span>3. Sigue las instrucciones del operador. La ruta puede variar por fabricante.</span>
          </div>
          <div className="traveler-actions">
            <button type="button" className="btn btn-primary" onClick={() => goTo('complete')}>
              Volver al comprobante
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
