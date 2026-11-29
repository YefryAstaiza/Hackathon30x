import { SEPA_ALERT_TEXT } from './alerts';
import { RAILS, THIRD_PARTY_USD_CAP_CENTS, USD_RAILS, publishedFee } from './rails';
import type { Currency, Money, PayerKind, Rail } from './types';

/** Monthly amount the dollar account credits automatically (belo help center). */
export const MONTHLY_USD_LIMIT_CENTS = 1400000;

const PIX_LINK_MIN_CENTS = 500;
const PIX_SLOWER_CENTS = 100000;
const PAYONEER_MIN_CENTS = 500;
const PAYONEER_MAX_DAY_CENTS = 500000;

/** How the client pays: a bank transfer, or inside a platform whose balance you then withdraw into belo. Never ranked together. */
export type PlanChannel = 'transfer' | 'platform';

/** Currencies the guide plans. Each is compared on its own: belo publishes no exchange rates, so nothing is converted. */
export type PlanCurrency = 'USD' | 'EUR' | 'BRL';
export const PLAN_CURRENCIES: PlanCurrency[] = ['USD', 'EUR', 'BRL'];

type CollectionRail = 'ach' | 'fednow' | 'wire' | 'payoneer' | 'airtm' | 'sepa' | 'pix';

/** Rails per currency and channel. BRL has a single option, so its channel is ignored. */
function groupRails(currency: Currency, channel: PlanChannel): readonly CollectionRail[] {
  if (currency === 'USD') return channel === 'transfer' ? ['ach', 'fednow', 'wire'] : ['payoneer', 'airtm'];
  if (currency === 'EUR') return channel === 'transfer' ? ['sepa'] : ['payoneer'];
  if (currency === 'BRL') return ['pix'];
  return [];
}

/** True when the currency offers both a transfer and a platform group. */
export const hasChannels = (currency: Currency) => currency === 'USD' || currency === 'EUR';

/** What matters most to the person. Only changes the order and the tags, never the facts. */
export type PlanPriority = 'speed' | 'cost';
export type PlanTag = 'fastest' | 'cheapest';

/** A statement shown to the person, with the published source it comes from. */
export interface Fact {
  text: string;
  source: string;
}

export interface PlanOption {
  rail: Rail;
  label: string;
  fee: Money;
  /** What would be credited after the published fee. Only meaningful when `netComputed`. */
  net: Money;
  /** False when the net cannot be computed without an exchange rate, which belo does not publish. */
  netComputed: boolean;
  /** True when belo's published rules say this payment would not be credited. */
  returned: boolean;
  /** Warnings that depend on the amount or the payer. */
  notes: Fact[];
  /** How fast the money arrives, as published. */
  speed: { instant: boolean; text: string; source: string };
  pros: Fact[];
  cons: Fact[];
  /** Set only on credited options; ties get the tag on every tied option, never on an arbitrary one. */
  tags: PlanTag[];
  source: string;
}

const SRC_USD = 'Qué es belo: cuenta en dólares (ACH, Wire y FedNow)';
const SRC_PAYONEER = 'Qué es belo: retiros desde Payoneer';
const SRC_AIRTM = 'Qué es belo: retiros desde Airtm (Stellar USDC)';
const SRC_AIRTM_HELP = 'Qué es belo: ¿Cuánto cuesta retirar dinero de Airtm con belo?';
const SRC_SEPA = 'Qué es belo: cuenta en euros (SEPA)';
const SRC_PIX = 'Qué es belo: cómo cobrar con Pix y recibir reales';
const SRC_LIMITS = 'Cuenta en dólares: límites para recibir transferencias';

const f = (text: string, source: string): Fact => ({ text, source });

const SLOW_SPEED = { instant: false, text: 'De 2 a 4 días hábiles', source: SRC_USD };

const EUR_SPEED = { instant: false, text: 'De 2 a 4 días hábiles', source: SRC_SEPA };

interface RailFacts {
  speed: PlanOption['speed'];
  pros: Fact[];
  cons: Fact[];
}

