import { useEffect, useState } from 'react';
import { Icon } from '../Icon';

interface LoginFlowProps {
  onLogin: () => void;
  onBack: () => void;
  onForgotCode: () => void;
}

const DEMO_PIN = '123456';
const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'];

export function LoginFlow({ onLogin, onBack, onForgotCode }: LoginFlowProps) {
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowPin(true), 3000);
    return () => window.clearTimeout(timer);
  }, []);

  function enterDigit(digit: string) {
    if (pin.length >= 6) return;
    const nextPin = `${pin}${digit}`;
    setError(false);
    if (nextPin.length === 6) {
      if (nextPin === DEMO_PIN) {
        onLogin();
      } else {
        setPin('');
        setError(true);
      }
      return;
    }
    setPin(nextPin);
  }

  function removeDigit() {
    setPin((current) => current.slice(0, -1));
    setError(false);
  }

  if (!showPin) {
    return (
      <div className="login-splash auth-screen" aria-label="belo">
        <div className="login-wordmark">belo</div>
      </div>
    );
  }

  return (
    <div className="pin-login auth-screen">
      <header className="pin-header">
        <button className="pin-back" aria-label="Volver a la bienvenida" onClick={onBack}>
          <Icon name="back" size={27} />
        </button>
      </header>

      <div className="pin-user">
        <div className="pin-avatar" aria-hidden="true">CR</div>
        <h1>¡Hola, $camila.disena!</h1>
      </div>

      <section className="pin-entry" aria-label="Clave de seguridad">
        <p>Digita tu clave de seguridad</p>
        <div className="pin-slots" aria-label={`${pin.length} de 6 dígitos ingresados`}>
          {Array.from({ length: 6 }, (_, index) => (
            <span className="pin-slot" key={index}>
              {index < pin.length && <span className="pin-dot" />}
            </span>
          ))}
        </div>
        <p className="pin-demo-hint">Clave de prueba: <strong>123456</strong></p>
        {error && <span className="pin-error" role="alert">Clave incorrecta. Inténtalo otra vez.</span>}
      </section>

      <button className="pin-forgot" onClick={onForgotCode}>Olvidé mi clave</button>

      <div className="pin-keypad" aria-label="Teclado numérico">
        {KEYPAD.map((key, index) => {
          if (key === '') return <span className="pin-key-empty" key={`empty-${index}`} />;
          if (key === 'delete') {
            return (
              <button className="pin-key pin-key-delete" key={key} onClick={removeDigit} aria-label="Borrar último dígito">
                ⌫
              </button>
            );
          }
          return (
            <button className="pin-key" key={key} onClick={() => enterDigit(key)}>
              {key}
            </button>
          );
        })}
      </div>
    </div>
  );
}
