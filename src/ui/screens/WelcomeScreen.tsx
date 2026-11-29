interface WelcomeScreenProps {
  onLogin: () => void;
  onCreateAccount: () => void;
}

export function WelcomeScreen({ onLogin, onCreateAccount }: WelcomeScreenProps) {
  return (
    <div className="welcome-screen auth-screen">
      <div className="welcome-image" role="img" aria-label="Mujer mostrando una tarjeta belo" />
      <span className="welcome-mark" aria-hidden="true" />
      <section className="welcome-content">
        <h1>Una nueva forma de manejar tus finanzas.</h1>
        <div className="welcome-actions">
          <button className="welcome-create" onClick={onCreateAccount}>Crear cuenta</button>
          <button className="welcome-login" onClick={onLogin}>Iniciar sesión</button>
        </div>
      </section>
    </div>
  );
}
