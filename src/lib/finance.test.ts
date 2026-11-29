import { describe, it, expect } from 'vitest';
import { computeReservationFinances } from './espaceService';
import type { Reservation, Paiement } from '../types/app';

const reservation: Reservation = {
  id: 'r1',
  ownerId: 'o1',
  espaceId: 'e1',
  dateISO: '2026-12-01',
  creneau: 'soir',
  statut: 'confirme',
  optionExpireLe: '',
  typeEvenement: 'Mariage',
  clientId: 'c1',
  clientNom: 'Test',
  clientTelephone: '+223 70 00 00 00',
  clientQuartier: 'Bamako',
  clientLat: 12.6,
  clientLng: -8.0,
  prixConvenu: 250000,
  caution: 50000,
  notes: '',
};

const paiements: Paiement[] = [
  {
    id: 'p1',
    ownerId: 'o1',
    espaceId: 'e1',
    reservationId: 'r1',
    clientNom: 'Test',
    clientTelephone: '+223 70 00 00 00',
    dateEvenementISO: '2026-12-01',
    type: 'acompte',
    montant: 100000,
    datePaiementISO: '2026-11-01',
    modePaiement: 'especes',
    reference: '',
    numeroRecu: 'REC-261101-ABCD',
  },
  {
    id: 'p2',
    ownerId: 'o1',
    espaceId: 'e1',
    reservationId: 'r1',
    clientNom: 'Test',
    clientTelephone: '+223 70 00 00 00',
    dateEvenementISO: '2026-12-01',
    type: 'caution_recue',
    montant: 50000,
    datePaiementISO: '2026-11-02',
    modePaiement: 'especes',
    reference: '',
    numeroRecu: 'REC-261102-EFGH',
  },
];

describe('computeReservationFinances', () => {
  it('calcule le reste à payer et la caution détenue', () => {
    const fin = computeReservationFinances(reservation, paiements);
    expect(fin.totalPayeLocation).toBe(100000);
    expect(fin.resteAPayer).toBe(150000);
    expect(fin.cautionDetenue).toBe(50000);
  });
});
