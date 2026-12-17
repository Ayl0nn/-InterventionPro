import { createClient } from '@supabase/supabase-js';

const price = 'price_1UiHzm221iXguGKikfrF1zVe';
export async function authentic(raw, header, secret, now = Date.now()/1000) {
  const parts = (header ?? '').split(',').map(p => p.trim());
  const time = parts.find(p => p.startsWith('t='))?.slice(2);
  if (!/^\d+$/.test(time ?? '') || Math.abs(now-Number(time)) > 300) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const bytes = encoder.encode(time+'.'+raw);
  for (const part of parts.filter(p=>/^v1=[a-f0-9]{64}$/.test(p))) {
    const sig = Uint8Array.from(part.slice(3).match(/../g),v=>parseInt(v,16));
    if (await crypto.subtle.verify('HMAC',key,sig,bytes)) return true;
  }
  return false;
}

export function paidPeriod(invoice) {
  if (invoice?.status !== 'paid' || invoice.currency !== 'eur' || invoice.amount_paid !== 1490 ||
      !['subscription_create','subscription_cycle'].includes(invoice.billing_reason) || invoice.lines?.has_more ||
      invoice.lines?.data?.length !== 1) return null;
  const line = invoice.lines.data[0];
  if ((line.pricing?.price_details?.price ?? line.price?.id) !== price || line.quantity !== 1 ||
      !Number.isSafeInteger(line.period?.end) || !(line.period.end > line.period.start)) return null;
  return new Date(line.period.end*1000).toISOString();
}

export async function onRequestPost({request,env}) {
  if (!env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_') || !/^(sk|rk)_test_/.test(env.STRIPE_TEST_KEY)) return new Response(null,{status:503});
  const raw = await request.text();
  if (!await authentic(raw,request.headers.get('Stripe-Signature'),env.STRIPE_WEBHOOK_SECRET)) return new Response(null,{status:400});
  try {
    const event=JSON.parse(raw);
    if(event.livemode !== false || event.type !== 'invoice.paid') return new Response(null,{status:204});
    const invoice=event.data.object, until=paidPeriod(invoice);
    if(!until) return new Response(null,{status:204});
    const subId=invoice.parent?.subscription_details?.subscription ?? invoice.subscription;
    async function read(path) {
      const res=await fetch('https://api.stripe.com/v1/'+path,{headers:{Authorization:'Bearer '+env.STRIPE_TEST_KEY}});
      if(!res.ok) throw new Error('Stripe unavailable');
      return res.json();
    }
    const sub=await read('subscriptions/'+encodeURIComponent(subId));
    const owner=sub.metadata?.supabase_user_id;
    if(!owner || sub.customer !== invoice.customer || sub.livemode !== false) return new Response(null,{status:204});
    const db=createClient(env.SUPABASE_URL,env.SUPABASE_SERVER_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:row}=await db.from('test_checkout').select('session_id').eq('owner_id',owner).single().throwOnError();
    if(!row.session_id) throw new Error('Session pending');
    const session=await read('checkout/sessions/'+encodeURIComponent(row.session_id));
    if(session.subscription !== subId || session.client_reference_id !== owner || session.customer !== invoice.customer ||
       session.livemode !== false || session.mode !== 'subscription') throw new Error('Association pending');
    await db.rpc('apply_test_payment',{account_id:owner,checkout_id:row.session_id,invoice_id:invoice.id,period_end:until}).throwOnError();
    return new Response(null,{status:200});
  } catch { return new Response('Traitement à réessayer',{status:503}); }
}
