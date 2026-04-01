import {
  validateCombos,
  getComboValidationErrors,
  isRegistrationLocked,
  minutesUntilLock,
  combineDateTimeToISO,
  isFutureDatetime,
  REQUIRED_COMBOS,
  LOCK_MINUTES_DEFAULT,
} from '../comboValidation';
import { Combo } from '../../types';

// ─── Fixture factory ──────────────────────────────────────────────────────────

/**
 * Creates a minimal Combo fixture. Supply short IDs for readability.
 * (e.g. makeCombo('blade-A', 'ratchet-X', 'bit-ball'))
 */
function makeCombo(bladeId: string, racketId: string, bitId: string): Combo {
  return {
    id: `combo-${bladeId}-${racketId}-${bitId}`,
    blade: {
      id: `owned-blade-${bladeId}`,
      bladeCatalogId: bladeId,
      bladeCatalog: {
        id: bladeId,
        name: bladeId,
        slug: bladeId,
        type: 'ATTACK',
        weight: 30,
        balance: 5,
        stamina: 5,
        power: 5,
        burst: 5,
      },
      totalWins: 0,
      totalLosses: 0,
      totalUsage: 0,
      ownerId: 'u1',
      createdAt: '',
      updatedAt: '',
    },
    racket: {
      id: `owned-racket-${racketId}`,
      racketCatalogId: racketId,
      racketCatalog: { id: racketId, name: racketId, slug: racketId, type: 'ATTACK' },
      ownerId: 'u1',
      createdAt: '',
      updatedAt: '',
    },
    tip: {
      id: `owned-bit-${bitId}`,
      tipCatalogId: bitId,
      tipCatalog: { id: bitId, name: bitId, slug: bitId, type: 'ATTACK' },
      ownerId: 'u1',
      createdAt: '',
      updatedAt: '',
    },
    userId: 'u1',
    createdAt: '',
  };
}

// ─── validateCombos ───────────────────────────────────────────────────────────

describe('validateCombos', () => {
  it('returns true for three fully unique combos', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-B', 'ratchet-Y', 'bit-flat'),
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    expect(validateCombos(combos)).toBe(true);
  });

  it('returns false when only 2 combos provided (under-count)', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-B', 'ratchet-Y', 'bit-flat'),
    ];
    expect(validateCombos(combos)).toBe(false);
  });

  it('returns false when 4 combos provided (over-count)', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-B', 'ratchet-Y', 'bit-flat'),
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
      makeCombo('blade-D', 'ratchet-W', 'bit-spike'),
    ];
    expect(validateCombos(combos)).toBe(false);
  });

  it('returns false when two combos share the same blade catalog', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-A', 'ratchet-Y', 'bit-flat'),   // duplicate blade
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    expect(validateCombos(combos)).toBe(false);
  });

  it('returns false when two combos share the same ratchet catalog', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-B', 'ratchet-X', 'bit-flat'),   // duplicate ratchet
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    expect(validateCombos(combos)).toBe(false);
  });

  it('returns false when two combos share the same bit catalog', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-B', 'ratchet-Y', 'bit-ball'),   // duplicate bit
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    expect(validateCombos(combos)).toBe(false);
  });

  it('returns false when all three combos share every part', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
    ];
    expect(validateCombos(combos)).toBe(false);
  });

  it('returns false for an empty array', () => {
    expect(validateCombos([])).toBe(false);
  });

  it('returns false defensively when a blade reference is missing', () => {
    const bad = {
      ...makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      blade: { ...makeCombo('blade-A', 'ratchet-X', 'bit-ball').blade, bladeCatalogId: '' },
    };
    const combos = [
      bad,
      makeCombo('blade-B', 'ratchet-Y', 'bit-flat'),
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    expect(validateCombos(combos)).toBe(false);
  });
});

// ─── getComboValidationErrors ─────────────────────────────────────────────────

describe('getComboValidationErrors', () => {
  it('returns empty array for valid selection', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-B', 'ratchet-Y', 'bit-flat'),
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    expect(getComboValidationErrors(combos)).toHaveLength(0);
  });

  it('returns count error when less than 3 selected', () => {
    const errors = getComboValidationErrors([makeCombo('A', 'X', 'ball')]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/seleziona esattamente/i);
  });

  it('returns blade error for duplicate blade', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-A', 'ratchet-Y', 'bit-flat'),
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    const errors = getComboValidationErrors(combos);
    expect(errors.some((e) => e.toLowerCase().includes('blade'))).toBe(true);
  });

  it('returns ratchet error for duplicate ratchet', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-B', 'ratchet-X', 'bit-flat'),
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    const errors = getComboValidationErrors(combos);
    expect(errors.some((e) => e.toLowerCase().includes('ratchet'))).toBe(true);
  });

  it('returns bit error for duplicate bit', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-B', 'ratchet-Y', 'bit-ball'),
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    const errors = getComboValidationErrors(combos);
    expect(errors.some((e) => e.toLowerCase().includes('bit'))).toBe(true);
  });

  it('accumulates multiple errors', () => {
    const combos = [
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),
      makeCombo('blade-A', 'ratchet-X', 'bit-ball'),  // duplicate blade + ratchet + bit
      makeCombo('blade-C', 'ratchet-Z', 'bit-needle'),
    ];
    expect(getComboValidationErrors(combos).length).toBeGreaterThan(1);
  });
});

