import assert from 'node:assert/strict';
import {serve} from './server.mjs';
import {localDB} from './local-db.mjs';
const origin='https://example.test';
const env={DB:localDB(),AUDIT_OWNER_EMAIL:'owner@example.test'};
const headers={'oai-authenticated-user-id':'user-1','oai-authenticated-user-email':env.AUDIT_OWNER_EMAIL,'content-type':'application/json','X-Shun-Audit':'1',origin,'sec-fetch-site':'same-origin'};
const call=(method='GET',body,overrides={},path='',config=env)=>serve(new Request(origin+'/api/audit'+path,{method,headers:{...headers,...overrides},body:body?JSON.stringify(body):undefined}),config,{});
const start={action:'start',loggers:5,readings:7192,output:'Thử nghiệm.xlsx',demo:false,id:crypto.randomUUID()};
const finish={action:'finish',id:start.id,status:'saved',elapsed:420};
assert.equal((await call('POST',finish)).status,404);
for(const method of ['GET','POST']){
 const payload=method==='POST'?start:undefined;
 for(const [key,value,status] of [['oai-authenticated-user-id','',401],['oai-authenticated-user-email','',401],['oai-authenticated-user-email','guest@example.test',403],['sec-fetch-site','cross-site',403],['X-Shun-Audit','',403]]){
  assert.equal((await call(method,payload,{[key]:value})).status,status);
 }
 assert.equal((await call(method,payload,{},'',{DB:env.DB})).status,403);
}
assert.equal((await call('POST',start,{origin:'https://other.example'})).status,403);
for(const method of ['PUT','DELETE','PATCH'])assert.equal((await call(method)).status,405);
assert.equal((await call('POST',{...start,loggers:0})).status,400);
assert.equal((await call('POST',start)).status,200);
const read=async(cursor='')=>(await call('GET',undefined,{},cursor)).json();
assert.equal((await read()).rows[0].status,null);
assert.equal((await call('POST',finish)).status,200);
await call('POST',{...start,loggers:1});
await call('POST',{...finish,status:'failed'});
const hist=await read();assert.equal(hist.rows.length,1);
const first=hist.rows[0];
assert.equal(first.loggers,5);assert.equal(first.status,'saved');assert.equal(first.readings,7192);assert.equal(first.elapsed,420);
assert.ok(first.started<=first.finished);
assert.equal((await (await call('GET',undefined,{'oai-authenticated-user-id':'user-2'})).json()).rows.length,0);
assert.equal((await call('POST',finish,{'oai-authenticated-user-id':'user-2'})).status,404);
assert.equal((await call('GET',undefined,{'oai-authenticated-user-email':'guest@example.test'},'?owner=user-1')).status,403);
for(let i=0;i<26;i++){
 const id=crypto.randomUUID();
 await call('POST',{...start,id,demo:true});
 await call('POST',{...finish,id,status:['cancelled','failed','generated'][i%3]});
}
const page=await read();assert.equal(page.rows.length,25);
const next=await read('?before='+page.next);assert.equal(next.rows.length,2);assert.equal(next.next,null);
assert.equal((await call()).headers.get('cache-control'),'private, no-store');
console.log('PASS: owner-only GET/POST, missing secret, other account, forged owner parameter, cross-site, append-only, idempotent, paging, timestamps and counts.');
