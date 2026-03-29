import { Match, RoundResult } from '../../types';
import './MatchCard.css';

interface MatchCardProps {
  match: Match;
  currentUserId?: string;
}

const RESULT_LABEL: Record<RoundResult, string> = {
  SPIN: 'Spin',
  OVER: 'Over',
  BURST: 'Burst',
  EXTREME: 'Xtreme',
};

const RESULT_POINTS: Record<RoundResult, number> = {
  SPIN: 1,
  OVER: 2,
  BURST: 2,
  EXTREME: 3,
};

export function MatchCard({ match, currentUserId }: MatchCardProps) {
  const isMine =
    currentUserId === match.player1.id || currentUserId === match.player2.id;

  const winnerId = match.winner?.id;

  return (
    <div className={`match-card ${isMine ? 'match-card--mine' : ''} ${match.status === 'in_progress' ? 'match-card--in-progress' : ''}`}>
      {/* Players */}
      <div className="match-card__players">
        <PlayerSide
          username={match.player1.username}
          score={match.player1Score}
          isWinner={match.status === 'completed' && winnerId === match.player1.id}
          isLoser={match.status === 'completed' && winnerId != null && winnerId !== match.player1.id}
          avatarUrl={match.player1.avatarUrl}
        />
        <div className="match-card__vs">
          {match.status === 'completed' ? '—' : 'VS'}
        </div>
        <PlayerSide
          username={match.player2.username}
          score={match.player2Score}
          isWinner={match.status === 'completed' && winnerId === match.player2.id}
          isLoser={match.status === 'completed' && winnerId != null && winnerId !== match.player2.id}
          avatarUrl={match.player2.avatarUrl}
          flip
        />
      </div>

      {/* Status badge */}
      <div className="match-card__footer">
        <span className={`match-card__status match-card__status--${match.status}`}>
          {match.status === 'in_progress' && (
            <span className="match-card__live-dot" aria-hidden="true" />
          )}
          {match.status === 'pending'     && 'In attesa'}
          {match.status === 'in_progress' && 'In corso'}
          {match.status === 'completed'   && '✓ Completato'}
        </span>

        {/* Round pills */}
        {match.rounds.length > 0 && (
          <div className="match-card__rounds">
            {match.rounds.map((round) => (
              <span
                key={round.id}
                className={`match-card__round-pill match-card__round-pill--${round.result.toLowerCase()}`}
                title={`Round ${round.roundNumber}: ${RESULT_LABEL[round.result]} (+${RESULT_POINTS[round.result]}pt)`}
              >
                {RESULT_LABEL[round.result]}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Winner banner */}
      {match.status === 'completed' && match.winner && (
        <div className="match-card__winner">
          🏆 Vincitore: <strong>{match.winner.username}</strong>
        </div>
      )}
    </div>
  );
}

function PlayerSide({
  username,
  score,
  isWinner,
  isLoser,
  avatarUrl,
  flip,
}: {
  username: string;
  score: number;
  isWinner: boolean;
  isLoser: boolean;
  avatarUrl?: string;
  flip?: boolean;
}) {
  const initials = username.slice(0, 2).toUpperCase();

  return (
    <div className={`match-player ${flip ? 'match-player--flip' : ''} ${isWinner ? 'match-player--winner' : ''} ${isLoser ? 'match-player--loser' : ''}`}>
      <div className="match-player__avatar">
        {avatarUrl ? (
          <img src={avatarUrl} alt={username} />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      <span className="match-player__name">{username}</span>
      <span className="match-player__score">{score}</span>
    </div>
  );
}
