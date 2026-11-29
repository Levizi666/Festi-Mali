import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import {
  BAMAKO_CENTER,
  CRENEAU_LABELS,
  EVENT_SUGGESTIONS,
  type Client,
  type CreneauType,
  type Espace,
  type Reservation,
  type ReservationInput,
} from '../types/app';
import { getDaySlotStatuses } from '../lib/espaceService';
import { addDaysISO, formatISOToFR, getTodayISO } from '../lib/format';
import { BamakoMap } from './BamakoMap';

interface AdminReservationFormProps {
  espace: Espace;
  clients: Client[];
  existingReservations: Reservation[];
  initialReservation: Reservation | null;
  defaultDateISO?: string;
  defaultCreneau?: CreneauType;
  onSave: (input: ReservationInput) => Promise<void>;
  onCancel: () => void;
}

export function AdminReservationForm({
  espace,
  clients,
  existingReservations,
  initialReservation,
  defaultDateISO,
  defaultCreneau,
  onSave,
  onCancel,
}: AdminReservationFormProps) {
  const today = getTodayISO();

  const [dateISO, setDateISO] = useState(
    initialReservation?.dateISO ?? defaultDateISO ?? addDaysISO(today, 3)
  );
  const [creneau, setCreneau] = useState<CreneauType>(
    initialReservation?.creneau ?? defaultCreneau ?? 'soir'
  );
  const [statut, setStatut] = useState<'option' | 'confirme'>(
    initialReservation?.statut === 'confirme' ? 'confirme' : 'option'
  );
  const [optionExpireLe, setOptionExpireLe] = useState(
    initialReservation?.optionExpireLe || addDaysISO(today, 3)
  );
  const [typeEvenement, setTypeEvenement] = useState(
    initialReservation?.typeEvenement ?? 'Mariage'
  );
  const [selectedClientId, setSelectedClientId] = useState<string>(
    initialReservation?.clientId ?? 'new'
  );
  const [clientNom, setClientNom] = useState(initialReservation?.clientNom ?? '');
  const [clientTelephone, setClientTelephone] = useState(
    initialReservation?.clientTelephone ?? '+223 '
  );
  const [clientQuartier, setClientQuartier] = useState(
    initialReservation?.clientQuartier ?? ''
  );
  const [clientCoords, setClientCoords] = useState<{ lat: number; lng: number }>({
    lat: initialReservation?.clientLat ?? BAMAKO_CENTER.lat,
    lng: initialReservation?.clientLng ?? BAMAKO_CENTER.lng,
  });
  const [prixConvenu, setPrixConvenu] = useState(
    String(initialReservation?.prixConvenu ?? espace.tarifStandard)
  );
  const [caution, setCaution] = useState(
    String(initialReservation?.caution ?? espace.cautionStandard)
  );
  const [notes, setNotes] = useState(initialReservation?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slotStatuses = useMemo(
    () => getDaySlotStatuses(existingReservations, dateISO, initialReservation?.id),
    [existingReservations, dateISO, initialReservation?.id]
  );

  function handleSelectClient(id: string) {
    setSelectedClientId(id);
    if (id === 'new') {
      setClientNom('');
      setClientTelephone('+223 ');
      setClientQuartier('');
      return;
    }
    const found = clients.find((c) => c.id === id);
    if (found) {
      setClientNom(found.nom);
      setClientTelephone(found.telephone);
      setClientQuartier(found.quartier);
      setClientCoords({ lat: found.lat, lng: found.lng });
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!slotStatuses[creneau].disponible) {
      setError('Ce créneau est déjà occupé à cette date.');
      return;
    }
    if (clientNom.trim().length < 2 || clientTelephone.trim().length < 6) {
      setError('Renseignez le nom et le téléphone WhatsApp du client.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        dateISO,
        creneau,
        statut,
        optionExpireLe: statut === 'option' ? optionExpireLe : '',
        typeEvenement: typeEvenement.trim() || 'Événement',
        clientId: selectedClientId,
        clientNom: clientNom.trim(),
        clientTelephone: clientTelephone.trim(),
        clientQuartier: clientQuartier.trim(),
        clientLat: clientCoords.lat,
        clientLng: clientCoords.lng,
        prixConvenu: Math.max(0, Math.round(Number(prixConvenu) || 0)),
        caution: Math.max(0, Math.round(Number(caution) || 0)),
        notes: notes.trim(),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-center gap-3 mb-5">
        <button
          type="button"
          onClick={onCancel}
          className="w-10 h-10 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {initialReservation ? 'Modifier la réservation' : 'Nouvelle réservation'}
          </h1>
          <p className="text-xs text-gray-500">{espace.nom}</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 bg-white border border-gray-200 rounded-xl p-5"
      >
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-1">
              Date ({formatISOToFR(dateISO)})
            </label>
            <input
              type="date"
              value={dateISO}
              onChange={(e) => setDateISO(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-1">
              Statut
            </label>
            <select
              value={statut}
              onChange={(e) => setStatut(e.target.value as 'option' | 'confirme')}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm"
            >
              <option value="option">En option</option>
              <option value="confirme">Confirmé</option>
            </select>
          </div>
        </div>

        {statut === 'option' && (
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Date limite de l&apos;option ({formatISOToFR(optionExpireLe)})
            </label>
            <input
              type="date"
              value={optionExpireLe}
              onChange={(e) => setOptionExpireLe(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>
        )}

        <div>
          <span className="block text-sm font-semibold text-gray-900 mb-1.5">
            Créneau horaire (anti-double réservation)
          </span>
          <div className="space-y-2">
            {(['matin', 'soir', 'journee'] as CreneauType[]).map((c) => {
              const st = slotStatuses[c];
              const active = creneau === c;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={!st.disponible}
                  onClick={() => setCreneau(c)}
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between text-sm ${
                    !st.disponible
                      ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                      : active
                      ? 'border-[#7A1C33] bg-[#7A1C33]/5 text-gray-900 font-semibold cursor-pointer'
                      : 'border-gray-200 hover:border-gray-400 cursor-pointer'
                  }`}
                >
                  <div>
                    <p>{CRENEAU_LABELS[c]}</p>
                    <p className="text-xs text-gray-500">{st.raison}</p>
                  </div>
                  {!st.disponible && <Lock className="w-4 h-4 text-gray-400" />}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-900 mb-1">
            Type d&apos;événement
          </label>
          <input
            type="text"
            list="event-suggestions"
            maxLength={80}
            value={typeEvenement}
            onChange={(e) => setTypeEvenement(e.target.value)}
            className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
          />
          <datalist id="event-suggestions">
            {EVENT_SUGGESTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>

        <div className="border-t border-gray-200 pt-4 space-y-3">
          {clients.length > 0 && (
            <div>
              <label className="block text-sm font-semibold text-gray-900 mb-1">
                Client existant ou nouveau
              </label>
              <select
                value={selectedClientId}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm"
              >
                <option value="new">+ Nouveau client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom} ({c.telephone})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Nom du client *
              </label>
              <input
                type="text"
                maxLength={100}
                value={clientNom}
                onChange={(e) => setClientNom(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Téléphone WhatsApp *
              </label>
              <input
                type="tel"
                maxLength={30}
                value={clientTelephone}
                onChange={(e) => setClientTelephone(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Quartier du client (et position sur la carte)
            </label>
            <input
              type="text"
              maxLength={150}
              placeholder="Ex : Hamdallaye ACI 2000"
              value={clientQuartier}
              onChange={(e) => setClientQuartier(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm mb-2"
            />
            <BamakoMap
              markers={[]}
              center={clientCoords}
              zoom={12}
              heightClass="h-44"
              interactivePicker
              pickedCoords={clientCoords}
              onPickCoords={setClientCoords}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Prix convenu (FCFA)
            </label>
            <input
              type="number"
              min={0}
              step={5000}
              value={prixConvenu}
              onChange={(e) => setPrixConvenu(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Caution (FCFA)
            </label>
            <input
              type="number"
              min={0}
              step={5000}
              value={caution}
              onChange={(e) => setCaution(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Notes
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full p-3 rounded-lg border border-gray-300 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving || !slotStatuses[creneau].disponible}
          className="w-full h-12 rounded-lg bg-[#7A1C33] hover:bg-[#5E1427] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Enregistrement...' : 'Enregistrer la réservation'}
        </button>
      </form>
    </div>
  );
}
