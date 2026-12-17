-- Alertes pour les messages du formulaire de contact (page Aide).
-- Jusqu'ici les messages étaient seulement enregistrés : personne n'était
-- prévenu. Désormais :
--  1. à chaque nouveau message, la fonction « notifications » est appelée
--     tout de suite (même appel que la tâche planifiée gestion-rappels, relu
--     dans cron.job : aucune clé recopiée ici). Elle envoie une notification
--     au téléphone de l'administrateur (hors heures calmes : à 7 h sinon) ;
--  2. le site envoie un e-mail à la boutique (route /api/notify-message),
--     qui relit le message grâce à message_a_signaler() ci-dessous ;
--  3. l'écran « Messages » de l'appli de gestion se met à jour en direct.

-- 1. Appel immédiat de la fonction « notifications » après chaque message.
-- Ne bloque jamais l'enregistrement du message, même si l'appel échoue.
CREATE OR REPLACE FUNCTION public.messages_alerter()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_appel text;
BEGIN
  SELECT command INTO v_appel FROM cron.job WHERE jobname = 'gestion-rappels';
  IF v_appel IS NOT NULL THEN
    EXECUTE v_appel;
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.messages_alerter() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_messages_alerter ON public.messages;
CREATE TRIGGER trg_messages_alerter
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.messages_alerter();

-- 2. Lecture d'un message tout juste envoyé, pour l'e-mail à la boutique.
-- Appelable sans compte (le formulaire est public), mais seulement :
--  - pour un message de moins de 10 minutes ;
--  - une seule fois par message (clé message-mail-<id>) ;
--  - 10 e-mails par heure au plus (protection contre un envoi massif).
CREATE OR REPLACE FUNCTION public.message_a_signaler(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  m record;
BEGIN
  SELECT id, nom, email, message, created_at INTO m
  FROM public.messages
  WHERE id = p_id AND created_at > now() - interval '10 minutes';
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF (SELECT count(*) FROM public.notifications_envoyees
      WHERE cle LIKE 'message-mail-%' AND envoyee_le > now() - interval '1 hour') >= 10 THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.notifications_envoyees (cle) VALUES ('message-mail-' || p_id::text)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN NULL; END IF;

  RETURN jsonb_build_object('nom', m.nom, 'email', m.email, 'message', m.message, 'created_at', m.created_at);
END;
$$;
REVOKE ALL ON FUNCTION public.message_a_signaler(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.message_a_signaler(uuid) TO anon, authenticated;

-- 3. Mises à jour en direct dans l'appli de gestion (lecture réservée à
-- l'administrateur par les règles existantes de la table).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
END $$;
