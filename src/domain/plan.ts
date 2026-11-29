import { RAILS, THIRD_PARTY_USD_CAP_CENTS, USD_RAILS, publishedFee } from './rails';
import type { Money, PayerKind, Rail } from './types';

/** Monthly amount the dollar account credits automatically (belo help center). */
export const MONTHLY_USD_LIMIT_CENTS = 1400000;

const PAYONEER_MIN_CENTS = 500;
const PAYONEER_MAX_DAY_CENTS = 500000;

/** How the client pays: a bank transfer, or inside a platform whose balance you then withdraw into belo. Never ranked together. */
export type PlanChannel = 'transfer' | 'platform';

const CHANNEL_RAILS = {
  transfer: ['ach', 'fednow', 'wire'],
  platform: ['payoneer', 'airtm'],
} as const satisfies Record<PlanChannel, readonly Rail[]>;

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
  /** What would be credited after the published fee. */
  net: Money;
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
const SRC_LIMITS = 'Cuenta en dólares: límites para recibir transferencias';

const f = (text: string, source: string): Fact => ({ text, source });

const SLOW_SPEED = { instant: false, text: 'De 2 a 4 días hábiles', source: SRC_USD };

interface RailFacts {
  speed: PlanOption['speed'];
  pros: Fact[];
  cons: Fact[];
}

/** Advantages and drawbacks per rail. Only what belo's public export states. */
const FACTS: Record<(typeof CHANNEL_RAILS)[PlanChannel][number], RailFacts> = {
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
  if (amount.currency !== 'USD') return [];

  const options = CHANNEL_RAILS[channel].map((rail): PlanOption => {
    const fee = publishedFee(amount, rail)!;
    const notes: Fact[] = [];
    let returned = false;
    const isUsdRail = USD_RAILS.includes(rail);
    const source = RAILS[rail].source;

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

    const facts = FACTS[rail];
    return {
      rail,
      label: RAILS[rail].label,
      fee,
      net: { cents: returned ? 0 : amount.cents - fee.cents, currency: 'USD' },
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
