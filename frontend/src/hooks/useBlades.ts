import { useState, useCallback, useEffect } from 'react';
import { Blade } from '../types';
import { bladeService } from '../services/inventoryService';

interface UseBladesReturn {
  blades: Blade[];
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  addBlade: (bladeCatalogId: string) => Promise<void>;
  deleteBlade: (id: string) => Promise<void>;
}

export function useBlades(): UseBladesReturn {
  const [blades, setBlades] = useState<Blade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setError(false);
    try {
      const data = await bladeService.getMy();
      setBlades(data);
    } catch {
      setError(true);
      setBlades([]);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const addBlade = useCallback(async (bladeCatalogId: string) => {
    await bladeService.create(bladeCatalogId);
    await refresh();
  }, [refresh]);

  const deleteBlade = useCallback(async (id: string) => {
    let snapshot: Blade[] = [];
    setBlades(prev => { snapshot = prev; return prev.filter(b => b.id !== id); });
    try {
      await bladeService.delete(id);
    } catch (e) {
      setBlades(snapshot);
      throw e;
    }
  }, []);

  return { blades, loading, error, refresh, addBlade, deleteBlade };
}
