import { useBlades } from './useBlades';
import { useRackets } from './useRackets';
import { useTips } from './useTips';

/**
 * Thin wrapper that loads all three inventory lists in parallel.
 * Each underlying hook fetches on mount — data is ready before any
 * builder interaction.
 */
export function useInventory() {
  const { blades, loading: bladesLoading } = useBlades();
  const { rackets, loading: racketsLoading } = useRackets();
  const { tips, loading: tipsLoading } = useTips();

  return {
    blades,
    rackets,
    tips,
    loading: bladesLoading || racketsLoading || tipsLoading,
  };
}
