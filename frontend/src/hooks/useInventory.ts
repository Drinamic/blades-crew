import { useBlades } from './useBlades';
import { useRackets } from './useRackets';
import { useBits } from './useBits';

/**
 * Thin wrapper that loads all three inventory lists in parallel.
 * Each underlying hook fetches on mount — data is ready before any
 * builder interaction.
 */
export function useInventory() {
  const { blades, loading: bladesLoading } = useBlades();
  const { rackets, loading: racketsLoading } = useRackets();
  const { bits, loading: bitsLoading } = useBits();

  return {
    blades,
    rackets,
    bits,
    loading: bladesLoading || racketsLoading || bitsLoading,
  };
}
