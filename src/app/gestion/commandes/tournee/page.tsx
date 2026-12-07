'use client';
// Tournée de livraison d'une journée : les adresses des commandes dans l'ordre
// de passage le plus court (routes réelles), depuis la position du téléphone
// ou une adresse de départ enregistrée.
//  - « Y aller » ouvre le guidage vers l'arrêt (Google Maps ou Waze) ;
//  - « Livrée » enregistre la livraison (confirmée par le serveur, e-mail et
//    facture au client comme d'habitude) et passe à l'arrêt suivant.
// L'ordre calculé reste sur ce téléphone pour la journée : il ne bouge pas
// pendant la tournée, sauf si l'on demande à recalculer.
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Check, LocateFixed, MapPin, Navigation, Phone, RefreshCw, Route, TriangleAlert } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { formatPrix } from '@/lib/format';
import { COLONNES, lignes, statutDe, telephoneLisible, type Commande } from '@/lib/gestion/commandes';
import { ecrireMemoire, lireMemoire } from '@/lib/gestion/memoire';
import {
  calculerParcours, geolocaliser, libelleDuree, libelleKm, lienGoogleMaps, lienWaze, liensParcours, suggestionsAdresse,
  type Coordonnees, type Troncon,
} from '@/lib/gestion/tournee';
import { useChangements, useGestion } from '@/components/gestion/AppliGestion';
import { useStatut } from '@/components/gestion/useStatut';
import { aujourdhui, Bascule, Carte, Chargement, dateCourte, PastilleStatut } from '@/components/gestion/Elements';

type Depart = { mode: 'gps' } | { mode: 'adresse'; libelle: string; lat: number; lon: number };

type Plan = {
  ids: number[];
  coords: Record<string, Coordonnees>;
  troncons: Troncon[];
  retour: Troncon | null;
  km: number;
  minutes: number;
  source: 'routes' | 'estimation';
  depart: Coordonnees;
  departLibelle: string;
  introuvables: number[];
  le: number;
};

const CLE_DEPART = 'tournee-depart';
const CLE_RETOUR = 'tournee-retour';
const aLivrer = (c: Commande) => ['nouvelle', 'preparation', 'livraison'].includes(statutDe(c));

export default function PageTournee() {
  return (
    <Suspense fallback={<Chargement />}>
      <Tournee />
    </Suspense>
  );
}

