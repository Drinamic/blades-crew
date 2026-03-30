import { Blade, Racket, Bit, PartType } from '../../types';
import './PartCard.css';

interface GenericPart {
  id: string;
  name: string;
  type: PartType;
  imageUrl?: string;
}

const TYPE_LABEL: Record<PartType, string> = {
  attack:  'Attack',
  defense: 'Defense',
  stamina: 'Stamina',
  balance: 'Balance',
  extreme: 'Extreme',
};

const TYPE_CLASS: Record<PartType, string> = {
  attack:  'part-card__type--attack',
  defense: 'part-card__type--defense',
  stamina: 'part-card__type--stamina',
  balance: 'part-card__type--balance',
  extreme: 'part-card__type--extreme',
};

interface PartCardProps {
  part: GenericPart;
  partLabel: 'Blade' | 'Racket' | 'Bit';
  selected?: boolean;
  onClick?: (part: GenericPart) => void;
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
          <>
            <img
              src={part.imageUrl}
              alt={part.name}
              className="part-card__image"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = '1';
                  img.src = img.src.endsWith('.png')
                    ? img.src.replace(/\.png$/, '.jpg')
                    : img.src.replace(/\.jpe?g$/, '.png');
                } else {
                  img.style.display = 'none';
                  (img.nextSibling as HTMLElement | null)?.removeAttribute('hidden');
                }
              }}
            />
            <div className="part-card__image-placeholder" hidden>
              {partLabel[0]}
            </div>
          </>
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
  const adapted: GenericPart = {
    id:       racket.id,
    name:     racket.racketCatalog.name,
    type:     racket.racketCatalog.type.toLowerCase() as PartType,
    imageUrl: `/images/rackets/${racket.racketCatalog.slug}.png`,
  };
  return (
    <PartCard
      part={adapted}
      partLabel="Racket"
      selected={selected}
      onClick={onClick ? () => onClick(racket) : undefined}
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
  const adapted: GenericPart = {
    id:       bit.id,
    name:     bit.tipCatalog.name,
    type:     bit.tipCatalog.type.toLowerCase() as PartType,
    imageUrl: `/images/tips/${bit.tipCatalog.slug}.png`,
  };
  return (
    <PartCard
      part={adapted}
      partLabel="Bit"
      selected={selected}
      onClick={onClick ? () => onClick(bit) : undefined}
    />
  );
}
