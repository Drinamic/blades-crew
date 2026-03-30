import { useState, useCallback, useEffect } from 'react';
import { Bit } from '../types';
import { bitService } from '../services/inventoryService';

interface UseTipsReturn {
  tips: Bit[];
  loading: boolean;
  refresh: () => Promise<void>;
}

export function useTips(): UseTipsReturn {
  const [tips, setTips] = useState<Bit[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await bitService.getMy();
    console.log('Tips fetched:', data.length);
    setTips(data);
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  return { tips, loading, refresh };
}