function positionTelephone(): Promise<Coordonnees> {
  return new Promise((ok, ko) => {
    if (!navigator.geolocation) { ko(new Error('Position indisponible sur ce téléphone')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => ko(new Error(e.code === 1 ? 'Autorisez la localisation pour partir de votre position' : 'Position introuvable, réessayez')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}

function Tournee() {
  const params = useSearchParams();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? params.get('date')! : aujourdhui();
  const { enLigne } = useGestion();
  const cleTournee = `tournee:${date}`;

  const [commandes, setCommandes] = useState<Commande[] | null>(null);
  const [depart, setDepart] = useState<Depart | null>(() => lireMemoire<Depart>(CLE_DEPART)?.valeur ?? null);
  const [retour, setRetour] = useState<boolean>(() => lireMemoire<boolean>(CLE_RETOUR)?.valeur ?? false);
  const [plan, setPlan] = useState<Plan | null>(() => lireMemoire<Plan>(cleTournee)?.valeur ?? null);
  const [calcul, setCalcul] = useState<'non' | 'en-cours'>('non');
  const [erreur, setErreur] = useState<string | null>(null);
  const [reglerDepart, setReglerDepart] = useState(false);
  const [aConfirmer, setAConfirmer] = useState<number | null>(null);

  const charger = useCallback(async () => {
    const { data, error } = await supabase.from('commandes').select(COLONNES).eq('date_livraison', date).order('created_at', { ascending: true });
    if (error) return;
    setCommandes((data as Commande[]).filter((c) => statutDe(c) !== 'annulee'));
  }, [date]);
  useEffect(() => {
    const t = setTimeout(() => { void charger(); }, 0);
    return () => clearTimeout(t);
  }, [charger]);
  useChangements(['commandes'], () => { void charger(); });
  const { changer, enCours } = useStatut();

  const parId = useMemo(() => new Map((commandes ?? []).map((c) => [c.id, c])), [commandes]);
  const actives = useMemo(() => (commandes ?? []).filter(aLivrer), [commandes]);

  // Calcul (ou recalcul) de l'ordre de passage des commandes encore à livrer
  const calculer = useCallback(async (d: Depart | null = depart, avecRetour: boolean = retour) => {
    if (!d) { setReglerDepart(true); return; }
    setCalcul('en-cours');
    setErreur(null);
    try {
      const pointDepart = d.mode === 'gps' ? await positionTelephone() : { lat: d.lat, lon: d.lon };
      const aPlacer = actives.filter((c) => c.adresse_livraison);
      const geo = await Promise.all(aPlacer.map((c) => geolocaliser(c.adresse_livraison!)));
      const trouvees = aPlacer.map((c, i) => ({ c, p: geo[i] })).filter((x): x is { c: Commande; p: NonNullable<typeof x.p> } => !!x.p);
      const introuvables = [...actives.filter((c) => !c.adresse_livraison), ...aPlacer.filter((_, i) => !geo[i])].map((c) => c.id);
      if (trouvees.length === 0 && aPlacer.length > 0) throw new Error('Impossible de localiser les adresses. Vérifiez la connexion.');
      const parcours = await calculerParcours(pointDepart, trouvees.map((x) => x.p), avecRetour);
      const nouveau: Plan = {
        ids: parcours.ordre.map((i) => trouvees[i].c.id),
        coords: Object.fromEntries(trouvees.map((x) => [String(x.c.id), { lat: x.p.lat, lon: x.p.lon }])),
        troncons: parcours.troncons,
        retour: parcours.retour,
        km: parcours.km,
        minutes: parcours.minutes,
        source: parcours.source,
        depart: pointDepart,
        departLibelle: d.mode === 'gps' ? 'votre position' : d.libelle,
        introuvables,
        le: Date.now(),
      };
      setPlan(nouveau);
      ecrireMemoire(cleTournee, nouveau);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Calcul impossible');
    } finally {
      setCalcul('non');
    }
  }, [actives, depart, retour, cleTournee]);

  // Premier calcul automatique quand le départ est connu
  const doitCalculer = !!commandes && !plan && !!depart && actives.length > 0 && calcul === 'non' && !erreur && enLigne;
  useEffect(() => {
    if (!doitCalculer) return;
    const t = setTimeout(() => { void calculer(); }, 0);
    return () => clearTimeout(t);
  }, [doitCalculer, calculer]);

  const choisirDepart = (d: Depart) => {
    setDepart(d);
    ecrireMemoire(CLE_DEPART, d);
    setReglerDepart(false);
    void calculer(d, retour);
  };
  const basculerRetour = () => {
    const v = !retour;
    setRetour(v);
    ecrireMemoire(CLE_RETOUR, v);
    if (plan) void calculer(depart, v);
  };

  // Arrêts du plan encore présents (une commande annulée entre-temps disparaît)
  const arrets = useMemo(() => (plan?.ids ?? []).map((id, k) => ({ c: parId.get(id), troncon: plan!.troncons[k], coords: plan!.coords[String(id)] })).filter((a): a is { c: Commande; troncon: Troncon; coords: Coordonnees } => !!a.c), [plan, parId]);
  const restants = arrets.filter((a) => aLivrer(a.c));
  const prochain = restants[0];
  const horsPlan = plan ? actives.filter((c) => !plan.ids.includes(c.id) && !plan.introuvables.includes(c.id)) : [];
  const introuvables = (plan?.introuvables ?? []).map((id) => parId.get(id)).filter((c): c is Commande => !!c && aLivrer(c));
  const livrees = arrets.length - restants.length;
  const aEncaisser = restants.reduce((s, a) => s + (Number(a.c.total) || 0), 0);
  const liens = plan ? liensParcours(null, restants.map((a) => a.coords), plan.retour ? plan.depart : null) : [];

  const titreJour = date === aujourdhui() ? 'aujourd’hui' : date === aujourdhui(1) ? 'demain' : dateCourte(date);

  const marquerLivree = async (c: Commande) => {
    setAConfirmer(null);
    await changer(c, 'livree');
  };

  return (
    <>
      <Link href="/gestion/commandes" className="-ml-2 mb-2 inline-flex min-h-[44px] items-center gap-1 px-2 text-[14px] font-bold text-olivier-gris">
        <ArrowLeft className="h-5 w-5" aria-hidden="true" /> Commandes
      </Link>
      <h1 className="titre text-[28px] leading-tight">Tournée</h1>
      <p className="text-[13.5px] text-olivier-gris">
        Livraison {titreJour}{commandes ? ` · ${actives.length} à livrer${livrees ? ` · ${livrees} livrée${livrees > 1 ? 's' : ''}` : ''}` : ''}
      </p>

      <div className="mt-3 flex gap-2">
        {[aujourdhui(), aujourdhui(1)].map((d, k) => (
          <Link key={d} href={`/gestion/commandes/tournee?date=${d}`} aria-current={d === date ? 'page' : undefined} className={`min-h-[36px] rounded-full px-3 py-2 text-[12.5px] font-bold ${d === date ? 'bg-[#E7EEDC] text-olivier' : 'text-olivier-gris'}`}>
            {k === 0 ? 'Aujourd’hui' : 'Demain'}
          </Link>
        ))}
      </div>

      {/* Point de départ */}
      <Carte className="mt-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-lin text-terre-cuite" aria-hidden="true">
            {depart?.mode === 'adresse' ? <MapPin className="h-5 w-5" /> : <LocateFixed className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-olivier-gris">Départ</p>
            <p className="truncate text-[15px] font-bold">{!depart ? 'À choisir' : depart.mode === 'gps' ? 'Ma position actuelle' : depart.libelle}</p>
          </div>
          <button type="button" onClick={() => setReglerDepart((v) => !v)} className="min-h-[44px] rounded-xl px-3 text-[13.5px] font-bold text-brique">
            {reglerDepart ? 'Fermer' : 'Modifier'}
          </button>
        </div>
        {(reglerDepart || !depart) && <ChoixDepart choisir={choisirDepart} />}
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#F0E7DA] pt-3">
          <span className="text-[14px] font-semibold">Revenir au départ à la fin</span>
          <Bascule on={retour} libelle="Revenir au départ à la fin" changer={basculerRetour} desactive={calcul === 'en-cours'} />
        </div>
      </Carte>

      <div className="mt-4">
        {!commandes ? (
          <Chargement />
        ) : actives.length === 0 && arrets.length === 0 ? (
          <Carte><p className="text-[14.5px] text-olivier-doux">Aucune commande à livrer {titreJour}.</p></Carte>
        ) : calcul === 'en-cours' ? (
          <Carte>
            <p className="flex items-center gap-2 text-[14.5px] font-bold"><RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" /> Calcul du meilleur parcours…</p>
            <p className="mt-1 text-[13px] text-olivier-gris">Localisation des adresses et des routes.</p>
          </Carte>
        ) : !plan ? (
          <Carte>
            {erreur && <p className="mb-3 rounded-xl bg-[#F1E1DB] px-3 py-2 text-[13.5px] font-semibold text-[#8A3A1E]">{erreur}</p>}
            <p className="text-[14.5px] text-olivier-doux">{depart ? `${actives.length} adresse${actives.length > 1 ? 's' : ''} à ranger dans le meilleur ordre.` : 'Choisissez votre point de départ pour calculer le parcours.'}</p>
            {depart && (
              <button type="button" disabled={!enLigne} onClick={() => void calculer()} className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-olivier text-[15px] font-extrabold text-lin disabled:opacity-50">
                <Route className="h-5 w-5" aria-hidden="true" /> {enLigne ? 'Calculer le parcours' : 'Hors connexion'}
              </button>
            )}
          </Carte>
        ) : (
          <>
            {erreur && <p className="mb-3 rounded-xl bg-[#F1E1DB] px-3 py-2 text-[13.5px] font-semibold text-[#8A3A1E]">{erreur}</p>}

            {/* Résumé et parcours complet */}
            <section className="rounded-3xl bg-olivier p-4 text-lin">
              <p className="text-[22px] font-extrabold leading-tight">
                {restants.length} arrêt{restants.length > 1 ? 's' : ''}
                {restants.length > 0 && <> · {libelleKm(sommeKm(restants.map((a) => a.troncon), plan.retour))}</>}
              </p>
              <p className="mt-0.5 text-[13.5px] text-lin/80">
                {restants.length > 0
                  ? <>Environ {libelleDuree(sommeMinutes(restants.map((a) => a.troncon), plan.retour))} de route{plan.retour ? ', retour compris' : ''} · {formatPrix(aEncaisser)} à encaisser</>
                  : 'Tous les arrêts sont livrés. Belle tournée !'}
              </p>
              {plan.source === 'estimation' && (
                <p className="mt-2 rounded-xl bg-lin/10 px-3 py-2 text-[12.5px]">Itinéraire estimé à vol d’oiseau (service des routes injoignable). Recalculez avec du réseau pour l’ordre exact.</p>
              )}
              {liens.length > 0 && (
                <div className="mt-3 grid gap-2">
                  {liens.map((l, k) => (
                    <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-terre-cuite px-3 text-[14.5px] font-extrabold text-white">
                      <Navigation className="h-5 w-5" aria-hidden="true" />
                      {liens.length > 1 ? `Parcours dans Google Maps · partie ${k + 1}/${liens.length}` : 'Tout le parcours dans Google Maps'}
                    </a>
                  ))}
                </div>
              )}
              <button type="button" disabled={!enLigne} onClick={() => void calculer()} className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-[13.5px] font-bold text-lin/90 disabled:opacity-50">
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Recalculer depuis {depart?.mode === 'gps' ? 'ma position' : 'le départ'}
              </button>
            </section>

            {horsPlan.length > 0 && (
              <button type="button" onClick={() => void calculer()} className="mt-3 w-full rounded-2xl bg-[#FFF6E2] px-4 py-3 text-left text-[13.5px] font-bold text-brique">
                {horsPlan.length} commande{horsPlan.length > 1 ? 's' : ''} ajoutée{horsPlan.length > 1 ? 's' : ''} depuis le calcul · Recalculer
              </button>
            )}

            {/* Arrêts dans l'ordre */}
            <ol className="mt-4">
              {arrets.map((a, k) => {
                const c = a.c;
                const fait = !aLivrer(c);
                const estProchain = prochain?.c.id === c.id;
                const tel = c.telephone_client?.replace(/[^\d+]/g, '');
                return (
                  <li key={c.id}>
                    <p className="flex items-center gap-2 py-1.5 pl-[18px] text-[12.5px] font-semibold text-olivier-gris">
                      <span className="h-5 border-l-2 border-dashed border-[#CDBFAE]" aria-hidden="true" />
                      {k === 0 ? `Depuis ${plan.departLibelle} · ` : ''}{libelleKm(a.troncon.km)} · {libelleDuree(a.troncon.minutes)}
                    </p>
                    <section className={`rounded-3xl border bg-white p-4 ${estProchain ? 'border-terre-cuite shadow-[0_10px_24px_-14px_rgba(194,96,45,0.6)]' : 'border-[#E3D6C4]'} ${fait ? 'opacity-60' : ''}`}>
                      <div className="flex items-start gap-3">
                        <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-full text-[15px] font-extrabold ${fait ? 'bg-olivier text-lin' : estProchain ? 'bg-terre-cuite text-white' : 'bg-lin text-olivier'}`}>
                          {fait ? <Check className="h-5 w-5" strokeWidth={3} aria-label="Livrée" /> : k + 1}
                        </span>
                        <Link href={`/gestion/commandes/${c.id}`} className="min-w-0 flex-1">
                          {estProchain && <span className="text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-terre-cuite">Prochain arrêt</span>}
                          <b className="block text-[16.5px] leading-snug">{c.nom_client || 'Client'} <span className="font-semibold text-olivier-gris">· N° {c.id}</span></b>
                          <span className="block text-[13.5px] leading-snug text-olivier-doux">{c.adresse_livraison}</span>
                          <span className="mt-1 block text-[13px] text-olivier-gris">
                            {lignes(c).length} article{lignes(c).length > 1 ? 's' : ''} · <b className="text-olivier">{formatPrix(Number(c.total) || 0)}</b>{fait ? '' : ' à encaisser'}
                          </span>
                        </Link>
                        <PastilleStatut statut={statutDe(c)} petite />
                      </div>
                      {c.commentaire_client && !fait && <p className="mt-2 rounded-xl bg-[#FFF6E2] px-3 py-2 text-[13.5px]">« {c.commentaire_client} »</p>}
                      {!fait && (
                        aConfirmer === c.id ? (
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button type="button" onClick={() => setAConfirmer(null)} className="min-h-[50px] rounded-2xl border border-[#E3D6C4] text-[14px] font-bold">Annuler</button>
                            <button type="button" disabled={enCours === c.id || !enLigne} onClick={() => void marquerLivree(c)} className="min-h-[50px] rounded-2xl bg-olivier text-[14px] font-extrabold text-lin disabled:opacity-50">
                              {enCours === c.id ? 'Enregistrement…' : 'Confirmer : livrée'}
                            </button>
                          </div>
                        ) : (
                          <div className="mt-3 grid grid-cols-[1fr_auto_auto] gap-2">
                            <a href={lienGoogleMaps(a.coords)} target="_blank" rel="noopener noreferrer" className={`flex min-h-[50px] items-center justify-center gap-2 rounded-2xl text-[14.5px] font-extrabold ${estProchain ? 'bg-terre-cuite text-white' : 'border border-[#E3D6C4]'}`}>
                              <Navigation className="h-5 w-5" aria-hidden="true" /> Y aller
                            </a>
                            <a href={lienWaze(a.coords)} target="_blank" rel="noopener noreferrer" className="flex min-h-[50px] items-center justify-center rounded-2xl border border-[#E3D6C4] px-3.5 text-[13.5px] font-bold">Waze</a>
                            {tel ? (
                              <a href={`tel:${tel}`} aria-label={`Appeler ${telephoneLisible(c.telephone_client)}`} className="flex min-h-[50px] w-[50px] items-center justify-center rounded-2xl border border-[#E3D6C4]"><Phone className="h-5 w-5" aria-hidden="true" /></a>
                            ) : <span />}
                            <button type="button" disabled={!enLigne} onClick={() => setAConfirmer(c.id)} className="col-span-3 flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#E7EEDC] text-[14px] font-extrabold text-olivier disabled:opacity-50">
                              <Check className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" /> Livrée
                            </button>
                          </div>
                        )
                      )}
                    </section>
                  </li>
                );
              })}
              {plan.retour && arrets.length > 0 && (
                <li>
                  <p className="flex items-center gap-2 py-1.5 pl-[18px] text-[12.5px] font-semibold text-olivier-gris">
                    <span className="h-5 border-l-2 border-dashed border-[#CDBFAE]" aria-hidden="true" />
                    {libelleKm(plan.retour.km)} · {libelleDuree(plan.retour.minutes)}
                  </p>
                  <p className="flex items-center gap-3 rounded-3xl border border-dashed border-[#CDBFAE] px-4 py-3 text-[14px] font-bold text-olivier-doux">
                    <MapPin className="h-5 w-5 text-terre-cuite" aria-hidden="true" /> Retour : {plan.departLibelle}
                  </p>
                </li>
              )}
            </ol>

            {introuvables.length > 0 && (
              <Carte className="mt-4">
                <p className="flex items-center gap-2 text-[14px] font-extrabold text-brique"><TriangleAlert className="h-5 w-5" aria-hidden="true" /> Adresse introuvable, hors parcours</p>
                <ul className="mt-2 space-y-1.5">
                  {introuvables.map((c) => (
                    <li key={c.id}>
                      <Link href={`/gestion/commandes/${c.id}`} className="text-[14px] font-bold underline">N° {c.id} · {c.nom_client || 'Client'}</Link>
                      <span className="block text-[13px] text-olivier-gris">{c.adresse_livraison || 'Pas d’adresse'}</span>
                    </li>
                  ))}
                </ul>
              </Carte>
            )}

            <p className="mt-4 text-center text-[11.5px] text-olivier-pale">
              Ordre calculé {new Date(plan.le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · temps de route hors arrêts · routes © OpenStreetMap (OSRM)
            </p>

            {prochain && aConfirmer === null && (
              <div className="sticky bottom-[calc(84px+env(safe-area-inset-bottom))] z-30 mt-4">
                <a href={lienGoogleMaps(prochain.coords)} target="_blank" rel="noopener noreferrer" className="flex min-h-[58px] items-center gap-3 rounded-2xl bg-terre-cuite px-4 text-white shadow-lg">
                  <Navigation className="h-6 w-6 flex-none" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11.5px] font-bold uppercase tracking-[0.08em] text-white/80">Prochain arrêt · {libelleKm(prochain.troncon.km)}</span>
                    <span className="block truncate text-[15px] font-extrabold">{prochain.c.nom_client || 'Client'} · {prochain.c.adresse_livraison}</span>
                  </span>
                </a>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

const sommeKm = (t: Troncon[], retour: Troncon | null) => t.reduce((s, x) => s + x.km, 0) + (retour?.km ?? 0);
const sommeMinutes = (t: Troncon[], retour: Troncon | null) => t.reduce((s, x) => s + x.minutes, 0) + (retour?.minutes ?? 0);

function ChoixDepart({ choisir }: { choisir: (d: Depart) => void }) {
  const [saisie, setSaisie] = useState('');
  const [propositions, setPropositions] = useState<(Coordonnees & { libelle: string })[]>([]);
  useEffect(() => {
    const t = setTimeout(() => { void suggestionsAdresse(saisie).then(setPropositions); }, 300);
    return () => clearTimeout(t);
  }, [saisie]);
  return (
    <div className="mt-3 space-y-2">
      <button type="button" onClick={() => choisir({ mode: 'gps' })} className="flex min-h-[50px] w-full items-center gap-2 rounded-2xl border border-[#E3D6C4] px-4 text-[14.5px] font-bold">
        <LocateFixed className="h-5 w-5 text-terre-cuite" aria-hidden="true" /> Partir de ma position actuelle
      </button>
      <label className="block">
        <span className="sr-only">Adresse de départ</span>
        <input
          type="text"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          placeholder="Ou une adresse de départ…"
          autoComplete="off"
          className="w-full rounded-2xl border border-[#E3D6C4] bg-white px-4 py-3 text-[16px] outline-none focus:border-olivier"
        />
      </label>
      {propositions.length > 0 && saisie.trim().length >= 4 && (
        <ul className="overflow-hidden rounded-2xl border border-[#E3D6C4]">
          {propositions.map((p) => (
            <li key={p.libelle}>
              <button type="button" onClick={() => choisir({ mode: 'adresse', libelle: p.libelle, lat: p.lat, lon: p.lon })} className="flex min-h-[48px] w-full items-center gap-2 border-b border-[#F0E7DA] px-4 text-left text-[14px] last:border-b-0">
                <MapPin className="h-4 w-4 flex-none text-olivier-gris" aria-hidden="true" /> {p.libelle}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