/** Advantages and drawbacks per rail. Only what belo's public export states. */
const FACTS: Record<CollectionRail, RailFacts> = {
  ach: {
    speed: SLOW_SPEED,
    pros: [
      f('Comisión fija de 3 USD por transacción.', SRC_USD),
      f('Si se envía antes de las 4:00 p. m. EST, puede llegar el mismo día.', SRC_USD),
    ],
    cons: [
      f('Se acredita entre 2 y 4 días hábiles.', SRC_USD),
      f('Con PayPal puede demorar hasta 3 semanas.', SRC_USD),
      f('Guarda el Trace ID por si necesitas soporte.', SRC_USD),
    ],
  },
  fednow: {
    speed: SLOW_SPEED,
    pros: [
      f('Comisión fija de 3 USD por transacción.', SRC_USD),
      f('Si se envía antes de las 4:00 p. m. EST, puede llegar el mismo día.', SRC_USD),
    ],
    cons: [
      f('Se acredita entre 2 y 4 días hábiles.', SRC_USD),
      f('Con PayPal puede demorar hasta 3 semanas.', SRC_USD),
      f('Guarda el End-to-End ID por si necesitas soporte.', SRC_USD),
    ],
  },
  wire: {
    speed: SLOW_SPEED,
    pros: [
      f('Sin monto mínimo.', SRC_USD),
      f('Si se envía antes de las 4:00 p. m. EST, puede llegar el mismo día.', SRC_USD),
    ],
    cons: [
      f('Comisión fija de 20 USD por transacción.', SRC_USD),
      f('Se acredita entre 2 y 4 días hábiles.', SRC_USD),
      f('Guarda el IMAD por si necesitas soporte.', SRC_USD),
    ],
  },
  payoneer: {
    speed: { instant: true, text: 'Al instante', source: SRC_PAYONEER },
    pros: [f('Se acredita al instante.', SRC_PAYONEER)],
    cons: [
      f('Comisión de belo del 4% sobre el monto retirado.', SRC_PAYONEER),
      f('Hasta 5 retiros por día, desde 5 USD y hasta 5.000 USD por día y 20.000 USD por mes.', SRC_PAYONEER),
      f('Monedas admitidas: USD, EUR y GBP.', SRC_PAYONEER),
      f('Es un retiro desde tu cuenta de Payoneer vinculada a belo.', SRC_PAYONEER),
    ],
  },
  sepa: {
    speed: EUR_SPEED,
    pros: [f('Comisión fija de 3 USD por transacción, publicada en dólares.', SRC_SEPA)],
    cons: [
      f('Se acredita entre 2 y 4 días hábiles; los feriados bancarios de Estados Unidos y Europa no cuentan como días hábiles.', SRC_SEPA),
      f('La comisión se publica en USD y la cuenta es en euros: lo que te llega depende del tipo de cambio y aquí no se calcula.', SRC_SEPA),
      f('Solo se aceptan transferencias desde cuentas a tu nombre, pagos de nómina o cuentas de empresas.', RAILS.sepa.source),
    ],
  },
  pix: {
    speed: { instant: true, text: 'Pix es un pago instantáneo; si el pago supera 1.000 reales, la demora puede ser un poco mayor', source: SRC_PIX },
    pros: [
      f('Tu cliente paga en reales y tú recibes USD₮ en tu billetera de belo.', SRC_PIX),
      f('Puedes cobrar con un QR (dura 5 minutos) o con un link de pago.', SRC_PIX),
    ],
    cons: [
      f('Comisión total de belo del 2,5% sobre la transacción.', SRC_PIX),
      f('Lo que te llega se acredita en USD₮: depende del tipo de cambio y aquí no se calcula.', SRC_PIX),
      f('El mínimo para generar un link de pago es de 5 reales.', SRC_PIX),
      f('Quien paga debe ser mayor de 18 años; de lo contrario el dinero se devuelve a la cuenta de origen.', SRC_PIX),
      f('Si el QR se vence y nadie lo escaneó, debes generarlo de nuevo.', SRC_PIX),
      f('Algunos bancos no están habilitados para cobros con Pix; consulta la lista en el artículo de belo.', SRC_PIX),
    ],
  },
  airtm: {
    speed: { instant: true, text: 'Casi al instante', source: SRC_AIRTM },
    pros: [
      f('Se acredita casi al instante; en casos excepcionales puede demorar hasta 10 minutos.', SRC_AIRTM_HELP),
      f('belo no cobra comisión por este retiro (0%).', SRC_AIRTM),
    ],
    cons: [
      f('Airtm puede cobrar sus propios costos de envío al retirar; belo no los publica.', SRC_AIRTM_HELP),
      f('Verifica que el memo sea correcto antes de confirmar el envío.', SRC_AIRTM),
      f('Límites y requisitos: pendiente de confirmar, las fuentes no los indican.', SRC_AIRTM),
    ],
  },
};

