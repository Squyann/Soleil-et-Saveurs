-- Parrainage : le parrain ET le filleul reçoivent leur bon de -10 % au moment
-- où le filleul passe sa 1re commande (avant : le parrain le recevait dès
-- l'inscription du filleul, même sans commande).

-- 1. L'inscription avec un code ne fait plus que lier le filleul à son parrain
CREATE OR REPLACE FUNCTION public.process_referral_for_self(p_referral_code text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_referral_code, '')));
  v_parrain uuid;
  v_deja uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Non authentifié'; END IF;
  IF v_code = '' THEN RETURN false; END IF;

  SELECT referred_by INTO v_deja FROM profiles WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;
  IF v_deja IS NOT NULL THEN RETURN false; END IF;

  SELECT user_id INTO v_parrain FROM profiles WHERE referral_code = v_code LIMIT 1;
  IF v_parrain IS NULL OR v_parrain = v_uid THEN RETURN false; END IF;

  -- Bons en attente : ils seront donnés à la 1re commande du filleul (creer_commande)
  UPDATE profiles
     SET referred_by = v_parrain, referral_claimed_at = now(),
         has_referral_discount = false, referral_pending = true
   WHERE user_id = v_uid;
  RETURN true;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.process_referral_for_self(text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_referral_for_self(text) TO authenticated;

-- 2. creer_commande : à la 1re commande du filleul, le parrain reçoit aussi son bon
--    (celui du filleul était déjà activé à ce moment-là)
DO $migration$
DECLARE
  v_def text := pg_get_functiondef('public.creer_commande(jsonb, jsonb)'::regprocedure);
  v_nouv text;
BEGIN
  IF position('v_filleul' IN v_def) > 0 THEN RETURN; END IF;  -- déjà appliqué

  v_nouv := replace(v_def,
    E'  v_ville_relais boolean := false;\nBEGIN',
    E'  v_ville_relais boolean := false;\n  v_filleul record;\nBEGIN');
  v_nouv := replace(v_nouv,
    E'  v_points := floor(v_total_apres);\n',
    E'  -- Parrainage : à la 1re commande du filleul, son parrain reçoit aussi son bon de -10 %\n' ||
    E'  SELECT referral_pending, referred_by INTO v_filleul FROM profiles WHERE user_id = v_uid FOR UPDATE;\n' ||
    E'  IF coalesce(v_filleul.referral_pending, false) AND v_filleul.referred_by IS NOT NULL\n' ||
    E'     AND v_filleul.referred_by <> v_uid THEN\n' ||
    E'    UPDATE profiles SET has_referral_discount = true WHERE user_id = v_filleul.referred_by;\n' ||
    E'  END IF;\n\n' ||
    E'  v_points := floor(v_total_apres);\n');

  IF v_nouv = v_def OR (length(v_nouv) - length(v_def)) < 300 THEN
    RAISE EXCEPTION 'creer_commande : texte attendu introuvable, migration annulée';
  END IF;
  EXECUTE v_nouv;
END;
$migration$;