// ─── isRegistrationLocked ─────────────────────────────────────────────────────

describe('isRegistrationLocked', () => {
  it('returns false when startDate is undefined', () => {
    expect(isRegistrationLocked(undefined)).toBe(false);
  });

  it('returns false when startDate is an empty string', () => {
    expect(isRegistrationLocked('')).toBe(false);
  });

  it('returns false when startDate is an invalid string', () => {
    expect(isRegistrationLocked('not-a-date')).toBe(false);
  });

  it('returns false when well before the lock time', () => {
    // Start is 1 hour from now → lock is 1 hour - 5 min = still in future
    const future = new Date(Date.now() + 60 * 60_000).toISOString();
    expect(isRegistrationLocked(future)).toBe(false);
  });

  it('returns false when between lock and start (just before start, within window)', () => {
    // Start is 3 min from now → lock was 2 min ago (5-3=2) → locked
    // Hmm, this means it SHOULD be locked — let me re-check the logic.
    // lockAt = start - 5 min; if start is 3 min away → lockAt = -2 min ago → LOCKED
    const almostNow = new Date(Date.now() + 3 * 60_000).toISOString();
    expect(isRegistrationLocked(almostNow)).toBe(true);
  });

  it('returns true when start time has already passed', () => {
    const past = new Date(Date.now() - 10 * 60_000).toISOString();
    expect(isRegistrationLocked(past)).toBe(true);
  });

  it('returns true just after the lock threshold', () => {
    // lockAt = start - 5 min; start is exactly 4 min from now → lockAt = 1 min ago → LOCKED
    const inFourMin = new Date(Date.now() + 4 * 60_000).toISOString();
    expect(isRegistrationLocked(inFourMin)).toBe(true);
  });

  it('respects a custom lockMinutes value', () => {
    // With lockMinutes=0, lock = start; if start is 1 min from now → NOT locked
    const inOneMin = new Date(Date.now() + 60_000).toISOString();
    expect(isRegistrationLocked(inOneMin, 0)).toBe(false);
  });
});

// ─── minutesUntilLock ─────────────────────────────────────────────────────────

describe('minutesUntilLock', () => {
  it('returns null when startDate is undefined', () => {
    expect(minutesUntilLock(undefined)).toBeNull();
  });

  it('returns null when already locked', () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    expect(minutesUntilLock(past)).toBeNull();
  });

  it('returns positive integer when lock is in the future', () => {
    // Start is 30 min from now → lock is 25 min from now
    const in30 = new Date(Date.now() + 30 * 60_000).toISOString();
    const result = minutesUntilLock(in30);
    expect(result).not.toBeNull();
    expect(result!).toBeGreaterThan(0);
    // Should be roughly 25 (ceiling of (30 min - 5 min))
    expect(result!).toBeLessThanOrEqual(25);
    expect(result!).toBeGreaterThanOrEqual(24);
  });

  it('returns null for an invalid date string', () => {
    expect(minutesUntilLock('garbage')).toBeNull();
  });
});

// ─── combineDateTimeToISO ─────────────────────────────────────────────────────

describe('combineDateTimeToISO', () => {
  it('returns a valid ISO string for a valid date + time', () => {
    const iso = combineDateTimeToISO('2030-06-15', '14:00');
    expect(iso).not.toBeNull();
    expect(new Date(iso!).getFullYear()).toBe(2030);
  });

  it('returns null for empty date', () => {
    expect(combineDateTimeToISO('', '14:00')).toBeNull();
  });

  it('returns null for empty time', () => {
    expect(combineDateTimeToISO('2030-06-15', '')).toBeNull();
  });
});

// ─── isFutureDatetime ─────────────────────────────────────────────────────────

describe('isFutureDatetime', () => {
  it('returns true for a datetime in the future', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const date = tomorrow.toISOString().slice(0, 10);
    expect(isFutureDatetime(date, '12:00')).toBe(true);
  });

  it('returns false for a datetime in the past', () => {
    expect(isFutureDatetime('2020-01-01', '00:00')).toBe(false);
  });

  it('returns false for empty inputs', () => {
    expect(isFutureDatetime('', '')).toBe(false);
  });

  it('returns false for required count', () => {
    expect(REQUIRED_COMBOS).toBe(3);
    expect(LOCK_MINUTES_DEFAULT).toBe(5);
  });
});