/** Options sharing the best value all get the tag; if everyone shares it, nobody does. */
function tagBest(options: PlanOption[], tag: PlanTag, value: (o: PlanOption) => number) {
  const credited = options.filter((o) => !o.returned);
  if (credited.length < 2) return;
  const values = credited.map(value);
  const best = Math.min(...values);
  if (values.every((v) => v === best)) return;
  credited.filter((o) => value(o) === best).forEach((o) => o.tags.push(tag));
}

const slowness = (o: PlanOption) => Number(!o.speed.instant);

/**
 * Compares how each way of getting paid works (cost, speed, advantages and drawbacks), using only facts belo publishes.
 * It informs; it never recommends a way around a control.
 */
export function planCollection({
  amount,
  payerKind,
  priority = 'speed',
  channel = 'transfer',
}: {
  amount: Money;
  payerKind: PayerKind;
  priority?: PlanPriority;
  channel?: PlanChannel;
}): PlanOption[] {
  const { currency } = amount;
  const options = groupRails(currency, channel).map((rail): PlanOption => {
    const facts = FACTS[rail];
    const source = RAILS[rail].source;
    const notes: Fact[] = [];
    let returned = false;
    let fee: Money;
    let netComputed = false;

    if (currency === 'USD') {
      fee = publishedFee(amount, rail)!;
      netComputed = true;
      const isUsdRail = USD_RAILS.includes(rail);
      if (fee.cents >= amount.cents) {
        returned = true;
        notes.push(f('No se acredita: el monto no cubre la comisión publicada.', source));
      }
      if (isUsdRail && payerKind === 'persona' && amount.cents > THIRD_PARTY_USD_CAP_CENTS) {
        returned = true;
        notes.push(f('belo devuelve al origen los pagos de terceros mayores a 4.000 USD por operación. Consulta con soporte cómo recibirlo.', SRC_LIMITS));
      }
      if (isUsdRail && amount.cents > MONTHLY_USD_LIMIT_CENTS) {
        notes.push(f('Supera el tope mensual de 14.000 USDC de la cuenta en dólares: no se acreditará automáticamente y tendrás que contactar a soporte.', SRC_LIMITS));
      }
      if (rail === 'payoneer' && amount.cents > PAYONEER_MAX_DAY_CENTS) {
        notes.push(f('Supera el máximo de 5.000 USD por día de un retiro desde Payoneer.', SRC_PAYONEER));
      }
      if (rail === 'payoneer' && amount.cents < PAYONEER_MIN_CENTS) {
        notes.push(f('Está por debajo del mínimo de 5 USD por retiro desde Payoneer.', SRC_PAYONEER));
      }
    } else if (rail === 'sepa') {
      // belo publishes this fee in USD for a EUR deposit; it is shown as published, never converted.
      fee = { cents: 300, currency: 'USD' };
      if (payerKind === 'persona') {
        returned = true;
        notes.push(f(SEPA_ALERT_TEXT, RAILS.sepa.source));
      }
    } else if (rail === 'payoneer') {
      // The 4% applies to the withdrawn amount, so it is computed in the same currency. The USD limits are not applied to EUR.
      fee = { cents: Math.round((amount.cents * RAILS.payoneer.fee!.basisPoints!) / 10000), currency };
    } else {
      fee = { cents: Math.round((amount.cents * RAILS.pix.fee!.basisPoints!) / 10000), currency };
      if (amount.cents < PIX_LINK_MIN_CENTS) {
        notes.push(f('Está por debajo de 5 reales, el mínimo para generar un link de pago con Pix.', SRC_PIX));
      }
      if (amount.cents > PIX_SLOWER_CENTS) {
        notes.push(f('Los pagos de más de 1.000 reales pueden demorar un poco más en acreditarse.', SRC_PIX));
      }
    }

    return {
      rail,
      label: RAILS[rail].label,
      fee,
      net: { cents: returned || !netComputed ? 0 : amount.cents - fee.cents, currency },
      netComputed,
      returned,
      notes,
      speed: facts.speed,
      pros: facts.pros,
      cons: facts.cons,
      tags: [],
      source,
    };
  });

  tagBest(options, 'fastest', slowness);
  tagBest(options, 'cheapest', (o) => o.fee.cents);

  // Options that would be credited always come first; then the person's priority, with the other criterion as tie-break.
  const byFee = (a: PlanOption, b: PlanOption) => a.fee.cents - b.fee.cents;
  const bySpeed = (a: PlanOption, b: PlanOption) => slowness(a) - slowness(b);
  const [first, second] = priority === 'speed' ? [bySpeed, byFee] : [byFee, bySpeed];
  return options.sort((a, b) => Number(a.returned) - Number(b.returned) || first(a, b) || second(a, b));
}
