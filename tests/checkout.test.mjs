import test from 'node:test';
import assert from 'node:assert/strict';
import { validPrice,onRequestPost } from '../functions/api/billing/checkout.js';

test('adresse navigateur contrôlée même si Wrangler réécrit son adresse interne', async()=>{
  for (const [origin, expected] of [['http://127.0.0.1:8788',401],['http://localhost:8788',401],
    ['http://127.0.0.1:5173',403],['http://example.org:8788',403],['null',403]]) {
    const request = new Request('http://127.0.0.1:9999/api/billing/checkout',{method:'POST',headers:{Origin:origin}});
    assert.equal((await onRequestPost({request,env:{APP_ORIGIN:'http://localhost:8788/'}})).status,expected);
  }
});

test('tarif exact de test, facturé au mois par unité',()=>{
  const p={id:'price_1UiHzm221iXguGKikfrF1zVe',active:true,livemode:false,currency:'eur',unit_amount_decimal:'1490',
    billing_scheme:'per_unit',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}};
  assert.ok(validPrice(p));
  for(const override of [{id:'price_other'},{active:false},{livemode:true},{currency:'usd'},{unit_amount_decimal:'1499'},
    {recurring:{...p.recurring,interval:'year'}},{transform_quantity:{divide_by:2}}])
    assert.equal(validPrice({...p,...override}),false);
});
test('origine différente, session absente et clé live refusées avant tout appel distant',async()=>{
  const origin='http://localhost:8788';
  for(const [headers,status] of [[{Origin:'http://localhost:5173'},403],[{Origin:origin},401],[{Origin:origin,Authorization:'Bearer test'},503]]){
    const request=new Request(origin+'/api/billing/checkout',{method:'POST',headers});
    assert.equal((await onRequestPost({request,env:{APP_ORIGIN:origin,STRIPE_TEST_KEY:'sk_live_example'}})).status,status);
  }
});
