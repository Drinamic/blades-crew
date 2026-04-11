import { useState, useCallback } from 'react';
import { RacketCatalog } from '../types';
import { racketCatalogService } from '../services/inventoryService';

interface UseRacketCatalogReturn {
  catalog: RacketCatalog[];
  loading: boolean;
  fetch: () => Promise<void>;
}

/**
 * Carica il catalogo globale dei racket (GET /catalog/rackets).
 * Non fa il fetch automaticamente — chiama `fetch()` al momento opportuno.
 */
export function useRacketCatalog(): UseRacketCatalogReturn {
  const [catalog, setCatalog] = useState<RacketCatalog[]>([]);
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const data = await racketCatalogService.getAll();
      setCatalog(data);
    } finally {
      setLoading(false);
    }
  }, []);

  return { catalog, loading, fetch };
}
