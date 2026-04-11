import { Mission, MissionType } from '../../types';
import './BadgeMissionCard.css';

// ─── MissionCard ───────────────────────────────────────────────

interface MissionCardProps {
  mission: Mission;
  /** Nasconde il badge del tipo (es. quando usato dentro MissionTabs che comunica già il tipo) */
  hideType?: boolean;
}

const TYPE_LABEL: Record<MissionType, string> = {
  DAILY:      'Giornaliera',
  WEEKLY:     'Settimanale',
  TOURNAMENT: 'Permanente',
};

export function MissionCard({ mission, hideType = false }: MissionCardProps) {
  const isCompleted = mission.status === 'completed';
  const isExpired   = mission.status === 'expired';
  const isActive    = !isCompleted && !isExpired;
  const hasStarted  = (mission.currentValue ?? 0) > 0;

  const progress =
    mission.currentValue != null && mission.targetValue > 0
      ? Math.min(1, mission.currentValue / mission.targetValue)
      : null;

  const progressPct = progress != null ? Math.round(progress * 100) : null;
  // Evidenzia missioni quasi completate: ≥75% ma non ancora done
  const isNearComplete = isActive && progress != null && progress >= 0.75;

  let stateClass = '';
  if (isCompleted)      stateClass = 'mission-card--completed';
  else if (isExpired)   stateClass = 'mission-card--expired';
  else if (isNearComplete) stateClass = 'mission-card--near';
  else if (!hasStarted) stateClass = 'mission-card--locked';

  return (
    <div className={`mission-card ${stateClass}`}>
      <div className="mission-card__icon-wrap">
        <span className="mission-card__icon">{mission.icon ?? '🎯'}</span>
        {!hasStarted && isActive && <span className="mission-card__lock-dot" aria-hidden="true" />}
      </div>
      <div className="mission-card__body">
        <div className="mission-card__header">
          <p className="mission-card__title">{mission.title}</p>
          <div className="mission-card__badges">
            {!hideType && mission.type && (
              <span className={`mission-type mission-type--${mission.type.toLowerCase()}`}>
                {TYPE_LABEL[mission.type]}
              </span>
            )}
            <MissionStatusBadge status={mission.status} hasStarted={hasStarted} isNearComplete={isNearComplete} />
          </div>
        </div>
        <p className="mission-card__desc">{mission.description}</p>

        {/* Progress bar */}
        {progress != null && !isExpired && (
          <div className="mission-card__progress-wrap">
            <div className="mission-card__progress-bar">
              <div
                className="mission-card__progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="mission-card__progress-label">
              {mission.currentValue ?? 0} / {mission.targetValue}
            </span>
          </div>
        )}

        {/* Avatar reward */}
        {mission.reward && (
          <div className={`mission-card__avatar-reward${isCompleted ? ' mission-card__avatar-reward--unlocked' : ''}`}>
            {mission.rewardAvatarUrl ? (
              <img
                src={mission.rewardAvatarUrl}
                alt={mission.reward}
                className="mission-card__avatar-reward-img"
              />
            ) : (
              <span className="mission-card__avatar-reward-placeholder">👤</span>
            )}
            <div className="mission-card__avatar-reward-info">
              <span className="mission-card__avatar-reward-label">
                {isCompleted ? '✓ Sbloccato' : '🔒 Avatar'}
              </span>
              <span className="mission-card__avatar-reward-name">{mission.reward}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MissionStatusBadge({
  status,
  hasStarted,
  isNearComplete,
}: {
  status?: string;
  hasStarted?: boolean;
  isNearComplete?: boolean;
}) {
  if (!status) return null;
  if (status === 'active') {
    if (isNearComplete) {
      return <span className="mission-status mission-status--near">Quasi!</span>;
    }
    return (
      <span className="mission-status mission-status--active">
        {hasStarted ? 'In corso' : 'Non iniziata'}
      </span>
    );
  }
  return (
    <span className={`mission-status mission-status--${status}`}>
      {status === 'completed' && 'Completata'}
      {status === 'expired' && 'Scaduta'}
    </span>
  );
}

