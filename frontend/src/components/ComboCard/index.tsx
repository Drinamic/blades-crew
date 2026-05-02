import { useState } from 'react';
import { Combo } from '../../types';
import { getAssetUrl } from '../../lib/storage';
import './ComboCard.css';

interface ComboCardProps {
  combo: Combo;
  isSelectedForTournament?: boolean;
  onDelete?: (id: string) => Promise<void>;
  onOpen?: (combo: Combo) => void;
}

const TYPE_ACCENT: Record<string, string> = {
  attack:  'var(--clr-danger)',
  defense: 'var(--clr-accent)',
  stamina: 'var(--clr-success)',
  balance: 'var(--clr-warning)',
  extreme: '#b660ff',
};

const TYPE_CLASS: Record<string, string> = {
  attack:  't-attack',
  defense: 't-defense',
  stamina: 't-stamina',
  balance: 't-balance',
  extreme: 't-extreme',
};

export function ComboCard({ combo, isSelectedForTournament, onDelete, onOpen }: ComboCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting]     = useState(false);
  const [imgError, setImgError]     = useState(false);

  const bladeCatalog = combo.blade.bladeCatalog;
  const dominantType = bladeCatalog?.type.toLowerCase() ?? 'balance';
  const accentColor  = TYPE_ACCENT[dominantType] ?? TYPE_ACCENT.balance;
  const typeClass    = TYPE_CLASS[dominantType]  ?? TYPE_CLASS.balance;

  const winPct      = combo.winRate != null ? Math.round(combo.winRate * 100) : null;
  const usageCount  = combo.usageCount ?? 0;
  const displayName = combo.name ?? bladeCatalog?.name ?? 'Combo';

  const handleDeleteClick = (e: React.MouseEvent) => { e.stopPropagation(); setConfirming(true); };
  const handleCancel      = (e: React.MouseEvent) => { e.stopPropagation(); setConfirming(false); };
  const handleConfirm     = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleting(true);
    try {
      await onDelete!(combo.id);
    } catch {
      setDeleting(false);
      setConfirming(false);
    }
  };

  return (
    <div
      className={[
        'combo-card',
        typeClass,
        isSelectedForTournament && 'combo-card--tournament',
      ].filter(Boolean).join(' ')}
      style={{ '--combo-accent': accentColor } as React.CSSProperties}
    >
      {/* ── Header — click apre il modale dettaglio ── */}
      <div
        className="combo-card__header"
        onClick={() => onOpen?.(combo)}
        role="button"
        tabIndex={0}
        aria-label={`Apri dettaglio combo ${displayName}`}
        onKeyDown={(e) => e.key === 'Enter' && onOpen?.(combo)}
      >
        <div className="combo-card__icon">
          {!imgError ? (
            <img
              src={getAssetUrl('blades', bladeCatalog?.slug ?? '')}
              alt={bladeCatalog?.name ?? ''}
              onError={() => setImgError(true)}
              className="combo-card__icon-img"
            />
          ) : (
            <span className="combo-card__icon-fallback">⚔️</span>
          )}
        </div>

        <div className="combo-card__name-block">
          <span className="combo-card__name">{displayName}</span>
          <div className="combo-card__meta-row">
            <span className={`combo-card__type-pill combo-card__type-pill--${dominantType}`}>
              {dominantType}
            </span>
            {isSelectedForTournament && (
              <span className="combo-card__tournament-label">In torneo</span>
            )}
          </div>
        </div>

        <div className="combo-card__quick-stats">
          <QuickStat value={winPct != null ? `${winPct}%` : '—'} label="Win" />
          <QuickStat value={String(usageCount)} label="Partite" />
        </div>
      </div>

      {/* ── Delete button ── */}
      {onDelete && !confirming && (
        <button
          className="combo-card__delete"
          onClick={handleDeleteClick}
          aria-label={`Elimina combo ${displayName}`}
        >✕</button>
      )}

      {/* ── Confirm overlay ── */}
      {confirming && (
        <div className="combo-card__confirm" onClick={(e) => e.stopPropagation()}>
          <p className="combo-card__confirm-text">Eliminare questa combo?</p>
          <div className="combo-card__confirm-actions">
            <button className="combo-card__btn-cancel" onClick={handleCancel} disabled={deleting}>
              Annulla
            </button>
            <button className="combo-card__btn-delete" onClick={handleConfirm} disabled={deleting}>
              {deleting ? '…' : 'Elimina'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function QuickStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="combo-card__q-stat">
      <span className="combo-card__q-stat-val">{value}</span>
      <span className="combo-card__q-stat-lbl">{label}</span>
    </div>
  );
}
