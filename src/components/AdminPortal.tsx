import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertTriangle,
  Banknote,
  Calendar,
  Check,
  Download,
  Edit3,
  ExternalLink,
  LogOut,
  Map as MapIcon,
  MapPin,
  Plus,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  acceptDemande,
  cancelAdminReservation,
  computeReservationFinances,
  confirmAdminReservation,
  createAdminReservation,
  createEspace,
  createPaiement,
  deletePaiement,
  getDaySlotStatuses,
  listClientsForEspace,
  listDemandesForEspace,
  listOwnerEspaces,
  listPaiementsForEspace,
  listReservationsForEspace,
  refuseDemande,
  updateAdminReservation,
  updateEspace,
} from '../lib/espaceService';
import {
  CATEGORIE_LABELS,
  CRENEAU_SHORT_LABELS,
  MODE_PAIEMENT_LABELS,
  PAIEMENT_TYPE_LABELS,
  STATUT_LABELS,
  type Client,
  type CreneauType,
  type DemandeReservation,
  type Espace,
  type EspaceInput,
  type Paiement,
  type Reservation,
  type ReservationInput,
} from '../types/app';
import {
  formatDateLongFR,
  formatFCFA,
  formatISOToFR,
  formatMonthYearFR,
  getTodayISO,
} from '../lib/format';
import { downloadReceiptPDF } from '../lib/pdfReceipt';
import { seedInitialBamakoData } from '../lib/seedData';
import { EspaceForm } from './EspaceForm';
import { AdminReservationForm } from './AdminReservationForm';
import { ReservationPaiementsView } from './ReservationPaiementsView';
import { BamakoMap, type MapMarkerItem } from './BamakoMap';

type AdminTab = 'biens' | 'demandes' | 'reservations' | 'paiements' | 'carte';

function getFrenchAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'Adresse email invalide.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Cet email possède déjà un compte.';
    case 'auth/weak-password':
      return 'Mot de passe trop court (minimum 6 caractères).';
    case 'auth/popup-closed-by-user':
      return 'Connexion Google annulée.';
    default:
      return 'Erreur de connexion. Vérifiez vos identifiants.';
  }
}

