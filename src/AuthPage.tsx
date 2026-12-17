import { useEffect, useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import Drafts from './Drafts';
import BusinessProfile from './BusinessProfile';
import TestCheckout from './TestCheckout';
import { isSupabaseConfigured, supabase } from './lib/supabase';

type AuthMode = 'login' | 'signup' | 'reset' | 'update';

const getInitialMode = (): AuthMode => {
  const requestedMode = new URLSearchParams(window.location.search).get('mode');
  if (requestedMode === 'signup' || requestedMode === 'reset' || requestedMode === 'update') {
    return requestedMode;
  }
  return 'login';
};

function AuthPage() {
  const [mode, setMode] = useState<AuthMode>(getInitialMode);
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setErrorMessage('Impossible de vérifier la session. Réessayez.');
      setUser(data.session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') setMode('update');
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setStatusMessage('');
    setPassword('');
    const url = new URL(window.location.href);
    if (nextMode === 'login') url.searchParams.delete('mode');
    else url.searchParams.set('mode', nextMode);
    window.history.replaceState({}, '', url);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    if (!supabase) {
      setErrorMessage('La connexion Supabase n’est pas configurée. Ajoutez les paramètres du projet dans le fichier .env.local.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (error) throw error;
        if (data.session) setUser(data.session.user);
        else setStatusMessage('Compte créé. Consultez votre boîte mail pour confirmer votre adresse avant de vous connecter.');
      } else if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        setUser(data.user);
        setStatusMessage('Connexion réussie.');
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth?mode=update`,
        });
        if (error) throw error;
        setStatusMessage('Si un compte correspond à cette adresse, un lien de réinitialisation va être envoyé.');
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await supabase.auth.signOut();
        setUser(null);
        setPassword('');
        setMode('login');
        setStatusMessage('Mot de passe modifié. Vous pouvez vous connecter avec le nouveau mot de passe.');
        const url = new URL(window.location.href);
        url.searchParams.delete('mode');
        window.history.replaceState({}, '', url);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setErrorMessage(toFrenchAuthError(message));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setBusy(true);
    setErrorMessage('');
    const { error } = await supabase.auth.signOut();
    if (error) setErrorMessage('La déconnexion a échoué. Réessayez.');
    else {
      setUser(null);
      setStatusMessage('Vous êtes déconnecté.');
    }
    setBusy(false);
  };

  if (user && mode !== 'update') {
    return (
      <main className="auth-page">
        <div className="auth-top"><a className="brand" href="/" aria-label="InterventionPro, accueil"><span className="brand-mark" aria-hidden="true">I</span><span>Intervention<span className="brand-strong">Pro</span></span></a><a className="back-link" href="/">Retour à l’accueil</a></div>
        <section className="auth-layout signed-in-layout">
          <div className="auth-intro"><span className="eyebrow"><span className="eyebrow-dot" /> Connexion sécurisée</span><h1>Bienvenue<br /><span>dans votre espace.</span></h1><p>Votre session InterventionPro est active.</p></div>
          <div className="auth-card">
            <div className="auth-card-icon" aria-hidden="true">✓</div>
            <p className="auth-card-overline">SESSION ACTIVE</p>
            <h2>Vous êtes connecté</h2>
            <p className="auth-help">Compte utilisé : <strong>{user.email}</strong></p>
            {errorMessage && <p className="form-message form-error" role="alert">{errorMessage}</p>}
            {statusMessage && <p className="form-message form-success" role="status">{statusMessage}</p>}
            <button className="button button-secondary auth-submit" type="button" onClick={handleSignOut} disabled={busy}>{busy ? 'Déconnexion…' : 'Se déconnecter'}</button>
          </div>
        </section>
        <BusinessProfile key={'business-'+user.id} owner={user.id} />
        <TestCheckout />
        <Drafts key={user.id} owner={user.id} />
      </main>
    );
  }

  const titles: Record<AuthMode, { overline: string; title: string; intro: string; submit: string }> = {
    login: { overline: 'VOTRE ESPACE ARTISAN', title: 'Ravi de vous revoir.', intro: 'Connectez-vous pour retrouver votre espace.', submit: 'Se connecter' },
    signup: { overline: 'PREMIÈRE ÉTAPE', title: 'Créez votre compte.', intro: 'Commencez avec votre adresse e-mail professionnelle.', submit: 'Créer mon compte' },
    reset: { overline: 'ACCÈS AU COMPTE', title: 'Retrouvons l’accès.', intro: 'Nous vous enverrons un lien si un compte correspond à cette adresse.', submit: 'Envoyer le lien' },
    update: { overline: 'NOUVEAU MOT DE PASSE', title: 'Choisissez un nouveau mot de passe.', intro: 'Créez un mot de passe long et unique.', submit: 'Mettre à jour le mot de passe' },
  };
  const copy = titles[mode];

  return (
    <main className="auth-page">
      <div className="auth-top"><a className="brand" href="/" aria-label="InterventionPro, accueil"><span className="brand-mark" aria-hidden="true">I</span><span>Intervention<span className="brand-strong">Pro</span></span></a><a className="back-link" href="/">Retour à l’accueil <span aria-hidden="true">↗</span></a></div>
      <section className="auth-layout">
        <div className="auth-intro">
          <span className="eyebrow"><span className="eyebrow-dot" /> Un espace pour votre activité</span>
          <h1>Vos interventions,<br /><span>bien documentées.</span></h1>
          <p>Un accès personnel pour préparer des rapports clairs, avec photos, signature client et export PDF.</p>
          <div className="auth-promise"><span aria-hidden="true">✓</span> Un compte privé pour votre entreprise</div>
        </div>
        <div className="auth-card">
          <p className="auth-card-overline">{copy.overline}</p>
          <h2>{copy.title}</h2>
          <p className="auth-help">{copy.intro}</p>

          {!isSupabaseConfigured && <div className="form-message form-warning" role="status">Le projet Supabase n’est pas encore relié. Complétez <code>.env.local</code> avec l’URL du projet et sa clé publique pour activer l’authentification.</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            {mode !== 'update' && <label className="form-field"><span>Adresse e-mail</span><input type="email" name="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="vous@entreprise.fr" required /></label>}
            {mode !== 'reset' && <label className="form-field"><span>{mode === 'update' ? 'Nouveau mot de passe' : 'Mot de passe'}</span><input type="password" name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="12 caractères minimum" minLength={12} required /></label>}
            {errorMessage && <p className="form-message form-error" role="alert">{errorMessage}</p>}
            {statusMessage && <p className="form-message form-success" role="status">{statusMessage}</p>}
            <button className="button button-primary auth-submit" type="submit" disabled={busy || !isSupabaseConfigured}>{busy ? 'Veuillez patienter…' : copy.submit}<span aria-hidden="true">→</span></button>
          </form>

          <div className="auth-links">
            {mode === 'login' && <><button type="button" onClick={() => changeMode('reset')}>Mot de passe oublié ?</button><p>Pas encore de compte ? <button type="button" onClick={() => changeMode('signup')}>Créer un compte</button></p></>}
            {mode === 'signup' && <p>Vous avez déjà un compte ? <button type="button" onClick={() => changeMode('login')}>Se connecter</button></p>}
            {mode === 'reset' && <p><button type="button" onClick={() => changeMode('login')}>Retour à la connexion</button></p>}
            {mode === 'update' && <p><button type="button" onClick={() => changeMode('login')}>Retour à la connexion</button></p>}
          </div>
          <p className="auth-privacy">Nous utilisons votre adresse pour gérer l’accès au compte. Aucun paiement ne sera demandé pendant cette étape.</p>
        </div>
      </section>
      <footer className="auth-footer"><span>InterventionPro</span><span>Prototype en cours de construction</span></footer>
    </main>
  );
}

function toFrenchAuthError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) return 'Adresse e-mail ou mot de passe incorrect.';
  if (normalized.includes('email not confirmed')) return 'Confirmez votre adresse e-mail depuis le message reçu, puis réessayez.';
  if (normalized.includes('password should be at least')) return 'Choisissez un mot de passe plus long.';
  if (normalized.includes('user already registered')) return 'Un compte utilise déjà cette adresse. Essayez de vous connecter ou de réinitialiser votre mot de passe.';
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) return 'Trop de tentatives. Attendez quelques minutes avant de réessayer.';
  return 'La demande a échoué. Vérifiez les informations saisies et réessayez.';
}

export default AuthPage;
