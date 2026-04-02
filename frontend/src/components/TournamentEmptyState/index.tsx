import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUsers, faBolt } from '@fortawesome/free-solid-svg-icons';
import { EmptyState, Button } from '../ui';

interface TournamentEmptyStateProps {
  variant: 'no-participants' | 'no-matches';
  onAction?: () => void;
  actionLoading?: boolean;
}

export function TournamentEmptyState({
  variant,
  onAction,
  actionLoading,
}: TournamentEmptyStateProps) {
  if (variant === 'no-participants') {
    return (
      <EmptyState
        icon={<FontAwesomeIcon icon={faUsers} />}
        title="Nessun partecipante"
        description="Il torneo non ha ancora partecipanti iscritti."
        action={
          onAction && (
            <Button variant="primary" onClick={onAction} loading={actionLoading}>
              Aggiungi partecipanti
            </Button>
          )
        }
      />
    );
  }

  return (
    <EmptyState
      icon={<FontAwesomeIcon icon={faBolt} />}
      title="Match non ancora generati"
      description="I partecipanti sono iscritti ma il torneo non è ancora stato generato."
      action={
        onAction && (
          <Button variant="primary" onClick={onAction} loading={actionLoading}>
            Genera torneo
          </Button>
        )
      }
    />
  );
}
