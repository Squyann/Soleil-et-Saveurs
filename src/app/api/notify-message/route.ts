import { NextRequest, NextResponse } from 'next/server';
import { envoyerEmail, fournisseur } from '@/lib/email/envoi';
import { clientAnonyme } from '@/lib/email/serveur';
import { emailNouveauMessage, type MessageContact } from '@/lib/email/message';

// E-mail à la boutique quand un visiteur écrit via le formulaire de contact
// (page Aide). Le corps de la requête ne contient que l'identifiant du
// message : son contenu est relu dans la base par message_a_signaler(), qui
// n'accepte qu'un message de moins de 10 minutes, une seule fois, et au plus
// 10 e-mails par heure. Un visiteur ne peut donc pas faire envoyer un e-mail
// au contenu inventé ni en boucle.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: 'Demande invalide' }, { status: 400 });
  }
  const destinataire = process.env.ADMIN_EMAIL;
  if (!fournisseur() || !destinataire) return NextResponse.json({ ok: true, skipped: true });

  try {
    const { data, error } = await clientAnonyme().rpc('message_a_signaler', { p_id: id });
    if (error) {
      console.error('[notify-message] lecture :', error.message);
      return NextResponse.json({ ok: true, skipped: true });
    }
    if (!data) return NextResponse.json({ ok: true, skipped: true });

    const m = data as MessageContact;
    const email = String(m.email ?? '').trim();
    const replyTo = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? email : undefined;
    const { objet, html } = emailNouveauMessage(m);
    const r = await envoyerEmail({ to: destinataire, subject: objet, html, replyTo }, 'notify-message');
    return NextResponse.json({ ok: true, sent: r.ok });
  } catch (err) {
    console.error('[notify-message]', err);
    return NextResponse.json({ ok: true, skipped: true });
  }
}
