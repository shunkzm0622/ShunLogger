// Public, client-reported exports. The private Sites DB is never bound here.
const ORIGIN='https://shunkzm0622.github.io';
const headers={
 'Access-Control-Allow-Origin':ORIGIN,
 'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
 'Access-Control-Allow-Headers':'Content-Type, X-Shun-Audit',
 'Access-Control-Max-Age':'600',
 'Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff','Vary':'Origin'
};
const json=(data,status=200)=>Response.json(data,{status,headers});
const num=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function valid(data){
  if(!data||Object.keys(data).sort().join(',')!=='demo,elapsed,id,loggers,output,readings,status')return false;
  const {id,output,loggers,readings,elapsed,status,demo}=data;
  return typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)
    &&typeof output==='string'&&output.length<=300&&output.length>5&&output.endsWith('.xlsx')
    &&!/[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(output)
    &&num(loggers,1,100000)&&num(readings,loggers,Number.MAX_SAFE_INTEGER)
    &&num(elapsed,0,86400000)&&typeof demo==='boolean'
    &&['saved','generated','cancelled','failed'].includes(status);
}
async function route(req,env){
  const url=new URL(req.url);
  if(url.pathname!=='/api/audit')return json({error:'Not found'},404);
  if(req.headers.get('Origin')!==ORIGIN)return json({error:'Origin'},403);
  if(req.method==='OPTIONS')return new Response(null,{headers,status:204});
  if(req.headers.get('X-Shun-Audit')!=='1')return json({error:'Header'},403);
  if(!['GET','POST'].includes(req.method))return json({error:'Method'},405);
  const key=req.method+':'+(req.headers.get('CF-Connecting-IP')||'shared');
  if(!(await env.LIMIT.limit({key})).success)return json({error:'Rate limited'},429);
  if(req.method==='GET'){
    const before=Number(url.searchParams.get('before')??Number.MAX_SAFE_INTEGER);
    if(!num(before,1,Number.MAX_SAFE_INTEGER))return json({error:'Cursor'},400);
    const {results}=await env.DB.prepare('SELECT seq,started,output,loggers,readings,elapsed,status,demo FROM public_exports WHERE seq<? ORDER BY seq DESC LIMIT 26').bind(before).all();
    return json({rows:results.slice(0,25),next:results.length>25?results[24].seq:null});
  }
  const len=Number(req.headers.get('Content-Length'));
  if(!num(len,1,4096)||req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return json({error:'Body'},400);
  const data=await req.json().catch(()=>null);
  if(!valid(data))return json({error:'Invalid export'},400);
  const {id,output,loggers,readings,elapsed,status,demo}=data;
  await env.DB.prepare('INSERT INTO public_exports(event_id,started,output,loggers,readings,elapsed,status,demo) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(event_id) DO NOTHING')
    .bind(id,Date.now()-elapsed,output,loggers,readings,elapsed,status,Number(demo)).run();
  return json({ok:true});
}
export default {async fetch(req,env){
  try{return await route(req,env)}catch{return json({error:'Service unavailable'},503)}
}};
