import { useState } from 'react';
import { AvatarItem } from '../../types';
import { Button } from '../ui';
import './AvatarCatalog.css';

interface AvatarCatalogProps {
  avatars: AvatarItem[];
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
  const firstUnlocked = avatars.find((a) => a.unlocked) ?? null;
  const [selected, setSelected] = useState<AvatarItem | null>(
    avatars.find((a) => a.avatarName === currentAvatarName) ?? firstUnlocked,
  );
  const [saving, setSaving] = useState(false);

  const unlockedCount = avatars.filter((a) => a.unlocked).length;

  const handleSelect = (avatar: AvatarItem) => {
    if (!avatar.unlocked) return;
    setSelected(avatar);
  };

  const handleConfirm = async () => {
    if (!selected || !selected.unlocked || selected.avatarName === currentAvatarName) {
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
              alt={selected.avatarName}
              className="avatar-catalog__preview-img"
            />
          ) : (
            <div className="avatar-catalog__preview-placeholder">
              <span>🔒</span>
            </div>
          )}
          {selected && (
            <p className="avatar-catalog__preview-name">
              {selected.unlocked
                ? selected.avatarName.replace(/\.[^.]+$/, '').replace(/-/g, ' ')
                : 'Bloccato'}
            </p>
          )}
        </div>

        {/* Grid */}
        <div className="avatar-catalog__grid">
          {avatars.map((avatar) => {
            const isActive = selected?.avatarName === avatar.avatarName;
            const isCurrent = avatar.avatarName === currentAvatarName;
            return (
              <button
                key={avatar.id}
                className={[
                  'avatar-catalog__item',
                  isActive && 'avatar-catalog__item--active',
                  !avatar.unlocked && 'avatar-catalog__item--locked',
                  isCurrent && 'avatar-catalog__item--current',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => handleSelect(avatar)}
                disabled={!avatar.unlocked}
                aria-label={
                  avatar.unlocked
                    ? avatar.avatarName
                    : `${avatar.avatarName} (bloccato)`
                }
                title={
                  avatar.unlocked
                    ? avatar.avatarName.replace(/\.[^.]+$/, '').replace(/-/g, ' ')
                    : 'Avatar bloccato'
                }
              >
                <img
                  src={avatar.url}
                  alt={avatar.avatarName}
                  className="avatar-catalog__item-img"
                />
                {!avatar.unlocked && (
                  <div className="avatar-catalog__item-lock" aria-hidden>
                    🔒
                  </div>
                )}
                {isCurrent && avatar.unlocked && (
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
