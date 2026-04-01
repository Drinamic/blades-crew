import { Match } from '../../types';
import { MatchCard } from '../MatchCard';

interface MatchListProps {
  matches: Match[];
  currentUserId?: string;
}

export function MatchList({ matches, currentUserId }: MatchListProps) {
  return (
    <div className="match-list">
      {matches.map((match) => (
        <MatchCard key={match.id} match={match} currentUserId={currentUserId} />
      ))}
    </div>
  );
}
