import { useState } from 'react';
import { Match, RoundResult, Combo, AuthUser } from '../../types';
import { matchService } from '../../services/tournamentService';
import { SubmitRoundModal } from '../SubmitRoundModal';
import './MatchCard.css';

interface MatchCardProps {
  match: Match;
  currentUserId?: string;
  // Admin-only props
  isAdmin?: boolean;
  player1Combos?: Combo[];
  player2Combos?: Combo[];
  onMatchUpdated?: () => void;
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

export function MatchCard({
  match,
  currentUserId,
  isAdmin = false,
  player1Combos = [],
  player2Combos = [],
  onMatchUpdated,
}: MatchCardProps) {
  const [opening, setOpening]       = useState(false);
  const [showModal, setShowModal]   = useState(false);

  const isMine   = currentUserId === match.player1.id || currentUserId === match.player2.id;
  const winnerId = match.winner?.id;
  const isBye    = match.isBye ?? false;

  // Admin can open PENDING (non-bye) matches
  const canOpen   = isAdmin && !isBye && match.status === 'pending';
  // Admin can insert rounds on IN_PROGRESS matches
  const canSubmit = isAdmin && !isBye && match.status === 'in_progress';

  const handleOpen = async () => {
    setOpening(true);
    try {
      await matchService.openMatch(match.id);
      onMatchUpdated?.();
    } catch {
      // error shown by interceptor toast
    } finally {
      setOpening(false);
    }
  };

  return (
    <>
      <div
        className={[
          'match-card',
          isMine ? 'match-card--mine' : '',
          match.status === 'in_progress' ? 'match-card--in-progress' : '',
          isBye ? 'match-card--bye' : '',
        ].filter(Boolean).join(' ')}
      >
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
            username={isBye ? 'BYE' : match.player2.username}
            score={match.player2Score}
            isWinner={match.status === 'completed' && winnerId === match.player2.id}
            isLoser={match.status === 'completed' && winnerId != null && winnerId !== match.player2.id}
            avatarUrl={match.player2.avatarUrl}
            flip
          />
        </div>

        {/* Status + round pills */}
        <div className="match-card__footer">
          <span className={`match-card__status match-card__status--${match.status}`}>
            {match.status === 'in_progress' && (
              <span className="match-card__live-dot" aria-hidden="true" />
            )}
            {match.status === 'pending'     && (isBye ? 'BYE' : 'In attesa')}
            {match.status === 'in_progress' && 'In corso'}
            {match.status === 'completed'   && '✓ Completato'}
          </span>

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

        {/* ── Admin controls ─────────────────────────────────── */}
        {(canOpen || canSubmit) && (
          <div className="match-card__admin-bar">
            {canOpen && (
              <button
                className="match-card__admin-btn match-card__admin-btn--open"
                onClick={handleOpen}
                disabled={opening}
              >
                {opening ? '…' : 'Apri sfida'}
              </button>
            )}
            {canSubmit && (
              <button
                className="match-card__admin-btn match-card__admin-btn--round"
                onClick={() => setShowModal(true)}
              >
                + Inserisci round
              </button>
            )}
          </div>
        )}
      </div>

      {/* Submit round modal */}
      {showModal && (
        <SubmitRoundModal
          matchId={match.id}
          roundNumber={match.rounds.length + 1}
          player1={match.player1 as AuthUser}
          player2={match.player2 as AuthUser}
          player1Combos={player1Combos}
          player2Combos={player2Combos}
          onClose={() => setShowModal(false)}
          onSuccess={() => onMatchUpdated?.()}
        />
      )}
    </>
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
    <div
      className={[
        'match-player',
        flip      ? 'match-player--flip'   : '',
        isWinner  ? 'match-player--winner' : '',
        isLoser   ? 'match-player--loser'  : '',
      ].filter(Boolean).join(' ')}
    >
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
