import { describe, it, expect } from 'vitest';
import { getDaySlotStatusesFromLocks } from './espaceService';
import type { CreneauLock } from '../types/app';

describe('getDaySlotStatusesFromLocks', () => {
  it('bloque tout si journée entière réservée', () => {
    const locks: CreneauLock[] = [
      { id: '1', ownerId: 'o', espaceId: 'e', reservationId: 'r', dateISO: '2026-12-01', creneau: 'journee' },
    ];
    const s = getDaySlotStatusesFromLocks(locks, '2026-12-01');
    expect(s.matin.disponible).toBe(false);
    expect(s.soir.disponible).toBe(false);
    expect(s.journee.disponible).toBe(false);
  });

  it('laisse soir disponible si seul matin réservé', () => {
    const locks: CreneauLock[] = [
      { id: '1', ownerId: 'o', espaceId: 'e', reservationId: 'r', dateISO: '2026-12-01', creneau: 'matin' },
    ];
    const s = getDaySlotStatusesFromLocks(locks, '2026-12-01');
    expect(s.matin.disponible).toBe(false);
    expect(s.soir.disponible).toBe(true);
  });
});
