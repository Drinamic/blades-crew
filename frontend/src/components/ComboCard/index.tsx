import { useState } from 'react';
import { Combo } from '../../types';
import { getAssetUrl } from '../../lib/storage';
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
	card_retro: 'var(--clr-bg)',
};

export function ComboCard({ combo, isSelectedForTournament, onDelete }: ComboCardProps) {
  const [flipped, setFlipped]       = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting]     = useState(false);

  const winPct = combo.winRate != null ? Math.round(combo.winRate * 100) : null;

  const bladeCatalog  = combo.blade.bladeCatalog;
  const racketCatalog = combo.racket.racketCatalog;
  const tipCatalog    = combo.tip.tipCatalog;
  const catalogsReady = bladeCatalog != null && racketCatalog != null && tipCatalog != null;

  const dominantType = bladeCatalog?.type.toLowerCase() ?? 'balance';
  const accentColor  = TYPE_COLOR[dominantType] ?? 'var(--clr-bg)';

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
              <span className="combo-card__name">{combo.name}</span>
              <div className="combo-card__header-side">
                {isSelectedForTournament && (
                  <span className="combo-card__badge combo-card__badge--active">In torneo</span>
                )}
                {bladeCatalog && !flipped && (
									<img
										className="combo-card__blade-img"
										src={getAssetUrl('blades', bladeCatalog.slug)}
										alt={bladeCatalog.name}
										onError={(e) => { e.currentTarget.style.display = 'none'; }}
									/>
								)}
              </div>
            </div>
            <div className="combo-card__parts">
              {catalogsReady ? (
                <>
                  <ComboPartRow icon="⚔️" label="Blade"  name={bladeCatalog.name}  type={bladeCatalog.type.toLowerCase()}  />
                  <ComboPartRow icon="🛡️" label="Racket" name={racketCatalog.name} type={racketCatalog.type.toLowerCase()} />
                  <ComboPartRow icon="🔩" label="Bit"    name={tipCatalog.name}    type={tipCatalog.type.toLowerCase()}    />
                </>
              ) : (
                <p className="combo-card__no-catalog">Dati catalogo non disponibili</p>
              )}
            </div>
            <span className="combo-card__flip-hint">
              Tocca per vedere i dettagli
            </span>
          </div>
        </div>

        {/* ── BACK ── */}
        <div className="combo-card__face combo-card__back">
          <div className="combo-card__banner" />
          <div className="combo-card__back-body" style={{ transform: 'rotateY(180deg)' }}>
            <h4 className="combo-card__back-title">Dettagli combo</h4>
            <span className="combo-card__name">{combo.name}</span>
            {(winPct != null || combo.usageCount != null) ? (
              <div className="combo-card__stats">
                ...
              </div>
            ) : (
              <p className="combo-card__no-stats">Statistiche non ancora disponibili</p>
            )}
            <span className="combo-card__flip-hint">
              Tocca per tornare alla vista principale
            </span>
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
