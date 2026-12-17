-- Parrainage plus fiable et total des commandes égal à la somme des lignes.
--
-- 1. Codes de parrainage tolérants : un code est fait de chiffres et des
--    lettres A à F. La lettre O tapée pour un zéro (ou I / L pour un 1), les
--    espaces et les tirets ne font plus refuser un code valable.
-- 2. Le parrainage saisi à l'inscription est enregistré dès la création du
--    compte (et plus seulement à l'ouverture de « Mon compte ») : un filleul
--    qui commande tout de suite déclenche bien les deux bons de -10 %.
--    process_referral_for_self n'accepte plus de parrain après une commande.
-- 3. Chaque ligne de commande est arrondie au centime avant d'être additionnée :
--    le total est exactement la somme des lignes affichées (plus de faux
--    « −0,01 € » de remise).

CREATE OR REPLACE FUNCTION public.normaliser_code_parrainage(p_code text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT translate(upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')), 'OIL', '011')
$$;

CREATE OR REPLACE FUNCTION public.referral_code_valide(p_code text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE referral_code = public.normaliser_code_parrainage(p_code)
  );
$function$;

CREATE OR REPLACE FUNCTION public.process_referral_for_self(p_referral_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := public.normaliser_code_parrainage(p_referral_code);
  v_parrain uuid;
  v_deja uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Non authentifié'; END IF;
  IF v_code = '' THEN RETURN false; END IF;

  SELECT referred_by INTO v_deja FROM profiles WHERE user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;
  IF v_deja IS NOT NULL THEN RETURN false; END IF;
  -- Le parrainage se choisit à l'inscription, avant la première commande
  IF EXISTS (SELECT 1 FROM commandes WHERE user_id = v_uid) THEN RETURN false; END IF;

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

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  new_code TEXT;
  v_code TEXT;
  v_parrain uuid;
BEGIN
  LOOP
    new_code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT || NEW.id::TEXT || NOW()::TEXT), 1, 8));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE referral_code = new_code);
  END LOOP;

  INSERT INTO public.profiles (user_id, loyalty_points, referral_code, has_referral_discount)
  VALUES (NEW.id, 0, new_code, FALSE);

  -- Code de parrainage saisi à l'inscription : parrain enregistré tout de suite,
  -- bons de -10 % donnés à la 1re commande (creer_commande)
  BEGIN
    v_code := public.normaliser_code_parrainage(NEW.raw_user_meta_data ->> 'referral_code_used');
    IF v_code <> '' THEN
      SELECT user_id INTO v_parrain FROM public.profiles
       WHERE referral_code = v_code AND user_id <> NEW.id LIMIT 1;
      IF v_parrain IS NOT NULL THEN
        UPDATE public.profiles
           SET referred_by = v_parrain, referral_claimed_at = now(),
               has_referral_discount = false, referral_pending = true
         WHERE user_id = NEW.id;
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Ne jamais bloquer une inscription
    RAISE WARNING 'handle_new_user parrainage : %', SQLERRM;
  END;

  RETURN NEW;
END;
$function$;

-- Total = somme des lignes arrondies au centime
DO $$
DECLARE
  v_def text := pg_get_functiondef('public.creer_commande(jsonb, jsonb)'::regprocedure);
  v_avant text := 'v_ligne := ((v_qtes[i] - v_offerts[i]) / CASE WHEN v_unites[i] = ''g'' THEN 1000 ELSE 1 END) * v_units[i];';
  v_apres text := 'v_ligne := round(((v_qtes[i] - v_offerts[i]) / CASE WHEN v_unites[i] = ''g'' THEN 1000 ELSE 1 END) * v_units[i], 2);';
BEGIN
  IF position(v_avant IN v_def) = 0 THEN
    RAISE EXCEPTION 'creer_commande : ligne de calcul introuvable';
  END IF;
  EXECUTE replace(v_def, v_avant, v_apres);
END $$;