export function AdminPortal() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [espaces, setEspaces] = useState<Espace[]>([]);
  const [selectedEspaceId, setSelectedEspaceId] = useState<string>('');
  const [demandes, setDemandes] = useState<DemandeReservation[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('biens');
  const [espaceFormState, setEspaceFormState] = useState<{
    open: boolean;
    editing: Espace | null;
  }>({ open: false, editing: null });
  const [resFormState, setResFormState] = useState<{
    open: boolean;
    editing: Reservation | null;
    defaultDateISO?: string;
    defaultCreneau?: CreneauType;
  }>({ open: false, editing: null });
  const [paiementsResId, setPaiementsResId] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    let active = true;
    async function loadEspaces() {
      if (!user) {
        setEspaces([]);
        setSelectedEspaceId('');
        return;
      }
      setLoading(true);
      try {
        const list = await listOwnerEspaces(user.uid);
        if (!active) return;
        setEspaces(list);
        if (list.length > 0) {
          setSelectedEspaceId((prev) =>
            prev && list.some((e) => e.id === prev) ? prev : list[0].id
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadEspaces();
    return () => {
      active = false;
    };
  }, [user]);

  const selectedEspace = useMemo(
    () => espaces.find((e) => e.id === selectedEspaceId) ?? null,
    [espaces, selectedEspaceId]
  );

  useEffect(() => {
    let active = true;
    async function loadSubdata() {
      if (!selectedEspace) {
        setDemandes([]);
        setReservations([]);
        setClients([]);
        setPaiements([]);
        setPaiementsResId(null);
        return;
      }
      const [dList, rList, cList, pList] = await Promise.all([
        listDemandesForEspace(selectedEspace.id),
        listReservationsForEspace(selectedEspace.id),
        listClientsForEspace(selectedEspace.id),
        listPaiementsForEspace(selectedEspace.id),
      ]);
      if (!active) return;
      setDemandes(dList);
      setReservations(rList);
      setClients(cList);
      setPaiements(pList);
    }
    loadSubdata();
    return () => {
      active = false;
    };
  }, [selectedEspace?.id]);

  if (!authReady) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center text-sm text-gray-500">
        Vérification de session...
      </div>
    );
  }

  if (!user) {
    return <AdminAuthCard />;
  }

  if (espaceFormState.open) {
    return (
      <EspaceForm
        initialEspace={espaceFormState.editing}
        onCancel={() => setEspaceFormState({ open: false, editing: null })}
        onSave={async (input: EspaceInput) => {
          if (espaceFormState.editing) {
            const updated = await updateEspace(user.uid, espaceFormState.editing, input);
            setEspaces((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
          } else {
            const created = await createEspace(user.uid, input);
            setEspaces((prev) => [...prev, created]);
            setSelectedEspaceId(created.id);
          }
          setEspaceFormState({ open: false, editing: null });
        }}
      />
    );
  }

  if (resFormState.open && selectedEspace) {
    return (
      <AdminReservationForm
        espace={selectedEspace}
        clients={clients}
        existingReservations={reservations}
        initialReservation={resFormState.editing}
        defaultDateISO={resFormState.defaultDateISO}
        defaultCreneau={resFormState.defaultCreneau}
        onCancel={() => setResFormState({ open: false, editing: null })}
        onSave={async (input: ReservationInput) => {
          if (resFormState.editing) {
            const { reservation, newClient } = await updateAdminReservation(
              user.uid,
              selectedEspace.id,
              resFormState.editing,
              input
            );
            setReservations((prev) =>
              prev
                .map((r) => (r.id === reservation.id ? reservation : r))
                .sort((a, b) => a.dateISO.localeCompare(b.dateISO))
            );
            if (newClient) setClients((prev) => [...prev, newClient]);
          } else {
            const { reservation, newClient } = await createAdminReservation(
              user.uid,
              selectedEspace.id,
              input
            );
            setReservations((prev) =>
              [...prev, reservation].sort((a, b) => a.dateISO.localeCompare(b.dateISO))
            );
            if (newClient) setClients((prev) => [...prev, newClient]);
          }
          setResFormState({ open: false, editing: null });
        }}
      />
    );
  }

  const activePaiementsRes = reservations.find((r) => r.id === paiementsResId) ?? null;

  if (activePaiementsRes && selectedEspace) {
    return (
      <ReservationPaiementsView
        espace={selectedEspace}
        reservation={activePaiementsRes}
        paiements={paiements}
        onBack={() => setPaiementsResId(null)}
        onCreatePaiement={async (input) => {
          const created = await createPaiement(user.uid, selectedEspace.id, input);
          setPaiements((prev) => [created, ...prev]);
        }}
        onDeletePaiement={async (p) => {
          await deletePaiement(selectedEspace.id, p.id);
          setPaiements((prev) => prev.filter((x) => x.id !== p.id));
        }}
      />
    );
  }

  const pendingDemandesCount = demandes.filter((d) => d.statut === 'en_attente').length;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Barre compte gérant */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Espace Admin Gérant</h1>
          <p className="text-xs text-gray-500">{user.email}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEspaceFormState({ open: true, editing: null })}
            className="h-10 px-3.5 rounded-lg bg-[#7A1C33] hover:bg-[#5E1427] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter un bien
          </button>
          <button
            type="button"
            onClick={() => auth && signOut(auth)}
            className="h-10 px-3 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Sélecteur de bien si plusieurs espaces */}
      {espaces.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-500">Bien sélectionné :</span>
            <select
              value={selectedEspaceId}
              onChange={(e) => setSelectedEspaceId(e.target.value)}
              className="h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm font-semibold"
            >
              {espaces.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nom} ({CATEGORIE_LABELS[e.categorie]})
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-1 overflow-x-auto border border-gray-200 rounded-lg p-1 bg-gray-50">
            {(
              [
                { id: 'biens', label: `Mes biens (${espaces.length})` },
                {
                  id: 'demandes',
                  label: `Demandes${pendingDemandesCount ? ` (${pendingDemandesCount})` : ''}`,
                },
                { id: 'reservations', label: 'Réservations' },
                { id: 'paiements', label: 'Paiements' },
                { id: 'carte', label: 'Carte clients' },
              ] as { id: AdminTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  tab === t.id ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Chargement de vos biens...</p>
      ) : espaces.length === 0 ? (
        <div className="border border-gray-200 rounded-xl p-10 text-center space-y-3">
          <h2 className="text-base font-bold text-gray-900">
            Ajoutez votre première salle, maquis ou appartement
          </h2>
          <p className="text-sm text-gray-500">
            Publiez ses photos et sa position sur la carte pour recevoir des demandes clients et gérer vos réservations.
          </p>
          <button
            type="button"
            onClick={() => setEspaceFormState({ open: true, editing: null })}
            className="h-11 px-5 rounded-lg bg-[#7A1C33] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Créer un bien
          </button>
          <button
            type="button"
            onClick={async () => {
              setActionError(null);
              try {
                const created = await seedInitialBamakoData(user.uid);
                setEspaces((prev) => [...prev, ...created]);
                if (created.length > 0) setSelectedEspaceId(created[0].id);
              } catch (err: unknown) {
                setActionError(err instanceof Error ? err.message : 'Erreur lors du chargement des données.');
              }
            }}
            className="h-11 px-5 rounded-lg border border-gray-300 text-gray-800 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            Charger données démo Bamako
          </button>
        </div>
      ) : tab === 'biens' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {espaces.map((item) => (
            <article
              key={item.id}
              className="border border-gray-200 rounded-xl overflow-hidden bg-white flex flex-col"
            >
              <div className="aspect-[16/10] bg-gray-100 relative">
                {item.photos[0] ? (
                  <img src={item.photos[0]} alt={item.nom} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                    Pas de photo
                  </div>
                )}
                <span
                  className={`absolute top-2 left-2 text-[11px] font-semibold px-2 py-0.5 rounded ${
                    item.actif ? 'bg-emerald-700 text-white' : 'bg-gray-800 text-white'
                  }`}
                >
                  {item.actif ? 'Publié' : 'Masqué'}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs text-gray-500">{CATEGORIE_LABELS[item.categorie]}</p>
                  <h2 className="font-bold text-base text-gray-900">{item.nom}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">{item.quartier}</p>
                  <p className="text-sm font-bold text-[#7A1C33] mt-2 tabular-nums">
                    {formatFCFA(item.tarifStandard)}
                  </p>
                </div>

                <div className="flex gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEspaceId(item.id);
                      setTab('reservations');
                    }}
                    className="flex-1 h-9 rounded-lg border border-gray-300 text-xs font-semibold text-gray-800 hover:bg-gray-50 cursor-pointer"
                  >
                    Planning
                  </button>
                  <button
                    type="button"
                    onClick={() => setEspaceFormState({ open: true, editing: item })}
                    className="h-9 px-3 rounded-lg bg-gray-900 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Modifier
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : tab === 'demandes' && selectedEspace ? (
        <AdminDemandesTab
          demandes={demandes}
          onAccept={async (d) => {
            setActionError(null);
            try {
              const res = await acceptDemande(user.uid, selectedEspace, d);
              setDemandes((prev) => prev.map((x) => (x.id === d.id ? res.demande : x)));
              setReservations((prev) =>
                [...prev, res.reservation].sort((a, b) => a.dateISO.localeCompare(b.dateISO))
              );
              setClients((prev) => [...prev, res.client]);
            } catch (err: unknown) {
              setActionError(err instanceof Error ? err.message : 'Erreur lors de l’acceptation.');
            }
          }}
          onRefuse={async (d) => {
            setActionError(null);
            const updated = await refuseDemande(selectedEspace.id, d);
            setDemandes((prev) => prev.map((x) => (x.id === d.id ? updated : x)));
          }}
        />
      ) : tab === 'reservations' && selectedEspace ? (
        <AdminReservationsTab
          reservations={reservations}
          paiements={paiements}
          onNew={(dateISO, creneau) =>
            setResFormState({
              open: true,
              editing: null,
              defaultDateISO: dateISO,
              defaultCreneau: creneau,
            })
          }
          onEdit={(r) => setResFormState({ open: true, editing: r })}
          onOpenPaiements={(r) => setPaiementsResId(r.id)}
          onConfirm={async (r) => {
            const updated = await confirmAdminReservation(user.uid, selectedEspace.id, r);
            setReservations((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
          }}
          onCancel={async (r) => {
            const updated = await cancelAdminReservation(selectedEspace.id, r);
            setReservations((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
          }}
        />
      ) : tab === 'paiements' && selectedEspace ? (
        <AdminPaiementsTab
          espace={selectedEspace}
          reservations={reservations}
          paiements={paiements}
          onOpenReservationPaiements={(resId) => setPaiementsResId(resId)}
        />
      ) : (
        <AdminMapTab espaces={espaces} clients={clients} demandes={demandes} />
      )}
    </div>
  );
}

function AdminDemandesTab({
  demandes,
  onAccept,
  onRefuse,
}: {
  demandes: DemandeReservation[];
  onAccept: (d: DemandeReservation) => Promise<void>;
  onRefuse: (d: DemandeReservation) => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  if (demandes.length === 0) {
    return (
      <div className="border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
        Aucune demande client reçue pour ce bien pour l&apos;instant.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {demandes.map((d) => {
        const waPhone = d.clientTelephone.replace(/[^\d]/g, '');
        return (
          <article
            key={d.id}
            className="border border-gray-200 rounded-xl p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span className="font-semibold text-gray-900">
                  {formatDateLongFR(d.dateISO)}
                </span>
                <span>·</span>
                <span>{CRENEAU_SHORT_LABELS[d.creneau]}</span>
                <span>·</span>
                <span
                  className={
                    d.statut === 'acceptee'
                      ? 'text-emerald-700 font-semibold'
                      : d.statut === 'refusee'
                      ? 'text-red-600 font-semibold'
                      : 'text-amber-700 font-semibold'
                  }
                >
                  {d.statut === 'en_attente'
                    ? 'En attente'
                    : d.statut === 'acceptee'
                    ? 'Acceptée'
                    : 'Refusée'}
                </span>
              </div>

              <h3 className="font-bold text-base text-gray-900">
                {d.typeEvenement} — {d.clientNom}
              </h3>

              <div className="flex flex-wrap gap-3 text-xs text-gray-600">
                <span>{d.clientTelephone}</span>
                {d.clientQuartier && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {d.clientQuartier}
                  </span>
                )}
                {waPhone && (
                  <a
                    href={`https://wa.me/${waPhone}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-700 font-semibold hover:underline"
                  >
                    Écrire sur WhatsApp
                  </a>
                )}
              </div>

              {d.notes && <p className="text-xs text-gray-500 pt-1">{d.notes}</p>}
            </div>

            {d.statut === 'en_attente' && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={async () => {
                    setBusyId(d.id);
                    try {
                      await onAccept(d);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="h-10 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Accepter
                </button>
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={async () => {
                    setBusyId(d.id);
                    try {
                      await onRefuse(d);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="h-10 px-3 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  Refuser
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function AdminReservationsTab({
  reservations,
  paiements,
  onNew,
  onEdit,
  onOpenPaiements,
  onConfirm,
  onCancel,
}: {
  reservations: Reservation[];
  paiements: Paiement[];
  onNew: (dateISO?: string, creneau?: CreneauType) => void;
  onEdit: (r: Reservation) => void;
  onOpenPaiements: (r: Reservation) => void;
  onConfirm: (r: Reservation) => Promise<void>;
  onCancel: (r: Reservation) => Promise<void>;
}) {
  const todayISO = getTodayISO();
  const [checkDateISO, setCheckDateISO] = useState(todayISO);
  const [filterStatut, setFilterStatut] = useState<'actives' | 'option' | 'confirme' | 'annulee'>(
    'actives'
  );
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const dayStatuses = useMemo(
    () => getDaySlotStatuses(reservations, checkDateISO),
    [reservations, checkDateISO]
  );

  const months = useMemo(() => {
    const s = new Set<string>();
    for (const r of reservations) {
      if (r.dateISO?.length >= 7) s.add(r.dateISO.slice(0, 7));
    }
    return Array.from(s).sort();
  }, [reservations]);

  const filtered = useMemo(
    () =>
      reservations.filter((r) => {
        if (selectedMonth !== 'all' && !r.dateISO.startsWith(selectedMonth)) return false;
        if (filterStatut === 'actives') return r.statut !== 'annulee';
        return r.statut === filterStatut;
      }),
    [reservations, selectedMonth, filterStatut]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const expiredCount = useMemo(
    () =>
      reservations.filter(
        (r) => r.statut === 'option' && r.optionExpireLe && r.optionExpireLe < todayISO
      ).length,
    [reservations, todayISO]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNew()}
          className="h-11 px-4 rounded-lg bg-[#7A1C33] hover:bg-[#5E1427] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nouvelle réservation
        </button>

        {expiredCount > 0 && (
          <div className="text-xs font-semibold text-red-700 inline-flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            {expiredCount} option{expiredCount > 1 ? 's' : ''} expirée{expiredCount > 1 ? 's' : ''}
          </div>
        )}
      </div>

      {/* Vérificateur de date */}
      <div className="border border-gray-200 rounded-xl p-4 bg-white space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-gray-900 inline-flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-500" />
            Vérifier une date ({formatISOToFR(checkDateISO)})
          </span>
          <input
            type="date"
            value={checkDateISO}
            onChange={(e) => setCheckDateISO(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-gray-300 text-xs"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-2">
          {(['matin', 'soir', 'journee'] as CreneauType[]).map((c) => {
            const st = dayStatuses[c];
            return (
              <div
                key={c}
                className="p-3 rounded-lg border border-gray-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-900">{CRENEAU_SHORT_LABELS[c]}</p>
                  <p className="text-xs text-gray-500 truncate">{st.raison}</p>
                </div>
                {st.disponible ? (
                  <button
                    type="button"
                    onClick={() => onNew(checkDateISO, c)}
                    className="h-8 px-2.5 rounded bg-gray-900 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Réserver
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-red-600 shrink-0">Pris</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(
            [
              { id: 'actives', label: 'Actives' },
              { id: 'option', label: 'En option' },
              { id: 'confirme', label: 'Confirmées' },
              { id: 'annulee', label: 'Annulées' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterStatut(f.id)}
              className={`h-9 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                filterStatut === f.id
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-700 border-gray-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="h-9 px-2.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold"
        >
          <option value="all">Tous les mois</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {formatMonthYearFR(m)}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
          Aucune réservation dans ce filtre.
        </div>
      ) : (
        <div className="space-y-2.5">
          {paginated.map((r) => {
            const isExpired =
              r.statut === 'option' && Boolean(r.optionExpireLe) && r.optionExpireLe < todayISO;
            const finances = computeReservationFinances(r, paiements);

            return (
              <article
                key={r.id}
                className="border border-gray-200 rounded-xl p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <span className="font-semibold text-gray-900">
                      {formatDateLongFR(r.dateISO)}
                    </span>
                    <span>·</span>
                    <span>{CRENEAU_SHORT_LABELS[r.creneau]}</span>
                    <span>·</span>
                    <span
                      className={
                        isExpired
                          ? 'text-red-700 font-semibold'
                          : r.statut === 'confirme'
                          ? 'text-emerald-700 font-semibold'
                          : r.statut === 'option'
                          ? 'text-amber-700 font-semibold'
                          : 'text-gray-500'
                      }
                    >
                      {isExpired ? 'Option expirée' : STATUT_LABELS[r.statut]}
                    </span>
                  </div>

                  <p className="font-bold text-base text-gray-900 mt-1">
                    {r.typeEvenement} — {r.clientNom}
                  </p>
                  <p className="text-xs text-gray-600">
                    {r.clientTelephone}
                    {r.clientQuartier ? ` · ${r.clientQuartier}` : ''} ·{' '}
                    <span className="font-semibold text-gray-900">{formatFCFA(r.prixConvenu)}</span>
                  </p>
                  <p className="text-xs mt-1 tabular-nums">
                    <span className="text-emerald-700 font-semibold">
                      Payé : {formatFCFA(finances.totalPayeLocation)}
                    </span>
                    <span className="text-gray-400 mx-1.5">·</span>
                    <span
                      className={
                        finances.resteAPayer > 0
                          ? 'text-[#7A1C33] font-semibold'
                          : 'text-gray-500'
                      }
                    >
                      Reste : {formatFCFA(finances.resteAPayer)}
                    </span>
                    {finances.cautionDetenue > 0 && (
                      <>
                        <span className="text-gray-400 mx-1.5">·</span>
                        <span className="text-gray-600">
                          Caution : {formatFCFA(finances.cautionDetenue)}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                {r.statut !== 'annulee' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenPaiements(r)}
                      className="h-9 px-3 rounded-lg bg-gray-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Banknote className="w-3.5 h-3.5" />
                      Paiements
                    </button>
                    {r.statut === 'option' && (
                      <button
                        type="button"
                        onClick={() => onConfirm(r)}
                        className="h-9 px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirmer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEdit(r)}
                      className="h-9 px-3 rounded-lg border border-gray-300 text-xs font-semibold text-gray-800 cursor-pointer"
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Annuler la réservation de ${r.clientNom} ? La date redeviendra libre.`
                          )
                        ) {
                          onCancel(r);
                        }
                      }}
                      className="h-9 px-3 rounded-lg border border-red-200 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AdminPaiementsTab({
  espace,
  reservations,
  paiements,
  onOpenReservationPaiements,
}: {
  espace: Espace;
  reservations: Reservation[];
  paiements: Paiement[];
  onOpenReservationPaiements: (reservationId: string) => void;
}) {
  const summary = useMemo(() => {
    let totalEncaisse = 0;
    let totalCaution = 0;
    let totalReste = 0;

    for (const p of paiements) {
      if (p.type === 'acompte' || p.type === 'solde') totalEncaisse += p.montant;
      else if (p.type === 'caution_recue') totalCaution += p.montant;
      else if (p.type === 'caution_remboursee') totalCaution -= p.montant;
    }

    for (const r of reservations) {
      if (r.statut === 'annulee') continue;
      totalReste += computeReservationFinances(r, paiements).resteAPayer;
    }

    return {
      totalEncaisse,
      totalReste,
      totalCaution: Math.max(0, totalCaution),
    };
  }, [reservations, paiements]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <p className="text-xs text-gray-500">Total encaissé (location)</p>
          <p className="text-xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatFCFA(summary.totalEncaisse)}
          </p>
        </div>
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <p className="text-xs text-gray-500">Soldes restants à recevoir</p>
          <p className="text-xl font-bold text-[#7A1C33] tabular-nums mt-1">
            {formatFCFA(summary.totalReste)}
          </p>
        </div>
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <p className="text-xs text-gray-500">Cautions détenues</p>
          <p className="text-xl font-bold text-gray-900 tabular-nums mt-1">
            {formatFCFA(summary.totalCaution)}
          </p>
        </div>
      </div>

      <div className="border border-gray-200 rounded-xl bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-bold text-gray-900">
            Historique des paiements ({paiements.length})
          </h2>
        </div>

        {paiements.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-500">
            Aucun paiement enregistré. Ouvrez une réservation et cliquez sur « Paiements » pour
            enregistrer un acompte ou un solde.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {paiements.map((p) => {
              const res = reservations.find((r) => r.id === p.reservationId);
              const fin = res
                ? computeReservationFinances(res, paiements)
                : { totalPayeLocation: p.montant, resteAPayer: 0 };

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
                      {p.clientNom} — {PAIEMENT_TYPE_LABELS[p.type]} (
                      <span className="text-[#7A1C33] tabular-nums">{formatFCFA(p.montant)}</span>)
                    </p>
                    <p className="text-xs text-gray-500">
                      Événement du {formatISOToFR(p.dateEvenementISO)}
                      {p.reference ? ` · Réf : ${p.reference}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        downloadReceiptPDF({
                          espace,
                          reservation: res,
                          paiement: p,
                          totalPayeLocation: fin.totalPayeLocation,
                          resteAPayer: fin.resteAPayer,
                        })
                      }
                      className="h-9 px-3 rounded-lg bg-gray-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Reçu PDF
                    </button>
                    {res && (
                      <button
                        type="button"
                        onClick={() => onOpenReservationPaiements(res.id)}
                        className="h-9 px-3 rounded-lg border border-gray-300 text-xs font-semibold text-gray-800 cursor-pointer"
                      >
                        Dossier
                      </button>
                    )}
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

function AdminMapTab({
  espaces,
  clients,
  demandes,
}: {
  espaces: Espace[];
  clients: Client[];
  demandes: DemandeReservation[];
}) {
  const markers: MapMarkerItem[] = useMemo(() => {
    const m: MapMarkerItem[] = [];
    for (const e of espaces) {
      m.push({
        id: `esp-${e.id}`,
        lat: e.lat,
        lng: e.lng,
        title: e.nom,
        subtitle: `Bien · ${e.quartier}`,
        kind: 'espace',
      });
    }
    for (const c of clients) {
      m.push({
        id: `cli-${c.id}`,
        lat: c.lat,
        lng: c.lng,
        title: `Client : ${c.nom}`,
        subtitle: `${c.telephone}${c.quartier ? ` · ${c.quartier}` : ''}`,
        kind: 'client',
      });
    }
    for (const d of demandes.filter((x) => x.statut === 'en_attente')) {
      m.push({
        id: `dem-${d.id}`,
        lat: d.clientLat,
        lng: d.clientLng,
        title: `Demande : ${d.clientNom}`,
        subtitle: `${formatISOToFR(d.dateISO)} · ${d.clientTelephone}`,
        kind: 'demande',
      });
    }
    return m;
  }, [espaces, clients, demandes]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-gray-900 inline-flex items-center gap-2">
          <MapIcon className="w-4 h-4 text-gray-500" />
          Carte de vos biens et localisation des clients
        </h2>
        <div className="flex items-center gap-4 text-xs text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7A1C33]" /> Vos biens
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" /> Clients
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B45309]" /> Demandes
          </span>
        </div>
      </div>

      <BamakoMap markers={markers} heightClass="h-[420px]" zoom={12} />

      {clients.length > 0 && (
        <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 bg-white">
          {clients.map((c) => (
            <div key={c.id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold text-gray-900">{c.nom}</p>
                <p className="text-xs text-gray-500">
                  {c.telephone} {c.quartier ? `· ${c.quartier}` : ''}
                </p>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-[#7A1C33] inline-flex items-center gap-1 hover:underline shrink-0"
              >
                Itinéraire
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AdminAuthCard() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogle() {
    if (!auth || !googleProvider) return;
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setError(getFrenchAuthError(code));
    } finally {
      setLoading(false);
    }
  }

  async function handleEmail(e: FormEvent) {
    e.preventDefault();
    if (!auth) return;
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      setError(getFrenchAuthError(code));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="border border-gray-200 rounded-xl p-6 bg-white space-y-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {mode === 'login' ? 'Connexion Espace Admin' : 'Créer un compte Gérant'}
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Gérez vos salles, appartements, photos, demandes et réservations.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="w-full h-11 rounded-lg border border-gray-300 hover:bg-gray-50 text-sm font-semibold text-gray-800 flex items-center justify-center gap-2 cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-2H12z"
            />
          </svg>
          Continuer avec Google
        </button>

        <div className="flex items-center gap-3">
          <div className="h-px bg-gray-200 flex-1" />
          <span className="text-xs text-gray-400">ou</span>
          <div className="h-px bg-gray-200 flex-1" />
        </div>

        <form onSubmit={handleEmail} className="space-y-3">
          <input
            type="email"
            placeholder="Email professionnel"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
          />
          <input
            type="password"
            placeholder="Mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-[#7A1C33] hover:bg-[#5E1427] text-white text-sm font-semibold cursor-pointer"
          >
            {loading ? 'Chargement...' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError(null);
          }}
          className="w-full text-center text-xs font-semibold text-gray-600 hover:underline cursor-pointer"
        >
          {mode === 'login' ? 'Pas encore de compte ? S’inscrire' : 'Déjà un compte ? Se connecter'}
        </button>
      </div>
    </div>
  );
}
