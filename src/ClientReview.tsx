import { useRef, useState, type PointerEvent } from 'react';
import { supabase } from './lib/supabase';

type Decision = 'signed' | 'absent' | 'declined';
export type Review = {
  review_version: number;
  client_decision: Decision | null;
  client_strokes: string | null;
  client_decided_at: string | null;
};
const labels = { signed: 'Signé par le client', absent: 'Client absent', declined: 'Le client préfère ne pas signer' };
export const acknowledgement = 'Je confirme avoir pris connaissance du travail décrit et des photos affichées dans ce rapport.';

export default function ClientReview({ draft, review, reload }: { draft: string; review: Review; reload: () => void }) {
  const [choice, setChoice] = useState<Decision>('signed');
  const [ink, setInk] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pointer = useRef<number | null>(null);
  const last = useRef('');
  const recorded = review.client_decision;

  function draw(event: PointerEvent<SVGSVGElement>, start: boolean) {
    if (busy || (start ? pointer.current !== null || event.button !== 0 : pointer.current !== event.pointerId)) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const pos = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const point = Math.round(Math.max(0, Math.min(600,pos.x))) + ' ' + Math.round(Math.max(0, Math.min(180,pos.y)));
    if (start) {
      pointer.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
    } else if (point === last.current) return;
    last.current = point;
    setInk(previous => previous.length < 39990 ? previous + (start ? 'M' : 'L') + point : previous);
  }
  async function save() {
    if (!supabase || busy) return;
    if (recorded && !window.confirm('Effacer la décision actuelle et rouvrir le rapport pour une nouvelle signature ?')) return;
    setBusy(true);
    try {
      const params = { draft_id: draft, expected_version: review.review_version };
      const result = recorded ? await supabase.rpc('reopen_draft_review', params) :
        await supabase.rpc('record_client_decision', { ...params, decision: choice, strokes: choice === 'signed' ? ink : null });
      if (result.error) throw result.error;
      reload();
    } catch { setError('Enregistrement non confirmé. Rechargez le rapport pour vérifier son état.'); }
    finally { setBusy(false); }
  }
  return <section className="client-review">
    <h4>Signature du client</h4>
    {recorded ? <>
      <p>{labels[recorded]}{review.client_decided_at && ' · ' + new Date(review.client_decided_at).toLocaleString('fr-FR')}</p>
      {recorded === 'signed' && <><p>{acknowledgement}</p><svg viewBox="0 0 600 180" role="img" aria-label="Signature enregistrée"><path d={review.client_strokes ?? ''} /></svg></>}
      <button disabled={busy} onClick={save}>Rouvrir pour une nouvelle décision</button>
    </> : <>
      <label>Situation du client <select value={choice} disabled={busy} onChange={e => { setChoice(e.target.value as Decision); setInk(''); setAccepted(false); }}>
        <option value="signed">Le client souhaite signer</option><option value="absent">{labels.absent}</option><option value="declined">{labels.declined}</option>
      </select></label>
      {choice === 'signed' && <>
        <p>Relisez le rapport et les photos avec le client, puis laissez-le signer ci-dessous.</p>
        <svg viewBox="0 0 600 180" aria-label="Zone de signature au doigt ou à la souris" role="img"
          onPointerDown={e => draw(e,true)} onPointerMove={e => draw(e,false)}
          onLostPointerCapture={() => { pointer.current=null; }}>
          <path d={ink} />
        </svg>
        <button disabled={busy} onClick={() => setInk('')}>Effacer le tracé</button>
        <p><label><input type="checkbox" checked={accepted} disabled={busy} onChange={e => setAccepted(e.target.checked)} /> {acknowledgement}</label></p>
      </>}
      <button disabled={busy || (choice === 'signed' && (!ink.includes('L') || !accepted))} onClick={save}>
        {choice === 'signed' ? 'Enregistrer la signature' : 'Enregistrer sans signature'}
      </button>
    </>}
    {error && <p role="alert">{error} <button onClick={reload}>Recharger</button></p>}
  </section>;
}
