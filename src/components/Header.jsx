import { LifeBuoy } from 'lucide-react';

export default function Header({ onOpenHelp }) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <img src="/mr-tigo.png" alt="" className="brand-logo" aria-hidden="true" />
          <span className="brand-name">Nivesh.ai</span>
          <span className="brand-mascot-name">with Mr. Tigo</span>
        </div>
        <div className="header-actions">
          <span className="stage-badge">Stage 1–3</span>
          {onOpenHelp && (
            <button type="button" className="btn btn-ghost small header-help" onClick={onOpenHelp}>
              <LifeBuoy size={16} /> Help
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
