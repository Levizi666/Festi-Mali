import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, Camera, Crosshair, Trash2 } from 'lucide-react';
import {
  BAMAKO_CENTER,
  CATEGORIE_LABELS,
  type CategorieEspace,
  type Espace,
  type EspaceInput,
} from '../types/app';
import { compressImageToDataUrl } from '../lib/imageUtils';
import { uploadEspacePhoto } from '../lib/storageService';
import { BamakoMap } from './BamakoMap';

interface EspaceFormProps {
  initialEspace: Espace | null;
  onSave: (input: EspaceInput) => Promise<void>;
  onCancel: () => void;
}

export function EspaceForm({ initialEspace, onSave, onCancel }: EspaceFormProps) {
  const [nom, setNom] = useState(initialEspace?.nom ?? '');
  const [categorie, setCategorie] = useState<CategorieEspace>(
    initialEspace?.categorie ?? 'salle_fete'
  );
  const [quartier, setQuartier] = useState(initialEspace?.quartier ?? '');
  const [description, setDescription] = useState(initialEspace?.description ?? '');
  const [telephone, setTelephone] = useState(initialEspace?.telephone ?? '+223 ');
  const [capacite, setCapacite] = useState(
    initialEspace ? String(initialEspace.capacite) : '200'
  );
  const [tarifStandard, setTarifStandard] = useState(
    initialEspace ? String(initialEspace.tarifStandard) : '250000'
  );
  const [cautionStandard, setCautionStandard] = useState(
    initialEspace ? String(initialEspace.cautionStandard) : '50000'
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: initialEspace?.lat ?? BAMAKO_CENTER.lat,
    lng: initialEspace?.lng ?? BAMAKO_CENTER.lng,
  });
  const [photos, setPhotos] = useState<string[]>(initialEspace?.photos ?? []);
  const [actif, setActif] = useState(initialEspace?.actif ?? true);

  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePhotoFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setError(null);
    setCompressing(true);
    try {
      const remaining = 4 - photos.length;
      const toProcess = files.slice(0, remaining);
      const compressed: string[] = [];
      for (const file of toProcess) {
        const url = await compressImageToDataUrl(file);
        compressed.push(url);
      }
      setPhotos((prev) => [...prev, ...compressed].slice(0, 4));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Impossible d’ajouter cette photo.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  }

  function handleUseMyGps() {
    if (!navigator.geolocation) {
      setError('La géolocalisation n’est pas disponible sur cet appareil.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setError('Impossible de récupérer votre position GPS. Touchez la carte manuellement.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (nom.trim().length < 2) {
      setError('Entrez le nom du bien (minimum 2 caractères).');
      return;
    }
    if (quartier.trim().length < 2) {
      setError('Indiquez le quartier ou l’adresse à Bamako.');
      return;
    }
    if (telephone.trim().length < 6) {
      setError('Indiquez un numéro WhatsApp valide.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        nom: nom.trim(),
        categorie,
        quartier: quartier.trim(),
        description: description.trim(),
        telephone: telephone.trim(),
        capacite: Math.max(1, Math.round(Number(capacite) || 1)),
        tarifStandard: Math.max(0, Math.round(Number(tarifStandard) || 0)),
        cautionStandard: Math.max(0, Math.round(Number(cautionStandard) || 0)),
        lat: coords.lat,
        lng: coords.lng,
        photos,
        actif,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-center gap-3 mb-6">
        <button
          type="button"
          onClick={onCancel}
          className="w-10 h-10 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 cursor-pointer"
          aria-label="Retour"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {initialEspace ? 'Modifier le bien' : 'Ajouter un bien'}
          </h1>
          <p className="text-xs text-gray-500">
            Salle de fête, maquis ou appartement meublé
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 bg-white border border-gray-200 rounded-xl p-5"
      >
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}

        {/* Photos */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-semibold text-gray-900">
              Photos du lieu ({photos.length}/4)
            </label>
            {photos.length < 4 && (
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A1C33] hover:underline cursor-pointer">
                <Camera className="w-4 h-4" />
                {compressing ? 'Traitement...' : 'Ajouter des photos'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={compressing}
                  onChange={handlePhotoFiles}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {photos.length === 0 ? (
            <label className="border border-dashed border-gray-300 rounded-lg p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-gray-50">
              <Camera className="w-6 h-6 text-gray-400 mb-1.5" />
              <span className="text-sm font-medium text-gray-700">
                Appuyez pour choisir jusqu&apos;à 4 photos
              </span>
              <span className="text-xs text-gray-400 mt-0.5">
                Compression automatique pour connexion mobile
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={compressing}
                onChange={handlePhotoFiles}
                className="hidden"
              />
            </label>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {photos.map((src, idx) => (
                <div
                  key={idx}
                  className="relative aspect-[4/3] rounded-lg overflow-hidden border border-gray-200 bg-gray-100"
                >
                  <img src={src} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Supprimer la photo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Infos principales */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-1" htmlFor="esp-nom">
              Nom de l&apos;espace *
            </label>
            <input
              id="esp-nom"
              type="text"
              maxLength={100}
              placeholder="Ex : Résidence Badalabougou"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 focus:border-gray-900 focus:outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-1" htmlFor="esp-cat">
              Catégorie *
            </label>
            <select
              id="esp-cat"
              value={categorie}
              onChange={(e) => setCategorie(e.target.value as CategorieEspace)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white focus:border-gray-900 focus:outline-none text-sm"
            >
              {(Object.keys(CATEGORIE_LABELS) as CategorieEspace[]).map((k) => (
                <option key={k} value={k}>
                  {CATEGORIE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-1" htmlFor="esp-quartier">
              Quartier / Repère à Bamako *
            </label>
            <input
              id="esp-quartier"
              type="text"
              maxLength={150}
              placeholder="Ex : ACI 2000, rue 312"
              value={quartier}
              onChange={(e) => setQuartier(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 focus:border-gray-900 focus:outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-900 mb-1" htmlFor="esp-tel">
              Téléphone WhatsApp *
            </label>
            <input
              id="esp-tel"
              type="tel"
              maxLength={30}
              placeholder="+223 70 00 00 00"
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 focus:border-gray-900 focus:outline-none text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1" htmlFor="esp-cap">
              Capacité (pers.)
            </label>
            <input
              id="esp-cap"
              type="number"
              min={1}
              value={capacite}
              onChange={(e) => setCapacite(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1" htmlFor="esp-tarif">
              Tarif (FCFA)
            </label>
            <input
              id="esp-tarif"
              type="number"
              min={0}
              step={5000}
              value={tarifStandard}
              onChange={(e) => setTarifStandard(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1" htmlFor="esp-caution">
              Caution (FCFA)
            </label>
            <input
              id="esp-caution"
              type="number"
              min={0}
              step={5000}
              value={cautionStandard}
              onChange={(e) => setCautionStandard(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-900 mb-1" htmlFor="esp-desc">
            Description (équipements, climatisation, parking...)
          </label>
          <textarea
            id="esp-desc"
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Décrivez brièvement les atouts du lieu pour les clients..."
            className="w-full p-3 rounded-lg border border-gray-300 focus:border-gray-900 focus:outline-none text-sm"
          />
        </div>

        {/* Carte localisation du bien */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-sm font-semibold text-gray-900">
              Position sur la carte (touchez pour placer le point)
            </span>
            <button
              type="button"
              onClick={handleUseMyGps}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A1C33] hover:underline cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
              Ma position GPS
            </button>
          </div>
          <BamakoMap
            markers={[]}
            center={coords}
            zoom={13}
            heightClass="h-56"
            interactivePicker
            pickedCoords={coords}
            onPickCoords={setCoords}
          />
          <p className="text-xs text-gray-500 mt-1.5 tabular-nums">
            Coordonnées : {coords.lat}, {coords.lng}
          </p>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-gray-800 cursor-pointer">
          <input
            type="checkbox"
            checked={actif}
            onChange={(e) => setActif(e.target.checked)}
            className="w-4 h-4 accent-[#7A1C33]"
          />
          Publier ce bien dans le catalogue client
        </label>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-12 px-5 rounded-lg border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={saving || compressing}
            className="flex-1 h-12 rounded-lg bg-[#7A1C33] hover:bg-[#5E1427] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            {saving ? 'Enregistrement...' : initialEspace ? 'Mettre à jour' : 'Enregistrer le bien'}
          </button>
        </div>
      </form>
    </div>
  );
}
