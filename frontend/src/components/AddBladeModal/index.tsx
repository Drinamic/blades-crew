import { useEffect, useState } from 'react';
import { BladeCatalog } from '../../types';
import { useBladeCatalog } from '../../hooks/useBladeCatalog';
import { Spinner } from '../ui';
import { getAssetUrl } from '../../lib/storage';
import { Portal } from '../../lib/portal';
import './AddBladeModal.css';

interface AddBladeModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Chiamato dopo aver aggiunto con successo una blade */
  onAdd: (bladeCatalogId: string) => Promise<void>;
}

const TYPE_CLASS: Record<string, string> = {
  ATTACK:  'catalog-card__type--attack',
  DEFENSE: 'catalog-card__type--defense',
  STAMINA: 'catalog-card__type--stamina',
  BALANCE: 'catalog-card__type--balance',
  EXTREME: 'catalog-card__type--extreme',
};

const TYPE_LABEL: Record<string, string> = {
  ATTACK:  'Attack',
  DEFENSE: 'Defense',
  STAMINA: 'Stamina',
  BALANCE: 'Balance',
  EXTREME: 'Extreme',
};

export function AddBladeModal({ isOpen, onClose, onAdd }: AddBladeModalProps) {
  const { catalog, loading, fetch } = useBladeCatalog();
  const [adding, setAdding] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Fetch catalogo alla prima apertura
  useEffect(() => {
    if (isOpen && catalog.length === 0) {
      fetch();
    }
  }, [isOpen, catalog.length, fetch]);

  // Reset search when modal closes
  useEffect(() => {
    if (!isOpen) setSearch('');
  }, [isOpen]);

  // Chiudi con ESC
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = catalog.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()),
  );

  const handleAdd = async (item: BladeCatalog) => {
    if (adding) return;
    setAdding(item.id);
    try {
      await onAdd(item.id);
      onClose();
    } catch {
      // interceptor already showed the error toast; keep modal open
    } finally {
      setAdding(null);
    }
  };

  return (
    <Portal>
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal__header">
          <h2 className="modal__title">Aggiungi Blade</h2>
          <button className="modal__close" onClick={onClose} aria-label="Chiudi">✕</button>
        </div>

        {/* Search */}
        <div className="modal__search">
          <input
            type="search"
            className="modal__search-input"
            placeholder="Cerca blade…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>

        {/* Content */}
        <div className="modal__body">
          {loading ? (
            <div className="modal__loading"><Spinner size="lg" /></div>
          ) : catalog.length === 0 ? (
            <p className="modal__empty">Catalogo non disponibile.</p>
          ) : filtered.length === 0 ? (
            <p className="modal__empty">Nessuna blade trovata.</p>
          ) : (
            <div className="catalog-grid">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  className={`catalog-card ${adding === item.id ? 'catalog-card--adding' : ''}`}
                  onClick={() => handleAdd(item)}
                  disabled={!!adding}
                >
                  <div className="catalog-card__image-wrap">
                    <img
                      src={getAssetUrl('blades', item.slug)}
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
                    <span className="catalog-card__image-fallback" hidden>⚔️</span>
                  </div>
                  <p className="catalog-card__name">{item.name}</p>
                  <span className={`catalog-card__type ${TYPE_CLASS[item.type] ?? ''}`}>
                    {TYPE_LABEL[item.type] ?? item.type}
                  </span>
                  {adding === item.id && (
                    <div className="catalog-card__overlay"><Spinner size="sm" /></div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
    </Portal>
  );
}
