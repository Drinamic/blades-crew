import { useState } from 'react';
import { Button } from '../ui';
import './AvatarCatalog.css';

export interface AvatarOption {
  id: string;
  emoji: string;
  label: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'dragon', emoji: '🐉', label: 'Dragon' },
  { id: 'phoenix', emoji: '🔥', label: 'Phoenix' },
  { id: 'vortex', emoji: '🌀', label: 'Vortex' },
  { id: 'lightning', emoji: '⚡', label: 'Lightning' },
  { id: 'wolf', emoji: '🐺', label: 'Wolf' },
  { id: 'lion', emoji: '🦁', label: 'Lion' },
  { id: 'falcon', emoji: '🦅', label: 'Falcon' },
  { id: 'crown', emoji: '👑', label: 'Crown' },
  { id: 'skull', emoji: '💀', label: 'Skull' },
  { id: 'star', emoji: '⭐', label: 'Star' },
  { id: 'shield', emoji: '🛡️', label: 'Shield' },
  { id: 'robot', emoji: '🤖', label: 'Robot' },
  { id: 'knight', emoji: '⚔️', label: 'Knight' },
  { id: 'gem', emoji: '💎', label: 'Gem' },
  { id: 'comet', emoji: '☄️', label: 'Comet' },
  { id: 'tiger', emoji: '🐯', label: 'Tiger' },
];

interface AvatarCatalogProps {
  currentAvatar: string | undefined;
  onConfirm: (avatarUrl: string) => Promise<void>;
  onClose: () => void;
}

export function AvatarCatalog({ currentAvatar, onConfirm, onClose }: AvatarCatalogProps) {
  const [selected, setSelected] = useState<string>(currentAvatar ?? '');
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    if (!selected || selected === currentAvatar) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await onConfirm(selected);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="avatar-catalog-overlay" onClick={onClose}>
      <div className="avatar-catalog" onClick={(e) => e.stopPropagation()}>
        <div className="avatar-catalog__header">
          <h3 className="avatar-catalog__title">Scegli avatar</h3>
          <button className="avatar-catalog__close" onClick={onClose} aria-label="Chiudi">
            ✕
          </button>
        </div>

        {/* Preview */}
        <div className="avatar-catalog__preview">
          <span className="avatar-catalog__preview-emoji">{selected || '?'}</span>
        </div>

        {/* Grid */}
        <div className="avatar-catalog__grid">
          {AVATAR_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              className={`avatar-catalog__item ${selected === opt.emoji ? 'avatar-catalog__item--active' : ''}`}
              onClick={() => setSelected(opt.emoji)}
              aria-label={opt.label}
              title={opt.label}
            >
              <span className="avatar-catalog__item-emoji">{opt.emoji}</span>
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="avatar-catalog__actions">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Annulla
          </Button>
          <Button variant="primary" onClick={handleConfirm} disabled={saving || !selected}>
            {saving ? 'Salvo…' : 'Conferma'}
          </Button>
        </div>
      </div>
    </div>
  );
}
