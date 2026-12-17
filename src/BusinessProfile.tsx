import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

export default function BusinessProfile({owner}:{owner:string}) {
  const [name,setName]=useState('');
  const [contact,setContact]=useState('');
  const [busy,setBusy]=useState(true);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    let active=true;
    supabase?.from('business_profiles').select('business_name,contact').eq('owner_id',owner).maybeSingle().then(({data,error})=>{
      if (!active) return;
      if(error) {setMessage('Chargement impossible. Vérifiez la configuration puis actualisez.'); return;}
      setName(data?.business_name ?? ''); setContact(data?.contact ?? ''); setBusy(false);
    });
    return ()=>{active=false;};
  },[owner]);
  return <section className="page-wrap drafts"><h2>Mon entreprise</h2>
    <form className="auth-form" onSubmit={async e=>{
      e.preventDefault(); if(!supabase || busy) return;
      setBusy(true);
      try {
        const {error}=await supabase.from('business_profiles').upsert({owner_id:owner,business_name:name.trim(),contact:contact.trim()});
        if(error) throw error;
        setMessage('Coordonnées enregistrées pour les prochaines interventions.');
      } catch {setMessage('Enregistrement impossible. Vérifiez les champs et réessayez.');}
      finally {setBusy(false);}
    }}>
      <label className="form-field">Nom de l’entreprise<input value={name} onChange={e=>setName(e.target.value)} required maxLength={150} disabled={busy}/></label>
      <label className="form-field">Coordonnées à afficher sur vos rapports<input value={contact} onChange={e=>setContact(e.target.value)} required maxLength={250} disabled={busy} placeholder="Téléphone ou adresse e-mail professionnelle"/></label>
      <button className="button button-primary auth-submit" disabled={busy}>Enregistrer les coordonnées</button><span role="status">{message}</span>
    </form></section>;
}
