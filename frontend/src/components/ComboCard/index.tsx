import { Combo } from '../../types';
import './ComboCard.css';

interface ComboCardProps {
  combo: Combo;
  isSelectedForTournament?: boolean;
}

export function ComboCard({ combo, isSelectedForTournament }: ComboCardProps) {
  const winPct = combo.winRate != null ? Math.round(combo.winRate * 100) : null;

  return (
    <div className={`combo-card ${isSelectedForTournament ? 'combo-card--selected' : ''}`}>
      {/* Header */}
      <div className="combo-card__header">
        <span className="combo-card__name">{combo.name ?? 'Combo senza nome'}</span>
        <div className="combo-card__badges">
          {isSelectedForTournament && (
            <span className="combo-card__badge combo-card__badge--active">In torneo</span>
          )}
          <span className="combo-card__badge combo-card__badge--locked">Non modificabile</span>
        </div>
      </div>

      {/* Parts */}
      <div className="combo-card__parts">
        <ComboPartRow icon="⚔️" label="Blade" name={combo.blade.name} type={combo.blade.type} />
        <ComboPartRow icon="🛡️" label="Racket" name={combo.racket.name} type={combo.racket.type} />
        <ComboPartRow icon="🔩" label="Bit" name={combo.bit.name} type={combo.bit.type} />
      </div>

      {/* Stats */}
      {(winPct != null || combo.usageCount != null) && (
        <div className="combo-card__stats">
          {winPct != null && (
            <div className="combo-card__stat">
              <span className="combo-card__stat-value">{winPct}%</span>
              <span className="combo-card__stat-label">Win rate</span>
            </div>
          )}
          {combo.usageCount != null && (
            <div className="combo-card__stat">
              <span className="combo-card__stat-value">{combo.usageCount}</span>
              <span className="combo-card__stat-label">Match</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ComboPartRow({
  icon,
  label,
  name,
  type,
}: {
  icon: string;
  label: string;
  name: string;
  type: string;
}) {
  return (
    <div className="combo-part-row">
      <span className="combo-part-row__icon">{icon}</span>
      <span className="combo-part-row__label">{label}</span>
      <span className="combo-part-row__name">{name}</span>
      <span className={`combo-part-row__type combo-part-row__type--${type}`}>{type}</span>
    </div>
  );
}
