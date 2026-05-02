import { useCallback, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export type SwCheckResult = 'updated' | 'current' | 'offline';

/**
 * Gestisce il ciclo di vita degli aggiornamenti del Service Worker.
 *
 * Flusso:
 *   1. Al mount, useRegisterSW registra il SW e imposta needRefresh=true
 *      se c'è già un SW in attesa (tab aperta durante un deploy).
 *   2. checkForUpdates() forza una fetch del SW dal server.
 *      – Se il SW scaricato è diverso da quello attivo → installa e aspetta
 *        che raggiunga lo stato "installed" → needRefresh=true → 'updated'.
 *      – Se uguale → 'current'.
 *      – Se offline → 'offline'.
 *   3. updateNow() invia SKIP_WAITING al SW in attesa e ricarica la pagina.
 *      vite-plugin-pwa con registerType:'prompt' gestisce questo internamente.
 */
export function useSwUpdate() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(reg) {
      if (!reg) return;
      registrationRef.current = reg;
      // SW già in attesa al momento del mount (tab era aperta durante il deploy)
      if (reg.waiting) setNeedRefresh(true);
    },
    onNeedRefresh() {
      setNeedRefresh(true);
    },
  });

  const checkForUpdates = useCallback(async (): Promise<SwCheckResult> => {
    const reg = registrationRef.current;
    if (!reg) return 'current';

    // Già un aggiornamento in attesa
    if (reg.waiting) {
      setNeedRefresh(true);
      return 'updated';
    }

    try {
      const updated = await reg.update();

      // Nuovo SW già in stato "waiting" dopo la fetch
      if (updated.waiting) {
        setNeedRefresh(true);
        return 'updated';
      }

      // Nuovo SW in installazione: aspetta che raggiunga "installed"
      if (updated.installing) {
        return new Promise<SwCheckResult>((resolve) => {
          const sw = updated.installing!;

          const onChange = () => {
            if (sw.state === 'installed') {
              sw.removeEventListener('statechange', onChange);
              setNeedRefresh(true);
              resolve('updated');
            } else if (sw.state === 'redundant') {
              sw.removeEventListener('statechange', onChange);
              resolve('current');
            }
          };

          sw.addEventListener('statechange', onChange);

          // Timeout di sicurezza: 8 secondi
          setTimeout(() => {
            sw.removeEventListener('statechange', onChange);
            resolve(updated.waiting ? 'updated' : 'current');
          }, 8_000);
        });
      }
    } catch {
      // Fetch del SW fallita (offline o errore di rete)
      return 'offline';
    }

    return 'current';
  }, [setNeedRefresh]);

  /** Attiva il nuovo SW (skipWaiting) e ricarica la pagina. */
  const updateNow = useCallback(() => {
    updateServiceWorker(true);
  }, [updateServiceWorker]);

  return { needRefresh, checkForUpdates, updateNow };
}
