import { useState, useCallback } from 'react';
import { BitCatalog } from '../types';
import { bitCatalogService } from '../services/inventoryService';

interface UseBitCatalogReturn {
  catalog: BitCatalog[];
  loading: boolean;
  fetch: () => Promise<void>;
}

/**
 * Carica il catalogo globale dei bit (GET /catalog/bits).
 * Non fa il fetch automaticamente — chiama `fetch()` al momento opportuno.
 */
export function useBitCatalog(): UseBitCatalogReturn {
  const [catalog, setCatalog] = useState<BitCatalog[]>([]);
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const data = await bitCatalogService.getAll();
      setCatalog(data);
    } finally {
      setLoading(false);
    }
  }, []);

  return { catalog, loading, fetch };
}
