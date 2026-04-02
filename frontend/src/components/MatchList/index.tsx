import { Match, Combo } from '../../types';
import { MatchCard } from '../MatchCard';

interface MatchListProps {
  matches: Match[];
  currentUserId?: string;
  // Admin-only props forwarded to each MatchCard
  isAdmin?: boolean;
  playerCombos?: Record<string, Combo[]>;
  onMatchUpdated?: () => void;
}

export function MatchList({
  matches,
  currentUserId,
  isAdmin = false,
  playerCombos = {},
  onMatchUpdated,
}: MatchListProps) {
  return (
    <div className="match-list">
      {matches.map((match) => (
        <MatchCard
          key={match.id}
          match={match}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          player1Combos={playerCombos[match.player1.id] ?? []}
          player2Combos={playerCombos[match.player2.id] ?? []}
          onMatchUpdated={onMatchUpdated}
        />
      ))}
    </div>
  );
}
