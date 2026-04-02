import { useState } from 'react';
import { AuthUser, Combo, RoundResult, SubmitRoundPayload } from '../../types';
import { matchService } from '../../services/tournamentService';
import { Portal } from '../../lib/portal';
import { Button } from '../ui';
import '../AddBladeModal/AddBladeModal.css';
import './SubmitRoundModal.css';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const RESULT_OPTIONS: { value: RoundResult; label: string; points: number }[] = [
  { value: 'SPIN',    label: 'Spin',    points: 1 },
  { value: 'OVER',    label: 'Over',    points: 2 },
  { value: 'BURST',   label: 'Burst',   points: 2 },
  { value: 'EXTREME', label: 'Extreme', points: 3 },
];

/** Label breve per una combo: "BladeName / RacketName / TipName" o "Combo N" come fallback */
function comboLabel(combo: Combo, index: number): string {
  const blade = combo.blade?.bladeCatalog?.name;
  if (blade) {
    const racket = combo.racket?.racketCatalog?.name ?? '?';
    const tip    = combo.tip?.tipCatalog?.name ?? '?';
    return `${blade} / ${racket} / ${tip}`;
  }
  return `Combo ${index + 1}`;
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface SubmitRoundModalProps {
  matchId: string;
  roundNumber: number;
  player1: AuthUser;
  player2: AuthUser;
  player1Combos: Combo[];
  player2Combos: Combo[];
  onClose: () => void;
  onSuccess: () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function SubmitRoundModal({
  matchId,
  roundNumber,
  player1,
  player2,
  player1Combos,
  player2Combos,
  onClose,
  onSuccess,
}: SubmitRoundModalProps) {
  const [combo1Id,  setCombo1Id]  = useState(player1Combos[0]?.id ?? '');
  const [combo2Id,  setCombo2Id]  = useState(player2Combos[0]?.id ?? '');
  const [result,    setResult]    = useState<RoundResult>('SPIN');
  const [winnerId,  setWinnerId]  = useState(player1.id);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!combo1Id || !combo2Id) {
      setError('Seleziona una combo per entrambi i giocatori.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload: SubmitRoundPayload = { combo1Id, combo2Id, result, winnerId };
      await matchService.submitRound(matchId, payload);
      onSuccess();
      onClose();
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg ?? 'Errore durante l\'inserimento del round.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Portal>
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>

          {/* Header */}
          <div className="modal__header">
            <h2 className="modal__title">Round #{roundNumber}</h2>
            <button className="modal__close" onClick={onClose} aria-label="Chiudi">✕</button>
          </div>

          {/* Body */}
          <div className="submit-round__body">

            {/* Combo player 1 */}
            <div className="submit-round__field">
              <label className="submit-round__label">Combo {player1.username}</label>
              {player1Combos.length === 0 ? (
                <p className="submit-round__error">Nessuna combo registrata per {player1.username}.</p>
              ) : (
                <select
                  className="submit-round__select"
                  value={combo1Id}
                  onChange={(e) => setCombo1Id(e.target.value)}
                >
                  {player1Combos.map((c, i) => (
                    <option key={c.id} value={c.id}>{comboLabel(c, i)}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Combo player 2 */}
            <div className="submit-round__field">
              <label className="submit-round__label">Combo {player2.username}</label>
              {player2Combos.length === 0 ? (
                <p className="submit-round__error">Nessuna combo registrata per {player2.username}.</p>
              ) : (
                <select
                  className="submit-round__select"
                  value={combo2Id}
                  onChange={(e) => setCombo2Id(e.target.value)}
                >
                  {player2Combos.map((c, i) => (
                    <option key={c.id} value={c.id}>{comboLabel(c, i)}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Risultato */}
            <div className="submit-round__field">
              <label className="submit-round__label">Risultato</label>
              <div className="submit-round__result-grid">
                {RESULT_OPTIONS.map(({ value, label, points }) => (
                  <button
                    key={value}
                    type="button"
                    className={`submit-round__result-btn submit-round__result-btn--${value.toLowerCase()} ${result === value ? 'submit-round__result-btn--active' : ''}`}
                    onClick={() => setResult(value)}
                  >
                    <span className="submit-round__result-name">{label}</span>
                    <span className="submit-round__result-pts">+{points} pt</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Vincitore */}
            <div className="submit-round__field">
              <label className="submit-round__label">Vincitore</label>
              <div className="submit-round__winner-row">
                <button
                  type="button"
                  className={`submit-round__winner-btn ${winnerId === player1.id ? 'submit-round__winner-btn--active' : ''}`}
                  onClick={() => setWinnerId(player1.id)}
                >
                  {player1.username}
                </button>
                <button
                  type="button"
                  className={`submit-round__winner-btn ${winnerId === player2.id ? 'submit-round__winner-btn--active' : ''}`}
                  onClick={() => setWinnerId(player2.id)}
                >
                  {player2.username}
                </button>
              </div>
            </div>

            {error && <p className="submit-round__error">{error}</p>}
          </div>

          {/* Footer */}
          <div className="submit-round__footer">
            <Button variant="ghost" onClick={onClose} disabled={loading}>
              Annulla
            </Button>
            <Button onClick={handleSubmit} loading={loading}>
              Salva Round
            </Button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
