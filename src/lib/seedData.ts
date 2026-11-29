import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { addDaysISO, getTodayISO } from './format';
import type { Espace } from '../types/app';

function makeVenuePreviewDataUrl(title: string, subtitle: string, bgHex: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 500;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 800, 500);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(40, 40, 720, 420);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(title, 64, 240);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '24px sans-serif';
  ctx.fillText(subtitle, 64, 290);

  return canvas.toDataURL('image/jpeg', 0.8);
}

export async function seedInitialBamakoData(ownerId: string): Promise<Espace[]> {
  if (!db) throw new Error('Firebase non configuré.');
  const firestore = db;
  const today = getTodayISO();

  const initialVenues = [
    {
      nom: 'Espace Djoliba',
      categorie: 'salle_fete' as const,
      quartier: 'ACI 2000, près de la Place CAN, Bamako',
      description:
        'Grande salle climatisée idéale pour mariages, dîners gala et conférences. Parking sécurisé et groupe électrogène inclus.',
      telephone: '+223 76 12 34 56',
      capacite: 350,
      tarifStandard: 350000,
      cautionStandard: 100000,
      lat: 12.6345,
      lng: -8.0278,
      bgHex: '#7A1C33',
    },
    {
      nom: 'Maquis Le Flamboyant',
      categorie: 'maquis' as const,
      quartier: 'Badalabougou, bord du fleuve, Bamako',
      description:
        'Espace plein air ombragé avec sonorisation, espace barbecue et tables VIP pour baptêmes, anniversaires et soirées.',
      telephone: '+223 66 45 78 90',
      capacite: 180,
      tarifStandard: 175000,
      cautionStandard: 50000,
      lat: 12.6212,
      lng: -7.9945,
      bgHex: '#1F2937',
    },
    {
      nom: 'Résidence Kalaban — Appartement Meublé',
      categorie: 'appartement' as const,
      quartier: 'Kalaban Coura, près de l’échangeur, Bamako',
      description:
        'Appartement 3 pièces climatisé, Wi-Fi fibre, cuisine équipée et gardiennage 24h/24.',
      telephone: '+223 79 22 11 44',
      capacite: 6,
      tarifStandard: 45000,
      cautionStandard: 25000,
      lat: 12.5968,
      lng: -8.0062,
      bgHex: '#111827',
    },
  ];

  const createdEspaces: Espace[] = [];

  for (let i = 0; i < initialVenues.length; i++) {
    const v = initialVenues[i];
    const espaceRef = doc(collection(firestore, 'espaces'));
    const photo = makeVenuePreviewDataUrl(v.nom, v.quartier, v.bgHex);
    const photos = photo ? [photo] : [];

    const espaceData: Omit<Espace, 'id'> = {
      ownerId,
      nom: v.nom,
      categorie: v.categorie,
      quartier: v.quartier,
      description: v.description,
      telephone: v.telephone,
      capacite: v.capacite,
      tarifStandard: v.tarifStandard,
      cautionStandard: v.cautionStandard,
      lat: v.lat,
      lng: v.lng,
      photos,
      actif: true,
    };

    await setDoc(espaceRef, {
      ...espaceData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    createdEspaces.push({ id: espaceRef.id, ...espaceData });

    // Pour le 1er bien, on crée 2 clients, 2 réservations, 1 paiement et 1 demande entrante
    if (i === 0) {
      const cli1Ref = doc(collection(firestore, 'espaces', espaceRef.id, 'clients'));
      await setDoc(cli1Ref, {
        ownerId,
        nom: 'Aminata Traoré',
        telephone: '+223 76 45 12 89',
        quartier: 'Hamdallaye ACI 2000',
        lat: 12.641,
        lng: -8.021,
        note: 'Mariage grande famille',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const res1Date = addDaysISO(today, 4);
      const res1Ref = doc(collection(firestore, 'espaces', espaceRef.id, 'reservations'));
      await setDoc(res1Ref, {
        ownerId,
        espaceId: espaceRef.id,
        dateISO: res1Date,
        creneau: 'soir',
        statut: 'confirme',
        optionExpireLe: '',
        typeEvenement: 'Mariage',
        clientId: cli1Ref.id,
        clientNom: 'Aminata Traoré',
        clientTelephone: '+223 76 45 12 89',
        clientQuartier: 'Hamdallaye ACI 2000',
        clientLat: 12.641,
        clientLng: -8.021,
        prixConvenu: 350000,
        caution: 100000,
        notes: '300 chaises + sono incluse',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(
        doc(firestore, 'espaces', espaceRef.id, 'creneaux', `${res1Date}_soir`),
        {
          ownerId,
          espaceId: espaceRef.id,
          reservationId: res1Ref.id,
          dateISO: res1Date,
          creneau: 'soir',
          createdAt: serverTimestamp(),
        }
      );

      const payRef = doc(collection(firestore, 'espaces', espaceRef.id, 'paiements'));
      await setDoc(payRef, {
        ownerId,
        espaceId: espaceRef.id,
        reservationId: res1Ref.id,
        clientNom: 'Aminata Traoré',
        clientTelephone: '+223 76 45 12 89',
        dateEvenementISO: res1Date,
        type: 'acompte',
        montant: 150000,
        datePaiementISO: today,
        modePaiement: 'orange_money',
        reference: 'OM-BAMAKO-001',
        numeroRecu: `REC-${today.replace(/-/g, '').slice(2)}-INIT`,
        createdAt: serverTimestamp(),
      });

      const demRef = doc(collection(firestore, 'espaces', espaceRef.id, 'demandes'));
      await setDoc(demRef, {
        ownerId,
        espaceId: espaceRef.id,
        dateISO: addDaysISO(today, 9),
        creneau: 'matin',
        typeEvenement: 'Baptême',
        clientNom: 'Moussa Coulibaly',
        clientTelephone: '+223 66 88 21 04',
        clientQuartier: 'Magnambougou',
        clientLat: 12.6085,
        clientLng: -7.968,
        notes: 'Souhaite visiter la salle demain matin',
        statut: 'en_attente',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  return createdEspaces;
}
