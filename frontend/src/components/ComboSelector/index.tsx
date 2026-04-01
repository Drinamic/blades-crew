import { useState, useMemo } from 'react';
import { Combo } from '../../types';
import {
  REQUIRED_COMBOS,
  getComboValidationErrors,
  validateCombos,
} from '../../utils/comboValidation';
import { ComboCard } from '../ComboCard';
import { Button } from '../ui';
import './ComboSelector.css';

interface ComboSelectorProps {
  /** All combos available to the user. */
  combos: Combo[];
  /** Called with exactly 3 combo IDs when the user confirms a valid selection. */
  onConfirm: (comboIds: [string, string, string]) => void;
  isSubmitting?: boolean;
  /** When true, the entire selector is read-only (e.g. registration is locked). */
  disabled?: boolean;
}

export function ComboSelector({
  combos,
  onConfirm,
  isSubmitting = false,
  disabled = false,
}: ComboSelectorProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const selectedCombos = useMemo(
    () =>
      selectedIds
        .map((id) => combos.find((c) => c.id === id))
        .filter((c): c is Combo => c !== undefined),
    [selectedIds, combos],
  );

  const validationErrors = useMemo(
    () =>
      selectedCombos.length === REQUIRED_COMBOS
        ? getComboValidationErrors(selectedCombos)
        : [],
    [selectedCombos],
  );

  const isValid = validateCombos(selectedCombos);

  const toggle = (id: string) => {
    if (disabled || isSubmitting) return;
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= REQUIRED_COMBOS) return prev; // cap at 3
      return [...prev, id];
    });
  };

  const handleConfirm = () => {
    if (!isValid || disabled || isSubmitting) return;
    onConfirm(selectedIds as [string, string, string]);
  };

  if (combos.length < REQUIRED_COMBOS) {
    return (
      <div className="combo-selector__empty">
        <p className="combo-selector__empty-title">Combo insufficienti</p>
        <p className="combo-selector__empty-desc">
          Hai bisogno di almeno {REQUIRED_COMBOS} combo per iscriverti.
          Creane altre nell'inventario.
        </p>
      </div>
    );
  }

  return (
    <div className="combo-selector">
      <p className="combo-selector__hint">
        Seleziona {REQUIRED_COMBOS} combo da portare in torneo&nbsp;
        <span className="combo-selector__count">
          ({selectedIds.length}/{REQUIRED_COMBOS})
        </span>
      </p>

      <div className="combo-selector__grid">
        {combos.map((combo) => {
          const isSelected = selectedIds.includes(combo.id);
          const isMaxReached = selectedIds.length >= REQUIRED_COMBOS && !isSelected;

          return (
            /**
             * The ::after overlay intercepts pointer events so the ComboCard's
             * internal flip handler never fires — clicking always means "select".
             */
            <div
              key={combo.id}
              className={[
                'combo-selector__item',
                isSelected          ? 'combo-selector__item--selected'  : '',
                isMaxReached        ? 'combo-selector__item--dimmed'     : '',
                disabled            ? 'combo-selector__item--locked'     : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => toggle(combo.id)}
              role="checkbox"
              aria-checked={isSelected}
              tabIndex={disabled ? -1 : 0}
              onKeyDown={(e) => e.key === ' ' && toggle(combo.id)}
            >
              <ComboCard combo={combo} isSelectedForTournament={isSelected} />
            </div>
          );
        })}
      </div>

      {/* Validation errors — only show when 3 are selected */}
      {validationErrors.length > 0 && (
        <ul className="combo-selector__errors" role="alert">
          {validationErrors.map((err) => (
            <li key={err} className="combo-selector__error-item">
              ⚠️ {err}
            </li>
          ))}
        </ul>
      )}

      <Button
        variant="primary"
        fullWidth
        disabled={!isValid || disabled}
        loading={isSubmitting}
        onClick={handleConfirm}
      >
        Conferma iscrizione
      </Button>
    </div>
  );
}
