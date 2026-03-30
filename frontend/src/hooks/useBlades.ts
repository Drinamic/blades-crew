import { useState, useCallback, useEffect } from 'react';
import { Blade } from '../types';
import { bladeService } from '../services/inventoryService';

interface UseBladesReturn {
  blades: Blade[];
  loading: boolean;
  refresh: () => Promise<void>;
  addBlade: (bladeCatalogId: string) => Promise<void>;
}

/**
 * Gestisce l'inventario blade dell'utente.
 * - Carica le blade al mount.
 * - Espone `addBlade` per aggiungere una blade dal catalogo e ricaricare.
 */
export function useBlades(): UseBladesReturn {
  const [blades, setBlades] = useState<Blade[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await bladeService.getMy();
    console.log('Blades fetched:', data.length);
    setBlades(data);
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const addBlade = useCallback(async (bladeCatalogId: string) => {
    await bladeService.create(bladeCatalogId);
    await refresh();
  }, [refresh]);

  return { blades, loading, refresh, addBlade };
}
