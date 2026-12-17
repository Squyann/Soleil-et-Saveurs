'use client';
import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { Mail, Lock, ArrowRight, Loader2, Leaf, Truck, Banknote, Check, Eye, EyeOff, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import GabaritConnexion, { etiquetteChamp, champAvecIcone, iconeChamp, boutonPrincipal, messageErreur } from '@/components/GabaritConnexion';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  // Si l'utilisateur est déjà connecté, on ne lui montre pas la page de login
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) router.replace('/');
    });
  }, [router]);

  const handleForgotPassword = async () => {
    if (!email) {
      setError('Entrez votre e-mail ci-dessus puis cliquez sur « Oublié ? ».');
      return;
    }
    setResetLoading(true);
    setError(null);
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setResetSent(true);
    setResetLoading(false);
  };

  // Messages de Supabase (en anglais) traduits pour la clientèle.
  const traduireErreur = (err: unknown) => {
    const e = (err ?? {}) as { code?: unknown; message?: unknown };
    const code = String(e.code || '');
    const message = String(e.message || '').toLowerCase();
    if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
      return "E-mail ou mot de passe incorrect.";
    }
    if (code === 'email_not_confirmed' || message.includes('not confirmed')) {
      return "Votre adresse e-mail n'est pas encore confirmée : cliquez sur le lien reçu par e-mail (pensez à regarder dans les spams).";
    }
    if (code.startsWith('over_') || message.includes('rate limit')) {
      return "Trop de tentatives en peu de temps. Merci de réessayer dans quelques minutes.";
    }
    if (message.includes('failed to fetch') || message.includes('network')) {
      return "Connexion impossible. Vérifiez votre connexion internet puis réessayez.";
    }
    return "La connexion n'a pas pu aboutir. Merci de réessayer ou de nous contacter.";
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      router.push('/');
      router.refresh();
    } catch (err: unknown) {
      setError(traduireErreur(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <GabaritConnexion
      surtitre="Espace client"
      titre="Connexion"
      sousTitre="Bon retour parmi nous !"
      accroche={<>Vos produits<br /><em className="text-halo">frais, livrés chez vous.</em></>}
      arguments={[
        { icone: <Leaf className="w-[22px] h-[22px]" />, titre: 'Qualité premium', texte: 'Sélection rigoureuse de fruits et légumes frais chaque matin.' },
        { icone: <Truck className="w-[22px] h-[22px]" />, titre: 'Livraison rapide', texte: 'Livré dans tout le 78, dès le lendemain, à la date de votre choix.' },
        { icone: <Banknote className="w-[22px] h-[22px]" />, titre: 'Paiement à la livraison', texte: 'En espèces ou par carte bancaire, directement au livreur.' },
      ]}
    >
      <form onSubmit={handleLogin} className="flex flex-col gap-4 lg:gap-[18px]">
        {error && (
          <p role="alert" className={messageErreur}>
            <AlertCircle className="w-[18px] h-[18px] shrink-0" aria-hidden />
            <span>
              {error}
              {error === "E-mail ou mot de passe incorrect." && (
                <>
                  {' '}Pas encore de compte ?{' '}
                  <Link href="/signup" className="font-extrabold underline underline-offset-2">Créez-le ici</Link>.
                  {' '}Mot de passe perdu ? Cliquez sur « Oublié ? ».
                </>
              )}
            </span>
          </p>
        )}

        <div>
          <label htmlFor="connexion-email" className={etiquetteChamp}>E-mail</label>
          <div className="relative">
            <Mail className={iconeChamp} aria-hidden />
            <input
              id="connexion-email"
              type="email"
              required
              autoComplete="email"
              placeholder="exemple@mail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={champAvecIcone}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <label htmlFor="connexion-mdp" className={`${etiquetteChamp} !mb-0`}>Mot de passe</label>
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={resetLoading || resetSent}
              className="min-h-7 text-[13.5px] lg:text-sm font-bold text-brique hover:underline underline-offset-4 disabled:text-[#166534] disabled:no-underline"
            >
              {resetLoading ? 'Envoi…' : resetSent ? 'E-mail envoyé' : 'Oublié ?'}
            </button>
          </div>
          <div className="relative">
            <Lock className={iconeChamp} aria-hidden />
            <input
              id="connexion-mdp"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${champAvecIcone} pr-14`}
            />
            <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-xl flex items-center justify-center text-olivier-gris hover:text-olivier transition-colors">
              {showPassword ? <EyeOff className="w-[19px] h-[19px]" aria-hidden /> : <Eye className="w-[19px] h-[19px]" aria-hidden />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading} className={`${boutonPrincipal} mt-1 lg:mt-1.5`}>
          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto" aria-label="Connexion en cours" />
          ) : (
            <>
              Accéder à mon compte
              <ArrowRight className="w-[22px] h-[22px]" strokeWidth={2.4} aria-hidden />
            </>
          )}
        </button>
      </form>

      <p className="mt-5 lg:mt-[26px] text-center text-[15px] font-semibold text-olivier-doux">
        Pas encore de compte ?{' '}
        <Link href="/signup" className="font-extrabold text-brique underline underline-offset-4">Créer un profil</Link>
      </p>

      <p className="mt-6 lg:mt-[34px] pt-[18px] lg:pt-[22px] border-t border-[#E3D6C4] flex items-center justify-center gap-5 text-[12.5px] lg:text-[13px] font-bold text-olivier-gris">
        <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-[#15803D]" strokeWidth={2.4} aria-hidden />Conforme au RGPD</span>
        <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-[#15803D]" strokeWidth={2.4} aria-hidden />Connexion sécurisée</span>
      </p>
    </GabaritConnexion>
  );
}
