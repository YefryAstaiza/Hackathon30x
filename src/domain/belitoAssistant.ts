import { normalizeText } from './normalize';

export type BelitoTopicId =
  | 'greeting'
  | 'thanks'
  | 'send_abroad'
  | 'usd_deposit_missing'
  | 'pix_pending'
  | 'fees_and_rails'
  | 'documents_and_block'
  | 'scam_and_calls'
  | 'charge_clients'
  | 'topup_and_yield'
  | 'what_is_belo_usdt'
  | 'escalate_support';

export interface BelitoReply {
  topic: BelitoTopicId;
  text: string;
  escalated: boolean;
  ticketCode?: string;
}

interface KnowledgeRule {
  topic: Exclude<BelitoTopicId, 'escalate_support'>;
  /** Every group in `allOf` must match at least one term (normalized, accent-free). */
  keywords: string[];
  answer: string;
}

const KNOWLEDGE_RULES: KnowledgeRule[] = [
  {
    topic: 'scam_and_calls',
    keywords: [
      'llamada', 'llamaron', 'llamo', 'telefono', 'whatsapp', 'telegram',
      'estafa', 'fraude', 'suplantacion', 'pausar', 'escudo', 'sospechoso',
    ],
    answer:
      '¡Alerta de seguridad! En belo jamás te llamamos por teléfono ni te escribimos por WhatsApp o Telegram. Si alguien te pide mover, devolver o hacer un giro de prueba, corta de inmediato y activa la "Pausa preventiva en 1 clic" desde el atajo Escudo en vivo en Inicio.',
  },
  {
    topic: 'pix_pending',
    keywords: ['pix', 'qr interoperable', 'brasil', 'reales', 'aparece en proceso', 'pago en proceso'],
    answer:
      'Los pagos y cobros con Pix suelen acreditarse en segundos, pero el banco emisor puede demorar unos minutos en confirmar. Revisa el estado actualizado en "Cobrar a clientes → Comprobantes y conciliación" o en "Pagar en LATAM". Si pasados 15 minutos sigue en proceso, compártenos por aquí el código de referencia o comprobante.',
  },
  {
    topic: 'usd_deposit_missing',
    keywords: [
      'no recibi', 'deposito en dolares', 'tercero', 'ach', 'wire',
      'demora', 'no me llego', 'transferencia en dolares', 'bridge',
    ],
    answer:
      'Los depósitos en dólares por ACH tardan entre 1 y 3 días hábiles (comisión fija publicada: 3 USD si supera 10 USD; Wire: 20 USD). Recuerda que pagos de terceros tienen tope de USD 4.000 mensuales y en SEPA solo se acreditan cuentas a tu propio nombre. Te recomendamos abrir "Expediente de cobro" en Inicio para cruzar tu contrato, cuenta de cobro y comprobante y dejarnos lista la nota de respaldo.',
  },
  {
    topic: 'documents_and_block',
    keywords: [
      'expediente', 'soporte', 'soportes', 'documento', 'documentos', 'contrato',
      'cuenta de cobro', 'factura', 'invoice', 'bloqueada', 'bloqueo', 'pausada',
      'congelada', 'origen de fondos', 'respaldar',
    ],
    answer:
      'Para respaldar un cobro o revisar una cuenta en validación necesitas 3 documentos: 1) Contrato o acuerdo, 2) Cuenta de cobro o factura, y 3) Comprobante de pago. Entra a "Expediente de cobro" desde Inicio para subirlos (en PDF o PNG): el módulo lee las variables, te muestra si algún monto difiere por comisión y genera la nota lista para pegarme acá.',
  },
  {
    topic: 'send_abroad',
    keywords: [
      'enviar pesos', 'moneda local en el exterior', 'giro global', 'enviar dinero',
      'cruza fronteras', 'bolivares', 'sepa', 'europa', 'enviar al exterior', 'transferir al exterior',
    ],
    answer:
      'Para enviar moneda local a otros países entra al atajo "Giro global" en Inicio. Desde ahí eliges en un solo flujo si envías Euros (SEPA), Bolívares o Pesos/Reales a más de 50 países viendo el tipo de cambio antes de confirmar.',
  },
  {
    topic: 'fees_and_rails',
    keywords: [
      'comision', 'comisiones', 'tarifa', 'tarifas', 'cuanto cobra', 'costo',
      'payoneer', 'airtm', 'planea tu cobro', 'cuanto me llega',
    ],
    answer:
      'Estas son las tarifas principales publicadas por belo para recibir fondos: Payoneer 4 %, Airtm 0 % (1 a 1), cuenta USD vía ACH/FedNow 3 USD fijos (en cobros mayores a 10 USD), Wire 20 USD y SEPA en euros 0,5 % (mín. 1 EUR, solo desde cuentas a tu nombre). En Inicio puedes tocar "Planea tu cobro" para simular exactamente cuánto te llega.',
  },
  {
    topic: 'charge_clients',
    keywords: [
      'cobrar a clientes', 'link de cobro', 'link de pago', 'cobrar con link',
      'qr presencial', 'mostrador', 'vitawallet', 'link vence',
    ],
    answer:
      'Desde "Atajos → Cobrar a clientes" puedes crear un Link de cobro universal (no caduca antes de abrirse y tu cliente elige su país y banco local dejando su identidad verificada) o generar un QR presencial de comercio para cobrar al instante.',
  },
  {
    topic: 'topup_and_yield',
    keywords: [
      'recargar', 'recarga', 'pse', 'bre-b', 'clabe', 'webpay',
      'rendimiento', 'rendimientos', 'alcancia', 'alcancias', 'compra automatica',
    ],
    answer:
      'Puedes ingresar saldo desde el botón "Recargar" eligiendo moneda local de 7 países LATAM (PSE, Bre-B, Pix, CLABE, Webpay, QR Simple, transferencias), USDT multired o BTC. Y en "Alcancía" puedes organizar metas y activar rendimientos sobre tus fondos.',
  },
  {
    topic: 'what_is_belo_usdt',
    keywords: [
      'que es belo', 'que es usdt', 'moneda de visualizacion', 'monedas de referencia',
      'cambiar moneda', 'colt', 'brlt',
    ],
    answer:
      'belo es tu billetera sin fronteras para cobrar del exterior, ahorrar en dólares digitales (USD₮) y pagar en Latinoamérica. En la tarjeta "Fondos disponibles" puedes cambiar la moneda de visualización (USD₮, COLt, BRLt, EUR y más) solo para leer tu saldo en tu moneda local sin convertir ni gastar tus fondos.',
  },
];

