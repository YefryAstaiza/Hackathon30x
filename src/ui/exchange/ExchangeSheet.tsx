import type { RefObject } from 'react';
import { EXCHANGE_COPY } from '../../domain/exchange';
import { Icon } from '../Icon';
import { ExchangeScreen } from './ExchangeScreen';
import { PaymentOrderScreen } from './PaymentOrderScreen';
import './exchange.css';

interface ExchangeSheetProps {
  kind: 'exchange' | 'payment_order';
  titleId: string;
  closeBtnRef: RefObject<HTMLButtonElement | null>;
  onBackToHub: () => void;
  onClose: () => void;
}

export function ExchangeSheet({ kind, titleId, closeBtnRef, onBackToHub, onClose }: ExchangeSheetProps) {
  const isExchange = kind === 'exchange';
  return (
    <>
      <header className="sheet-header">
        <div className="row" style={{ gap: 10, minWidth: 0 }}>
          <button type="button" className="sheet-icon-btn" onClick={onBackToHub} aria-label="Volver a Cambiar y orden">
            <Icon name="back" size={20} />
          </button>
          <span className="hub-header-icon">
            <Icon name={isExchange ? 'arrowLeftRight' : 'coins'} size={24} stroke={2} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h1 id={titleId} className="sheet-title">
              {isExchange ? 'Intercambiar monedas' : 'Monedas de pago'}
            </h1>
            <span className="hub-consolidated-tag">{EXCHANGE_COPY.simulationLabel}</span>
          </div>
        </div>
        <button
          ref={closeBtnRef}
          type="button"
          className="sheet-icon-btn"
          onClick={onClose}
          aria-label="Cerrar cambiar y orden"
        >
          <Icon name="close" size={20} />
        </button>
      </header>
      <div className="sheet-scroll">
        {isExchange ? <ExchangeScreen onDone={onBackToHub} /> : <PaymentOrderScreen />}
      </div>
    </>
  );
}
