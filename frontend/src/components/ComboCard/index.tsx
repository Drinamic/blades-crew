import { useState } from 'react';
import { Combo } from '../../types';
import { getAssetUrl } from '../../lib/storage';
import './ComboCard.css';

interface ComboCardProps {
  combo: Combo;
  isSelectedForTournament?: boolean;
  onDelete?: (id: string) => Promise<void>;
}

// Colore accent per tipo blade (banner fronte, highlight retro)
const TYPE_ACCENT: Record<string, string> = {
  attack:  'var(--clr-danger)',
  defense: 'var(--clr-accent)',
  stamina: 'var(--clr-success)',
  balance: 'var(--clr-warning)',
  extreme: '#a855f7',
};

// Sfondo solido scuro per il retro, tinta per tipo
const TYPE_BG: Record<string, string> = {
  attack:  '#1c080f',
  defense: '#061219',
  stamina: '#071a0e',
  balance: '#19120a',
  extreme: '#0e0619',
};

export function ComboCard({ combo, isSelectedForTournament, onDelete }: ComboCardProps) {
  const [flipped, setFlipped]       = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting]     = useState(false);
  const [imgError, setImgError]     = useState(false);

  const bladeCatalog  = combo.blade.bladeCatalog;
  const racketCatalog = combo.racket.racketCatalog;
  const tipCatalog    = combo.tip.tipCatalog;

  const dominantType = bladeCatalog.type.toLowerCase();
  const accentColor  = TYPE_ACCENT[dominantType] ?? TYPE_ACCENT.balance;
  const bgColor      = TYPE_BG[dominantType]     ?? TYPE_BG.balance;

  const winPct      = combo.winRate    != null ? Math.round(combo.winRate * 100) : null;
  const usageCount  = combo.usageCount ?? 0;
  const displayName = combo.name ?? bladeCatalog.name;

  /* ── delete handlers ──────────────────────────────────────────────────── */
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
      className="combo-card-scene"
      onClick={() => !confirming && setFlipped((f) => !f)}
      role="button"
      tabIndex={0}
      aria-label={`Combo ${displayName}. Clicca per ${flipped ? 'tornare al fronte' : 'vedere dettagli'}`}
      onKeyDown={(e) => e.key === 'Enter' && !confirming && setFlipped((f) => !f)}
    >
      <div
        className={[
          'combo-card__inner',
          isSelectedForTournament && 'combo-card__inner--selected',
          flipped && 'combo-card__inner--flipped',
        ].filter(Boolean).join(' ')}
        style={{
          '--combo-accent': accentColor,
          '--combo-bg':     bgColor,
        } as React.CSSProperties}
      >

        {/* ══ FRONTE — immagine blade dominante ════════════════════════════ */}
        <div className="combo-card__face combo-card__front">
          <div className="combo-card__banner" />

          {/* Immagine blade centrale */}
          <div className="combo-card__front-img-wrap">
            {!imgError ? (
              <img
                className="combo-card__front-img"
                src={getAssetUrl('blades', bladeCatalog.slug)}
                alt={bladeCatalog.name}
                onError={() => setImgError(true)}
              />
            ) : (
              <span className="combo-card__front-img-fallback">⚔️</span>
            )}
          </div>

          {/* Footer: nome + badges */}
          <div className="combo-card__front-footer">
            <span className="combo-card__front-name">{displayName}</span>
            <div className="combo-card__front-badges">
              {isSelectedForTournament && (
                <span className="combo-card__badge combo-card__badge--active">In torneo</span>
              )}
              <span className={`combo-card__type-pill combo-card__type-pill--${dominantType}`}>
                {dominantType}
              </span>
            </div>
          </div>
        </div>

        {/* ══ RETRO — componenti + statistiche su sfondo solido ════════════ */}
        <div className="combo-card__face combo-card__back">
          <div className="combo-card__back-body">

            {/* Nome combo */}
            <p className="combo-card__back-name">{displayName}</p>

            <div className="combo-card__back-divider" />

            {/* Lista 3 componenti */}
            <div className="combo-card__back-parts">
              <BackPartRow icon="⚔️" label="Blade"  name={bladeCatalog.name}  />
              <BackPartRow icon="🛡️" label="Racket" name={racketCatalog.name} />
              <BackPartRow icon="🔩" label="Bit"    name={tipCatalog.name}    />
            </div>

            <div className="combo-card__back-divider" />

            {/* Statistiche */}
            <div className="combo-card__back-stats">
              <div className="combo-card__back-stat combo-card__back-stat--wide">
                <div className="combo-card__back-stat-row">
                  <span className="combo-card__back-stat-value">
                    {winPct != null ? `${winPct}%` : '—'}
                  </span>
                  <span className="combo-card__back-stat-label">Win rate</span>
                </div>
                <div className="combo-card__back-winbar">
                  <div
                    className="combo-card__back-winbar-fill"
                    style={{ width: winPct != null ? `${winPct}%` : '0%' }}
                  />
                </div>
              </div>

              <div className="combo-card__back-stat">
                <span className="combo-card__back-stat-value">{usageCount}</span>
                <span className="combo-card__back-stat-label">Partite</span>
              </div>
            </div>

            <span className="combo-card__flip-hint">Tocca per tornare</span>
          </div>
        </div>

      </div>

      {/* Delete — livello scene, sopra la card 3D */}
      {onDelete && !confirming && (
        <button
          className="combo-card__delete"
          onClick={handleDeleteClick}
          aria-label={`Elimina combo ${displayName}`}
        >✕</button>
      )}

      {/* Confirm overlay */}
      {confirming && (
        <div className="combo-card__confirm" onClick={(e) => e.stopPropagation()}>
          <p className="combo-card__confirm-text">Eliminare questa combo?</p>
          <div className="combo-card__confirm-actions">
            <button className="combo-card__confirm-cancel" onClick={handleCancel} disabled={deleting}>
              Annulla
            </button>
            <button className="combo-card__confirm-remove" onClick={handleConfirm} disabled={deleting}>
              {deleting ? '…' : 'Elimina'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function BackPartRow({ icon, label, name }: { icon: string; label: string; name: string }) {
  return (
    <div className="combo-back-row">
      <span className="combo-back-row__icon">{icon}</span>
      <span className="combo-back-row__label">{label}</span>
      <span className="combo-back-row__name">{name}</span>
    </div>
  );
}
