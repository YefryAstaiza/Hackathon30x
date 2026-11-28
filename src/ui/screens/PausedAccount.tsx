import { Icon } from '../Icon';

/** Fixed, reviewed copy. No AI and no diagnostic questions (proposal, section 3). */
export function PausedAccount({ onBack, onStartCase }: { onBack: () => void; onStartCase: () => void }) {
  return (
    <div className="stack">
      <div className="topbar">
        <button className="icon-btn plain" onClick={onBack} aria-label="Volver"><Icon name="back" /></button>
      </div>
      <h1 className="title">Si tu cuenta se pausa</h1>
      <section className="card stack">
        <p style={{ margin: 0, lineHeight: 1.55 }}>
          No podemos determinar por qué se pausó tu cuenta. Revisa tu correo y escribe a soporte.
          Si belo pide documentación, puedes adjuntar tus soportes.
        </p>
      </section>
      <div className="notice notice-gray">
        <Icon name="folder" size={18} />
        <span>Si ya armaste el expediente de un cobro, tienes tus documentos ordenados para adjuntarlos.</span>
      </div>
      <button className="btn btn-ghost" onClick={onStartCase}>Ordenar mis documentos</button>
    </div>
  );
}
