import { useState } from 'react';
import { Combo } from '../../types';
import './ComboCard.css';

interface ComboCardProps {
  combo: Combo;
  isSelectedForTournament?: boolean;
  onDelete?: (id: string) => Promise<void>;
}

const TYPE_COLOR: Record<string, string> = {
  attack:  'var(--clr-danger)',
  defense: 'var(--clr-accent)',
  stamina: 'var(--clr-success)',
  balance: 'var(--clr-warning)',
  extreme: '#a855f7',
};

export function ComboCard({ combo, isSelectedForTournament, onDelete }: ComboCardProps) {
  const [flipped, setFlipped]       = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting]     = useState(false);

  const winPct = combo.winRate != null ? Math.round(combo.winRate * 100) : null;
  const dominantType = combo.blade.bladeCatalog.type.toLowerCase();
  const accentColor  = TYPE_COLOR[dominantType] ?? 'var(--clr-primary)';

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirming(true);
  };

  const handleCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirming(false);
  };

  const handleConfirm = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleting(true);
    try {
      await onDelete!(combo.id);
    } catch {
      // hook rolls back; interceptor shows error toast
      setDeleting(false);
      setConfirming(false);
    }
  };

  return (
    <div
      className="combo-card-scene"
      onClick={() => !confirming && setFlipped((f) => !f)}
      role="button"
      tabIndex={0}
      aria-label={`Combo ${combo.name ?? 'senza nome'}. Clicca per ${flipped ? 'mostrare fronte' : 'vedere dettagli'}`}
      onKeyDown={(e) => e.key === 'Enter' && !confirming && setFlipped((f) => !f)}
    >
      <div
        className={`combo-card__inner ${isSelectedForTournament ? 'combo-card__inner--selected' : ''} ${flipped ? 'combo-card__inner--flipped' : ''}`}
        style={{ '--combo-accent': accentColor } as React.CSSProperties}
      >
        {/* ── FRONT ── */}
        <div className="combo-card__face combo-card__front">
          <div className="combo-card__banner" />
          <div className="combo-card__front-body">
            <div className="combo-card__header">
              <span className="combo-card__name">{combo.name ?? 'Combo senza nome'}</span>
              <div className="combo-card__badges">
                {isSelectedForTournament && (
                  <span className="combo-card__badge combo-card__badge--active">In torneo</span>
                )}
              </div>
            </div>
            <div className="combo-card__parts">
              <ComboPartRow icon="⚔️" label="Blade"  name={combo.blade.bladeCatalog.name}  type={combo.blade.bladeCatalog.type.toLowerCase()}  />
              <ComboPartRow icon="🛡️" label="Racket" name={combo.racket.racketCatalog.name} type={combo.racket.racketCatalog.type.toLowerCase()} />
              <ComboPartRow icon="🔩" label="Bit"    name={combo.tip.tipCatalog.name}       type={combo.tip.tipCatalog.type.toLowerCase()}       />
            </div>
            <span className="combo-card__flip-hint">Tocca per i dettagli →</span>
          </div>
        </div>

        {/* ── BACK ── */}
        <div className="combo-card__face combo-card__back">
          <div className="combo-card__banner" />
          <div className="combo-card__back-body">
            <span className="combo-card__name">{combo.name ?? 'Combo senza nome'}</span>
            {(winPct != null || combo.usageCount != null) ? (
              <div className="combo-card__stats">
                {winPct != null && (
                  <div className="combo-card__stat">
                    <span className="combo-card__stat-value">{winPct}%</span>
                    <span className="combo-card__stat-label">Win rate</span>
                    <div className="combo-card__stat-bar">
                      <div className="combo-card__stat-bar-fill" style={{ width: `${winPct}%` }} />
                    </div>
                  </div>
                )}
                {combo.usageCount != null && (
                  <div className="combo-card__stat">
                    <span className="combo-card__stat-value">{combo.usageCount}</span>
                    <span className="combo-card__stat-label">Match giocati</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="combo-card__no-stats">Ancora nessuna partita</p>
            )}
            <span className="combo-card__flip-hint">← Torna alla vista</span>
          </div>
        </div>
      </div>

      {/* Delete trigger — sits above the flip card at scene level */}
      {onDelete && !confirming && (
        <button
          className="combo-card__delete"
          onClick={handleDeleteClick}
          aria-label={`Elimina combo ${combo.name ?? ''}`}
        >
          ✕
        </button>
      )}

      {/* Inline confirm overlay — blocks flip interaction */}
      {confirming && (
        <div className="combo-card__confirm" onClick={(e) => e.stopPropagation()}>
          <p className="combo-card__confirm-text">Eliminare questa combo?</p>
          <div className="combo-card__confirm-actions">
            <button
              className="combo-card__confirm-cancel"
              onClick={handleCancel}
              disabled={deleting}
            >
              Annulla
            </button>
            <button
              className="combo-card__confirm-remove"
              onClick={handleConfirm}
              disabled={deleting}
            >
              {deleting ? '…' : 'Elimina'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ComboPartRow({
  icon, label, name, type,
}: { icon: string; label: string; name: string; type: string }) {
  return (
    <div className="combo-part-row">
      <span className="combo-part-row__icon">{icon}</span>
      <span className="combo-part-row__label">{label}</span>
      <span className="combo-part-row__name">{name}</span>
      <span className={`combo-part-row__type combo-part-row__type--${type}`}>{type}</span>
    </div>
  );
}
