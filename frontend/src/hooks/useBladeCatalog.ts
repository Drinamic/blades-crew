import { useState, useCallback } from 'react';
import { BladeCatalog } from '../types';
import { bladeCatalogService } from '../services/inventoryService';

interface UseBladeCatalogReturn {
  catalog: BladeCatalog[];
  loading: boolean;
  fetch: () => Promise<void>;
}

/**
 * Carica il catalogo globale delle blade (GET /catalog/blades).
 * Non fa il fetch automaticamente — chiama `fetch()` al momento opportuno
 * (es. apertura modale) per evitare richieste inutili.
 */
export function useBladeCatalog(): UseBladeCatalogReturn {
  const [catalog, setCatalog] = useState<BladeCatalog[]>([]);
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const data = await bladeCatalogService.getAll();
      setCatalog(data);
    } finally {
      setLoading(false);
    }
  }, []);

  return { catalog, loading, fetch };
}
