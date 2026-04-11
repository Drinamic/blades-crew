import { useEffect, useState } from 'react';
import { Spinner } from '../ui';
import { getAssetUrl } from '../../lib/storage';
import { Portal } from '../../lib/portal';
import '../AddBladeModal/AddBladeModal.css';

export interface CatalogEntry {
  id: string;
  name: string;
  slug: string;
  type: string;
}

interface AddCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  catalog: CatalogEntry[];
  catalogLoading: boolean;
  bucket: string; // MinIO bucket name, e.g. 'rackets'
  imageFallback: string; // emoji shown when image fails
  onFetchCatalog: () => void;
  onAdd: (itemId: string) => Promise<void>;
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

export function AddCatalogModal({
  isOpen,
  onClose,
  title,
  catalog,
  catalogLoading,
  bucket,
  imageFallback,
  onFetchCatalog,
  onAdd,
}: AddCatalogModalProps) {
  const [adding, setAdding] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (isOpen && catalog.length === 0) {
      onFetchCatalog();
    }
  }, [isOpen, catalog.length, onFetchCatalog]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  // Reset search when modal closes
  useEffect(() => {
    if (!isOpen) setSearch('');
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = catalog.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()),
  );

  const handleAdd = async (item: CatalogEntry) => {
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
        <div className="modal__header">
          <h2 className="modal__title">{title}</h2>
          <button className="modal__close" onClick={onClose} aria-label="Chiudi">✕</button>
        </div>

        <div className="modal__search">
          <input
            type="search"
            className="modal__search-input"
            placeholder="Cerca…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>

        <div className="modal__body">
          {catalogLoading ? (
            <div className="modal__loading"><Spinner size="lg" /></div>
          ) : catalog.length === 0 ? (
            <p className="modal__empty">Catalogo non disponibile.</p>
          ) : filtered.length === 0 ? (
            <p className="modal__empty">Nessun elemento trovato.</p>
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
                      src={getAssetUrl(bucket, item.slug)}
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
                    <span className="catalog-card__image-fallback" hidden>{imageFallback}</span>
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
