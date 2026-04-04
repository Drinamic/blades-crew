import { useState, useCallback, useEffect } from 'react';
import { Bit } from '../types';
import { bitService } from '../services/inventoryService';

interface UseBitsReturn {
  bits: Bit[];
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  addBit: (bitCatalogId: string) => Promise<void>;
  deleteBit: (id: string) => Promise<void>;
}

export function useBits(): UseBitsReturn {
  const [bits, setBits] = useState<Bit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setError(false);
    try {
      const data = await bitService.getMy();
      setBits(data);
    } catch {
      setError(true);
      setBits([]);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const addBit = useCallback(async (bitCatalogId: string) => {
    await bitService.create(bitCatalogId);
    await refresh();
  }, [refresh]);

  const deleteBit = useCallback(async (id: string) => {
    let snapshot: Bit[] = [];
    setBits(prev => { snapshot = prev; return prev.filter(b => b.id !== id); });
    try {
      await bitService.delete(id);
    } catch (e) {
      setBits(snapshot);
      throw e;
    }
  }, []);

  return { bits, loading, error, refresh, addBit, deleteBit };
}
