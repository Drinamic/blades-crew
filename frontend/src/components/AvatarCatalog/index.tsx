import { useState } from 'react';
import { AvatarItem } from '../../types';
import { Button } from '../ui';
import './AvatarCatalog.css';

interface AvatarCatalogProps {
  avatars: AvatarItem[];
  onConfirm: (avatarId: string) => Promise<void>;
  onClose: () => void;
}

export function AvatarCatalog({
  avatars,
  onConfirm,
  onClose,
}: AvatarCatalogProps) {
  const currentEquipped = avatars.find((a) => a.equipped) ?? null;
  const firstUnlocked = avatars.find((a) => a.unlocked) ?? null;
  const [selected, setSelected] = useState<AvatarItem | null>(
    currentEquipped ?? firstUnlocked,
  );
  const [saving, setSaving] = useState(false);

  const unlockedCount = avatars.filter((a) => a.unlocked).length;

  const handleSelect = (avatar: AvatarItem) => {
    if (!avatar.unlocked) return;
    setSelected(avatar);
  };

  const handleConfirm = async () => {
    if (!selected || !selected.unlocked || selected.equipped) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await onConfirm(selected.avatarId);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const noUnlocked = unlockedCount === 0;

  return (
    <div className="avatar-catalog-overlay" onClick={onClose}>
      <div className="avatar-catalog" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="avatar-catalog__header">
          <div>
            <h3 className="avatar-catalog__title">Scegli avatar</h3>
            <p className="avatar-catalog__subtitle">
              {unlockedCount}/{avatars.length} sbloccati
            </p>
          </div>
          <button className="avatar-catalog__close" onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </div>

        {/* Preview */}
        <div className="avatar-catalog__preview">
          {selected && selected.unlocked ? (
            <img
              src={selected.url}
              alt={selected.name}
              className="avatar-catalog__preview-img"
            />
          ) : (
            <div className="avatar-catalog__preview-placeholder">
              <span>🔒</span>
            </div>
          )}
          {selected && (
            <p className="avatar-catalog__preview-name">
              {selected.unlocked ? selected.name : 'Bloccato'}
            </p>
          )}
        </div>

        {/* Grid */}
        <div className="avatar-catalog__grid">
          {avatars.map((avatar) => {
            const isActive = selected?.avatarId === avatar.avatarId;
            return (
              <button
                key={avatar.id}
                className={[
                  'avatar-catalog__item',
                  isActive && 'avatar-catalog__item--active',
                  !avatar.unlocked && 'avatar-catalog__item--locked',
                  avatar.equipped && 'avatar-catalog__item--current',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleSelect(avatar)}
                disabled={!avatar.unlocked}
                aria-label={
                  avatar.unlocked
                    ? avatar.name
                    : `${avatar.name} (bloccato)`
                }
                title={avatar.unlocked ? avatar.name : 'Avatar bloccato'}
              >
                <img
                  src={avatar.url}
                  alt={avatar.name}
                  className="avatar-catalog__item-img"
                />
                {!avatar.unlocked && (
                  <div className="avatar-catalog__item-lock" aria-hidden>
                    🔒
                  </div>
                )}
                {avatar.equipped && avatar.unlocked && (
                  <div className="avatar-catalog__item-current-badge" aria-hidden>
                    ✓
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="avatar-catalog__actions">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Annulla
          </Button>
          <Button
            variant="primary"
            onClick={handleConfirm}
            disabled={saving || !selected || !selected.unlocked || noUnlocked}
          >
            {saving ? 'Salvo…' : 'Conferma'}
          </Button>
        </div>

      </div>
    </div>
  );
}
