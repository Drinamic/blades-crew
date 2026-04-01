import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { EmptyState, Button } from '../ui';

interface TournamentErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export function TournamentErrorState({
  message = 'Impossibile caricare i dati del torneo.',
  onRetry,
}: TournamentErrorStateProps) {
  return (
    <EmptyState
      icon={<FontAwesomeIcon icon={faTriangleExclamation} />}
      title="Errore"
      description={message}
      action={
        onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Riprova
          </Button>
        )
      }
    />
  );
}
