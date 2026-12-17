import { useState } from 'react';
import { supabase } from './lib/supabase';

export default function TestCheckout() {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState(new URLSearchParams(location.search).get('checkout') === 'returned'
    ? 'Retour de Stripe. La confirmation du paiement sera vérifiée côté serveur.' : '');
  async function open() {
    if (!supabase || busy) return;
    setBusy(true); setMessage('');
    try {
      const {data} = await supabase.auth.getSession();
      if (!data.session) throw new Error('Reconnectez-vous.');
      const response = await fetch('/api/billing/checkout',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token}});
      if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Ouvrez le site depuis le serveur Cloudflare local.');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (new URL(result.url).origin !== 'https://checkout.stripe.com') throw new Error('Adresse de paiement incorrecte.');
      location.assign(result.url);
    } catch (e) {setMessage(e instanceof Error ? e.message : 'Paiement indisponible.');}
    finally {setBusy(false);}
  }
  return <section className="page-wrap drafts"><h2>Premium</h2>
    <p>14,90 € par mois · 50 rapports par mois · 15 photos par rapport</p>
    <button className="button button-primary auth-submit" disabled={busy} onClick={open}>{busy?'Ouverture…':'Essayer le paiement en mode test'}</button>
    <p role="status">{message}</p></section>;
}
