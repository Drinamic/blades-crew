/**
 * comboValidation.ts — PURE FUNCTIONS ONLY
 *
 * All functions are side-effect free and fully typed.
 * Suitable for use in hooks, components, and server-side logic.
 */

import { Combo } from '../types';

export const REQUIRED_COMBOS = 3;
export const LOCK_MINUTES_DEFAULT = 5;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function allUnique(items: string[]): boolean {
  return new Set(items).size === items.length;
}

// ─── Combo validation ─────────────────────────────────────────────────────────

/**
 * Returns true iff exactly REQUIRED_COMBOS combos are provided and none of
 * the blade / ratchet / bit catalog ids are duplicated across the set.
 *
 * Defensive: returns false if any part reference is missing.
 */
export function validateCombos(combos: Combo[]): boolean {
  if (combos.length !== REQUIRED_COMBOS) return false;

  // Guard against missing part references (defensive — backend may return partial data)
  if (
    combos.some(
      (c) =>
        !c.blade?.bladeCatalogId ||
        !c.racket?.racketCatalogId ||
        !c.bit?.bitCatalogId,
    )
  ) {
    return false;
  }

  return (
    allUnique(combos.map((c) => c.blade.bladeCatalogId)) &&
    allUnique(combos.map((c) => c.racket.racketCatalogId)) &&
    allUnique(combos.map((c) => c.bit.bitCatalogId))
  );
}

/**
 * Returns a localised list of validation error messages.
 * Empty array means the selection is valid.
 */
export function getComboValidationErrors(combos: Combo[]): string[] {
  const errors: string[] = [];

  if (combos.length !== REQUIRED_COMBOS) {
    errors.push(`Seleziona esattamente ${REQUIRED_COMBOS} combo (${combos.length}/${REQUIRED_COMBOS})`);
    return errors; // no point checking parts if count is wrong
  }

  if (
    combos.some(
      (c) =>
        !c.blade?.bladeCatalogId ||
        !c.racket?.racketCatalogId ||
        !c.bit?.bitCatalogId,
    )
  ) {
    errors.push('Alcune combo hanno componenti mancanti');
    return errors;
  }

  if (!allUnique(combos.map((c) => c.blade.bladeCatalogId))) {
    errors.push('Non puoi usare la stessa Blade in più combo');
  }
  if (!allUnique(combos.map((c) => c.racket.racketCatalogId))) {
    errors.push('Non puoi usare lo stesso Ratchet in più combo');
  }
  if (!allUnique(combos.map((c) => c.bit.bitCatalogId))) {
    errors.push('Non puoi usare lo stesso Bit in più combo');
  }

  return errors;
}

// ─── Lock logic ───────────────────────────────────────────────────────────────

/**
 * Returns true if registration is now closed.
 *
 * Registration closes `lockMinutes` minutes before `startDate`.
 * If `startDate` is absent or invalid, registration is considered open.
 */
export function isRegistrationLocked(
  startDate: string | undefined,
  lockMinutes = LOCK_MINUTES_DEFAULT,
): boolean {
  if (!startDate) return false;
  const lockAt = new Date(startDate).getTime() - lockMinutes * 60_000;
  if (Number.isNaN(lockAt)) return false;
  return Date.now() >= lockAt;
}

/**
 * Returns whole minutes remaining before registration closes,
 * or null if already locked or no start date is set.
 */
export function minutesUntilLock(
  startDate: string | undefined,
  lockMinutes = LOCK_MINUTES_DEFAULT,
): number | null {
  if (!startDate) return null;
  const lockAt = new Date(startDate).getTime() - lockMinutes * 60_000;
  if (Number.isNaN(lockAt)) return null;
  const diff = lockAt - Date.now();
  if (diff <= 0) return null;
  return Math.ceil(diff / 60_000);
}

// ─── Date helpers for the creation form ──────────────────────────────────────

/**
 * Combines a YYYY-MM-DD date string and an HH:MM time string into an ISO
 * datetime string in the LOCAL timezone.
 * Returns null if the inputs are empty or produce an invalid Date.
 */
export function combineDateTimeToISO(date: string, time: string): string | null {
  if (!date || !time) return null;
  const dt = new Date(`${date}T${time}`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

/**
 * Returns true iff the combined datetime is strictly in the future.
 */
export function isFutureDatetime(date: string, time: string): boolean {
  const iso = combineDateTimeToISO(date, time);
  if (!iso) return false;
  return new Date(iso).getTime() > Date.now();
}
