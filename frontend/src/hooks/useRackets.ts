import { useState, useCallback, useEffect } from 'react';
import { Racket } from '../types';
import { racketService } from '../services/inventoryService';

interface UseRacketsReturn {
  rackets: Racket[];
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  addRacket: (racketCatalogId: string) => Promise<void>;
  deleteRacket: (id: string) => Promise<void>;
}

export function useRackets(): UseRacketsReturn {
  const [rackets, setRackets] = useState<Racket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setError(false);
    try {
      const data = await racketService.getMy();
      setRackets(data);
    } catch {
      setError(true);
      setRackets([]);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const addRacket = useCallback(async (racketCatalogId: string) => {
    await racketService.create(racketCatalogId);
    await refresh();
  }, [refresh]);

  const deleteRacket = useCallback(async (id: string) => {
    let snapshot: Racket[] = [];
    setRackets(prev => { snapshot = prev; return prev.filter(r => r.id !== id); });
    try {
      await racketService.delete(id);
    } catch (e) {
      setRackets(snapshot);
      throw e;
    }
  }, []);

  return { rackets, loading, error, refresh, addRacket, deleteRacket };
}
