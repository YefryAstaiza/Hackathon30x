import { describe, expect, it } from 'vitest';
import { getBelitoReply } from './belitoAssistant';

describe('getBelitoReply', () => {
  it('answers the 3 onboarding prompt examples accurately', () => {
    const r1 = getBelitoReply('¿Cómo hago para enviar pesos o la moneda local en el exterior?');
    expect(r1.topic).toBe('send_abroad');
    expect(r1.escalated).toBe(false);
    expect(r1.text).toContain('Giro global');

    const r2 = getBelitoReply('No recibí mi depósito en dólares realizado por un tercero.');
    expect(r2.topic).toBe('usd_deposit_missing');
    expect(r2.escalated).toBe(false);
    expect(r2.text).toContain('ACH');

    const r3 = getBelitoReply('Hice un cobro con Pix y aparece en proceso.');
    expect(r3.topic).toBe('pix_pending');
    expect(r3.escalated).toBe(false);
    expect(r3.text).toContain('Pix');
  });

  it('answers fee, expediente, and scam/call safety questions', () => {
    expect(getBelitoReply('¿Cuánto cobra Payoneer de comisión?').topic).toBe('fees_and_rails');
    expect(getBelitoReply('Me llamaron diciendo que son soporte de belo por WhatsApp').topic).toBe('scam_and_calls');
    expect(getBelitoReply('Qué documentos necesito para mi expediente de cobro').topic).toBe('documents_and_block');
  });

  it('escalates unknown questions politely to human support with a ticket code', () => {
    const unknown = getBelitoReply('¿Ofrecen créditos hipotecarios para comprar apartamento en Bogotá?', 3);
    expect(unknown.topic).toBe('escalate_support');
    expect(unknown.escalated).toBe(true);
    expect(unknown.ticketCode).toBe('BEL-1043');
    expect(unknown.text).toContain('nos estaremos contactando con nuestro equipo de soporte');
  });
});
