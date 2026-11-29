import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import type {
  Client,
  CreneauLock,
  CreneauType,
  DemandeInput,
  DemandeReservation,
  Espace,
  EspaceInput,
  Paiement,
  PaiementInput,
  Reservation,
  ReservationInput,
} from '../types/app';

function requireDb() {
  if (!db) {
    throw new Error('Firebase n’est pas encore configuré.');
  }
  return db;
}

export interface SlotStatus {
  creneau: CreneauType;
  disponible: boolean;
  raison: string;
}

export function getDaySlotStatusesFromLocks(
  locks: CreneauLock[],
  dateISO: string
): Record<CreneauType, SlotStatus> {
  const dayLocks = locks.filter((l) => l.dateISO === dateISO);
  const hasMatin = dayLocks.some((l) => l.creneau === 'matin');
  const hasSoir = dayLocks.some((l) => l.creneau === 'soir');
  const hasJournee = dayLocks.some((l) => l.creneau === 'journee');

  return {
    matin: {
      creneau: 'matin',
      disponible: !hasMatin && !hasJournee,
      raison: hasJournee || hasMatin ? 'Occupé' : 'Disponible',
    },
    soir: {
      creneau: 'soir',
      disponible: !hasSoir && !hasJournee,
      raison: hasJournee || hasSoir ? 'Occupé' : 'Disponible',
    },
    journee: {
      creneau: 'journee',
      disponible: !hasJournee && !hasMatin && !hasSoir,
      raison: hasJournee || hasMatin || hasSoir ? 'Occupé' : 'Disponible',
    },
  };
}

export function getDaySlotStatuses(
  reservations: Reservation[],
  dateISO: string,
  excludeReservationId?: string
): Record<CreneauType, SlotStatus & { blockingReservation: Reservation | null }> {
  const active = reservations.filter(
    (r) =>
      r.dateISO === dateISO &&
      r.statut !== 'annulee' &&
      r.id !== excludeReservationId
  );

  const matinRes = active.find((r) => r.creneau === 'matin') ?? null;
  const soirRes = active.find((r) => r.creneau === 'soir') ?? null;
  const journeeRes = active.find((r) => r.creneau === 'journee') ?? null;

  return {
    matin: {
      creneau: 'matin',
      disponible: !matinRes && !journeeRes,
      blockingReservation: matinRes ?? journeeRes,
      raison: journeeRes
        ? 'Journée entière réservée'
        : matinRes
        ? `${matinRes.statut === 'confirme' ? 'Confirmé' : 'Option'} · ${matinRes.clientNom}`
        : 'Disponible',
    },
    soir: {
      creneau: 'soir',
      disponible: !soirRes && !journeeRes,
      blockingReservation: soirRes ?? journeeRes,
      raison: journeeRes
        ? 'Journée entière réservée'
        : soirRes
        ? `${soirRes.statut === 'confirme' ? 'Confirmé' : 'Option'} · ${soirRes.clientNom}`
        : 'Disponible',
    },
    journee: {
      creneau: 'journee',
      disponible: !journeeRes && !matinRes && !soirRes,
      blockingReservation: journeeRes ?? matinRes ?? soirRes,
      raison: journeeRes
        ? `${journeeRes.statut === 'confirme' ? 'Confirmé' : 'Option'} · ${journeeRes.clientNom}`
        : matinRes || soirRes
        ? 'Créneau déjà pris ce jour'
        : 'Disponible',
    },
  };
}

function getConflictingSlotKeys(dateISO: string, creneau: CreneauType): string[] {
  if (creneau === 'matin') return [`${dateISO}_matin`, `${dateISO}_journee`];
  if (creneau === 'soir') return [`${dateISO}_soir`, `${dateISO}_journee`];
  return [`${dateISO}_journee`, `${dateISO}_matin`, `${dateISO}_soir`];
}

// ---------- ESPACES ----------

export async function listPublicEspaces(): Promise<Espace[]> {
  const firestore = requireDb();
  const q = query(collection(firestore, 'espaces'), where('actif', '==', true));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Espace, 'id'>) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

