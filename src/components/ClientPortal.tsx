import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  List,
  Map as MapIcon,
  MapPin,
  Phone,
  Search,
  Users,
} from 'lucide-react';
import {
  BAMAKO_CENTER,
  CATEGORIE_LABELS,
  CRENEAU_LABELS,
  EVENT_SUGGESTIONS,
  type CategorieEspace,
  type CreneauLock,
  type CreneauType,
  type Espace,
} from '../types/app';
import {
  getDaySlotStatusesFromLocks,
  listPublicCreneauxForEspace,
  listPublicEspaces,
  submitDemandeClient,
} from '../lib/espaceService';
import { addDaysISO, formatFCFA, formatISOToFR, getTodayISO } from '../lib/format';
import { BamakoMap, type MapMarkerItem } from './BamakoMap';

export function ClientPortal() {
  const [espaces, setEspaces] = useState<Espace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategorieEspace>('all');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedEspace, setSelectedEspace] = useState<Espace | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const list = await listPublicEspaces();
        if (active) setEspaces(list);
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Impossible de charger les salles et appartements.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return espaces.filter((e) => {
      if (categoryFilter !== 'all' && e.categorie !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.nom.toLowerCase().includes(q) ||
        e.quartier.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q)
      );
    });
  }, [espaces, searchText, categoryFilter]);

  const mapMarkers: MapMarkerItem[] = useMemo(
    () =>
      filtered.map((e) => ({
        id: e.id,
        lat: e.lat,
        lng: e.lng,
        title: e.nom,
        subtitle: `${e.quartier} · ${formatFCFA(e.tarifStandard)}`,
        kind: 'espace',
        onSelect: () => setSelectedEspace(e),
      })),
    [filtered]
  );

  if (selectedEspace) {
    return (
      <ClientEspaceDetail
        espace={selectedEspace}
        onBack={() => setSelectedEspace(null)}
      />
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* En-tête de recherche épuré */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Salles de fête, maquis et appartements à Bamako
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Consultez les photos, la localisation et les disponibilités en temps réel.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1 self-start">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`h-9 px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'list' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Liste
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`h-9 px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'map' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Carte
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Rechercher par quartier (ACI 2000, Badalabougou...) ou nom"
              className="w-full h-11 pl-10 pr-3 rounded-lg border border-gray-300 text-sm focus:border-gray-900 focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                { id: 'all', label: 'Tous' },
                { id: 'salle_fete', label: 'Salles de fête' },
                { id: 'maquis', label: 'Maquis' },
                { id: 'appartement', label: 'Appartements' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`h-11 px-3.5 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border border-gray-200 rounded-xl overflow-hidden animate-pulse">
              <div className="aspect-[16/10] bg-gray-200" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-2/3" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-gray-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-gray-900">
            Aucun espace publié pour le moment
          </p>
          <p className="text-sm text-gray-500 mt-1">
            Connectez-vous dans l&apos;Espace Admin pour publier votre première salle ou appartement.
          </p>
        </div>
      ) : viewMode === 'map' ? (
        <BamakoMap markers={mapMarkers} heightClass="h-[480px]" zoom={12} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <article
              key={item.id}
              onClick={() => setSelectedEspace(item)}
              className="group border border-gray-200 rounded-xl overflow-hidden bg-white hover:border-gray-400 transition cursor-pointer flex flex-col animate-fade-in-up hover-lift"
            >
              <div className="aspect-[16/10] bg-gray-100 overflow-hidden relative">
                {item.photos[0] ? (
                  <img
                    src={item.photos[0]}
                    alt={item.nom}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                    Aucune photo ajoutée
                  </div>
                )}
                {item.photos.length > 1 && (
                  <span className="absolute bottom-2 right-2 bg-black/70 text-white text-[11px] font-medium px-2 py-0.5 rounded">
                    {item.photos.length} photos
                  </span>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-gray-500 mb-1">
                    <span>{CATEGORIE_LABELS[item.categorie]}</span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {item.capacite} pers.
                    </span>
                  </div>
                  <h2 className="font-bold text-base text-gray-900 line-clamp-1">{item.nom}</h2>
                  <p className="text-xs text-gray-500 flex items-center gap-1 mt-1 line-clamp-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {item.quartier}
                  </p>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-baseline justify-between">
                  <span className="font-bold text-gray-900 tabular-nums">
                    {formatFCFA(item.tarifStandard)}
                  </span>
                  <span className="text-xs font-semibold text-[#7A1C33]">Voir disponibilités</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function ClientEspaceDetail({
  espace,
  onBack,
}: {
  espace: Espace;
  onBack: () => void;
}) {
  const today = getTodayISO();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [locks, setLocks] = useState<CreneauLock[]>([]);
  const [loadingLocks, setLoadingLocks] = useState(true);

  const [dateISO, setDateISO] = useState(addDaysISO(today, 2));
  const [creneau, setCreneau] = useState<CreneauType>('soir');
  const [typeEvenement, setTypeEvenement] = useState(
    espace.categorie === 'appartement' ? 'Séjour / Location' : 'Mariage'
  );
  const [clientNom, setClientNom] = useState('');
  const [clientTelephone, setClientTelephone] = useState('+223 ');
  const [clientQuartier, setClientQuartier] = useState('');
  const [clientCoords, setClientCoords] = useState<{ lat: number; lng: number }>({
    lat: BAMAKO_CENTER.lat,
    lng: BAMAKO_CENTER.lng,
  });
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingLocks(true);
      try {
        const res = await listPublicCreneauxForEspace(espace.id);
        if (active) setLocks(res);
      } finally {
        if (active) setLoadingLocks(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [espace.id]);

  const slotStatuses = useMemo(
    () => getDaySlotStatusesFromLocks(locks, dateISO),
    [locks, dateISO]
  );

  function handleClientGps() {
    if (!navigator.geolocation) {
      setError('Géolocalisation non supportée sur ce navigateur.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setClientCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setError('Position GPS refusée. Touchez la carte ci-dessous pour indiquer votre zone.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!slotStatuses[creneau].disponible) {
      setError('Ce créneau est déjà occupé à cette date.');
      return;
    }
    if (clientNom.trim().length < 2 || clientTelephone.trim().length < 6) {
      setError('Indiquez votre nom complet et votre numéro WhatsApp.');
      return;
    }

    setSubmitting(true);
    try {
      await submitDemandeClient(espace, {
        dateISO,
        creneau,
        typeEvenement,
        clientNom,
        clientTelephone,
        clientQuartier,
        clientLat: clientCoords.lat,
        clientLng: clientCoords.lng,
        notes,
      });
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’envoi de la demande.');
    } finally {
      setSubmitting(false);
    }
  }

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${espace.lat},${espace.lng}`;
  const cleanPhoneForWa = espace.telephone.replace(/[^\d]/g, '');
  const waText = encodeURIComponent(
    `Bonjour, je souhaite réserver "${espace.nom}" le ${formatISOToFR(dateISO)} (${CRENEAU_LABELS[creneau]}) pour : ${typeEvenement}. Nom : ${clientNom}.`
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-gray-700 hover:text-gray-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour au catalogue
      </button>

      {/* Galerie photos */}
      {espace.photos.length > 0 && (
        <div className="space-y-2">
          <div className="aspect-[16/9] sm:aspect-[21/9] rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
            <img
              src={espace.photos[photoIndex] || espace.photos[0]}
              alt={espace.nom}
              className="w-full h-full object-cover"
            />
          </div>
          {espace.photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {espace.photos.map((src, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPhotoIndex(idx)}
                  className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                    photoIndex === idx ? 'border-gray-900' : 'border-transparent opacity-70'
                  }`}
                >
                  <img src={src} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid md:grid-cols-5 gap-6 items-start">
        {/* Infos & Carte du lieu */}
        <div className="md:col-span-3 space-y-6">
          <div className="border-b border-gray-200 pb-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              {CATEGORIE_LABELS[espace.categorie]}
            </p>
            <h1 className="text-2xl font-bold text-gray-900 mt-1">{espace.nom}</h1>
            <p className="text-sm text-gray-600 flex items-center gap-1.5 mt-1.5">
              <MapPin className="w-4 h-4 text-gray-400" />
              {espace.quartier}
            </p>

            <div className="grid grid-cols-3 gap-3 mt-4 bg-gray-50 rounded-xl p-3.5 border border-gray-200">
              <div>
                <p className="text-xs text-gray-500">Capacité</p>
                <p className="text-sm font-bold text-gray-900">{espace.capacite} pers.</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Tarif</p>
                <p className="text-sm font-bold text-[#7A1C33] tabular-nums">
                  {formatFCFA(espace.tarifStandard)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Caution</p>
                <p className="text-sm font-bold text-gray-900 tabular-nums">
                  {formatFCFA(espace.cautionStandard)}
                </p>
              </div>
            </div>

            {espace.description && (
              <p className="text-sm text-gray-700 leading-relaxed mt-4 whitespace-pre-line">
                {espace.description}
              </p>
            )}

            <p className="text-sm font-medium text-gray-800 flex items-center gap-2 mt-4">
              <Phone className="w-4 h-4 text-gray-500" />
              Contact gérant : {espace.telephone}
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">Localisation à Bamako</h2>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A1C33] hover:underline"
              >
                Ouvrir Google Maps
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <BamakoMap
              markers={[
                {
                  id: espace.id,
                  lat: espace.lat,
                  lng: espace.lng,
                  title: espace.nom,
                  subtitle: espace.quartier,
                  kind: 'espace',
                },
              ]}
              center={{ lat: espace.lat, lng: espace.lng }}
              zoom={14}
              heightClass="h-60"
            />
          </div>
        </div>

        {/* Formulaire demande de réservation client */}
        <div className="md:col-span-2 bg-white border border-gray-200 rounded-xl p-5">
          {submitted ? (
            <div className="space-y-4 text-center py-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
              <div>
                <h2 className="text-lg font-bold text-gray-900">Demande envoyée</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Le gérant de <strong>{espace.nom}</strong> a reçu votre demande pour le{' '}
                  {formatISOToFR(dateISO)}.
                </p>
              </div>
              {cleanPhoneForWa && (
                <a
                  href={`https://wa.me/${cleanPhoneForWa}?text=${waText}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  Confirmer aussi sur WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="text-xs font-semibold text-gray-600 underline cursor-pointer"
              >
                Faire une autre demande
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <h2 className="text-base font-bold text-gray-900">Demander une réservation</h2>

              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Date souhaitée ({formatISOToFR(dateISO)})
                </label>
                <input
                  type="date"
                  min={today}
                  value={dateISO}
                  onChange={(e) => setDateISO(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-gray-700 mb-1">
                  Disponibilité {loadingLocks ? '...' : ''}
                </span>
                <div className="space-y-1.5">
                  {(['matin', 'soir', 'journee'] as CreneauType[]).map((c) => {
                    const st = slotStatuses[c];
                    const active = creneau === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        disabled={!st.disponible}
                        onClick={() => setCreneau(c)}
                        className={`w-full px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between ${
                          !st.disponible
                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                            : active
                            ? 'border-[#7A1C33] bg-[#7A1C33]/5 font-semibold text-gray-900 cursor-pointer'
                            : 'border-gray-200 hover:border-gray-400 cursor-pointer'
                        }`}
                      >
                        <span>{CRENEAU_LABELS[c]}</span>
                        <span className={st.disponible ? 'text-emerald-700' : 'text-red-600'}>
                          {st.raison}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Type d&apos;événement
                </label>
                <input
                  type="text"
                  list="client-events"
                  maxLength={80}
                  value={typeEvenement}
                  onChange={(e) => setTypeEvenement(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm"
                />
                <datalist id="client-events">
                  {EVENT_SUGGESTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Votre nom complet *
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={clientNom}
                  onChange={(e) => setClientNom(e.target.value)}
                  placeholder="Ex : Fatoumata Keïta"
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Votre numéro WhatsApp *
                </label>
                <input
                  type="tel"
                  maxLength={30}
                  value={clientTelephone}
                  onChange={(e) => setClientTelephone(e.target.value)}
                  placeholder="+223 70 00 00 00"
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-gray-700">
                    Votre quartier / localisation
                  </label>
                  <button
                    type="button"
                    onClick={handleClientGps}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A1C33] hover:underline cursor-pointer"
                  >
                    <Crosshair className="w-3 h-3" />
                    Ma position GPS
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={150}
                  value={clientQuartier}
                  onChange={(e) => setClientQuartier(e.target.value)}
                  placeholder="Ex : Kalaban Coura"
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm mb-2"
                />
                <BamakoMap
                  markers={[]}
                  center={clientCoords}
                  zoom={12}
                  heightClass="h-36"
                  interactivePicker
                  pickedCoords={clientCoords}
                  onPickCoords={setClientCoords}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Message / Précisions
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Nombre d'invités, besoin de sono..."
                  className="w-full p-2.5 rounded-lg border border-gray-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !slotStatuses[creneau].disponible}
                className="w-full h-11 rounded-lg bg-[#7A1C33] hover:bg-[#5E1427] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {submitting ? 'Envoi...' : 'Envoyer la demande'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
