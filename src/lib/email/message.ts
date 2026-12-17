// E-mail interne : nouveau message reçu via le formulaire de contact.
import { bouton, COULEURS as C, coquille, echapper, encadre, paragraphe, surtitre, titre, urlSite } from './gabarit';

export interface MessageContact {
  nom: string | null;
  email: string | null;
  message: string | null;
  created_at: string;
}

export function emailNouveauMessage(m: MessageContact): { objet: string; html: string } {
  const nom = (m.nom || '').trim() || 'Un visiteur';
  const email = (m.email || '').trim();
  const quand = new Date(m.created_at).toLocaleString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris',
  });
  const texte = echapper((m.message || '').trim()).replace(/\r?\n/g, '<br>');
  const contenu = [
    surtitre('Formulaire de contact'),
    titre(`Message de ${echapper(nom)}`, 26),
    paragraphe(`Reçu le ${echapper(quand)}${email ? ` · <a href="mailto:${echapper(email)}" style="color:${C.orangeTexte};">${echapper(email)}</a>` : ''}`, '10px 0 0'),
    encadre(texte || '<em>(message vide)</em>', { fond: C.creme, bord: C.bord, marge: '18px 0 0' }),
    paragraphe(email
      ? 'Pour répondre, utilisez simplement « Répondre » : votre réponse partira à l’adresse du visiteur.'
      : 'Le visiteur n’a pas laissé d’adresse e-mail valide.', '16px 0 0'),
    bouton('Voir tous les messages', `${urlSite()}/gestion/messages`, 'brun', '22px 0 8px'),
  ].join('');
  return {
    objet: `Nouveau message de ${nom.slice(0, 60)} — formulaire de contact`,
    html: coquille({
      titre: `Message de ${nom}`,
      preheader: (m.message || '').replace(/\s+/g, ' ').trim().slice(0, 110),
      contenu,
      pied: "E-mail interne envoyé à l'adresse de la boutique, à chaque message reçu via le formulaire de contact de soleiletsaveurs.fr.",
    }),
  };
}