export async function listOwnerEspaces(ownerId: string): Promise<Espace[]> {
  const firestore = requireDb();
  const q = query(collection(firestore, 'espaces'), where('ownerId', '==', ownerId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Espace, 'id'>) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

export async function createEspace(ownerId: string, input: EspaceInput): Promise<Espace> {
  const firestore = requireDb();
  const ref = doc(collection(firestore, 'espaces'));
  const sanitized = sanitizeEspaceInput(ownerId, input);
  await setDoc(ref, {
    ...sanitized,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { id: ref.id, ...sanitized };
}

export async function updateEspace(
  ownerId: string,
  existing: Espace,
  input: EspaceInput
): Promise<Espace> {
  const firestore = requireDb();
  const ref = doc(firestore, 'espaces', existing.id);
  const sanitized = sanitizeEspaceInput(ownerId, input);
  await updateDoc(ref, {
    ...sanitized,
    updatedAt: serverTimestamp(),
  });
  return {
    id: existing.id,
    ...sanitized,
    createdAt: existing.createdAt,
  };
}

function sanitizeEspaceInput(ownerId: string, input: EspaceInput): Omit<Espace, 'id'> {
  return {
    ownerId,
    nom: input.nom.trim(),
    categorie: input.categorie,
    quartier: input.quartier.trim(),
    description: input.description.trim(),
    telephone: input.telephone.trim(),
    capacite: Math.max(1, Math.round(input.capacite)),
    tarifStandard: Math.max(0, Math.round(input.tarifStandard)),
    cautionStandard: Math.max(0, Math.round(input.cautionStandard)),
    lat: Number(input.lat),
    lng: Number(input.lng),
    photos: input.photos.slice(0, 4),
    actif: Boolean(input.actif),
  };
}

// ---------- DISPONIBILITÉS & DEMANDES CLIENTS ----------

export async function listPublicCreneauxForEspace(espaceId: string): Promise<CreneauLock[]> {
  const firestore = requireDb();
  const snap = await getDocs(collection(firestore, 'espaces', espaceId, 'creneaux'));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CreneauLock, 'id'>) }));
}

