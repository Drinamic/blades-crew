import { useEffect, useState } from 'react';
import './AvatarUnlockModal.css';

interface AvatarUnlockModalProps {
  name: string;
  imageUrl: string;
  onClose: () => void;
}

export function AvatarUnlockModal({ name, imageUrl, onClose }: AvatarUnlockModalProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Defer so initial CSS state is painted before transition fires
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setVisible(true));
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const handleClose = () => {
    setVisible(false);
    setTimeout(onClose, 420);
  };

  return (
    <div
      className={`avatar-unlock-overlay${visible ? ' avatar-unlock-overlay--visible' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Nuovo avatar sbloccato"
    >
      <div className={`avatar-unlock-card${visible ? ' avatar-unlock-card--visible' : ''}`}>
        <p className="avatar-unlock-card__eyebrow">✨ Nuovo avatar sbloccato!</p>

        <div className="avatar-unlock-card__img-wrap">
          <div className="avatar-unlock-card__ring" />
          <img
            src={imageUrl}
            alt={name}
            className="avatar-unlock-card__img"
          />
        </div>

        <p className="avatar-unlock-card__name">{name}</p>
        <p className="avatar-unlock-card__hint">Tocca per chiudere</p>
      </div>
    </div>
  );
}
