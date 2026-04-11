import { UserStats } from '../../types';
import './StatsSection.css';

interface StatsSectionProps {
  stats: UserStats | null;
}

export function StatsSection({ stats }: StatsSectionProps) {
  const wins = stats?.totalWins ?? 0;
  const losses = stats?.totalLosses ?? 0;
  const tournamentsWon = stats?.tournamentsWon ?? 0;
  const total = wins + losses;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

  return (
    <div className="stats-section">
      <StatCell emoji="🏆" label="Vittorie" value={wins} highlight />
      <StatCell emoji="💀" label="Sconfitte" value={losses} />
      <StatCell emoji="🥇" label="Tornei vinti" value={tournamentsWon} />
      <StatCell emoji="📊" label="Win rate" value={`${winRate}%`} />
    </div>
  );
}

function StatCell({
  emoji,
  label,
  value,
  highlight,
}: {
  emoji: string;
  label: string;
  value: number | string;
  highlight?: boolean;
}) {
  return (
    <div className={`stats-section__cell ${highlight ? 'stats-section__cell--highlight' : ''}`}>
      <span className="stats-section__cell-emoji">{emoji}</span>
      <span className="stats-section__cell-value">{value}</span>
      <span className="stats-section__cell-label">{label}</span>
    </div>
  );
}
