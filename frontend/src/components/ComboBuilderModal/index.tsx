import { useState, useEffect } from 'react';
import { CreateComboPayload } from '../../types';
import { useInventory } from '../../hooks/useInventory';
import { getAssetUrl } from '../../lib/storage';
import { Portal } from '../../lib/portal';
import { Spinner, Button } from '../ui';
import { PartPickerModal, PickerItem } from '../PartPickerModal';
import '../AddBladeModal/AddBladeModal.css';
import './ComboBuilderModal.css';

interface ComboBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (payload: CreateComboPayload) => Promise<void>;
}

type PickerSlot = 'blade' | 'racket' | 'bit' | null;

export function ComboBuilderModal({ isOpen, onClose, onCreated }: ComboBuilderModalProps) {
  const { blades, rackets, bits, loading: inventoryLoading } = useInventory();

  const [selectedBladeId, setSelectedBladeId]   = useState<string | null>(null);
  const [selectedRacketId, setSelectedRacketId] = useState<string | null>(null);
  const [selectedBitId, setSelectedBitId]       = useState<string | null>(null);
  const [openPicker, setOpenPicker]             = useState<PickerSlot>(null);
  const [creating, setCreating]                 = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setSelectedBladeId(null);
      setSelectedRacketId(null);
      setSelectedBitId(null);
      setOpenPicker(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !openPicker) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose, openPicker]);

  if (!isOpen) return null;

  const selectedBlade  = blades.find(b => b.id === selectedBladeId)  ?? null;
  const selectedRacket = rackets.find(r => r.id === selectedRacketId) ?? null;
  const selectedBit    = bits.find(b => b.id === selectedBitId)       ?? null;

  const nameParts = [
    selectedBlade?.bladeCatalog?.name,
    selectedRacket?.racketCatalog?.name,
    selectedBit?.bitCatalog?.name,
  ].filter(Boolean);

  const generatedName  = nameParts.join(' ');
  const selectedCount  = [selectedBladeId, selectedRacketId, selectedBitId].filter(Boolean).length;
  const canCreate      = selectedCount === 3;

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
      // Axios interceptor già mostra il toast di errore; il modale resta aperto
    } finally {
      setCreating(false);
    }
  };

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
    <>
      <Portal>
        <div
          className="modal-backdrop modal-backdrop--builder"
          onClick={onClose}
          role="dialog"
          aria-modal
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>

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

            {/* Slots */}
            <div className="modal__body">
              {inventoryLoading ? (
                <div className="modal__loading"><Spinner size="lg" /></div>
              ) : (
                <div className="builder-slots">
                  <PartSlot
                    label="⚔️ Blade"
                    selectedItem={selectedBlade ? bladeItems.find(i => i.id === selectedBladeId) ?? null : null}
                    placeholder="Seleziona Blade"
                    onOpen={() => setOpenPicker('blade')}
                  />
                  <PartSlot
                    label="🛡️ Racket"
                    selectedItem={selectedRacket ? racketItems.find(i => i.id === selectedRacketId) ?? null : null}
                    placeholder="Seleziona Racket"
                    onOpen={() => setOpenPicker('racket')}
                  />
                  <PartSlot
                    label="💠 Bit"
                    selectedItem={selectedBit ? bitItems.find(i => i.id === selectedBitId) ?? null : null}
                    placeholder="Seleziona Bit"
                    onOpen={() => setOpenPicker('bit')}
                  />
                </div>
              )}
            </div>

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

      {/* Sub-modali picker — z-index superiore al builder */}
      <PartPickerModal
        isOpen={openPicker === 'blade'}
        title="⚔️ Scegli Blade"
        items={bladeItems}
        selectedId={selectedBladeId}
        emptyText="Nessuna blade nel tuo inventario"
        onSelect={setSelectedBladeId}
        onClose={() => setOpenPicker(null)}
      />
      <PartPickerModal
        isOpen={openPicker === 'racket'}
        title="🛡️ Scegli Racket"
        items={racketItems}
        selectedId={selectedRacketId}
        emptyText="Nessun racket nel tuo inventario"
        onSelect={setSelectedRacketId}
        onClose={() => setOpenPicker(null)}
      />
      <PartPickerModal
        isOpen={openPicker === 'bit'}
        title="💠 Scegli Bit"
        items={bitItems}
        selectedId={selectedBitId}
        emptyText="Nessun bit nel tuo inventario"
        onSelect={setSelectedBitId}
        onClose={() => setOpenPicker(null)}
      />
    </>
  );
}

// ─── Slot button ──────────────────────────────────────────────────────────────

interface PartSlotProps {
  label: string;
  selectedItem: PickerItem | null;
  placeholder: string;
  onOpen: () => void;
}

function PartSlot({ label, selectedItem, placeholder, onOpen }: PartSlotProps) {
  return (
    <div className="part-slot">
      <p className="part-slot__label">{label}</p>
      <button className="part-slot__btn" onClick={onOpen} type="button">
        {selectedItem ? (
          <>
            <div className="part-slot__img-wrap">
              <img
                src={selectedItem.imageUrl}
                alt={selectedItem.name}
                className="part-slot__img"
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
              <span hidden>{selectedItem.fallbackEmoji}</span>
            </div>
            <div className="part-slot__info">
              <span className="part-slot__name">{selectedItem.name}</span>
              <span className={`catalog-card__type catalog-card__type--${selectedItem.type}`}>
                {selectedItem.type}
              </span>
            </div>
          </>
        ) : (
          <span className="part-slot__placeholder">{placeholder}</span>
        )}
        <span className="part-slot__chevron" aria-hidden>›</span>
      </button>
    </div>
  );
}
