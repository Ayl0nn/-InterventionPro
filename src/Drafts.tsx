import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from './lib/supabase';
import Photos from './Photos';

type Draft = {
  id: string;
  business_name: string | null;
  business_contact: string | null;
  client_name: string;
  intervention_date: string;
  address: string;
  description: string;
};

const columns = 'id,client_name,intervention_date,address,description,business_name,business_contact';

export default function Drafts({ owner }: { owner: string }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cap, setCap] = useState(3);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [openDraft, setOpenDraft] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) return;
      setLoading(true);
      setLoadError(false);
      try {
        const { data, error } = await supabase.from('report_drafts').select(columns)
          .eq('owner_id', owner).order('created_at', { ascending: false });
        if (error) throw error;
        const quota = await supabase.rpc('remaining_free_reports');
        if (quota.error) throw quota.error;
        const limit = await supabase.rpc('report_cap');
        if (limit.error) throw limit.error;
        if (active) { setCap(limit.data); setDrafts(data); setRemaining(quota.data); }
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [owner, attempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || saving) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const field = (name: string) => String(values.get(name) ?? '').trim();
    const row = { client_name: field('client'), intervention_date: field('date'),
      address: field('address'), description: field('description') };
    if (Object.values(row).some(value => !value)) {
      setMessage('Renseignez chaque champ avant d’enregistrer.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const { data, error } = await supabase.from('report_drafts').insert(row).select(columns).single();
      if (error?.code === 'P3003') {
        setRemaining(0);
        setMessage('Vous avez utilisé tous les rapports disponibles de ce mois.');
        return;
      }
      if (error) throw error;
      setDrafts(previous => [data, ...previous]);
      setAttempt(n => n + 1);
      form.reset();
      setMessage('Brouillon enregistré.');
    } catch {
      setMessage('Enregistrement non confirmé. Consultez la liste avant de réessayer.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="page-wrap drafts">
    <h2>Mes interventions</h2>
    <form className="auth-form" onSubmit={save}>
      <h3>Nouvelle intervention</h3>
      {remaining !== null && <p role="status">{cap === 50 ? 'Premium' : 'Offre gratuite'} · {remaining} / {cap} rapports disponibles ce mois-ci. Renouvellement le 1er du mois, heure de Paris. <button type="button" disabled={saving || loading} onClick={() => setAttempt(n => n + 1)}>Actualiser</button></p>}
      <label className="form-field">Client<input name="client" maxLength={160} required /></label>
      <label className="form-field">Date d’intervention<input name="date" type="date" required /></label>
      <label className="form-field">Adresse de l’intervention<input name="address" maxLength={400} required /></label>
      <label className="form-field">Travail réalisé<textarea name="description" rows={4} maxLength={6000} required /></label>
      <button className="button button-primary auth-submit" disabled={saving || loading || loadError || !remaining}>
        {saving ? 'Enregistrement…' : 'Enregistrer le brouillon'}
      </button>
      <span role="status">{message}</span>
    </form>
    <h3>Brouillons enregistrés</h3>
    {loading && <p role="status">Chargement…</p>}
    {loadError && <p role="alert">Impossible de charger les brouillons. <button onClick={() => setAttempt(n => n + 1)}>Réessayer</button></p>}
    {!loading && !loadError && drafts.length === 0 && <p>Aucun brouillon enregistré.</p>}
    {drafts.map(draft => <details key={draft.id} open={openDraft === draft.id}>
      <summary onClick={event => { event.preventDefault(); setOpenDraft(openDraft === draft.id ? null : draft.id); }}>{draft.client_name} · {draft.intervention_date.split('-').reverse().join('/')}</summary>
      <p>{draft.address}</p><p>{draft.description}</p>
      {draft.business_name && <p>Entreprise intervenante · {draft.business_name} · {draft.business_contact}</p>}
      {openDraft === draft.id && <Photos draft={draft.id} limit={cap === 50 ? 15 : 3} />}
    </details>)}
  </section>;
}
