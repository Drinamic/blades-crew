import { useState } from 'react';
import { AvatarItem } from '../../types';
import { Button } from '../ui';
import './AvatarCatalog.css';

interface AvatarCatalogProps {
  /** Avatar sbloccati dell'utente (da useProfile) */
  avatars: AvatarItem[];
  /** Nome file dell'avatar correntemente selezionato */
  currentAvatarName: string | undefined;
  onConfirm: (avatarName: string) => Promise<void>;
  onClose: () => void;
}

export function AvatarCatalog({
  avatars,
  currentAvatarName,
  onConfirm,
  onClose,
}: AvatarCatalogProps) {
  const [selected, setSelected] = useState<AvatarItem | null>(
    avatars.find((a) => a.avatarName === currentAvatarName) ?? avatars[0] ?? null,
  );
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    if (!selected || selected.avatarName === currentAvatarName) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await onConfirm(selected.avatarName);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="avatar-catalog-overlay" onClick={onClose}>
      <div className="avatar-catalog" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="avatar-catalog__header">
          <h3 className="avatar-catalog__title">Scegli avatar</h3>
          <button className="avatar-catalog__close" onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </div>

        {avatars.length === 0 ? (
          /* Empty state */
          <div className="avatar-catalog__empty">
            <span className="avatar-catalog__empty-icon">🔒</span>
            <p className="avatar-catalog__empty-text">Nessun avatar sbloccato</p>
            <p className="avatar-catalog__empty-sub">
              Completa missioni ed eventi per sbloccare nuovi avatar.
            </p>
          </div>
        ) : (
          <>
            {/* Preview */}
            <div className="avatar-catalog__preview">
              {selected ? (
                <img
                  src={selected.url}
                  alt={selected.avatarName}
                  className="avatar-catalog__preview-img"
                />
              ) : (
                <div className="avatar-catalog__preview-placeholder">?</div>
              )}
            </div>

            {/* Grid */}
            <div className="avatar-catalog__grid">
              {avatars.map((avatar) => (
                <button
                  key={avatar.id}
                  className={`avatar-catalog__item ${
                    selected?.avatarName === avatar.avatarName
                      ? 'avatar-catalog__item--active'
                      : ''
                  }`}
                  onClick={() => setSelected(avatar)}
                  aria-label={avatar.avatarName}
                  title={avatar.avatarName}
                >
                  <img
                    src={avatar.url}
                    alt={avatar.avatarName}
                    className="avatar-catalog__item-img"
                  />
                </button>
              ))}
            </div>

            {/* Actions */}
            <div className="avatar-catalog__actions">
              <Button variant="ghost" onClick={onClose} disabled={saving}>
                Annulla
              </Button>
              <Button
                variant="primary"
                onClick={handleConfirm}
                disabled={saving || !selected}
              >
                {saving ? 'Salvo…' : 'Conferma'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
