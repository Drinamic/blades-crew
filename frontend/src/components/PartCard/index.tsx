import { Blade, Racket, Bit, PartType } from '../../types';
import './PartCard.css';

type Part = Blade | Racket | Bit;

const TYPE_LABEL: Record<PartType, string> = {
  attack: 'Attack',
  defense: 'Defense',
  stamina: 'Stamina',
  balance: 'Balance',
};

const TYPE_CLASS: Record<PartType, string> = {
  attack: 'part-card__type--attack',
  defense: 'part-card__type--defense',
  stamina: 'part-card__type--stamina',
  balance: 'part-card__type--balance',
};

interface PartCardProps {
  part: Part;
  partLabel: 'Blade' | 'Racket' | 'Bit';
  selected?: boolean;
  onClick?: (part: Part) => void;
}

function PartCard({ part, partLabel, selected, onClick }: PartCardProps) {
  return (
    <div
      className={`part-card part-card--${part.type} ${selected ? 'part-card--selected' : ''} ${onClick ? 'part-card--clickable' : ''}`}
      onClick={() => onClick?.(part)}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick(part) : undefined}
      aria-pressed={onClick ? selected : undefined}
    >
      <div className="part-card__image-wrap">
        {part.imageUrl ? (
          <img src={part.imageUrl} alt={part.name} className="part-card__image" />
        ) : (
          <div className="part-card__image-placeholder">
            {partLabel[0]}
          </div>
        )}
      </div>
      <div className="part-card__body">
        <span className="part-card__label">{partLabel}</span>
        <p className="part-card__name">{part.name}</p>
        <span className={`part-card__type ${TYPE_CLASS[part.type]}`}>
          {TYPE_LABEL[part.type]}
        </span>
      </div>
      {selected && <span className="part-card__check">✓</span>}
    </div>
  );
}

export function BladeCard({
  blade,
  selected,
  onClick,
}: {
  blade: Blade;
  selected?: boolean;
  onClick?: (b: Blade) => void;
}) {
  // Adatta la forma catalog-based al Part generico atteso da PartCard
  const adapted: Part = {
    id:       blade.id,
    name:     blade.bladeCatalog.name,
    type:     blade.bladeCatalog.type.toLowerCase() as PartType,
    imageUrl: `/images/blades/${blade.bladeCatalog.slug}.png`,
    userId:   blade.ownerId,
    createdAt: blade.createdAt,
  };
  return (
    <PartCard
      part={adapted}
      partLabel="Blade"
      selected={selected}
      onClick={onClick ? () => onClick(blade) : undefined}
    />
  );
}

export function RacketCard({
  racket,
  selected,
  onClick,
}: {
  racket: Racket;
  selected?: boolean;
  onClick?: (r: Racket) => void;
}) {
  return (
    <PartCard
      part={racket}
      partLabel="Racket"
      selected={selected}
      onClick={onClick as ((p: Part) => void) | undefined}
    />
  );
}

export function BitCard({
  bit,
  selected,
  onClick,
}: {
  bit: Bit;
  selected?: boolean;
  onClick?: (b: Bit) => void;
}) {
  return (
    <PartCard
      part={bit}
      partLabel="Bit"
      selected={selected}
      onClick={onClick as ((p: Part) => void) | undefined}
    />
  );
}
