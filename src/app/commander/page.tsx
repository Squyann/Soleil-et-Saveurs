'use client';
export const dynamic = 'force-dynamic';
import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Minus, Info, Check, CheckCircle2, Search, X, Flame, BookOpen, ChevronDown, ShoppingBasket } from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { estEnPromo, etiquettesPromo } from '@/lib/promos';
import { getStep, getMin, formatQuantite, uniteAffichee, stockDisponible, stockMaxLigne, ligneDepuisProduit, ajouterUnPas, retirerUnPas, lirePanier, calculerPanier } from '@/lib/panier';
import { variantesActives, prixVariante, imageVariante, nomVariante, libelleCourt, variantesCumulables, produitPourVariante, slugVariante } from '@/lib/variantes';
import { prochainePromo } from '@/lib/prix';
import { formatPrix, libelleUnite, libelleQuantite } from '@/lib/format';
import { CLE_FILTRE, CLE_RECHERCHE, CLE_DEFILEMENT, lireSession, ecrireSession } from '@/lib/catalogue';
import ChoixVariantes, { PanneauVariantes } from '@/components/ChoixVariantes';
import ImageFondu from '@/components/ImageFondu';
import BarrePanier from '@/components/BarrePanier';

// Image et nom d'une carte : lien vers la page produit seulement si elle est
// publiée, sinon simple bloc (comportement actuel). Défini hors de la page pour
// ne pas recréer l'image à chaque changement de quantité.
function LienFiche({ slug, className, children }: { slug?: string; className?: string; children: React.ReactNode }) {
  if (!slug) return <div className={className}>{children}</div>;
  return (
    <Link
      href={`/produits/${slug}`}
      onClick={() => ecrireSession(CLE_DEFILEMENT, String(window.scrollY))}
      className={`${className ?? ''} cursor-pointer`}
    >
      {children}
    </Link>
  );
}

