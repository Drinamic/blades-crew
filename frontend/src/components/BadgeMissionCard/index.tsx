import { AppBadge, Mission } from '../../types';
import './BadgeMissionCard.css';

// ─── BadgeCard ─────────────────────────────────────────────────

interface BadgeCardProps {
  badge: AppBadge;
}

export function BadgeCard({ badge }: BadgeCardProps) {
  const unlocked = badge.unlockedAt != null;

  return (
    <div className={`badge-card ${unlocked ? 'badge-card--unlocked' : 'badge-card--locked'}`}>
      <div className="badge-card__icon-wrap">
        <span className="badge-card__icon">{badge.icon}</span>
        {!unlocked && <span className="badge-card__lock">🔒</span>}
      </div>
      <div className="badge-card__body">
        <p className="badge-card__name">{badge.name}</p>
        <p className="badge-card__desc">{badge.description}</p>
        {unlocked ? (
          <span className="badge-card__status badge-card__status--unlocked">Sbloccato</span>
        ) : (
          <span className="badge-card__status badge-card__status--locked">Non sbloccato</span>
        )}
      </div>
    </div>
  );
}

// ─── MissionCard ───────────────────────────────────────────────

interface MissionCardProps {
  mission: Mission;
}

export function MissionCard({ mission }: MissionCardProps) {
  const isCompleted = mission.status === 'completed';
  const isExpired = mission.status === 'expired';

  const progress =
    mission.currentValue != null && mission.targetValue > 0
      ? Math.min(1, mission.currentValue / mission.targetValue)
      : null;

  const progressPct = progress != null ? Math.round(progress * 100) : null;

  return (
    <div className={`mission-card ${isCompleted ? 'mission-card--completed' : ''} ${isExpired ? 'mission-card--expired' : ''}`}>
      <div className="mission-card__icon-wrap">
        <span className="mission-card__icon">{mission.icon ?? '🎯'}</span>
      </div>
      <div className="mission-card__body">
        <div className="mission-card__header">
          <p className="mission-card__title">{mission.title}</p>
          <MissionStatusBadge status={mission.status} />
        </div>
        <p className="mission-card__desc">{mission.description}</p>

        {/* Progress bar */}
        {progress != null && !isCompleted && !isExpired && (
          <div className="mission-card__progress-wrap">
            <div className="mission-card__progress-bar">
              <div
                className="mission-card__progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="mission-card__progress-label">
              {mission.currentValue} / {mission.targetValue}
            </span>
          </div>
        )}

        {/* Reward */}
        {mission.reward && (
          <span className="mission-card__reward">🏅 {mission.reward}</span>
        )}
      </div>
    </div>
  );
}

function MissionStatusBadge({ status }: { status?: string }) {
  if (!status) return null;
  return (
    <span className={`mission-status mission-status--${status}`}>
      {status === 'active' && 'Attiva'}
      {status === 'completed' && 'Completata'}
      {status === 'expired' && 'Scaduta'}
    </span>
  );
}
