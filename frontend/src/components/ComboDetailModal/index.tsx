import { useEffect, useRef, useState } from 'react';
import { Combo } from '../../types';
import { getAssetUrl } from '../../lib/storage';
import { Portal } from '../../lib/portal';
import '../AddBladeModal/AddBladeModal.css';
import './ComboDetailModal.css';

interface ComboDetailModalProps {
  combo: Combo;
  isSelectedForTournament?: boolean;
  onClose: () => void;
  onDelete?: (id: string) => Promise<void>;
}

const TYPE_ACCENT: Record<string, string> = {
  attack:  'var(--clr-danger)',
  defense: 'var(--clr-accent)',
  stamina: 'var(--clr-success)',
  balance: 'var(--clr-warning)',
  extreme: '#b660ff',
};

const TYPE_ACCENT_DIM: Record<string, string> = {
  attack:  'rgba(255,77,109,0.12)',
  defense: 'rgba(58,240,255,0.10)',
  stamina: 'rgba(58,255,158,0.10)',
  balance: 'rgba(255,179,71,0.12)',
  extreme: 'rgba(182,96,255,0.12)',
};

export function ComboDetailModal({ combo, isSelectedForTournament, onClose, onDelete }: ComboDetailModalProps) {
  const [winbarActive, setWinbarActive] = useState(false);
  const [imgError, setImgError]         = useState(false);
  const [confirming, setConfirming]     = useState(false);
  const [deleting, setDeleting]         = useState(false);
  const panelRef  = useRef<HTMLDivElement>(null);
  const closeRef  = useRef<HTMLButtonElement>(null);

  const bladeCatalog  = combo.blade.bladeCatalog;
  const racketCatalog = combo.racket.racketCatalog;
  const bitCatalog    = combo.bit.bitCatalog;
  const dominantType  = bladeCatalog?.type.toLowerCase() ?? 'balance';
  const accentColor   = TYPE_ACCENT[dominantType]     ?? TYPE_ACCENT.balance;
  const accentDimColor = TYPE_ACCENT_DIM[dominantType] ?? TYPE_ACCENT_DIM.balance;
  const winPct        = combo.winRate != null ? Math.round(combo.winRate * 100) : null;
  const wins          = combo.winRate != null && combo.usageCount != null
    ? Math.round(combo.winRate * combo.usageCount) : null;
  const usageCount    = combo.usageCount ?? 0;
  const displayName   = combo.name ?? bladeCatalog?.name ?? 'Combo';

  // Trigger winbar fill animation after mount
  useEffect(() => {
    const t = setTimeout(() => setWinbarActive(true), 60);
    return () => clearTimeout(t);
  }, []);

  // Lock body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  // Auto-focus close button
  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  // ESC to close + focus trap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last  = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <Portal>
      <div
        className="modal-backdrop modal-backdrop--combo"
        onClick={onClose}
        role="presentation"
      >
        <div
          ref={panelRef}
          className="modal combo-detail-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`Dettaglio combo ${displayName}`}
          style={{
            '--combo-accent':     accentColor,
            '--combo-accent-dim': accentDimColor,
          } as React.CSSProperties}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Accent bar */}
          <div className="combo-detail-modal__accent-bar" />

          {/* ── Header ── */}
          <div className="modal__header combo-detail-modal__header">
            <div className="combo-detail-modal__identity">
              <div className="combo-detail-modal__icon">
                {!imgError ? (
                  <img
                    src={getAssetUrl('blades', bladeCatalog?.slug ?? '')}
                    alt={bladeCatalog?.name ?? ''}
                    onError={() => setImgError(true)}
                    className="combo-detail-modal__icon-img"
                  />
                ) : (
                  <span className="combo-detail-modal__icon-fallback">⚔️</span>
                )}
              </div>
              <div className="combo-detail-modal__title-block">
                <h2 className="modal__title">{displayName}</h2>
                <div className="combo-detail-modal__badge-row">
                  <span className={`combo-detail-modal__type-pill combo-detail-modal__type-pill--${dominantType}`}>
                    {dominantType}
                  </span>
                  {isSelectedForTournament && (
                    <span className="combo-detail-modal__tournament-label">In torneo</span>
                  )}
                </div>
              </div>
            </div>
            <button
              ref={closeRef}
              className="modal__close"
              onClick={onClose}
              aria-label="Chiudi dettaglio combo"
            >
              ✕
            </button>
          </div>

          {/* ── Body ── */}
          <div className="modal__body combo-detail-modal__body">

            {/* Componenti */}
            <section className="combo-detail-modal__section">
              <p className="combo-detail-modal__section-label">Componenti</p>
              <PartRow icon="⚔️" label="Blade"  name={bladeCatalog?.name  ?? '—'} />
              <PartRow icon="🛡️" label="Racket" name={racketCatalog?.name ?? '—'} />
              <PartRow icon="🔩" label="Bit"    name={bitCatalog?.name    ?? '—'} />
            </section>

            {/* Statistiche */}
            <section className="combo-detail-modal__section">
              <p className="combo-detail-modal__section-label">Statistiche</p>

              <div className="combo-detail-modal__winbar-wrap">
                <div className="combo-detail-modal__winbar-header">
                  <span className="combo-detail-modal__winbar-pct">
                    {winPct != null ? `${winPct}%` : '—'}
                  </span>
                  <span className="combo-detail-modal__winbar-sub">Win rate</span>
                </div>
                <div className="combo-detail-modal__winbar-track">
                  <div
                    className="combo-detail-modal__winbar-fill"
                    style={{ width: winbarActive && winPct != null ? `${winPct}%` : '0%' }}
                  />
                </div>
              </div>

              <div className="combo-detail-modal__stat-grid">
                <MiniStat value={String(usageCount)} label="Partite" />
                <MiniStat value={wins != null ? String(wins) : '—'} label="Vittorie" />
              </div>
            </section>

            {/* Elimina */}
            {onDelete && (
              <button
                className="combo-detail-modal__delete-btn"
                onClick={() => setConfirming(true)}
              >
                Elimina combo
              </button>
            )}

          </div>

          {/* ── Confirm overlay ── */}
          {confirming && (
            <div
              className="combo-detail-modal__confirm"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="combo-detail-modal__confirm-text">Eliminare questa combo?</p>
              <div className="combo-detail-modal__confirm-actions">
                <button
                  className="combo-detail-modal__btn combo-detail-modal__btn--cancel"
                  onClick={() => setConfirming(false)}
                  disabled={deleting}
                >
                  Annulla
                </button>
                <button
                  className="combo-detail-modal__btn combo-detail-modal__btn--delete"
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      await onDelete!(combo.id);
                      onClose();
                    } catch {
                      setDeleting(false);
                      setConfirming(false);
                    }
                  }}
                  disabled={deleting}
                >
                  {deleting ? '…' : 'Elimina'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Portal>
  );
}

function PartRow({ icon, label, name }: { icon: string; label: string; name: string }) {
  return (
    <div className="combo-detail-modal__part-row">
      <span className="combo-detail-modal__part-icon">{icon}</span>
      <span className="combo-detail-modal__part-label">{label}</span>
      <span className="combo-detail-modal__part-name">{name}</span>
    </div>
  );
}

function MiniStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="combo-detail-modal__mini-stat">
      <span className="combo-detail-modal__mini-stat-val">{value}</span>
      <span className="combo-detail-modal__mini-stat-lbl">{label}</span>
    </div>
  );
}
