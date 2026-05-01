import { useState, useEffect } from 'react';
import { Portal } from '../../lib/portal';
import '../AddBladeModal/AddBladeModal.css';
import './PartPickerModal.css';

export interface PickerItem {
  id: string;
  name: string;
  type: string;
  imageUrl: string;
  fallbackEmoji: string;
}

interface PartPickerModalProps {
  isOpen: boolean;
  title: string;
  items: PickerItem[];
  selectedId: string | null;
  emptyText: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function PartPickerModal({
  isOpen,
  title,
  items,
  selectedId,
  emptyText,
  onSelect,
  onClose,
}: PartPickerModalProps) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) { setSearch(''); return; }
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = search.trim()
    ? items.filter((item) =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.type.toLowerCase().includes(search.toLowerCase()),
      )
    : items;

  const handleSelect = (id: string) => {
    onSelect(id);
    onClose();
  };

  return (
    <Portal>
      <div
        className="modal-backdrop modal-backdrop--picker"
        onClick={onClose}
        role="dialog"
        aria-modal
      >
        <div className="modal modal--picker" onClick={(e) => e.stopPropagation()}>
          <div className="modal__header">
            <h2 className="modal__title">{title}</h2>
            <button className="modal__close" onClick={onClose} aria-label="Chiudi">✕</button>
          </div>

          {items.length > 4 && (
            <div className="modal__search">
              <input
                className="modal__search-input"
                type="search"
                placeholder="Cerca..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </div>
          )}

          <div className="modal__body">
            {filtered.length === 0 ? (
              <p className="picker-empty">{search ? 'Nessun risultato.' : emptyText}</p>
            ) : (
              <div className="picker-grid">
                {filtered.map((item) => (
                  <button
                    key={item.id}
                    className={`catalog-card ${selectedId === item.id ? 'catalog-card--selected' : ''}`}
                    onClick={() => handleSelect(item.id)}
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
                      <span className="catalog-card__image-fallback" hidden>
                        {item.fallbackEmoji}
                      </span>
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
        </div>
      </div>
    </Portal>
  );
}
