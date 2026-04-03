import { AppBadge } from '../../types';
import './BadgeGrid.css';

interface BadgeGridProps {
  badges: AppBadge[];
}

export function BadgeGrid({ badges }: BadgeGridProps) {
  if (badges.length === 0) {
    return (
      <div className="badge-grid__empty">
        <span className="badge-grid__empty-icon">🏅</span>
        <p className="badge-grid__empty-text">Nessun badge ancora</p>
      </div>
    );
  }

  return (
    <div className="badge-grid">
      {badges.map((badge) => (
        <BadgeGridItem key={badge.id} badge={badge} />
      ))}
    </div>
  );
}

function BadgeGridItem({ badge }: { badge: AppBadge }) {
  const unlocked = badge.unlockedAt != null;

  return (
    <div
      className={`badge-grid__item ${unlocked ? 'badge-grid__item--unlocked' : 'badge-grid__item--locked'}`}
      title={badge.description}
    >
      <div className="badge-grid__icon-wrap">
        <span className="badge-grid__icon">{badge.icon}</span>
        {!unlocked && <span className="badge-grid__lock">🔒</span>}
      </div>
      <p className="badge-grid__name">{badge.name}</p>
      <span
        className={`badge-grid__status ${unlocked ? 'badge-grid__status--unlocked' : 'badge-grid__status--locked'}`}
      >
        {unlocked ? 'Sbloccato' : 'Bloccato'}
      </span>
    </div>
  );
}
