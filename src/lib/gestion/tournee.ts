// Tournée de livraison : ordre de passage le plus court entre les adresses
// d'une journée, à partir d'un point de départ (position du téléphone ou
// adresse enregistrée).
//
// 1. Chaque adresse est géolocalisée par la Base Adresse Nationale (mémorisée
//    sur le téléphone pour ne pas la redemander).
// 2. L'ordre est calculé sur les routes réelles par OSRM (OpenStreetMap) : il
//    tient compte des ponts sur la Seine, des sens uniques… Seules les
//    coordonnées partent vers ce service, jamais le nom du client.
// 3. Sans réseau vers OSRM, repli sur un calcul local à vol d'oiseau (plus
//    proche voisin puis amélioration 2-opt), avec des temps estimés.

import { lireMemoire, ecrireMemoire } from './memoire';

export type Coordonnees = { lat: number; lon: number };

export type Troncon = { km: number; minutes: number };

export type Parcours = {
  // indices des étapes (dans le tableau fourni) dans l'ordre de passage
  ordre: number[];
  // trajet pour rejoindre chaque étape de l'ordre (depuis le départ ou l'étape précédente)
  troncons: Troncon[];
  // trajet de retour au départ, si demandé
  retour: Troncon | null;
  km: number;
  minutes: number;
  source: 'routes' | 'estimation';
};

const API_ADRESSE = 'https://api-adresse.data.gouv.fr/search/';
const OSRM = 'https://router.project-osrm.org/trip/v1/driving/';

// --- Géolocalisation des adresses -----------------------------------------

export async function geolocaliser(adresse: string): Promise<(Coordonnees & { libelle: string }) | null> {
  const cle = `geo:${adresse.trim().toLowerCase()}`;
  const connu = lireMemoire<Coordonnees & { libelle: string }>(cle);
  if (connu) return connu.valeur;
  try {
    const rep = await fetch(`${API_ADRESSE}?q=${encodeURIComponent(adresse)}&limit=1`);
    if (!rep.ok) return null;
    const f = (await rep.json())?.features?.[0];
    const [lon, lat] = f?.geometry?.coordinates ?? [];
    if (typeof lat !== 'number' || typeof lon !== 'number') return null;
    const r = { lat, lon, libelle: String(f.properties?.label ?? adresse) };
    ecrireMemoire(cle, r);
    return r;
  } catch {
    return null;
  }
}

// Suggestions pour saisir l'adresse de départ
export async function suggestionsAdresse(saisie: string): Promise<(Coordonnees & { libelle: string })[]> {
  if (saisie.trim().length < 4) return [];
  try {
    const rep = await fetch(`${API_ADRESSE}?q=${encodeURIComponent(saisie)}&limit=5`);
    const corps = await rep.json();
    return (corps?.features ?? []).map((f: { geometry: { coordinates: [number, number] }; properties: { label: string } }) => ({
      lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], libelle: f.properties.label,
    }));
  } catch {
    return [];
  }
}

// --- Calcul du parcours ----------------------------------------------------

export async function calculerParcours(depart: Coordonnees, etapes: Coordonnees[], retour: boolean): Promise<Parcours> {
  if (etapes.length === 0) return { ordre: [], troncons: [], retour: null, km: 0, minutes: 0, source: 'routes' };
  try {
    return await parcoursRoutes(depart, etapes, retour);
  } catch {
    return parcoursEstime(depart, etapes, retour);
  }
}

