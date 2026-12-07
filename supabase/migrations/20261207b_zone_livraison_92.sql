-- Zone de livraison : les Hauts-de-Seine (92) sont acceptés en plus des
-- Yvelines (78), sans être annoncés (aucun texte ni message ne mentionne le 92 ;
-- le refus garde son message « uniquement dans les Yvelines (78) »).
-- Mêmes frais qu'ailleurs hors villes relais. Même liste côté site :
-- DEPARTEMENTS_LIVRES (src/lib/livraison.ts).
--
-- Seule la condition de département de creer_commande change. Une transaction,
-- relançable.

BEGIN;

DO $migration$
DECLARE
  v_def text;
  v_ancien constant text := 'IF left(v_code_commune, 2) <> ''78'' THEN';
  v_nouveau constant text := 'IF left(v_code_commune, 2) NOT IN (''78'', ''92'') THEN';
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'creer_commande'
     AND pg_get_function_identity_arguments(p.oid) = 'p_items jsonb, p_infos jsonb';
  IF v_def IS NULL THEN RAISE EXCEPTION 'creer_commande(jsonb, jsonb) introuvable — migration annulée'; END IF;
  IF position(v_nouveau in v_def) > 0 THEN
    RAISE NOTICE 'creer_commande déjà à jour';
    RETURN;
  END IF;
  IF (length(v_def) - length(replace(v_def, v_ancien, ''))) / length(v_ancien) <> 1 THEN
    RAISE EXCEPTION 'creer_commande : contrôle du département introuvable. Rien n''a été changé.';
  END IF;

  EXECUTE replace(v_def, v_ancien, v_nouveau);
END
$migration$;

COMMIT;
