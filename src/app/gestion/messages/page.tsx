'use client';
// Messages reçus via le formulaire de contact du site (page Aide).
// Lecture réservée à l'administrateur (règles de la table messages).
// Ouvrir un message le marque comme lu.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { reponse } from '@/lib/gestion/memoire';
import { useChangements, useGestion } from '@/components/gestion/AppliGestion';
import { Carte, Chargement, EnTete } from '@/components/gestion/Elements';

type Message = { id: string; created_at: string; nom: string | null; email: string | null; message: string | null; lu: boolean | null };

const quand = (d: string) =>
  new Date(d).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });

export default function PageMessages() {
  const { role, executer, enLigne, notifier } = useGestion();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(200);
    if (!error) setMessages(data as Message[]);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => { void charger(); }, 0);
    return () => clearTimeout(t);
  }, [charger]);
  useChangements(['messages', 'commandes'], () => { void charger(); });

  async function marquer(m: Message, lu: boolean) {
    setMessages((l) => l?.map((x) => (x.id === m.id ? { ...x, lu } : x)) ?? null);
    const r = await executer(lu ? 'Marquer comme lu' : 'Marquer comme non lu', async () =>
      reponse(supabase.from('messages').update({ lu }).eq('id', m.id).select('id')));
    if (!r.ok) void charger();
  }

  function basculer(m: Message) {
    const ouvrir = ouvert !== m.id;
    setOuvert(ouvrir ? m.id : null);
    setASupprimer(null);
    if (ouvrir && !m.lu && enLigne) void marquer(m, true);
  }

  async function supprimer(m: Message) {
    const r = await executer('Supprimer le message', async () =>
      reponse(supabase.from('messages').delete().eq('id', m.id).select('id')));
    if (!r.ok) return;
    notifier({ type: 'ok', texte: 'Message supprimé' });
    setOuvert(null);
    setASupprimer(null);
    void charger();
  }

  const retour = (
    <Link href="/gestion/plus" className="-ml-2 mb-2 inline-flex min-h-[44px] items-center gap-1 px-2 text-[14px] font-bold text-olivier-gris">
      <ArrowLeft className="h-5 w-5" aria-hidden="true" /> Plus
    </Link>
  );
  if (role !== 'admin') return (<>{retour}<Carte><p>Accès réservé à l’administrateur.</p></Carte></>);

  const nonLus = (messages ?? []).filter((m) => !m.lu).length;

  return (
    <>
      {retour}
      <EnTete titre="Messages" sousTitre={messages ? (nonLus ? `${nonLus} non lu${nonLus > 1 ? 's' : ''}` : 'Tout est lu') : undefined} />
      <p className="mb-3 text-[13px] leading-relaxed text-olivier-gris">Messages envoyés depuis le formulaire de contact de la page Aide du site.</p>
      {!messages ? <Chargement /> : messages.length === 0 ? (
        <Carte><p className="text-[14.5px] text-olivier-doux">Aucun message pour l’instant.</p></Carte>
      ) : (
        <ul className="space-y-2">
          {messages.map((m) => {
            const estOuvert = ouvert === m.id;
            const email = (m.email || '').trim();
            const apercu = (m.message || '').replace(/\s+/g, ' ').trim();
            return (
              <li key={m.id} className={`overflow-hidden rounded-2xl border bg-white ${m.lu ? 'border-[#E3D6C4]' : 'border-terre-cuite'}`}>
                <button type="button" onClick={() => basculer(m)} aria-expanded={estOuvert} className="flex w-full items-start gap-3 px-4 py-3 text-left">
                  <span className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${m.lu ? 'bg-transparent' : 'bg-terre-cuite'}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <b className={`truncate text-[15.5px] ${m.lu ? 'font-bold' : 'font-extrabold'}`}>{m.nom || 'Sans nom'}</b>
                      <span className="flex-none text-[12px] text-olivier-gris">{quand(m.created_at)}</span>
                    </span>
                    {!estOuvert && <span className="block truncate text-[13.5px] text-olivier-doux">{apercu || '(message vide)'}</span>}
                    {!m.lu && <span className="sr-only">Non lu</span>}
                  </span>
                </button>
                {estOuvert && (
                  <div className="border-t border-[#F0E7DA] px-4 pb-4 pt-3">
                    {email && <p className="mb-2 break-all text-[13.5px] font-semibold text-olivier-gris">{email}</p>}
                    <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{m.message || '(message vide)'}</p>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      {email ? (
                        <a href={`mailto:${email}?subject=${encodeURIComponent('Re : votre message à Soleil et Saveurs')}`} className="col-span-2 flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-olivier font-bold text-lin">
                          <Mail className="h-4 w-4" aria-hidden="true" /> Répondre par e-mail
                        </a>
                      ) : null}
                      <button type="button" onClick={() => marquer(m, !m.lu)} disabled={!enLigne} className="min-h-[44px] rounded-2xl border border-olivier text-[14px] font-bold disabled:opacity-40">
                        {m.lu ? 'Marquer non lu' : 'Marquer lu'}
                      </button>
                      {aSupprimer === m.id ? (
                        <button type="button" onClick={() => supprimer(m)} disabled={!enLigne} className="min-h-[44px] rounded-2xl bg-brique text-[14px] font-bold text-white disabled:opacity-40">
                          Confirmer
                        </button>
                      ) : (
                        <button type="button" onClick={() => setASupprimer(m.id)} disabled={!enLigne} className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[#E3D6C4] text-[14px] font-bold text-brique disabled:opacity-40">
                          <Trash2 className="h-4 w-4" aria-hidden="true" /> Supprimer
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
