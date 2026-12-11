-- Une seule remise par commande : la base refuse désormais aussi le cumul
-- remise fidélité + bon parrainage (le panier l'empêchait déjà ; le cumul
-- code promo + autre remise était déjà refusé).
DO $migration$
DECLARE
  v_def text := pg_get_functiondef('public.creer_commande(jsonb, jsonb)'::regprocedure);
  v_nouv text;
BEGIN
  IF position('Une seule remise par commande' IN v_def) > 0 THEN RETURN; END IF;

  v_nouv := replace(v_def,
    E'  IF v_code IS NOT NULL THEN\n',
    E'  IF v_apply_loyalty AND v_apply_referral THEN\n' ||
    E'    RAISE EXCEPTION ''Une seule remise par commande'';\n' ||
    E'  END IF;\n\n' ||
    E'  IF v_code IS NOT NULL THEN\n');

  IF v_nouv = v_def OR (length(v_nouv) - length(v_def)) <> length(E'  IF v_apply_loyalty AND v_apply_referral THEN\n    RAISE EXCEPTION ''Une seule remise par commande'';\n  END IF;\n\n') THEN
    RAISE EXCEPTION 'creer_commande : texte attendu introuvable ou en double, migration annulée';
  END IF;
  EXECUTE v_nouv;
END;
$migration$;
