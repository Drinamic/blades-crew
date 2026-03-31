import { useState, useCallback, useEffect } from 'react';
import { Bit } from '../types';
import { bitService } from '../services/inventoryService';

interface UseTipsReturn {
  tips: Bit[];
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  addTip: (tipCatalogId: string) => Promise<void>;
  deleteTip: (id: string) => Promise<void>;
}

export function useTips(): UseTipsReturn {
  const [tips, setTips] = useState<Bit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setError(false);
    try {
      const data = await bitService.getMy();
      setTips(data);
    } catch {
      setError(true);
      setTips([]);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const addTip = useCallback(async (tipCatalogId: string) => {
    await bitService.create(tipCatalogId);
    await refresh();
  }, [refresh]);

  const deleteTip = useCallback(async (id: string) => {
    let snapshot: Bit[] = [];
    setTips(prev => { snapshot = prev; return prev.filter(t => t.id !== id); });
    try {
      await bitService.delete(id);
    } catch (e) {
      setTips(snapshot);
      throw e;
    }
  }, []);

  return { tips, loading, error, refresh, addTip, deleteTip };
}