export default function CommanderPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [showToast, setShowToast] = useState(false);
  const [texteToast, setTexteToast] = useState('');
  // Panier actuel : quantités déjà choisies par variante et promos en cours
  const [panier, setPanier] = useState<any[]>([]);

  const [search, setSearch] = useState('');
  const [infoProduct, setInfoProduct] = useState<any | null>(null);
  const [variantsByProduct, setVariantsByProduct] = useState<{ [productId: string]: any[] }>({});
  const [selectedVariant, setSelectedVariant] = useState<{ [productId: string]: string }>({});
  // Adresse de la page détaillée des produits dont la page est publiée
  const [slugs, setSlugs] = useState<{ [productId: string]: string }>({});
  // Carte dont le panneau « Toutes les variantes » est ouvert
  const [panneauVariantes, setPanneauVariantes] = useState<string | null>(null);

  useEffect(() => {
    const filtre = lireSession(CLE_FILTRE);
    const recherche = lireSession(CLE_RECHERCHE);
    if (filtre) setFilter(filtre);
    if (recherche) setSearch(recherche);
    fetchProducts();
  }, []);

  useEffect(() => {
    const lire = () => setPanier(lirePanier());
    lire();
    window.addEventListener('panier-updated', lire);
    window.addEventListener('storage', lire);
    return () => { window.removeEventListener('panier-updated', lire); window.removeEventListener('storage', lire); };
  }, []);

  const choisirFiltre = (valeur: string) => { setFilter(valeur); ecrireSession(CLE_FILTRE, valeur); };
  const choisirRecherche = (valeur: string) => { setSearch(valeur); ecrireSession(CLE_RECHERCHE, valeur); };

  // Retour d'une page produit : on revient à l'endroit où le client était.
  useEffect(() => {
    if (loading) return;
    const position = lireSession(CLE_DEFILEMENT);
    if (!position) return;
    try { sessionStorage.removeItem(CLE_DEFILEMENT); } catch {}
    requestAnimationFrame(() => window.scrollTo(0, parseInt(position, 10) || 0));
  }, [loading]);

  async function fetchProducts() {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      if (data) setProducts(data);

      const [{ data: variantesData }, { data: fichesData }] = await Promise.all([
        supabase.from('product_variants').select('*').order('ordre', { ascending: true }),
        // Pages produits publiées. En cas d'erreur (table absente…), aucun
        // lien : le catalogue fonctionne exactement comme avant.
        supabase.from('fiches_produits').select('product_id, slug').eq('publiee', true),
      ]);
      if (variantesData) {
        const grouped: { [productId: string]: any[] } = {};
        variantesData.forEach((v: any) => {
          if (!grouped[v.product_id]) grouped[v.product_id] = [];
          grouped[v.product_id].push(v);
        });
        setVariantsByProduct(grouped);
        const initialSelected: { [productId: string]: string } = {};
        Object.entries(grouped).forEach(([productId, vs]) => {
          const premiere = variantesActives(vs)[0];
          if (premiere) initialSelected[productId] = premiere.id;
        });
        setSelectedVariant(initialSelected);
      }
      if (fichesData) {
        const parProduit: { [productId: string]: string } = {};
        fichesData.forEach((f: any) => { parProduit[f.product_id] = f.slug; });
        setSlugs(parProduit);
      }
    } catch (error) {
      console.error("Erreur lors de la récupération des produits:", error);
    } finally {
      setLoading(false);
    }
  }

  // Variantes proposées au client (actives, dans l'ordre de l'admin)
  const getVariants = (product: any) => variantesActives(variantsByProduct[product.id]);
  const getSelectedVariant = (product: any) => {
    const vs = getVariants(product);
    if (vs.length === 0) return null;
    return vs.find(v => v.id === selectedVariant[product.id]) || vs[0];
  };

  const produitsActifs = products.filter(p => p.actif !== false);
  // En promo : le produit ou l'une de ses variantes (remise % propre)
  const enPromoProduit = (p: any) => estEnPromo(p) || getVariants(p).some(v => (Number(v.promotion) || 0) > 0);
  const promosDisponibles = produitsActifs.some(enPromoProduit);
  // Filtre « Promos » mémorisé alors qu'il n'y a plus de promo : on montre tout.
  const filtreEffectif = filter === 'promos' && !promosDisponibles ? 'all' : filter;

  const filteredProducts = produitsActifs
    .filter(p => filtreEffectif === 'all'
      || (filtreEffectif === 'promos' ? enPromoProduit(p) : p.category?.toLowerCase() === filtreEffectif.toLowerCase()))
    .filter(p => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.provenance?.toLowerCase().includes(q)
      );
    })
    // Produits en promo en premier, l'ordre alphabétique est conservé ensuite
    .sort((a, b) => Number(enPromoProduit(b)) - Number(enPromoProduit(a)));

  // Nombre de produits par filtre ; un rayon vide n'est pas proposé
  const compter = (cat: string) => cat === 'all' ? produitsActifs.length
    : cat === 'promos' ? produitsActifs.filter(enPromoProduit).length
    : produitsActifs.filter(p => p.category?.toLowerCase() === cat.toLowerCase()).length;
  const filtres = [
    'all',
    ...(promosDisponibles ? ['promos'] : []),
    ...['Fruits', 'Légumes', 'Épicerie'].filter(c => (loading && c !== 'Épicerie') || compter(c) > 0 || filtreEffectif === c),
  ];

  const champRecherche = (
    <div className="relative">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-olivier-gris pointer-events-none" aria-hidden />
      <input
        type="search"
        aria-label="Rechercher un produit, une provenance"
        value={search}
        onChange={(e) => choisirRecherche(e.target.value)}
        placeholder="Rechercher un produit, une provenance…"
        className="w-full h-[50px] lg:h-[52px] bg-white border border-[#E0D3C0] rounded-[15px] lg:rounded-2xl pl-12 pr-12 text-base font-semibold text-olivier placeholder:text-olivier-pale placeholder:font-medium focus:outline-none focus:border-terre-cuite transition-colors [&::-webkit-search-cancel-button]:hidden"
      />
      {search && (
        <button
          type="button"
          onClick={() => choisirRecherche('')}
          aria-label="Effacer la recherche"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-olivier-gris hover:bg-lin hover:text-olivier transition-colors"
        >
          <X className="w-[18px] h-[18px]" aria-hidden />
        </button>
      )}
    </div>
  );

  const choisirVariante = (product: any, id: string) => {
    setSelectedVariant(prev => ({ ...prev, [product.id]: id }));
  };
  const fermerPanneau = useCallback(() => setPanneauVariantes(null), []);

  const afficherToast = (texte: string) => {
    setTexteToast(texte);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  // « Ajouter » puis « + » : un pas de vente de plus dans le panier. La carte
  // se met à jour d'elle-même (événement panier-updated).
  const ajouterAuPanier = (product: any) => {
    const variante = getSelectedVariant(product);
    const resultat = ajouterUnPas(product, variante);
    if (!resultat.ok) afficherToast('Stock maximum atteint');
    else if (resultat.remplace && variante) afficherToast(`Remplacé par : ${libelleCourt(product, variante)}`);
    else if (resultat.offerts > 0) afficherToast(`${resultat.offerts} offert${resultat.offerts > 1 ? 's' : ''} : ajouté${resultat.offerts > 1 ? 's' : ''} au panier`);
  };
  const retirerDuPanier = (product: any) => retirerUnPas(product, getSelectedVariant(product));

  return (
    <>
    <main className="min-h-screen bg-[#EDE3D5] text-olivier pb-44 md:pb-36">

      {showToast && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-[100] bg-olivier text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="w-5 h-5 text-halo" aria-hidden />
          <span role="status" className="font-bold text-sm">{texteToast}</span>
        </div>
      )}

      {/* EN-TÊTE DE PAGE */}
      <header className="bg-lin border-b border-[#E3D6C4]">
        <div className="max-w-7xl mx-auto px-5 md:px-10 pt-5 pb-5 md:pt-8 md:pb-7">
          <nav aria-label="Fil d'Ariane" className="hidden md:flex items-center gap-2 mb-3.5 text-[13px] font-semibold text-olivier-gris">
            <Link href="/" className="hover:text-brique transition-colors">Accueil</Link>
            <span aria-hidden>›</span>
            <span aria-current="page" className="font-bold text-olivier">Boutique</span>
          </nav>
          <div className="flex items-end justify-between gap-3">
            <h1 className="titre text-[44px] md:text-[64px] leading-none">
              La <em className="text-terre-cuite">récolte</em>
            </h1>
            <p className="mb-1.5 inline-flex items-center gap-2 md:gap-2.5 px-3 py-1.5 md:px-4 md:py-2.5 rounded-full bg-white border border-[#E8DCCB] text-xs md:text-[13px] font-bold text-[#166534] whitespace-nowrap">
              <span className="ss-pouls w-2 h-2 rounded-full bg-[#16A34A]" />
              Stock mis à jour
            </p>
          </div>
          <p className="mt-2 md:mt-2.5 text-[15px] md:text-[17px] leading-normal text-olivier-doux">Cultivé avec passion, livré avec soin.</p>
        </div>
      </header>

      {/* RECHERCHE (mobile : défile avec la page, les filtres restent visibles) */}
      <div className="lg:hidden px-4 pt-3">{champRecherche}</div>

      {/* RECHERCHE ET FILTRES : restent visibles pendant le défilement */}
      <div className="sticky top-14 z-40 bg-[#EDE3D5]/95 backdrop-blur-md border-b border-[#E3D6C4]">
        <div className="max-w-7xl mx-auto px-4 md:px-10 py-2.5 lg:py-4 flex items-center gap-4">
          <div className="hidden lg:block flex-1 min-w-0">{champRecherche}</div>
          <div role="group" aria-label="Filtrer le catalogue" className="ss-ruban flex gap-1.5 md:gap-2 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
            {filtres.map((cat) => {
              const actif = filtreEffectif === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => choisirFiltre(cat)}
                  className={`shrink-0 flex items-center gap-1.5 md:gap-2 h-11 md:h-12 px-2.5 md:px-[18px] rounded-[13px] md:rounded-[14px] border-[1.5px] text-[13.5px] md:text-[15px] font-bold whitespace-nowrap transition-colors ${
                    actif
                      ? cat === 'promos' ? 'bg-brique border-brique text-white' : 'bg-olivier border-olivier text-lin'
                      : cat === 'promos'
                        ? 'bg-white border-[#E2AE8E] text-brique hover:border-brique'
                        : 'bg-white border-[#DDD0BF] text-olivier hover:border-olivier'
                  }`}
                >
                  {cat === 'promos' && <Flame className="w-[15px] h-[15px] md:w-[17px] md:h-[17px]" aria-hidden />}
                  {cat === 'all' ? <><span className="sm:hidden">Tout</span><span className="hidden sm:inline">Tout voir</span></> : cat === 'promos' ? 'Promos' : cat}
                  {!loading && (
                    <span className={`text-xs md:text-[13px] font-semibold ${actif ? 'opacity-80' : cat === 'promos' ? '' : 'text-olivier-gris'}`}>{compter(cat)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-2 md:px-10 pt-4 md:pt-6">

        {!loading && filteredProducts.length > 0 && (
          <p className="mx-2 md:mx-0 mb-3 md:mb-[18px] text-[13px] md:text-sm font-semibold text-olivier-gris">
            <strong className="font-extrabold text-olivier">{filteredProducts.length} produit{filteredProducts.length > 1 ? 's' : ''}</strong>
            {filteredProducts.some(enPromoProduit) && filteredProducts.some(p => !enPromoProduit(p)) ? ' · les promotions en premier' : ''}
          </p>
        )}

        {loading ? (
          <div className="flex justify-center py-20" role="status" aria-label="Chargement des produits">
            <div className="w-10 h-10 border-4 border-[#DDD0BF] border-t-terre-cuite rounded-full animate-spin" />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 bg-lin rounded-full flex items-center justify-center mb-4 text-[#C9BBAA]">
              <Search className="w-7 h-7" aria-hidden />
            </div>
            <p className="titre text-2xl text-olivier">Aucun produit trouvé</p>
            {search && (
              <button
                type="button"
                onClick={() => choisirRecherche('')}
                className="mt-4 min-h-11 px-5 rounded-full border-[1.5px] border-olivier text-sm font-bold text-olivier hover:bg-olivier hover:text-lin transition-colors"
              >
                Effacer la recherche
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-5">
            {filteredProducts.map((product) => {
              // Variante affichée : sa photo, son nom et son prix remplacent ceux du produit
              const variante = getSelectedVariant(product);
              // Produit vu à travers la variante : unité, pas, remise, stock et promos applicables
              const pv = produitPourVariante(product, variante);
              const prixBase = prixVariante(product, variante);
              const imageCarte = imageVariante(product, variante);
              const nomCarte = nomVariante(product, variante);
              const descriptionCarte = variante?.description || product.description;
              const productVariants = getVariants(product);
              // « Voir la fiche » ouvre directement la variante affichée sur la carte
              const slug = slugs[product.id] && variante && productVariants.length > 1
                ? `${slugs[product.id]}?variete=${encodeURIComponent(slugVariante(product, variante))}`
                : slugs[product.id];
              const pas = getStep(pv);

              // Déjà dans le panier pour ce produit (toutes variantes)
              const lignesPanier = panier.filter((i: any) => String(i.id) === String(product.id));
              const qteParVariante = Object.fromEntries(lignesPanier.map((i: any) => [i.variant_id ?? '', Number(i.quantite) || 0]));
              // Ligne de la variante affichée : c'est elle que le sélecteur de quantité modifie
              const ligne = lignesPanier.find((i: any) => (i.variant_id ?? null) === (variante?.id ?? null)) ?? null;
              const qteLigne = ligne ? Number(ligne.quantite) || 0 : 0;
              const calculs = lignesPanier.length ? calculerPanier(lignesPanier) : null;
              const resultat = ligne && calculs ? calculs.ligne(ligne) : null;
              // Quantité dans l'unité du produit (base des promotions par quantité)
              const qtePanierTotale = lignesPanier.filter((i: any) => (i.unite ?? null) === (product.unite ?? null)).reduce((s: number, i: any) => s + (Number(i.quantite) || 0), 0);
              const economiePanier = calculs ? calculs.economie : 0;
              const suggestion = qtePanierTotale > 0 ? prochainePromo(product, qtePanierTotale) : null;

              const effectiveStock = stockDisponible(pv);
              const epuise = effectiveStock <= 0;
              const stockMax = stockMaxLigne(panier, ligne ?? ligneDepuisProduit(product, variante, 0));
              const plusPossible = qteLigne + pas <= stockMax + 1e-9;

              // Prix à l'unité : celui du panier s'il y est (dégressif compris), sinon remise % déduite
              const prixUnitaire = resultat ? resultat.prixUnitaire : pv.promotion > 0 ? prixBase * (1 - pv.promotion / 100) : prixBase;
              const prixReduit = prixUnitaire < prixBase - 0.005;

              // Message de promotion : ce qu'il manque, ce qui est gagné, ou l'offre
              const etiquettes = etiquettesPromo(pv);
              const offre = etiquettes.find(e => e.cle !== 'remise');
              const message: { texte: string; ton: 'orange' | 'vert' | 'neutre' } | null =
                suggestion ? { texte: `${suggestion.texte}${productVariants.length > 0 && variantesCumulables(product) ? ' (toutes variétés)' : ''}`, ton: 'orange' }
                : economiePanier > 0.005 ? { texte: `Promo appliquée : -${formatPrix(economiePanier)}`, ton: 'vert' }
                : offre ? { texte: offre.cle === 'degressif' ? `${offre.texte} ${pv.unite === 'g' || pv.unite === 'kg' ? 'le kg' : `la ${pv.unite || 'pièce'}`}` : offre.texte, ton: 'orange' }
                : pv.unite === 'g' ? { texte: `Par tranche de ${libelleQuantite(pv, pas)}`, ton: 'neutre' }
                : null;

              return (
                <article
                  key={product.id}
                  className={`group relative flex flex-col rounded-[18px] sm:rounded-3xl border border-[#E8DCCB] p-1.5 sm:p-2.5 overflow-hidden transition-[transform,box-shadow] duration-300 ease-out sm:hover:-translate-y-1 sm:hover:shadow-[0_26px_44px_-28px_rgba(47,74,43,0.5)] ${epuise ? 'bg-[#F9F3EA]' : 'bg-white'}`}
                >
                  {/* PHOTO — au format 3:2 de l'outil de cadrage de l'admin : le client voit le cadrage exact */}
                  <div className="relative">
                    <LienFiche slug={slug} className="block aspect-[3/2] bg-white rounded-xl sm:rounded-2xl overflow-hidden relative">
                      {imageCarte ? (
                        <div className={`absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105 ${epuise ? 'grayscale opacity-45' : ''}`}>
                          <ImageFondu src={imageCarte} alt={nomCarte} />
                        </div>
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center bg-lin text-[#C9BBAA]"><ShoppingBasket className="w-10 h-10" aria-hidden /></span>
                      )}
                      {slug && (
                        // Téléphone : simple pastille ronde pour laisser voir la photo (toute la photo ouvre la fiche)
                        <span className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-7 h-7 sm:w-auto sm:h-auto bg-white/90 backdrop-blur-sm text-olivier text-xs font-bold sm:px-2 sm:py-1 rounded-full shadow-sm flex items-center justify-center gap-1 group-hover:bg-olivier group-hover:text-lin transition-colors">
                          <BookOpen className="w-3.5 h-3.5 sm:w-3 sm:h-3" aria-hidden /><span className="sr-only sm:not-sr-only">Voir la fiche</span>
                        </span>
                      )}
                    </LienFiche>

                    {/* PROMOTIONS ET DISPONIBILITÉ */}
                    <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 flex flex-col items-start gap-1 pointer-events-none">
                      {epuise ? (
                        <span className="px-2 py-1 sm:px-2.5 rounded-full bg-olivier-doux text-white text-[11px] sm:text-[13px] font-extrabold">Épuisé</span>
                      ) : (
                        <>
                          {/* Téléphone : une seule petite étiquette (le détail de l'offre est écrit sous le nom) */}
                          {etiquettes.length > 0 && (() => {
                            const e = etiquettes.find(x => x.cle === 'remise') ?? etiquettes[0];
                            return (
                              <span className={`sm:hidden flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-white text-[10.5px] font-extrabold leading-tight ${
                                e.cle === 'offertes' ? 'bg-[#166534]' : e.cle === 'lot' ? 'bg-olivier' : 'bg-brique'}`}>
                                {e.cle === 'remise' ? e.court : <><Flame className="w-3 h-3" aria-hidden />Promo</>}
                              </span>
                            );
                          })()}
                          {etiquettes.map(e => (
                            <span
                              key={e.cle}
                              className={`hidden sm:inline px-2.5 py-1 rounded-full text-white text-[13px] font-extrabold ${
                                e.cle === 'offertes' ? 'bg-[#166534]' : e.cle === 'lot' ? 'bg-olivier' : 'bg-brique'}`}
                            >
                              {e.texte}
                            </span>
                          ))}
                        </>
                      )}
                    </div>

                    {qteLigne > 0 && (
                      <span className="ss-pop absolute top-1.5 right-1.5 sm:top-2 sm:right-2 flex items-center gap-1 h-6 px-1.5 sm:pl-2 sm:pr-2.5 rounded-full bg-[#166534] text-white text-xs font-extrabold pointer-events-none">
                        <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden />
                        <span className="hidden sm:inline">Au panier</span>
                        <span className="sr-only sm:hidden">Au panier</span>
                      </span>
                    )}

                    {descriptionCarte && !slug && (
                      <button
                        type="button"
                        onClick={() => setInfoProduct({ ...product, name: nomCarte, image_url: imageCarte, description: descriptionCarte })}
                        aria-label={`Description : ${nomCarte}`}
                        className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-9 h-9 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-sm text-olivier-doux hover:bg-white hover:text-olivier transition-colors"
                      >
                        <Info className="w-4 h-4" aria-hidden />
                      </button>
                    )}
                  </div>

                  <div className="flex-1 flex flex-col gap-2 sm:gap-3 px-1 sm:px-1.5 pt-2.5 sm:pt-3.5 pb-0.5 sm:pb-1">
                    <div>
                      <LienFiche slug={slug} className="block min-w-0">
                        <h3 className={`text-sm sm:text-[17px] font-extrabold leading-tight text-olivier line-clamp-2 ${epuise ? 'text-olivier-doux' : ''} ${slug ? 'hover:underline' : ''}`}>{nomCarte}</h3>
                      </LienFiche>
                      <p className="mt-0.5 text-xs sm:text-[13px] font-semibold text-olivier-gris">
                        {product.provenance ? `${product.provenance} · ` : ''}{libelleUnite(pv.unite, pv)}
                      </p>
                    </div>

                    {/* CHOIX DE LA VARIANTE : photo, nom et prix changent aussitôt */}
                    {productVariants.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <p className="text-[11px] sm:text-xs font-semibold text-olivier-gris truncate">
                            {productVariants.length} {variantesCumulables(product) ? 'variétés' : 'versions'}<span className="hidden sm:inline">{variantesCumulables(product) ? ' · cumulables' : ' au choix'}</span>
                          </p>
                          {productVariants.length > 2 && (
                            <button
                              type="button"
                              onClick={() => setPanneauVariantes(String(product.id))}
                              aria-haspopup="dialog"
                              className="shrink-0 inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-bold text-brique hover:text-olivier transition-colors"
                            >
                              Tout voir <ChevronDown className="w-3 h-3" aria-hidden />
                            </button>
                          )}
                        </div>
                        <ChoixVariantes
                          compact
                          produit={product}
                          variantes={productVariants}
                          selection={variante?.id ?? null}
                          quantites={qteParVariante}
                          onChoisir={(id) => choisirVariante(product, id)}
                        />
                      </div>
                    )}

                    {message && !epuise && (
                      <p
                        aria-live="polite"
                        className={`self-start px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-[10px] sm:rounded-xl text-[11px] sm:text-[13px] font-bold leading-snug ${
                          message.ton === 'vert' ? 'bg-[#ECF7EF] text-[#166534]' : message.ton === 'orange' ? 'bg-terre-pale text-brique' : 'bg-lin text-olivier-doux'}`}
                      >
                        {message.texte}
                      </p>
                    )}

                    {/* PRIX : nouveau prix bien visible, ancien prix barré */}
                    <div className="mt-auto flex items-end justify-between gap-2">
                      <p className="flex flex-col">
                        {prixReduit && <s className="text-xs sm:text-[13px] font-semibold text-olivier-gris">{formatPrix(prixBase)}</s>}
                        <span className={`text-[19px] sm:text-2xl font-black tracking-tight leading-tight ${epuise ? 'text-olivier-gris' : prixReduit ? 'text-terre-cuite' : 'text-olivier'}`}>
                          {formatPrix(prixUnitaire)}<span className="text-xs sm:text-[13px] font-bold tracking-normal text-olivier-gris"> /{uniteAffichee(pv)}</span>
                        </span>
                      </p>
                      {resultat && (
                        <p className="mb-0.5 text-xs sm:text-[13px] font-semibold text-olivier-gris text-right leading-tight">
                          Total<br />
                          <strong className="text-sm sm:text-[15px] font-extrabold text-olivier">{formatPrix(resultat.total)}</strong>
                          {resultat.offerts > 0 && <span className="block text-[11px] font-bold text-[#166534]">dont {resultat.offerts} offert{resultat.offerts > 1 ? 's' : ''}</span>}
                        </p>
                      )}
                    </div>

                    {/* ACTION : « Ajouter », puis sélecteur de quantité relié au panier */}
                    {epuise ? (
                      <button type="button" disabled className="w-full h-11 sm:h-[50px] rounded-[13px] sm:rounded-[15px] border-[1.5px] border-dashed border-[#C9BBAA] text-olivier-doux text-[13px] sm:text-[15px] font-bold cursor-not-allowed">
                        Bientôt de retour
                      </button>
                    ) : qteLigne === 0 ? (
                      <button
                        type="button"
                        onClick={() => ajouterAuPanier(product)}
                        className="w-full h-11 sm:h-[50px] rounded-[13px] sm:rounded-[15px] bg-olivier text-lin text-sm sm:text-[15px] font-extrabold flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 hover:bg-terre-cuite active:scale-[0.97]"
                      >
                        <Plus className="w-[18px] h-[18px]" strokeWidth={2.6} aria-hidden />
                        Ajouter{pv.unite === 'g' || pv.unite === 'kg' ? ` ${libelleQuantite(pv, pas)}` : ''}
                      </button>
                    ) : (
                      <div className="ss-pop flex items-center h-11 sm:h-[50px] p-[3px] rounded-[13px] sm:rounded-[15px] bg-terre-pale border-[1.5px] border-[#E9C0A4]">
                        <button
                          type="button"
                          onClick={() => retirerDuPanier(product)}
                          aria-label={qteLigne <= getMin(pv) ? `Retirer ${nomCarte} du panier` : `Diminuer la quantité de ${nomCarte}`}
                          className="shrink-0 w-10 sm:w-11 h-full rounded-[10px] sm:rounded-xl bg-white text-olivier flex items-center justify-center transition-[background-color,transform] duration-150 hover:bg-[#F2D7C6] active:scale-90"
                        >
                          <Minus className="w-[18px] h-[18px]" strokeWidth={2.6} aria-hidden />
                        </button>
                        <span aria-live="polite" className="flex-1 text-center text-[13px] sm:text-[15px] font-extrabold text-olivier whitespace-nowrap">{libelleQuantite(pv, qteLigne)}</span>
                        <button
                          type="button"
                          onClick={() => ajouterAuPanier(product)}
                          disabled={!plusPossible}
                          aria-label={`Augmenter la quantité de ${nomCarte}`}
                          className="shrink-0 w-10 sm:w-11 h-full rounded-[10px] sm:rounded-xl bg-terre-cuite text-white flex items-center justify-center transition-[background-color,transform] duration-150 hover:bg-brique active:scale-90 disabled:bg-[#C9BBAA] disabled:cursor-not-allowed"
                        >
                          <Plus className="w-[18px] h-[18px]" strokeWidth={2.6} aria-hidden />
                        </button>
                      </div>
                    )}

                    {/* DÉJÀ DANS LE PANIER (variantes cumulées) */}
                    {productVariants.length > 0 && lignesPanier.length > 0 && (
                      <p className="text-[11px] sm:text-xs font-semibold text-olivier-gris leading-snug">
                        <span className="font-extrabold text-olivier">Panier : </span>
                        {lignesPanier.map((i: any) => `${formatQuantite(i, Number(i.quantite))} ${i.variant_nom ? libelleCourt(product, { nom: i.variant_nom }) : product.name}`).join(' · ')}
                      </p>
                    )}

                    {!epuise && effectiveStock < (pv.unite === 'g' ? 500 : 5) && (
                      <p className="flex items-center justify-center gap-2 text-[11px] sm:text-xs font-bold text-brique">
                        <span className="ss-pouls w-1.5 h-1.5 bg-terre-cuite rounded-full" />
                        Derniers exemplaires !
                      </p>
                    )}
                  </div>

                  {/* TOUTES LES VARIANTES : panneau par-dessus la carte (la grille ne bouge pas) */}
                  {panneauVariantes === String(product.id) && (
                    <PanneauVariantes
                      produit={product}
                      variantes={productVariants}
                      selection={variante?.id ?? null}
                      quantites={qteParVariante}
                      onChoisir={(id) => { choisirVariante(product, id); setPanneauVariantes(null); }}
                      onFermer={fermerPanneau}
                    />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>

    <BarrePanier panier={panier} />

    {/* FENÊTRE : DESCRIPTION DU PRODUIT */}
    {infoProduct && (
      <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-3 sm:p-4" onClick={() => setInfoProduct(null)}>
        <div className="absolute inset-0 bg-olivier/55 backdrop-blur-sm" />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titre-description"
          className="relative bg-white rounded-[28px] shadow-2xl w-full max-w-sm overflow-hidden animate-in slide-in-from-bottom duration-300"
          onClick={(e) => e.stopPropagation()}
        >
          {infoProduct.image_url && (
            <div className="aspect-[3/2] overflow-hidden bg-white">
              <img src={infoProduct.image_url} alt={infoProduct.name} className="w-full h-full object-cover" />
            </div>
          )}
          <div className="p-6">
            <div className="flex items-start justify-between gap-3 mb-2">
              <h3 id="titre-description" className="titre text-[26px] leading-tight text-olivier">{infoProduct.name}</h3>
              <button type="button" onClick={() => setInfoProduct(null)} aria-label="Fermer" className="shrink-0 -mt-1 -mr-1 w-11 h-11 rounded-full bg-lin text-olivier flex items-center justify-center hover:bg-[#EAD9C8] transition-colors">
                <X className="w-5 h-5" aria-hidden />
              </button>
            </div>
            {infoProduct.provenance && (
              <span className="inline-block mb-3 px-2.5 py-1 rounded-full bg-terre-pale text-xs font-bold text-brique">{infoProduct.provenance}</span>
            )}
            <p className="text-[15px] text-olivier-doux leading-relaxed whitespace-pre-line">{infoProduct.description}</p>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
