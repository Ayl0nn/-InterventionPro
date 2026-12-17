import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import ClientReview, { type Review } from './ClientReview';
import DownloadReport from './DownloadReport';

const slots = Array.from({ length: 15 }, (_, i) => (i + 1) + '.jpg');
const album = supabase?.storage.from('draft-photos');

async function preparePhoto(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 ** 2)
    throw new Error('Choisissez une image JPEG, PNG ou WebP de 15 Mo maximum.');
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    let scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    for (let attempt = 0; attempt < 4; attempt++) {
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
      if (jpeg && jpeg.size <= 524288) return jpeg;
      scale *= 0.7;
    }
    throw new Error();
  } finally { URL.revokeObjectURL(url); }
}

function Thumbnail({ blob, alt }: { blob: Blob; alt: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return src ? <img src={src} alt={alt} width={180} style={{ maxWidth: '100%', height: 'auto' }} /> : null;
}

export default function Photos({ draft, limit }: { draft: string; limit: number }) {
  const [photos, setPhotos] = useState<{ name: string; blob: Blob }[]>([]);
  const [pending, setPending] = useState<Blob | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    const storage = album;
    async function load() {
      if (!storage || !supabase) return;
      try {
        const state = await supabase.from('report_drafts')
          .select('review_version,client_decision,client_strokes,client_decided_at').eq('id', draft).single();
        if (state.error) throw state.error;
        const { data, error } = await storage.list(draft);
        if (error) throw error;
        const items = await Promise.all(data.filter(item => slots.includes(item.name)).map(async item => {
          const result = await storage.download(draft + '/' + item.name);
          if (result.error) throw result.error;
          return { name: item.name, blob: result.data };
        }));
        if (active) { setReview(state.data); setPhotos(items); setFailed(false); }
      } catch { if (active) setFailed(true); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [draft, refresh]);
  function reload() { setLoading(true); setRefresh(n => n + 1); }
  async function choose(file: File) {
    setBusy(true); setMessage(''); setPending(null);
    try { setPending(await preparePhoto(file)); }
    catch { setMessage('Image illisible ou trop volumineuse. Choisissez un JPEG, PNG ou WebP de 15 Mo maximum.'); }
    finally { setBusy(false); }
  }
  async function change(remove?: string) {
    if (!album || busy) return;
    const slot = remove ?? slots.slice(0,limit).find(name => !photos.some(photo => photo.name === name));
    if (!slot || (!remove && !pending)) return;
    if (review?.client_decision && !window.confirm('Modifier les photos effacera la décision du client et sa signature éventuelle. Continuer ?')) return;
    if (remove && !window.confirm('Retirer cette photo du brouillon ?')) return;
    setBusy(true);
    const path = draft + '/' + slot;
    try {
      const result = remove ? await album.remove([path]) :
        await album.upload(path, pending!, { contentType: 'image/jpeg', upsert: false, cacheControl: '0' });
      if (result.error) throw result.error;
      if (!remove) setPending(null);
      setMessage(remove ? 'Photo retirée.' : 'Photo enregistrée.');
    } catch { setMessage('Opération non confirmée. Vérifiez les photos affichées avant de réessayer.'); }
    finally { reload(); setBusy(false); }
  }
  return <section aria-label="Photos du brouillon">
    <h4>Photos du brouillon</h4>
    {loading ? <p>Chargement des photos…</p> : failed ?
      <p role="alert">Chargement impossible. <button onClick={reload}>Réessayer</button></p> : <>
      <p>{photos.length} photos enregistrées · limite actuelle : {limit}</p>
      {photos.map(photo => <figure key={photo.name}>
        <Thumbnail blob={photo.blob} alt={'Photo ' + photo.name.split('.')[0] + ' de l’intervention'} />
        <figcaption><button disabled={busy} onClick={() => change(photo.name)}>Retirer la photo {photo.name.split('.')[0]}</button></figcaption>
      </figure>)}
      {photos.length < limit && <label className="form-field">Choisir une photo
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => {
          const file = event.target.files?.[0]; event.target.value = ''; if (file) void choose(file);
        }} />
      </label>}
      {pending && <figure><Thumbnail blob={pending} alt="Aperçu avant enregistrement" />
        <figcaption><button disabled={busy || photos.length >= limit} onClick={() => change()}>Enregistrer la photo</button>{' '}
        <button disabled={busy} onClick={() => setPending(null)}>Annuler</button></figcaption></figure>}
    </>}
    <p role="status">{busy ? 'Traitement en cours…' : message}</p>
    {!loading && !failed && !pending && !busy && review && <ClientReview draft={draft} review={review} reload={reload} />}
    {!loading && !failed && !pending && !busy && review && <DownloadReport draft={draft} review={review} photos={photos} />}
  </section>;
}
