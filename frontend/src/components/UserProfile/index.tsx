import { AuthUser, UserStats } from '../../types';
import './UserProfile.css';

interface UserProfileProps {
  user: AuthUser;
  stats?: UserStats;
  totalScore?: number;
}

export function UserProfile({ user, stats, totalScore }: UserProfileProps) {
  const initials = user.username.slice(0, 2).toUpperCase();

  return (
    <div className="user-profile">
      {/* Avatar + identity */}
      <div className="user-profile__top">
        <div className="user-profile__avatar-wrap">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.username} className="user-profile__avatar" />
          ) : (
            <div className="user-profile__avatar-fallback">{initials}</div>
          )}
        </div>
        <div className="user-profile__identity">
          <h2 className="user-profile__username">{user.username}</h2>
          <span className="user-profile__email">{user.email}</span>
          {user.role !== 'USER' && (
            <span className={`user-profile__role user-profile__role--${user.role.toLowerCase()}`}>
              {user.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin'}
            </span>
          )}
        </div>
      </div>

      {/* Stats grid */}
      {stats && (
        <div className="user-profile__stats">
          {totalScore != null && (
            <StatCell label="Punteggio" value={totalScore} highlight />
          )}
          <StatCell label="Vittorie" value={stats.totalWins} />
          <StatCell label="Sconfitte" value={stats.totalLosses} />
          <StatCell label="Tornei vinti" value={stats.tournamentsWon} />
        </div>
      )}
    </div>
  );
}

function StatCell({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div className={`user-profile__stat ${highlight ? 'user-profile__stat--highlight' : ''}`}>
      <span className="user-profile__stat-value">{value}</span>
      <span className="user-profile__stat-label">{label}</span>
    </div>
  );
}