export async function submitDemandeClient(
  espace: Espace,
  input: DemandeInput
): Promise<DemandeReservation> {
  const firestore = requireDb();
  const locks = await listPublicCreneauxForEspace(espace.id);
  const statuses = getDaySlotStatusesFromLocks(locks, input.dateISO);
  if (!statuses[input.creneau].disponible) {
    throw new Error('Ce créneau vient d’être réservé. Choisissez une autre date ou un autre créneau.');
  }

  const ref = doc(collection(firestore, 'espaces', espace.id, 'demandes'));
  const payload: Omit<DemandeReservation, 'id'> = {
    ownerId: espace.ownerId,
    espaceId: espace.id,
    dateISO: input.dateISO,
    creneau: input.creneau,
    typeEvenement: input.typeEvenement.trim(),
    clientNom: input.clientNom.trim(),
    clientTelephone: input.clientTelephone.trim(),
    clientQuartier: input.clientQuartier.trim(),
    clientLat: Number(input.clientLat),
    clientLng: Number(input.clientLng),
    notes: input.notes.trim(),
    statut: 'en_attente',
  };

  await setDoc(ref, {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return { id: ref.id, ...payload };
}

export async function listDemandesForEspace(espaceId: string): Promise<DemandeReservation[]> {
  const firestore = requireDb();
  const q = query(
    collection(firestore, 'espaces', espaceId, 'demandes'),
    orderBy('dateISO', 'asc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<DemandeReservation, 'id'>),
  }));
}

export async function acceptDemande(
  ownerId: string,
  espace: Espace,
  demande: DemandeReservation
): Promise<{ reservation: Reservation; client: Client; demande: DemandeReservation }> {
  const firestore = requireDb();
  const demandeRef = doc(firestore, 'espaces', espace.id, 'demandes', demande.id);
  const clientRef = doc(collection(firestore, 'espaces', espace.id, 'clients'));
  const resRef = doc(collection(firestore, 'espaces', espace.id, 'reservations'));
  const slotKey = `${demande.dateISO}_${demande.creneau}`;
  const conflictKeys = getConflictingSlotKeys(demande.dateISO, demande.creneau);

  const clientData: Omit<Client, 'id'> = {
    ownerId,
    nom: demande.clientNom,
    telephone: demande.clientTelephone,
    quartier: demande.clientQuartier,
    lat: demande.clientLat,
    lng: demande.clientLng,
    note: demande.typeEvenement,
  };

  const resData: Omit<Reservation, 'id'> = {
    ownerId,
    espaceId: espace.id,
    dateISO: demande.dateISO,
    creneau: demande.creneau,
    statut: 'confirme',
    optionExpireLe: '',
    typeEvenement: demande.typeEvenement,
    clientId: clientRef.id,
    clientNom: demande.clientNom,
    clientTelephone: demande.clientTelephone,
    clientQuartier: demande.clientQuartier,
    clientLat: demande.clientLat,
    clientLng: demande.clientLng,
    prixConvenu: espace.tarifStandard,
    caution: espace.cautionStandard,
    notes: demande.notes,
  };

  await runTransaction(firestore, async (tx) => {
    for (const key of conflictKeys) {
      const snap = await tx.get(doc(firestore, 'espaces', espace.id, 'creneaux', key));
      if (snap.exists()) {
        throw new Error('Impossible d’accepter : ce créneau est déjà bloqué par une autre réservation.');
      }
    }

    tx.set(clientRef, {
      ...clientData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(resRef, {
      ...resData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(doc(firestore, 'espaces', espace.id, 'creneaux', slotKey), {
      ownerId,
      espaceId: espace.id,
      reservationId: resRef.id,
      dateISO: demande.dateISO,
      creneau: demande.creneau,
      createdAt: serverTimestamp(),
    });

    tx.update(demandeRef, {
      statut: 'acceptee',
      updatedAt: serverTimestamp(),
    });
  });

  return {
    reservation: { id: resRef.id, ...resData },
    client: { id: clientRef.id, ...clientData },
    demande: { ...demande, statut: 'acceptee' },
  };
}

export async function refuseDemande(
  espaceId: string,
  demande: DemandeReservation
): Promise<DemandeReservation> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'espaces', espaceId, 'demandes', demande.id), {
    statut: 'refusee',
    updatedAt: serverTimestamp(),
  });
  return { ...demande, statut: 'refusee' };
}

// ---------- RÉSERVATIONS & CLIENTS ADMIN ----------

export async function listClientsForEspace(espaceId: string): Promise<Client[]> {
  const firestore = requireDb();
  const q = query(collection(firestore, 'espaces', espaceId, 'clients'), orderBy('nom', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Client, 'id'>) }));
}

export async function listReservationsForEspace(espaceId: string): Promise<Reservation[]> {
  const firestore = requireDb();
  const q = query(
    collection(firestore, 'espaces', espaceId, 'reservations'),
    orderBy('dateISO', 'asc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Reservation, 'id'>),
  }));
}

