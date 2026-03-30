import { useState, useCallback } from 'react';
import { TipCatalog } from '../types';
import { tipCatalogService } from '../services/inventoryService';

interface UseTipCatalogReturn {
  catalog: TipCatalog[];
  loading: boolean;
  fetch: () => Promise<void>;
}

/**
 * Carica il catalogo globale dei tip (GET /catalog/tips).
 * Non fa il fetch automaticamente — chiama `fetch()` al momento opportuno.
 */
export function useTipCatalog(): UseTipCatalogReturn {
  const [catalog, setCatalog] = useState<TipCatalog[]>([]);
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const data = await tipCatalogService.getAll();
      setCatalog(data);
    } finally {
      setLoading(false);
    }
  }, []);

  return { catalog, loading, fetch };
}
