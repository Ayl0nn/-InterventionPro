import { useState } from 'react';
import { acknowledgement, type Review } from './ClientReview';
import { supabase } from './lib/supabase';

const columns = 'id,intervention_date,client_name,address,description,business_name,business_contact,review_version,client_decision,client_strokes,client_decided_at';
export default function DownloadReport({draft, review, photos}: {
  draft: string; review: Review; photos: { blob: Blob }[];
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function download() {
    if (!supabase || busy) return;
    setBusy(true); setMessage('');
    try {
      const read = () => supabase!.from('report_drafts').select(columns).eq('id',draft).single();
      const first = await read();
      if (first.error) throw first.error;
      const row = first.data;
      if (row.review_version !== review.review_version || row.client_decided_at !== review.client_decided_at)
        throw new Error('changed');
      const { makeReport } = await import('./pdf/report.mjs');
      const bytes = await makeReport(row,photos,acknowledgement);
      const latest = await read();
      if (latest.error || latest.data.review_version !== row.review_version || latest.data.client_decided_at !== row.client_decided_at)
        throw new Error('changed');
      const url = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
      const link = document.createElement('a');
      link.href = url; link.download = 'Intervention-' + row.intervention_date + '-' + draft.slice(0,8) + '.pdf';
      document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setMessage('PDF prêt. Consultez les téléchargements de votre navigateur.');
    } catch (error) {
      setMessage(error instanceof Error && error.message === 'changed'
        ? 'L’état du rapport a changé ou ne peut plus être confirmé. Actualisez la page avant de télécharger.'
        : 'Export impossible. Vérifiez votre connexion, puis réessayez.');
    } finally { setBusy(false); }
  }
  return <section><button className="button button-primary auth-submit" disabled={busy} onClick={download}>
    {busy ? 'Préparation du PDF…' : 'Télécharger le PDF'}
  </button><p role="status">{message}</p></section>;
}
