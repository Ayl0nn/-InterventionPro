import { createClient } from '@supabase/supabase-js';

const priceId = 'price_1UiHzm221iXguGKikfrF1zVe';
const reply = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export function validPrice(p) {
  return p.id === priceId && p.active === true && p.livemode === false &&
    p.currency === 'eur' && p.unit_amount_decimal === '1490' && p.billing_scheme === 'per_unit' &&
    !p.transform_quantity && p.recurring?.interval === 'month' && p.recurring.interval_count === 1 &&
    p.recurring.usage_type === 'licensed';
}

function allowedOrigin(configured, incoming) {
  try {
    const expected = new URL(configured);
    const actual = new URL(incoming);
    if (expected.href !== expected.origin + '/' || incoming !== actual.origin) return false;
    if (actual.origin === expected.origin) return true;
    const loopback = host => ['localhost','127.0.0.1','[::1]'].includes(host);
    return expected.protocol === 'http:' && actual.protocol === 'http:' &&
      expected.port === actual.port && loopback(expected.hostname) && loopback(actual.hostname);
  } catch { return false; }
}

export async function onRequestPost({request, env}) {
  const origin = request.headers.get('Origin');
  if (!allowedOrigin(env.APP_ORIGIN, origin))
    return reply(403,{error:'Origine du site incorrecte.'});
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return reply(401,{error:'Reconnectez-vous.'});
  if (!/^(sk|rk)_test_/.test(env.STRIPE_TEST_KEY) || !env.SUPABASE_URL || !env.SUPABASE_SERVER_KEY)
    return reply(503,{error:'Configuration du paiement de test incomplète.'});
  if (!env.SUPABASE_SERVER_KEY.startsWith('sb_secret_') && !/^eyJ[^.]+\.[^.]+\.[^.]+$/.test(env.SUPABASE_SERVER_KEY))
    return reply(503,{error:'Clé serveur Supabase incorrecte. Vérifiez SUPABASE_SERVER_KEY dans .dev.vars.'});
  let stage = 'connexion à Supabase';
  try {
    const db = createClient(env.SUPABASE_URL,env.SUPABASE_SERVER_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const auth = await db.auth.getUser(token);
    if (auth.error || !auth.data.user) return reply(401,{error:'Reconnectez-vous.'});
    const owner = auth.data.user.id;
    async function stripe(path, body, key) {
      stage = path.startsWith('prices/') ? 'lecture du tarif Stripe' : body ? 'création de la session Stripe' : 'lecture de la session Stripe';
      const headers = {Authorization:'Bearer '+env.STRIPE_TEST_KEY};
      if (key) headers['Idempotency-Key'] = key;
      const res = await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers,body});
      if (!res.ok) {
        stage += ' (HTTP '+res.status+')';
        throw new Error('Stripe');
      }
      return res.json();
    }
    if (!validPrice(await stripe('prices/'+priceId))) return reply(409,{error:'Le tarif Stripe ne correspond pas au forfait mensuel prévu.'});
    const table = db.from('test_checkout');
    stage = 'accès à la table test_checkout dans Supabase';
    await table.upsert({owner_id:owner},{onConflict:'owner_id',ignoreDuplicates:true}).throwOnError();
    let {data:row} = await table.select('*').eq('owner_id',owner).single().throwOnError();
    let session;
    if (row.session_id) {
      session = await stripe('checkout/sessions/'+encodeURIComponent(row.session_id));
      if (session.status === 'complete') return reply(409,{error:'Le paiement de test a déjà été soumis pour ce compte.'});
      if (session.status === 'expired') {
        const next = await table.update({attempt:crypto.randomUUID(),session_id:null,started_at:new Date().toISOString()})
          .eq('owner_id',owner).eq('attempt',row.attempt).select().maybeSingle().throwOnError();
        if (!next.data) return reply(409,{error:'Une autre demande est en cours. Réessayez.'});
        row = next.data; session = null;
      }
    }
    if (!session) {
      // Une tentative non rapprochée au-delà de la fenêtre d’idempotence nécessite une vérification.
      if (Date.now()-Date.parse(row.started_at)>23*3600000) return reply(409,{error:'Cette tentative de paiement doit être vérifiée avant de recommencer.'});
      session = await stripe('checkout/sessions',new URLSearchParams({
        mode:'subscription','line_items[0][price]':priceId,'line_items[0][quantity]':'1',
        client_reference_id:owner,'subscription_data[metadata][supabase_user_id]':owner,
        success_url:origin+'/auth?checkout=returned',cancel_url:origin+'/auth?checkout=cancelled'
      }), 'interventionpro-'+row.attempt);
      stage = 'enregistrement de la session dans Supabase';
      await table.update({session_id:session.id}).eq('owner_id',owner).eq('attempt',row.attempt).select('owner_id').single().throwOnError();
    }
    if (session.livemode !== false || session.status !== 'open' || !session.url?.startsWith('https://checkout.stripe.com/'))
      throw new Error('Session');
    return reply(200,{url:session.url});
  } catch { return reply(503,{error:'Paiement de test indisponible : '+stage+'.'}); }
}