// Routes réelles (OSRM « trip » : départ imposé, fin libre ou retour au départ)
async function parcoursRoutes(depart: Coordonnees, etapes: Coordonnees[], retour: boolean): Promise<Parcours> {
  const points = [depart, ...etapes].map((p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
  const options = retour ? 'source=first&roundtrip=true' : 'source=first&destination=any&roundtrip=false';
  const controle = new AbortController();
  const minuterie = setTimeout(() => controle.abort(), 12000);
  try {
    const rep = await fetch(`${OSRM}${points}?${options}&overview=false&steps=false`, { signal: controle.signal });
    const corps = await rep.json();
    if (!rep.ok || corps?.code !== 'Ok' || !corps.trips?.[0]) throw new Error('itinéraire indisponible');
    // waypoints[i] = point i fourni ; waypoint_index = sa place dans le parcours
    const places: number[] = corps.waypoints.map((w: { waypoint_index: number }) => w.waypoint_index);
    const ordre = places
      .map((place, i) => ({ place, i }))
      .filter((x) => x.i > 0)
      .sort((a, b) => a.place - b.place)
      .map((x) => x.i - 1);
    const legs: { distance: number; duration: number }[] = corps.trips[0].legs;
    const troncon = (l: { distance: number; duration: number }): Troncon => ({ km: l.distance / 1000, minutes: l.duration / 60 });
    const troncons = legs.slice(0, ordre.length).map(troncon);
    const tronconRetour = retour && legs[ordre.length] ? troncon(legs[ordre.length]) : null;
    return totaliser({ ordre, troncons, retour: tronconRetour, source: 'routes' });
  } finally {
    clearTimeout(minuterie);
  }
}

// Repli sans réseau vers OSRM : vol d'oiseau, détour moyen de 30 %, 35 km/h
function parcoursEstime(depart: Coordonnees, etapes: Coordonnees[], retour: boolean): Parcours {
  const pts = [depart, ...etapes];
  const n = pts.length;
  const d = (a: number, b: number) => distanceKm(pts[a], pts[b]);

  // plus proche voisin depuis le départ (indice 0)
  const chemin = [0];
  const reste = new Set(Array.from({ length: n - 1 }, (_, i) => i + 1));
  while (reste.size) {
    const dernier = chemin[chemin.length - 1];
    let meilleur = -1;
    for (const j of reste) if (meilleur < 0 || d(dernier, j) < d(dernier, meilleur)) meilleur = j;
    chemin.push(meilleur);
    reste.delete(meilleur);
  }

  // 2-opt : inverser un morceau du trajet tant que cela le raccourcit
  const longueur = (c: number[]) => c.slice(1).reduce((s, p, k) => s + d(c[k], p), 0) + (retour ? d(c[c.length - 1], 0) : 0);
  let ameliore = true;
  let tours = 0;
  while (ameliore && tours++ < 50) {
    ameliore = false;
    for (let i = 1; i < chemin.length - 1; i++) {
      for (let k = i + 1; k < chemin.length; k++) {
        const essai = [...chemin.slice(0, i), ...chemin.slice(i, k + 1).reverse(), ...chemin.slice(k + 1)];
        if (longueur(essai) + 1e-9 < longueur(chemin)) { chemin.splice(0, chemin.length, ...essai); ameliore = true; }
      }
    }
  }

  const estimer = (km: number): Troncon => ({ km: km * 1.3, minutes: (km * 1.3 / 35) * 60 });
  const troncons = chemin.slice(1).map((p, k) => estimer(d(chemin[k], p)));
  const tronconRetour = retour ? estimer(d(chemin[chemin.length - 1], 0)) : null;
  return totaliser({ ordre: chemin.slice(1).map((p) => p - 1), troncons, retour: tronconRetour, source: 'estimation' });
}

function totaliser(p: Omit<Parcours, 'km' | 'minutes'>): Parcours {
  const tous = [...p.troncons, ...(p.retour ? [p.retour] : [])];
  return { ...p, km: tous.reduce((s, t) => s + t.km, 0), minutes: tous.reduce((s, t) => s + t.minutes, 0) };
}

export function distanceKm(a: Coordonnees, b: Coordonnees) {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// --- Affichage et liens de navigation --------------------------------------

export function libelleKm(km: number) {
  return km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : `${(Math.round(km * 10) / 10).toString().replace('.', ',')} km`;
}

export function libelleDuree(minutes: number) {
  const m = Math.max(1, Math.round(minutes));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

const coord = (p: Coordonnees) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;

// Navigation vers une étape (ouvre l'appli Google Maps en mode guidage)
export const lienGoogleMaps = (p: Coordonnees) =>
  `https://www.google.com/maps/dir/?api=1&destination=${coord(p)}&travelmode=driving&dir_action=navigate`;

export const lienWaze = (p: Coordonnees) => `https://waze.com/ul?ll=${coord(p)}&navigate=yes`;

// Parcours complet dans Google Maps (9 étapes intermédiaires au plus par lien :
// au-delà, le parcours est découpé en plusieurs parties qui s'enchaînent).
export function liensParcours(depart: Coordonnees | null, etapes: Coordonnees[], retourA: Coordonnees | null): string[] {
  const suite = [...etapes, ...(retourA ? [retourA] : [])];
  const liens: string[] = [];
  let origine = depart;
  for (let i = 0; i < suite.length; i += 10) {
    const morceau = suite.slice(i, i + 10);
    const destination = morceau[morceau.length - 1];
    const par = morceau.slice(0, -1);
    const params = new URLSearchParams({ api: '1', destination: coord(destination), travelmode: 'driving' });
    if (origine) params.set('origin', coord(origine));
    if (par.length) params.set('waypoints', par.map(coord).join('|'));
    liens.push(`https://www.google.com/maps/dir/?${params.toString()}`);
    origine = destination;
  }
  return liens;
}
