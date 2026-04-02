import { useState } from 'react';
import { Blade, Racket, Bit, PartType } from '../../types';
import { getAssetUrl } from '../../lib/storage';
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
  onDelete?: (id: string) => Promise<void>;
}

function PartCard({ part, partLabel, selected, onClick, onDelete }: PartCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirming(true);
  };

  const handleCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirming(false);
  };

  const handleConfirm = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleting(true);
    try {
      await onDelete!(part.id);
      // parent removes item from list → card unmounts
    } catch {
      // interceptor shows error toast; hook rolls back
      setDeleting(false);
      setConfirming(false);
    }
  };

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

      {/* Selected checkmark — only when no delete action */}
      {selected && !onDelete && <span className="part-card__check">✓</span>}

      {/* Delete trigger — hidden when selected to avoid overlap with checkmark */}
      {onDelete && !selected && (
        <button
          className="part-card__delete"
          onClick={handleDeleteClick}
          aria-label={`Rimuovi ${part.name}`}
        >
          ✕
        </button>
      )}

      {/* Inline confirm overlay */}
      {confirming && (
        <div className="part-card__confirm" onClick={(e) => e.stopPropagation()}>
          <p className="part-card__confirm-text">Rimuovere?</p>
          <div className="part-card__confirm-actions">
            <button
              className="part-card__confirm-cancel"
              onClick={handleCancel}
              disabled={deleting}
            >
              Annulla
            </button>
            <button
              className="part-card__confirm-remove"
              onClick={handleConfirm}
              disabled={deleting}
            >
              {deleting ? '…' : 'Rimuovi'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function BladeCard({
  blade,
  selected,
  onClick,
  onDelete,
}: {
  blade: Blade;
  selected?: boolean;
  onClick?: (b: Blade) => void;
  onDelete?: (id: string) => Promise<void>;
}) {
  const catalog = blade.bladeCatalog!; // inventory API always joins catalog
  const adapted: GenericPart = {
    id:       blade.id,
    name:     catalog.name,
    type:     catalog.type.toLowerCase() as PartType,
    imageUrl: getAssetUrl('blades', catalog.slug),
  };
  return (
    <PartCard
      part={adapted}
      partLabel="Blade"
      selected={selected}
      onClick={onClick ? () => onClick(blade) : undefined}
      onDelete={onDelete}
    />
  );
}

export function RacketCard({
  racket,
  selected,
  onClick,
  onDelete,
}: {
  racket: Racket;
  selected?: boolean;
  onClick?: (r: Racket) => void;
  onDelete?: (id: string) => Promise<void>;
}) {
  const catalog = racket.racketCatalog!; // inventory API always joins catalog
  const adapted: GenericPart = {
    id:       racket.id,
    name:     catalog.name,
    type:     catalog.type.toLowerCase() as PartType,
    imageUrl: getAssetUrl('rackets', catalog.slug),
  };
  return (
    <PartCard
      part={adapted}
      partLabel="Racket"
      selected={selected}
      onClick={onClick ? () => onClick(racket) : undefined}
      onDelete={onDelete}
    />
  );
}

export function BitCard({
  bit,
  selected,
  onClick,
  onDelete,
}: {
  bit: Bit;
  selected?: boolean;
  onClick?: (b: Bit) => void;
  onDelete?: (id: string) => Promise<void>;
}) {
  const catalog = bit.tipCatalog!; // inventory API always joins catalog
  const adapted: GenericPart = {
    id:       bit.id,
    name:     catalog.name,
    type:     catalog.type.toLowerCase() as PartType,
    imageUrl: getAssetUrl('tips', catalog.slug),
  };
  return (
    <PartCard
      part={adapted}
      partLabel="Bit"
      selected={selected}
      onClick={onClick ? () => onClick(bit) : undefined}
      onDelete={onDelete}
    />
  );
}