const GREETING_WORDS = new Set(['hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'hey', 'holi', 'que tal']);
const THANKS_WORDS = ['gracias', 'muchas gracias', 'genial gracias', 'perfecto gracias', 'mil gracias'];

export const BELITO_QUICK_QUESTIONS: string[] = [
  '¿Cómo hago para enviar pesos al exterior?',
  'No recibí mi depósito en dólares de un tercero',
  'Hice un cobro con Pix y aparece en proceso',
  '¿Cuáles son las comisiones de Payoneer y ACH?',
  '¿Qué documentos subo en Expediente de cobro?',
];

/**
 * Generates belito's response for a user message, or escalates cleanly to human support
 * when the question is outside belito's known topics.
 */
export function getBelitoReply(userMessage: string, sequenceNumber = 1): BelitoReply {
  const norm = normalizeText(userMessage)
    .replace(/[¿?¡!.,;:()"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!norm) {
    return {
      topic: 'greeting',
      escalated: false,
      text: '¡Hola! Escríbeme tu consulta en una frase y con gusto te ayudo.',
    };
  }

  if (GREETING_WORDS.has(norm)) {
    return {
      topic: 'greeting',
      escalated: false,
      text: '¡Hola! 💜 Cuéntame en qué te puedo ayudar hoy: cobros del exterior, comisiones, pagos con Pix, seguridad o respaldo de documentos.',
    };
  }

  if (THANKS_WORDS.some((w) => norm === w || norm.startsWith(`${w} `))) {
    return {
      topic: 'thanks',
      escalated: false,
      text: '¡Con mucho gusto! 💜 Si necesitas revisar otra operación o consultar algo más, acá sigo disponible.',
    };
  }

  // Score each rule by how many distinct keywords match so mixed queries pick the most specific answer
  let bestRule: KnowledgeRule | null = null;
  let bestScore = 0;

  for (const rule of KNOWLEDGE_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (norm.includes(kw)) {
        score += kw.includes(' ') ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  if (bestRule && bestScore > 0) {
    return {
      topic: bestRule.topic,
      escalated: false,
      text: bestRule.answer,
    };
  }

  const ticketCode = `BEL-${String(1040 + sequenceNumber).padStart(4, '0')}`;
  return {
    topic: 'escalate_support',
    escalated: true,
    ticketCode,
    text: `No tengo la respuesta exacta para esa consulta en este momento, pero ya dejé registrado tu caso (${ticketCode}) y nos estaremos contactando con nuestro equipo de soporte humano para responderte a la brevedad por este chat oficial y a tu correo registrado. Recuerda que nunca te llamaremos ni te escribiremos por WhatsApp.`,
  };
}
