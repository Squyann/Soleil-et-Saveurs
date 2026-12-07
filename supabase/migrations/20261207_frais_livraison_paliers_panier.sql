-- Frais de livraison : 3 € maximum, selon le montant des produits et non plus
-- selon la distance.
--   • ville d'un point relais (Chatou, Croissy-sur-Seine, Mareil-sur-Mauldre,
--     Saint-Nom-la-Bretèche) : offerte, quel que soit le montant ;
--   • ailleurs dans le 78 : offerte dès 40 € de produits, 1,50 € de 25 à 40 €,
--     3 € en dessous de 25 €.
-- Les montants se calculent sur les produits avant remises (comme le seuil de
-- 40 € jusqu'ici). La distance au relais le plus proche reste calculée et
-- enregistrée (distance_km) pour information, mais n'entre plus dans les frais.
-- Les commandes déjà passées ne changent pas.
--
-- Seul le bloc « frais de livraison » de creer_commande change (et deux
-- commentaires qui parlaient de 5 €). Une transaction, relançable.

BEGIN;

DO $migration$
DECLARE
  v_def text;
  v_debut integer;
  v_fin integer;
  v_marque_debut constant text := '  -- Frais de livraison selon la distance au relais le plus proche.';
  v_marque_fin constant text := '  v_total := round(v_total_apres + v_frais, 2);';
  v_nouveau constant text := $bloc$  -- Frais de livraison selon le montant des produits avant remises (3 € maximum) :
  -- offerte dès 40 € ou dans une ville de point relais, 1,50 € dès 25 €, sinon 3 €.
  -- La distance au relais le plus proche n'est plus qu'indicative (distance_km).
  IF v_lat IS NOT NULL AND v_lon IS NOT NULL THEN
    SELECT min(
      2 * 6371 * asin(sqrt(
        power(sin(radians(r.lat - v_lat) / 2), 2) +
        cos(radians(v_lat)) * cos(radians(r.lat)) * power(sin(radians(r.lon - v_lon) / 2), 2)
      ))
    ) INTO v_dist
    FROM (VALUES
      (48.8897::numeric, 2.1574::numeric),
      (48.8794::numeric, 2.1431::numeric),
      (48.8944::numeric, 1.8681::numeric),
      (48.8594::numeric, 2.0186::numeric)
    ) AS r(lat, lon);
  END IF;

  IF v_sous_total >= 40 OR v_ville_relais THEN
    v_frais := 0;
  ELSIF v_sous_total >= 25 THEN
    v_frais := 1.5;
  ELSE
    v_frais := 3;
  END IF;

$bloc$;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'creer_commande'
     AND pg_get_function_identity_arguments(p.oid) = 'p_items jsonb, p_infos jsonb';
  IF v_def IS NULL THEN RAISE EXCEPTION 'creer_commande(jsonb, jsonb) introuvable — migration annulée'; END IF;
  IF position('selon le montant des produits avant remises (3 € maximum)' in v_def) > 0 THEN
    RAISE NOTICE 'creer_commande déjà à jour';
    RETURN;
  END IF;

  v_debut := position(v_marque_debut in v_def);
  v_fin := position(v_marque_fin in v_def);
  IF v_debut = 0 OR v_fin = 0 OR v_fin < v_debut THEN
    RAISE EXCEPTION 'creer_commande : bloc des frais de livraison introuvable. Rien n''a été changé.';
  END IF;
  IF position(v_marque_debut in substring(v_def from v_debut + 1)) > 0 THEN
    RAISE EXCEPTION 'creer_commande : bloc des frais de livraison en double. Rien n''a été changé.';
  END IF;

  v_def := substring(v_def from 1 for v_debut - 1) || v_nouveau || substring(v_def from v_fin);

  -- Commentaires devenus faux (montants de l'ancien barème)
  v_def := replace(v_def, 'pouvait être falsifiée (frais à 3 € au lieu de 5 €, commande hors 78).',
                          'pouvait être falsifiée (livraison offerte des villes relais, commande hors 78).');
  v_def := replace(v_def, '-- service injoignable : frais au palier maximum',
                          '-- service injoignable : pas de livraison offerte « ville relais »');

  EXECUTE v_def;
END
$migration$;

COMMIT;
