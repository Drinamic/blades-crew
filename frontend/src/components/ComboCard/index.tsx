import { useState, useRef, useEffect } from 'react';
import { Combo } from '../../types';
import { getAssetUrl } from '../../lib/storage';
import './ComboCard.css';

interface ComboCardProps {
  combo: Combo;
  isSelectedForTournament?: boolean;
  onDelete?: (id: string) => Promise<void>;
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

export function ComboCard({ combo, isSelectedForTournament, onDelete }: ComboCardProps) {
  const [expanded, setExpanded]     = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting]     = useState(false);
  const [imgError, setImgError]     = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const bladeCatalog  = combo.blade.bladeCatalog;
  const racketCatalog = combo.racket.racketCatalog;
  const bitCatalog    = combo.bit.bitCatalog;

  const dominantType  = bladeCatalog?.type.toLowerCase() ?? 'balance';
  const accentColor   = TYPE_ACCENT[dominantType] ?? TYPE_ACCENT.balance;
  const typeClass     = TYPE_CLASS[dominantType]  ?? TYPE_CLASS.balance;

  const winPct      = combo.winRate != null ? Math.round(combo.winRate * 100) : null;
  const wins        = combo.winRate != null && combo.usageCount != null
    ? Math.round(combo.winRate * combo.usageCount) : null;
  const usageCount  = combo.usageCount ?? 0;
  const displayName = combo.name ?? bladeCatalog?.name ?? 'Combo';

  /* ── expand: animate height ── */
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    if (expanded) {
      el.style.maxHeight = `${el.scrollHeight}px`;
    } else {
      el.style.maxHeight = '0px';
    }
  }, [expanded]);

  /* ── delete handlers ── */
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
        expanded && 'combo-card--expanded',
        isSelectedForTournament && 'combo-card--tournament',
      ].filter(Boolean).join(' ')}
      style={{ '--combo-accent': accentColor } as React.CSSProperties}
    >

      {/* ── HEADER (always visible, click to expand) ── */}
      <div
        className="combo-card__header"
        onClick={() => setExpanded(v => !v)}
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-label={`Combo ${displayName}`}
        onKeyDown={(e) => e.key === 'Enter' && setExpanded(v => !v)}
      >
        {/* Blade image / fallback */}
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

        {/* Name + type pill */}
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

        {/* Quick stats (always visible) */}
        <div className="combo-card__quick-stats">
          <QuickStat value={winPct != null ? `${winPct}%` : '—'} label="Win" />
          <QuickStat value={String(usageCount)} label="Partite" />
        </div>

        {/* Chevron */}
        <div className="combo-card__chevron" aria-hidden>
          <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <polyline points="2,4 7,10 12,4" />
          </svg>
        </div>
      </div>

      {/* ── EXPANDABLE BODY ── */}
      <div ref={bodyRef} className="combo-card__body" aria-hidden={!expanded}>
        <div className="combo-card__body-inner">

          {/* Left: parts list */}
          <div className="combo-card__parts">
            <p className="combo-card__section-label">Componenti</p>
            <PartRow icon="⚔️" label="Blade"  name={bladeCatalog?.name  ?? '—'} />
            <PartRow icon="🛡️" label="Racket" name={racketCatalog?.name ?? '—'} />
            <PartRow icon="🔩" label="Bit"    name={bitCatalog?.name    ?? '—'} />
          </div>

          <div className="combo-card__divider-v" />

          {/* Right: stats */}
          <div className="combo-card__stats">
            <p className="combo-card__section-label">Statistiche</p>

            <div className="combo-card__winbar-wrap">
              <div className="combo-card__winbar-header">
                <span className="combo-card__winbar-pct">
                  {winPct != null ? `${winPct}%` : '—'}
                </span>
                <span className="combo-card__winbar-sub">Win rate</span>
              </div>
              <div className="combo-card__winbar-track">
                <div
                  className="combo-card__winbar-fill"
                  style={{ width: expanded && winPct != null ? `${winPct}%` : '0%' }}
                />
              </div>
            </div>

            <div className="combo-card__stat-grid">
              <MiniStat value={String(usageCount)} label="Partite" />
              <MiniStat value={wins != null ? String(wins) : '—'} label="Vittorie" />
            </div>
          </div>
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

/* ── Sub-components ── */

function QuickStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="combo-card__q-stat">
      <span className="combo-card__q-stat-val">{value}</span>
      <span className="combo-card__q-stat-lbl">{label}</span>
    </div>
  );
}

function PartRow({ icon, label, name }: { icon: string; label: string; name: string }) {
  return (
    <div className="combo-card__part-row">
      <span className="combo-card__part-icon">{icon}</span>
      <span className="combo-card__part-label">{label}</span>
      <span className="combo-card__part-name">{name}</span>
    </div>
  );
}

function MiniStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="combo-card__mini-stat">
      <span className="combo-card__mini-stat-val">{value}</span>
      <span className="combo-card__mini-stat-lbl">{label}</span>
    </div>
  );
}