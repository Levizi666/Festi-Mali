export type CategorieEspace = 'salle_fete' | 'maquis' | 'appartement' | 'les_deux';
export type CreneauType = 'matin' | 'soir' | 'journee';
export type ReservationStatut = 'option' | 'confirme' | 'annulee';
export type DemandeStatut = 'en_attente' | 'acceptee' | 'refusee';
export type PaiementType = 'acompte' | 'solde' | 'caution_recue' | 'caution_remboursee';
export type ModePaiement = 'orange_money' | 'moov_money' | 'especes' | 'virement';

export interface Espace {
  id: string;
  ownerId: string;
  nom: string;
  categorie: CategorieEspace;
  quartier: string;
  description: string;
  telephone: string;
  capacite: number;
  tarifStandard: number;
  cautionStandard: number;
  lat: number;
  lng: number;
  photos: string[];
  actif: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EspaceInput {
  nom: string;
  categorie: CategorieEspace;
  quartier: string;
  description: string;
  telephone: string;
  capacite: number;
  tarifStandard: number;
  cautionStandard: number;
  lat: number;
  lng: number;
  photos: string[];
  actif: boolean;
}

export interface CreneauLock {
  id: string;
  ownerId: string;
  espaceId: string;
  reservationId: string;
  dateISO: string;
  creneau: CreneauType;
}

export interface DemandeReservation {
  id: string;
  ownerId: string;
  espaceId: string;
  dateISO: string;
  creneau: CreneauType;
  typeEvenement: string;
  clientNom: string;
  clientTelephone: string;
  clientQuartier: string;
  clientLat: number;
  clientLng: number;
  notes: string;
  statut: DemandeStatut;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DemandeInput {
  dateISO: string;
  creneau: CreneauType;
  typeEvenement: string;
  clientNom: string;
  clientTelephone: string;
  clientQuartier: string;
  clientLat: number;
  clientLng: number;
  notes: string;
}

export interface Client {
  id: string;
  ownerId: string;
  nom: string;
  telephone: string;
  quartier: string;
  lat: number;
  lng: number;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reservation {
  id: string;
  ownerId: string;
  espaceId: string;
  dateISO: string;
  creneau: CreneauType;
  statut: ReservationStatut;
  optionExpireLe: string;
  typeEvenement: string;
  clientId: string;
  clientNom: string;
  clientTelephone: string;
  clientQuartier: string;
  clientLat: number;
  clientLng: number;
  prixConvenu: number;
  caution: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReservationInput {
  dateISO: string;
  creneau: CreneauType;
  statut: 'option' | 'confirme';
  optionExpireLe: string;
  typeEvenement: string;
  clientId: string;
  clientNom: string;
  clientTelephone: string;
  clientQuartier: string;
  clientLat: number;
  clientLng: number;
  prixConvenu: number;
  caution: number;
  notes: string;
}

export interface Paiement {
  id: string;
  ownerId: string;
  espaceId: string;
  reservationId: string;
  clientNom: string;
  clientTelephone: string;
  dateEvenementISO: string;
  type: PaiementType;
  montant: number;
  datePaiementISO: string;
  modePaiement: ModePaiement;
  reference: string;
  numeroRecu: string;
  createdAt?: unknown;
}

export interface PaiementInput {
  reservationId: string;
  clientNom: string;
  clientTelephone: string;
  dateEvenementISO: string;
  type: PaiementType;
  montant: number;
  datePaiementISO: string;
  modePaiement: ModePaiement;
  reference: string;
}

export const CATEGORIE_LABELS: Record<CategorieEspace, string> = {
  salle_fete: 'Salle de fête',
  maquis: 'Maquis / Plein air',
  appartement: 'Appartement meublé',
  les_deux: 'Salle & Maquis',
};

export const CRENEAU_LABELS: Record<CreneauType, string> = {
  matin: 'Matin / Après-midi (08h–17h)',
  soir: 'Soirée / Nuit (18h–02h)',
  journee: 'Journée entière',
};

export const CRENEAU_SHORT_LABELS: Record<CreneauType, string> = {
  matin: 'Matin (08h–17h)',
  soir: 'Soirée (18h–02h)',
  journee: 'Journée entière',
};

export const STATUT_LABELS: Record<ReservationStatut, string> = {
  option: 'En option',
  confirme: 'Confirmé',
  annulee: 'Annulée',
};

export const PAIEMENT_TYPE_LABELS: Record<PaiementType, string> = {
  acompte: 'Acompte',
  solde: 'Solde',
  caution_recue: 'Caution reçue',
  caution_remboursee: 'Caution remboursée',
};

export const MODE_PAIEMENT_LABELS: Record<ModePaiement, string> = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  especes: 'Espèces',
  virement: 'Virement / Chèque',
};

export const EVENT_SUGGESTIONS = [
  'Mariage',
  'Baptême',
  'Séjour / Location',
  'Anniversaire',
  'Soirée Maquis',
  'Réunion / Conférence',
];

export const BAMAKO_CENTER = {
  lat: 12.6392,
  lng: -8.0029,
};
