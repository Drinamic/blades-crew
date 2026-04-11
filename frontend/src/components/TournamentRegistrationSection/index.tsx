import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLock, faCheckCircle } from '@fortawesome/free-solid-svg-icons';
import { Tournament, TournamentRegistration, Combo } from '../../types';
import {
  isRegistrationLocked,
  minutesUntilLock,
} from '../../utils/comboValidation';
import { ComboSelector } from '../ComboSelector';
import { ComboCard } from '../ComboCard';
import { Badge, Button, Spinner, SectionHeader } from '../ui';
import './TournamentRegistrationSection.css';

interface TournamentRegistrationSectionProps {
  tournament: Tournament;
  registration: TournamentRegistration | null;
  /** Combos owned by the current user — passed in so data / UI stay separate. */
  userCombos: Combo[];
  isLoading: boolean;
  isSubmitting: boolean;
  isError: boolean;
  onRegister: (comboIds: [string, string, string]) => Promise<void>;
  onUnregister: () => Promise<void>;
}

export function TournamentRegistrationSection({
  tournament,
  registration,
  userCombos,
  isLoading,
  isSubmitting,
  isError,
  onRegister,
  onUnregister,
}: TournamentRegistrationSectionProps) {
  // Only relevant for pending (not-yet-started) tournaments
  if (tournament.status !== 'pending') return null;

  const locked      = isRegistrationLocked(tournament.startDate);
  const minsLeft    = minutesUntilLock(tournament.startDate);
  const isRegistered = registration !== null;

  // ─── Loading ────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="reg-section">
        <SectionHeader title="Iscrizione" />
        <div className="reg-section__loading">
          <Spinner size="md" />
        </div>
      </div>
    );
  }

  return (
    <div className="reg-section">
      <SectionHeader title="Iscrizione" />

      {/* ── Error notice ─────────────────────────────────────── */}
      {isError && (
        <p className="reg-section__error">
          Impossibile caricare lo stato dell'iscrizione. Ricarica la pagina.
        </p>
      )}

      {/* ── Countdown banner (only when open and close approaching) ── */}
      {!locked && minsLeft !== null && minsLeft <= 30 && (
        <div className="reg-section__countdown">
          🕐 Iscrizioni chiudono tra{' '}
          <strong>
            {minsLeft} minut{minsLeft === 1 ? 'o' : 'i'}
          </strong>
        </div>
      )}

      {/* ── Locked banner ───────────────────────────────────── */}
      {locked && (
        <div className="reg-section__locked-banner">
          <FontAwesomeIcon icon={faLock} />
          <span>Iscrizioni chiuse</span>
        </div>
      )}

      {/* ── NOT registered + locked ─────────────────────────── */}
      {!isRegistered && locked && (
        <p className="reg-section__closed-msg">
          Il termine per l'iscrizione è scaduto.
        </p>
      )}

      {/* ── NOT registered + open → show combo selector ─────── */}
      {!isRegistered && !locked && (
        <ComboSelector
          combos={userCombos}
          onConfirm={onRegister}
          isSubmitting={isSubmitting}
          disabled={false}
        />
      )}

      {/* ── REGISTERED ──────────────────────────────────────── */}
      {isRegistered && registration && (
        <div className="reg-section__registered">
          <div className="reg-section__registered-header">
            <FontAwesomeIcon
              icon={faCheckCircle}
              className="reg-section__check-icon"
            />
            <span className="reg-section__registered-label">Sei iscritto</span>
            <Badge variant="success">Iscritto</Badge>
          </div>

          <div className="reg-section__combos">
            {registration.combos.map((combo) => (
              <ComboCard key={combo.id} combo={combo} isSelectedForTournament />
            ))}
          </div>

          {/* Unregister only while open */}
          {!locked && (
            <Button
              variant="danger"
              fullWidth
              loading={isSubmitting}
              onClick={onUnregister}
            >
              Annulla iscrizione
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
