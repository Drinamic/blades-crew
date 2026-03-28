import { Tournament, TournamentStatus, TournamentType } from '../../types';
import './TournamentCard.css';

interface TournamentCardProps {
  tournament: Tournament;
  isRegistered?: boolean;
  onAction: (tournament: Tournament) => void;
}

const STATUS_LABEL: Record<TournamentStatus, string> = {
  pending: 'In attesa',
  active: 'In corso',
  completed: 'Completato',
};

const TYPE_LABEL: Record<TournamentType, string> = {
  ROUND_ROBIN: 'Round Robin',
  SINGLE_ELIMINATION: 'Eliminazione',
  GROUP_STAGE: 'Gironi',
  SWISS: 'Swiss',
};

export function TournamentCard({ tournament, isRegistered, onAction }: TournamentCardProps) {
  const spotsLeft =
    tournament.maxParticipants != null
      ? tournament.maxParticipants - tournament.currentParticipants
      : null;

  const actionLabel =
    tournament.status === 'pending' && !isRegistered
      ? 'Entra'
      : 'Visualizza';

  return (
    <div className="tournament-card">
      {/* Status pill */}
      <div className="tournament-card__header">
        <span className={`tournament-card__status tournament-card__status--${tournament.status}`}>
          {STATUS_LABEL[tournament.status]}
        </span>
        <span className="tournament-card__type">{TYPE_LABEL[tournament.type]}</span>
      </div>

      {/* Name + description */}
      <h3 className="tournament-card__name">{tournament.name}</h3>
      {tournament.description && (
        <p className="tournament-card__desc">{tournament.description}</p>
      )}

      {/* Meta */}
      <div className="tournament-card__meta">
        <span className="tournament-card__participants">
          👥 {tournament.currentParticipants}
          {tournament.maxParticipants != null && ` / ${tournament.maxParticipants}`}
        </span>
        {spotsLeft != null && spotsLeft > 0 && tournament.status === 'pending' && (
          <span className="tournament-card__spots">{spotsLeft} posti liberi</span>
        )}
      </div>

      {/* CTA */}
      <button
        className={`tournament-card__btn ${isRegistered ? 'tournament-card__btn--registered' : ''}`}
        onClick={() => onAction(tournament)}
      >
        {isRegistered && tournament.status === 'pending' && '✓ '}
        {actionLabel}
      </button>
    </div>
  );
}
