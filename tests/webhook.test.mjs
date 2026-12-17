import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {authentic,paidPeriod} from '../functions/api/stripe/webhook.js';
test('signature Stripe liée au corps exact et à un horodatage récent',async()=>{
 const sig=createHmac('sha256','local-test').update('1000.{}').digest('hex');
 const header='t=1000,v1='+sig;
 assert.equal(await authentic('{}',header,'local-test',1001),true);
 assert.equal(await authentic('{ }',header,'local-test',1001),false);
 assert.equal(await authentic('{}',header,'local-test',1400),false);
 assert.equal(await authentic('{}',null,'local-test',1001),false);
});
test('seule une période facturée au tarif Premium convenu ouvre des droits',()=>{
 const invoice={status:'paid',billing_reason:'subscription_create',amount_paid:1490,currency:'eur',lines:{has_more:false,data:[
 {pricing:{price_details:{price:'price_1UiHzm221iXguGKikfrF1zVe'}},quantity:1,period:{start:10,end:100}}]}};
 assert.equal(paidPeriod(invoice),new Date(100000).toISOString());
 for(const change of [{status:'open'},{amount_paid:0},{billing_reason:'manual'},{currency:'usd'},{lines:{data:[]}}])
   assert.equal(paidPeriod({...invoice,...change}),null);
});
