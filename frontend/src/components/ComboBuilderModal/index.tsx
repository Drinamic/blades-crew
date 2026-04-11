import { useState, useEffect } from 'react';
import { CreateComboPayload } from '../../types';
import { useInventory } from '../../hooks/useInventory';
import { getAssetUrl } from '../../lib/storage';
import { Portal } from '../../lib/portal';
import { Spinner, Button } from '../ui';
import '../AddBladeModal/AddBladeModal.css';
import './ComboBuilderModal.css';

interface ComboBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the payload; throws on error so the modal stays open */
  onCreated: (payload: CreateComboPayload) => Promise<void>;
}

interface PickerItem {
  id: string;
  name: string;
  type: string;
  imageUrl: string;
  fallbackEmoji: string;
}

export function ComboBuilderModal({ isOpen, onClose, onCreated }: ComboBuilderModalProps) {
  const { blades, rackets, bits, loading: inventoryLoading } = useInventory();

  const [selectedBladeId, setSelectedBladeId]   = useState<string | null>(null);
  const [selectedRacketId, setSelectedRacketId] = useState<string | null>(null);
  const [selectedBitId, setSelectedBitId]       = useState<string | null>(null);
  const [creating, setCreating]                 = useState(false);

  // Reset selections when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSelectedBladeId(null);
      setSelectedRacketId(null);
      setSelectedBitId(null);
    }
  }, [isOpen]);

  // ESC to close
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Resolve full objects for preview
  const selectedBlade  = blades.find(b => b.id === selectedBladeId)  ?? null;
  const selectedRacket = rackets.find(r => r.id === selectedRacketId) ?? null;
  const selectedBit    = bits.find(b => b.id === selectedBitId)       ?? null;

  const nameParts = [
    selectedBlade?.bladeCatalog?.name,
    selectedRacket?.racketCatalog?.name,
    selectedBit?.bitCatalog?.name,
  ].filter(Boolean);

  const generatedName = nameParts.join(' ');
  const selectedCount = [selectedBladeId, selectedRacketId, selectedBitId].filter(Boolean).length;
  const canCreate = selectedCount === 3;

  const handleSubmit = async () => {
    if (!canCreate || creating) return;
    setCreating(true);
    try {
      await onCreated({
        bladeId:  selectedBladeId!,
        racketId: selectedRacketId!,
        bitId:    selectedBitId!,
      });
      onClose();
    } catch {
      // Axios interceptor already shows the error toast; keep modal open
    } finally {
      setCreating(false);
    }
  };

  // Map inventory items to the generic PickerItem shape.
  // Inventory API always joins catalog data, so non-null assertions are safe here.
  const bladeItems: PickerItem[] = blades.map(b => ({
    id:            b.id,
    name:          b.bladeCatalog!.name,
    type:          b.bladeCatalog!.type.toLowerCase(),
    imageUrl:      getAssetUrl('blades', b.bladeCatalog!.slug),
    fallbackEmoji: '⚔️',
  }));

  const racketItems: PickerItem[] = rackets.map(r => ({
    id:            r.id,
    name:          r.racketCatalog!.name,
    type:          r.racketCatalog!.type.toLowerCase(),
    imageUrl:      getAssetUrl('rackets', r.racketCatalog!.slug),
    fallbackEmoji: '🛡️',
  }));

  const bitItems: PickerItem[] = bits.map(b => ({
    id:            b.id,
    name:          b.bitCatalog!.name,
    type:          b.bitCatalog!.type.toLowerCase(),
    imageUrl:      getAssetUrl('tips', b.bitCatalog!.slug),
    fallbackEmoji: '💠',
  }));

  return (
    <Portal>
    <div className="modal-backdrop modal-backdrop--builder" onClick={onClose} role="dialog" aria-modal>
      <div className="modal" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="modal__header">
          <h2 className="modal__title">Nuova Combo</h2>
          <button className="modal__close" onClick={onClose} aria-label="Chiudi">✕</button>
        </div>

        {/* Live preview */}
        <div className="builder-preview">
          <div className="builder-preview__image">
            {selectedBlade ? (
              <img
                src={getAssetUrl('blades', selectedBlade.bladeCatalog!.slug)}
                alt={selectedBlade.bladeCatalog!.name}
                onError={(e) => {
                  const img = e.currentTarget as HTMLImageElement;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = '1';
                    img.src = img.src.endsWith('.png')
                      ? img.src.replace(/\.png$/, '.jpg')
                      : img.src.replace(/\.jpe?g$/, '.png');
                  } else {
                    img.style.display = 'none';
                  }
                }}
              />
            ) : (
              <span className="builder-preview__image-placeholder">⚔️</span>
            )}
          </div>
          <div className="builder-preview__info">
            <p className={`builder-preview__name ${!generatedName ? 'builder-preview__name--placeholder' : ''}`}>
              {generatedName || 'Seleziona blade, racket e bit'}
            </p>
            <span className={`builder-preview__progress ${canCreate ? 'builder-preview__progress--ready' : ''}`}>
              {canCreate ? '✓ Pronto' : `${selectedCount} / 3 selezionati`}
            </span>
          </div>
        </div>

        {/* Picker body */}
        <div className="modal__body">
          {inventoryLoading ? (
            <div className="modal__loading"><Spinner size="lg" /></div>
          ) : (
            <div className="builder-sections">
              <BuilderSection
                label="⚔️ Blade"
                items={bladeItems}
                selectedId={selectedBladeId}
                onSelect={setSelectedBladeId}
                emptyText="Nessuna blade nel tuo inventario"
              />
              <BuilderSection
                label="🛡️ Racket"
                items={racketItems}
                selectedId={selectedRacketId}
                onSelect={setSelectedRacketId}
                emptyText="Nessun racket nel tuo inventario"
              />
              <BuilderSection
                label="💠 Bit"
                items={bitItems}
                selectedId={selectedBitId}
                onSelect={setSelectedBitId}
                emptyText="Nessun bit nel tuo inventario"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="builder-footer">
          <Button
            variant="primary"
            fullWidth
            disabled={!canCreate}
            loading={creating}
            onClick={handleSubmit}
          >
            Crea Combo
          </Button>
        </div>

      </div>
    </div>
    </Portal>
  );
}

// ─── Internal picker section ──────────────────────────────────────────────────

interface BuilderSectionProps {
  label: string;
  items: PickerItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  emptyText: string;
}

function BuilderSection({ label, items, selectedId, onSelect, emptyText }: BuilderSectionProps) {
  return (
    <div>
      <p className="builder-section__label">{label}</p>
      {items.length === 0 ? (
        <p className="builder-section__empty">{emptyText}</p>
      ) : (
        <div className="builder-section__row">
          {items.map((item) => (
            <button
              key={item.id}
              className={`catalog-card ${selectedId === item.id ? 'catalog-card--selected' : ''}`}
              onClick={() => onSelect(item.id)}
            >
              <div className="catalog-card__image-wrap">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="catalog-card__image"
                  onError={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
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
                <span className="catalog-card__image-fallback" hidden>{item.fallbackEmoji}</span>
              </div>
              <p className="catalog-card__name">{item.name}</p>
              <span className={`catalog-card__type catalog-card__type--${item.type}`}>
                {item.type}
              </span>
              {selectedId === item.id && (
                <span className="builder-picker-card__check" aria-hidden>✓</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
