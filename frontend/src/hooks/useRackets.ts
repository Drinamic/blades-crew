import { useState, useCallback, useEffect } from 'react';
import { Racket } from '../types';
import { racketService } from '../services/inventoryService';

interface UseRacketsReturn {
  rackets: Racket[];
  loading: boolean;
  refresh: () => Promise<void>;
  addRacket: (racketCatalogId: string) => Promise<void>;
}

export function useRackets(): UseRacketsReturn {
  const [rackets, setRackets] = useState<Racket[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await racketService.getMy();
    console.log('Rackets fetched:', data.length);
    setRackets(data);
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const addRacket = useCallback(async (racketCatalogId: string) => {
    await racketService.create(racketCatalogId);
    await refresh();
  }, [refresh]);

  return { rackets, loading, refresh, addRacket };
}
