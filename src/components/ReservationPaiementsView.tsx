import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Download, MessageCircle, Trash2 } from 'lucide-react';
import {
  CRENEAU_SHORT_LABELS,
  MODE_PAIEMENT_LABELS,
  PAIEMENT_TYPE_LABELS,
  type Espace,
  type ModePaiement,
  type Paiement,
  type PaiementInput,
  type PaiementType,
  type Reservation,
} from '../types/app';
import { computeReservationFinances } from '../lib/espaceService';
import { formatFCFA, formatISOToFR, getTodayISO } from '../lib/format';
import { downloadReceiptPDF } from '../lib/pdfReceipt';

interface ReservationPaiementsViewProps {
  espace: Espace;
  reservation: Reservation;
  paiements: Paiement[];
  onCreatePaiement: (input: PaiementInput) => Promise<void>;
  onDeletePaiement: (paiement: Paiement) => Promise<void>;
  onBack: () => void;
}

export function ReservationPaiementsView({
  espace,
  reservation,
  paiements,
  onCreatePaiement,
  onDeletePaiement,
  onBack,
}: ReservationPaiementsViewProps) {
  const resPaiements = useMemo(
    () => paiements.filter((p) => p.reservationId === reservation.id),
    [paiements, reservation.id]
  );

  const finances = useMemo(
    () => computeReservationFinances(reservation, resPaiements),
    [reservation, resPaiements]
  );

  const [type, setType] = useState<PaiementType>(
    finances.totalPayeLocation === 0 ? 'acompte' : 'solde'
  );
  const [montant, setMontant] = useState(() =>
    finances.totalPayeLocation === 0
      ? String(Math.round(reservation.prixConvenu * 0.3))
      : String(finances.resteAPayer)
  );
  const [datePaiementISO, setDatePaiementISO] = useState(getTodayISO());
  const [modePaiement, setModePaiement] = useState<ModePaiement>('orange_money');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSelectType(nextType: PaiementType) {
    setType(nextType);
    if (nextType === 'acompte') {
      setMontant(String(Math.round(reservation.prixConvenu * 0.3)));
    } else if (nextType === 'solde') {
      setMontant(String(finances.resteAPayer));
    } else if (nextType === 'caution_recue') {
      setMontant(String(reservation.caution));
    } else {
      setMontant(String(finances.cautionDetenue || reservation.caution));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const amountNum = Math.round(Number(montant) || 0);
    if (amountNum < 1) {
      setError('Entrez un montant valide supérieur à 0 FCFA.');
      return;
    }

    setSaving(true);
    try {
      await onCreatePaiement({
        reservationId: reservation.id,
        clientNom: reservation.clientNom,
        clientTelephone: reservation.clientTelephone,
        dateEvenementISO: reservation.dateISO,
        type,
        montant: amountNum,
        datePaiementISO,
        modePaiement,
        reference,
      });
      setReference('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    } finally {
      setSaving(false);
    }
  }

  const cleanWaPhone = reservation.clientTelephone.replace(/[^\d]/g, '');
  const reminderMsg =
    finances.resteAPayer > 0
      ? `Bonjour ${reservation.clientNom}, rappel pour votre reservation a ${espace.nom} le ${formatISOToFR(
          reservation.dateISO
        )} (${CRENEAU_SHORT_LABELS[reservation.creneau]}). Deja verse : ${formatFCFA(
          finances.totalPayeLocation
        )}. Solde restant : ${formatFCFA(
          finances.resteAPayer
        )} (Orange Money / Moov Money / Especes). Merci.`
      : `Bonjour ${reservation.clientNom}, votre reservation a ${espace.nom} le ${formatISOToFR(
          reservation.dateISO
        )} est entierement soldee (${formatFCFA(finances.totalPayeLocation)}). A bientot !`;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 cursor-pointer"
            aria-label="Retour"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-gray-900">
              Paiements & Reçus — {reservation.clientNom}
            </h1>
            <p className="text-xs text-gray-500">
              {reservation.typeEvenement} · {formatISOToFR(reservation.dateISO)} (
              {CRENEAU_SHORT_LABELS[reservation.creneau]})
            </p>
          </div>
        </div>

        {cleanWaPhone && (
          <a
            href={`https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(reminderMsg)}`}
            target="_blank"
            rel="noreferrer"
            className="h-10 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            Rappel WhatsApp
          </a>
        )}
      </div>

      {/* Résumé financier */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="border border-gray-200 rounded-xl p-3.5 bg-white">
          <p className="text-xs text-gray-500">Prix convenu</p>
          <p className="text-base font-bold text-gray-900 tabular-nums mt-0.5">
            {formatFCFA(reservation.prixConvenu)}
          </p>
        </div>
        <div className="border border-gray-200 rounded-xl p-3.5 bg-white">
          <p className="text-xs text-gray-500">Encaissé</p>
          <p className="text-base font-bold text-emerald-700 tabular-nums mt-0.5">
            {formatFCFA(finances.totalPayeLocation)}
          </p>
        </div>
        <div className="border border-gray-200 rounded-xl p-3.5 bg-white">
          <p className="text-xs text-gray-500">Reste à payer</p>
          <p className="text-base font-bold text-[#7A1C33] tabular-nums mt-0.5">
            {formatFCFA(finances.resteAPayer)}
          </p>
        </div>
        <div className="border border-gray-200 rounded-xl p-3.5 bg-white">
          <p className="text-xs text-gray-500">Caution détenue</p>
          <p className="text-base font-bold text-gray-900 tabular-nums mt-0.5">
            {formatFCFA(finances.cautionDetenue)}
          </p>
        </div>
      </div>

      {/* Formulaire ajout paiement */}
      <form
        onSubmit={handleSubmit}
        className="border border-gray-200 rounded-xl p-5 bg-white space-y-4"
      >
        <h2 className="text-sm font-bold text-gray-900">Enregistrer un versement</h2>

        {error && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            ['acompte', 'solde', 'caution_recue', 'caution_remboursee'] as PaiementType[]
          ).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => handleSelectType(t)}
              className={`h-10 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                type === t
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
              }`}
            >
              {PAIEMENT_TYPE_LABELS[t]}
            </button>
          ))}
        </div>

        {(type === 'acompte' || type === 'solde') && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-500">Raccourcis :</span>
            <button
              type="button"
              onClick={() => setMontant(String(Math.round(reservation.prixConvenu * 0.3)))}
              className="h-8 px-2.5 rounded border border-gray-300 text-xs font-semibold hover:bg-gray-50 cursor-pointer"
            >
              30 % ({formatFCFA(Math.round(reservation.prixConvenu * 0.3))})
            </button>
            <button
              type="button"
              onClick={() => setMontant(String(Math.round(reservation.prixConvenu * 0.5)))}
              className="h-8 px-2.5 rounded border border-gray-300 text-xs font-semibold hover:bg-gray-50 cursor-pointer"
            >
              50 % ({formatFCFA(Math.round(reservation.prixConvenu * 0.5))})
            </button>
            {finances.resteAPayer > 0 && (
              <button
                type="button"
                onClick={() => setMontant(String(finances.resteAPayer))}
                className="h-8 px-2.5 rounded border border-gray-300 text-xs font-semibold hover:bg-gray-50 cursor-pointer"
              >
                Solde ({formatFCFA(finances.resteAPayer)})
              </button>
            )}
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Montant (FCFA) *
            </label>
            <input
              type="number"
              min={1}
              step={500}
              value={montant}
              onChange={(e) => setMontant(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm font-semibold tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Mode de paiement *
            </label>
            <select
              value={modePaiement}
              onChange={(e) => setModePaiement(e.target.value as ModePaiement)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm"
            >
              {(Object.keys(MODE_PAIEMENT_LABELS) as ModePaiement[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_PAIEMENT_LABELS[m]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Date ({formatISOToFR(datePaiementISO)})
            </label>
            <input
              type="date"
              value={datePaiementISO}
              onChange={(e) => setDatePaiementISO(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Référence transaction Orange / Moov (optionnel)
          </label>
          <input
            type="text"
            maxLength={80}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Ex : PP261129.1840.A12345"
            className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full h-11 rounded-lg bg-[#7A1C33] hover:bg-[#5E1427] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Enregistrement...' : 'Enregistrer le paiement et générer le reçu'}
        </button>
      </form>

      {/* Historique des paiements */}
      <div className="border border-gray-200 rounded-xl bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">
            Reçus émis ({resPaiements.length})
          </h2>
        </div>

        {resPaiements.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">
            Aucun paiement enregistré pour cette réservation.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {resPaiements.map((p) => {
              const receiptMsg = `Bonjour ${p.clientNom}, voici la confirmation de votre paiement (${
                PAIEMENT_TYPE_LABELS[p.type]
              }) de ${formatFCFA(p.montant)} par ${
                MODE_PAIEMENT_LABELS[p.modePaiement]
              } le ${formatISOToFR(p.datePaiementISO)} pour ${espace.nom}. Recu N° ${
                p.numeroRecu
              }. Reste a payer : ${formatFCFA(finances.resteAPayer)}.`;

              return (
                <div
                  key={p.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span className="font-mono font-semibold text-gray-800">{p.numeroRecu}</span>
                      <span>·</span>
                      <span>{formatISOToFR(p.datePaiementISO)}</span>
                      <span>·</span>
                      <span>{MODE_PAIEMENT_LABELS[p.modePaiement]}</span>
                    </div>
                    <p className="font-bold text-sm text-gray-900 mt-0.5">
                      {PAIEMENT_TYPE_LABELS[p.type]} —{' '}
                      <span className="tabular-nums text-[#7A1C33]">
                        {formatFCFA(p.montant)}
                      </span>
                    </p>
                    {p.reference && (
                      <p className="text-xs text-gray-500 mt-0.5">Réf : {p.reference}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        downloadReceiptPDF({
                          espace,
                          reservation,
                          paiement: p,
                          totalPayeLocation: finances.totalPayeLocation,
                          resteAPayer: finances.resteAPayer,
                        })
                      }
                      className="h-9 px-3 rounded-lg bg-gray-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Reçu PDF
                    </button>

                    {cleanWaPhone && (
                      <a
                        href={`https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(
                          receiptMsg
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="h-9 px-3 rounded-lg border border-emerald-700 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Supprimer ce paiement (${p.numeroRecu}) ?`)) {
                          onDeletePaiement(p);
                        }
                      }}
                      className="h-9 w-9 rounded-lg border border-gray-200 text-gray-500 hover:text-red-700 flex items-center justify-center cursor-pointer"
                      aria-label="Supprimer le paiement"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
