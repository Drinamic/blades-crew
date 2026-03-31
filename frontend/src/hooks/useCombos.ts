import { useState, useCallback, useEffect } from 'react';
import { Combo, CreateComboPayload } from '../types';
import { comboService } from '../services/comboService';

interface UseCombosReturn {
  combos: Combo[];
  loading: boolean;
  error: boolean;
  refresh: () => Promise<void>;
  createCombo: (payload: CreateComboPayload) => Promise<Combo>;
  deleteCombo: (id: string) => Promise<void>;
}

export function useCombos(): UseCombosReturn {
  const [combos, setCombos] = useState<Combo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setError(false);
    try {
      const data = await comboService.getMy();
      setCombos(data);
    } catch {
      setError(true);
      setCombos([]);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const createCombo = useCallback(async (payload: CreateComboPayload): Promise<Combo> => {
    const created = await comboService.create(payload);
    // Append optimistically — full object returned by server
    setCombos(prev => [...prev, created]);
    return created;
  }, []);

  const deleteCombo = useCallback(async (id: string) => {
    let snapshot: Combo[] = [];
    setCombos(prev => { snapshot = prev; return prev.filter(c => c.id !== id); });
    try {
      await comboService.delete(id);
    } catch (e) {
      setCombos(snapshot);
      throw e;
    }
  }, []);

  return { combos, loading, error, refresh, createCombo, deleteCombo };
}
