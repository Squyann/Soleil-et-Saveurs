// Règles de livraison — une seule source pour le site, identiques à la
// fonction serveur creer_commande (migration 20261112), qui reste seule juge
// du montant facturé.
//
// - Points relais : Chatou, Croissy-sur-Seine, Mareil-sur-Mauldre,
//   Saint-Nom-la-Bretèche.
// - Livraison OFFERTE pour une adresse située dans l'une de ces 4 villes, quel
//   que soit le montant (ville reconnue par son code INSEE).
// - Ailleurs dans les Yvelines, selon le montant des produits (avant remises) :
//   3 € en dessous de 25 €, 1,50 € de 25 à 40 €, offerte dès 40 €.
//   La distance au relais n'entre plus dans le calcul (migration 20261207).

export const RELAIS = [
  { nom: 'Chatou', codeInsee: '78146', lat: 48.8897, lon: 2.1574 },
  { nom: 'Croissy-sur-Seine', codeInsee: '78190', lat: 48.8794, lon: 2.1431 },
  { nom: 'Mareil-sur-Mauldre', codeInsee: '78368', lat: 48.8944, lon: 1.8681 },
  { nom: 'Saint-Nom-la-Bretèche', codeInsee: '78571', lat: 48.8594, lon: 2.0186 },
];

export const SEUIL_LIVRAISON_OFFERTE = 40;
export const SEUIL_LIVRAISON_REDUITE = 25;
export const FRAIS_LIVRAISON = 3;
export const FRAIS_LIVRAISON_REDUITS = 1.5;
export const MINIMUM_COMMANDE = 10;

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Distance (à vol d'oiseau) au point relais le plus proche
export const distanceAuRelais = (lat: number, lon: number) =>
  Math.min(...RELAIS.map(r => distanceKm(lat, lon, r.lat, r.lon)));

// Propriétés d'une adresse renvoyées par api-adresse.data.gouv.fr
type ProprietesAdresse = { citycode?: string; postcode?: string } | null | undefined;

// Zone de livraison : les Yvelines (78), et aussi les Hauts-de-Seine (92),
// acceptés sans être annoncés : aucun texte du site ne mentionne le 92.
// Même liste côté serveur (creer_commande, migration 20261207b).
export const DEPARTEMENTS_LIVRES = ['78', '92'];

export function estDepartementLivre(code: string | null | undefined): boolean {
  return DEPARTEMENTS_LIVRES.some(d => String(code || '').startsWith(d));
}

export function estDansLesYvelines(props: ProprietesAdresse): boolean {
  return estDepartementLivre(props?.citycode || props?.postcode);
}

// L'adresse est-elle dans une ville de point relais (livraison offerte) ?
export function estVilleRelais(props: ProprietesAdresse): boolean {
  return RELAIS.some(r => r.codeInsee === String(props?.citycode ?? ''));
}

// La distance reste calculée (affichée dans l'appli et les e-mails) mais ne
// change plus le prix.
export function fraisLivraison({ sousTotal, villeRelais }: { sousTotal: number; distance?: number | null; villeRelais: boolean }): number {
  if (sousTotal <= 0 || villeRelais || sousTotal >= SEUIL_LIVRAISON_OFFERTE) return 0;
  return sousTotal >= SEUIL_LIVRAISON_REDUITE ? FRAIS_LIVRAISON_REDUITS : FRAIS_LIVRAISON;
}

// Prochain palier à atteindre, pour encourager le client :
// « Encore 4,20 € pour la livraison à 1,50 € » puis « … pour la livraison offerte ».
export function prochainPalierLivraison(sousTotal: number): { reste: number; libelle: string } | null {
  if (sousTotal < SEUIL_LIVRAISON_REDUITE - 0.005) return { reste: SEUIL_LIVRAISON_REDUITE - sousTotal, libelle: 'la livraison à 1,50 €' };
  if (sousTotal < SEUIL_LIVRAISON_OFFERTE - 0.005) return { reste: SEUIL_LIVRAISON_OFFERTE - sousTotal, libelle: 'la livraison offerte' };
  return null;
}

// « Chatou, Croissy-sur-Seine, Mareil-sur-Mauldre et Saint-Nom-la-Bretèche »
export const listeVillesRelais = () => {
  const noms = RELAIS.map(r => r.nom);
  return `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`;
};