async function ensureClient(
  ownerId: string,
  espaceId: string,
  input: ReservationInput
): Promise<{ clientId: string; newClient: Client | null }> {
  if (input.clientId && input.clientId !== 'new') {
    return { clientId: input.clientId, newClient: null };
  }

  const firestore = requireDb();
  const clientRef = doc(collection(firestore, 'espaces', espaceId, 'clients'));
  const data: Omit<Client, 'id'> = {
    ownerId,
    nom: input.clientNom.trim(),
    telephone: input.clientTelephone.trim(),
    quartier: input.clientQuartier.trim(),
    lat: Number(input.clientLat),
    lng: Number(input.clientLng),
    note: input.typeEvenement.trim().slice(0, 300),
  };

  await setDoc(clientRef, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return {
    clientId: clientRef.id,
    newClient: { id: clientRef.id, ...data },
  };
}

export async function createAdminReservation(
  ownerId: string,
  espaceId: string,
  input: ReservationInput
): Promise<{ reservation: Reservation; newClient: Client | null }> {
  const firestore = requireDb();
  const { clientId, newClient } = await ensureClient(ownerId, espaceId, input);

  const resRef = doc(collection(firestore, 'espaces', espaceId, 'reservations'));
  const slotKey = `${input.dateISO}_${input.creneau}`;
  const conflictKeys = getConflictingSlotKeys(input.dateISO, input.creneau);

  const data: Omit<Reservation, 'id'> = {
    ownerId,
    espaceId,
    dateISO: input.dateISO,
    creneau: input.creneau,
    statut: input.statut,
    optionExpireLe: input.statut === 'option' ? input.optionExpireLe : '',
    typeEvenement: input.typeEvenement.trim(),
    clientId,
    clientNom: input.clientNom.trim(),
    clientTelephone: input.clientTelephone.trim(),
    clientQuartier: input.clientQuartier.trim(),
    clientLat: Number(input.clientLat),
    clientLng: Number(input.clientLng),
    prixConvenu: Math.max(0, Math.round(input.prixConvenu)),
    caution: Math.max(0, Math.round(input.caution)),
    notes: input.notes.trim(),
  };

  await runTransaction(firestore, async (tx) => {
    for (const key of conflictKeys) {
      const snap = await tx.get(doc(firestore, 'espaces', espaceId, 'creneaux', key));
      if (snap.exists()) {
        throw new Error('Double réservation impossible : ce créneau est déjà occupé.');
      }
    }

    tx.set(resRef, {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(doc(firestore, 'espaces', espaceId, 'creneaux', slotKey), {
      ownerId,
      espaceId,
      reservationId: resRef.id,
      dateISO: data.dateISO,
      creneau: data.creneau,
      createdAt: serverTimestamp(),
    });
  });

  return { reservation: { id: resRef.id, ...data }, newClient };
}

export async function updateAdminReservation(
  ownerId: string,
  espaceId: string,
  existing: Reservation,
  input: ReservationInput
): Promise<{ reservation: Reservation; newClient: Client | null }> {
  if (existing.statut === 'annulee') {
    throw new Error('Une réservation annulée ne peut plus être modifiée.');
  }

  const firestore = requireDb();
  const { clientId, newClient } = await ensureClient(ownerId, espaceId, input);
  const resRef = doc(firestore, 'espaces', espaceId, 'reservations', existing.id);

  const updatedFields: Omit<Reservation, 'id'> = {
    ownerId,
    espaceId,
    dateISO: input.dateISO,
    creneau: input.creneau,
    statut: input.statut,
    optionExpireLe: input.statut === 'option' ? input.optionExpireLe : '',
    typeEvenement: input.typeEvenement.trim(),
    clientId,
    clientNom: input.clientNom.trim(),
    clientTelephone: input.clientTelephone.trim(),
    clientQuartier: input.clientQuartier.trim(),
    clientLat: Number(input.clientLat),
    clientLng: Number(input.clientLng),
    prixConvenu: Math.max(0, Math.round(input.prixConvenu)),
    caution: Math.max(0, Math.round(input.caution)),
    notes: input.notes.trim(),
    createdAt: existing.createdAt,
  };

  const oldSlotKey = `${existing.dateISO}_${existing.creneau}`;
  const newSlotKey = `${updatedFields.dateISO}_${updatedFields.creneau}`;
  const slotChanged = oldSlotKey !== newSlotKey;

  await runTransaction(firestore, async (tx) => {
    if (slotChanged) {
      const conflictKeys = getConflictingSlotKeys(
        updatedFields.dateISO,
        updatedFields.creneau
      );
      for (const key of conflictKeys) {
        if (key === oldSlotKey) continue;
        const snap = await tx.get(doc(firestore, 'espaces', espaceId, 'creneaux', key));
        if (snap.exists()) {
          throw new Error('Double réservation impossible : ce créneau est déjà occupé.');
        }
      }
      tx.delete(doc(firestore, 'espaces', espaceId, 'creneaux', oldSlotKey));
      tx.set(doc(firestore, 'espaces', espaceId, 'creneaux', newSlotKey), {
        ownerId,
        espaceId,
        reservationId: existing.id,
        dateISO: updatedFields.dateISO,
        creneau: updatedFields.creneau,
        createdAt: serverTimestamp(),
      });
    }

    tx.update(resRef, {
      ...updatedFields,
      updatedAt: serverTimestamp(),
    });
  });

  return { reservation: { id: existing.id, ...updatedFields }, newClient };
}

export async function confirmAdminReservation(
  ownerId: string,
  espaceId: string,
  reservation: Reservation
): Promise<Reservation> {
  const res = await updateAdminReservation(ownerId, espaceId, reservation, {
    dateISO: reservation.dateISO,
    creneau: reservation.creneau,
    statut: 'confirme',
    optionExpireLe: '',
    typeEvenement: reservation.typeEvenement,
    clientId: reservation.clientId,
    clientNom: reservation.clientNom,
    clientTelephone: reservation.clientTelephone,
    clientQuartier: reservation.clientQuartier,
    clientLat: reservation.clientLat,
    clientLng: reservation.clientLng,
    prixConvenu: reservation.prixConvenu,
    caution: reservation.caution,
    notes: reservation.notes,
  });
  return res.reservation;
}

export async function cancelAdminReservation(
  espaceId: string,
  reservation: Reservation
): Promise<Reservation> {
  if (reservation.statut === 'annulee') return reservation;
  const firestore = requireDb();

  const resRef = doc(firestore, 'espaces', espaceId, 'reservations', reservation.id);
  const slotRef = doc(
    firestore,
    'espaces',
    espaceId,
    'creneaux',
    `${reservation.dateISO}_${reservation.creneau}`
  );

  await runTransaction(firestore, async (tx) => {
    tx.update(resRef, {
      statut: 'annulee',
      optionExpireLe: '',
      updatedAt: serverTimestamp(),
    });
    tx.delete(slotRef);
  });

  return { ...reservation, statut: 'annulee', optionExpireLe: '' };
}

// ---------- PAIEMENTS & REÇUS ----------

export interface ReservationFinances {
  totalPayeLocation: number;
  resteAPayer: number;
  cautionRecue: number;
  cautionRemboursee: number;
  cautionDetenue: number;
}

export function computeReservationFinances(
  reservation: Reservation,
  paiements: Paiement[]
): ReservationFinances {
  const resPayments = paiements.filter((p) => p.reservationId === reservation.id);
  let totalPayeLocation = 0;
  let cautionRecue = 0;
  let cautionRemboursee = 0;

  for (const p of resPayments) {
    if (p.type === 'acompte' || p.type === 'solde') {
      totalPayeLocation += p.montant;
    } else if (p.type === 'caution_recue') {
      cautionRecue += p.montant;
    } else if (p.type === 'caution_remboursee') {
      cautionRemboursee += p.montant;
    }
  }

  return {
    totalPayeLocation,
    resteAPayer: Math.max(0, reservation.prixConvenu - totalPayeLocation),
    cautionRecue,
    cautionRemboursee,
    cautionDetenue: Math.max(0, cautionRecue - cautionRemboursee),
  };
}

export async function listPaiementsForEspace(espaceId: string): Promise<Paiement[]> {
  const firestore = requireDb();
  const q = query(
    collection(firestore, 'espaces', espaceId, 'paiements'),
    orderBy('datePaiementISO', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Paiement, 'id'>),
  }));
}

export async function createPaiement(
  ownerId: string,
  espaceId: string,
  input: PaiementInput
): Promise<Paiement> {
  const firestore = requireDb();
  const ref = doc(collection(firestore, 'espaces', espaceId, 'paiements'));
  const compactDate = input.datePaiementISO.replace(/-/g, '').slice(2);
  const suffix = ref.id.slice(0, 4).toUpperCase();
  const numeroRecu = `REC-${compactDate}-${suffix}`;

  const data: Omit<Paiement, 'id'> = {
    ownerId,
    espaceId,
    reservationId: input.reservationId,
    clientNom: input.clientNom.trim(),
    clientTelephone: input.clientTelephone.trim(),
    dateEvenementISO: input.dateEvenementISO,
    type: input.type,
    montant: Math.max(1, Math.round(input.montant)),
    datePaiementISO: input.datePaiementISO,
    modePaiement: input.modePaiement,
    reference: input.reference.trim(),
    numeroRecu,
  };

  await setDoc(ref, {
    ...data,
    createdAt: serverTimestamp(),
  });

  return { id: ref.id, ...data };
}

export async function deletePaiement(espaceId: string, paiementId: string): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, 'espaces', espaceId, 'paiements', paiementId));
}
