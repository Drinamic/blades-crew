import { useEffect, useRef, useCallback } from 'react';

interface UsePollingOptions {
  interval?: number;  // ms, default 10000
  enabled?: boolean;
  immediate?: boolean;
}

/**
 * Polls a callback function at a given interval.
 * Automatically cleans up on unmount or when `enabled` becomes false.
 */
export function usePolling(
  callback: () => void | Promise<void>,
  { interval = 10_000, enabled = true, immediate = true }: UsePollingOptions = {},
) {
  const savedCallback = useRef(callback);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Always use latest callback without re-subscribing
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  const tick = useCallback(async () => {
    await savedCallback.current();
  }, []);

  useEffect(() => {
    if (!enabled) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (immediate) {
      tick();
    }

    timerRef.current = setInterval(tick, interval);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [enabled, interval, immediate, tick]);
}
