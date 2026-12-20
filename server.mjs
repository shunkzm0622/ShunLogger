const apiHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
function json(value,status=200){return Response.json(value,{status,headers:apiHeaders})}
function deny(status){return json({error:status===403?'Forbidden':status===401?'Unauthenticated':'Request failed'},status)}
const statuses=['saved','generated','cancelled','failed'];
const validCount=(n,low,max)=>Number.isSafeInteger(n)&&n>=low&&n<=max;

async function audit(request,env,url){
  // Identity is injected by the Sites gateway, never read from client parameters.
  const h=request.headers, owner=h.get('oai-authenticated-user-id')?.trim();
  const email=h.get('oai-authenticated-user-email')?.trim().toLowerCase();
  if(!owner||!email)return deny(401);
  if(!env.AUDIT_OWNER_EMAIL||email!==env.AUDIT_OWNER_EMAIL.trim().toLowerCase())return deny(403);
  if(h.get('X-Shun-Audit')!=='1'||(h.has('sec-fetch-site')&&h.get('sec-fetch-site')!=='same-origin'))return deny(403);
  if(!env.DB)return deny(503);
  const db=env.DB;
  if(request.method==='GET'){
    const before=Number(url.searchParams.get('before')??Number.MAX_SAFE_INTEGER);
    if(!validCount(before,1,Number.MAX_SAFE_INTEGER))return deny(400);
    const {results}=await db.prepare(
      'SELECT a.seq,a.started,a.output,a.logger_count AS loggers,a.readings,a.demo,b.finished,b.status,b.elapsed '+
      'FROM logger_runs a LEFT JOIN logger_results b ON b.owner=a.owner AND b.run_id=a.run_id '+
      'WHERE a.owner=? AND a.seq<? ORDER BY a.seq DESC LIMIT 26'
    ).bind(owner,before).all();
    return json({rows:results.slice(0,25),next:results.length>25?results[24].seq:null});
  }
  if(request.method!=='POST')return deny(405);
  if(h.get('origin')!==url.origin)return deny(403);
  if(h.get('content-type')?.split(';')[0]!=='application/json'||Number(h.get('content-length'))>4096)return deny(400);
  const body=await request.text();if(body.length>4096)return deny(400);
  let data;try{data=JSON.parse(body)}catch{return deny(400)}
  if(!data||typeof data.id!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(data.id))return deny(400);
  const {action,id,output,loggers,readings,demo,status,elapsed}=data;
  if(action==='start'){
    if(typeof output!=='string'||!output.endsWith('.xlsx')||output.length>300||/[\\/\x00-\x1f]/.test(output)
       ||!validCount(loggers,1,100000)||!validCount(readings,loggers,Number.MAX_SAFE_INTEGER)||typeof demo!=='boolean')return deny(400);
    await db.prepare('INSERT INTO logger_runs(owner,run_id,started,output,logger_count,readings,demo) VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner,run_id) DO NOTHING')
      .bind(owner,id,Date.now(),output,loggers,readings,Number(demo)).run();
    return json({ok:true});
  }
  if(action==='finish'){
    if(!statuses.includes(status)||!validCount(elapsed,0,Number.MAX_SAFE_INTEGER))return deny(400);
    const run=await db.prepare('SELECT seq FROM logger_runs WHERE owner=? AND run_id=?').bind(owner,id).first();
    if(!run)return deny(404);
    await db.prepare('INSERT INTO logger_results(owner,run_id,finished,status,elapsed) VALUES(?,?,?,?,?) ON CONFLICT(owner,run_id) DO NOTHING')
      .bind(owner,id,Date.now(),status,elapsed).run();
    return json({ok:true});
  }
  return deny(400);
}
export async function serve(request,env,assets){
  const url=new URL(request.url);
  if(url.pathname==='/api/audit'){
    try{return await audit(request,env,url)}catch{return deny(503)}
  }
  if(!['GET','HEAD'].includes(request.method))return deny(405);
  const path=url.pathname==='/'?'/index.html':url.pathname;
  if(!Object.hasOwn(assets,path))return deny(404);
  const [type,data]=assets[path];
  const contents=request.method==='HEAD'?null:Uint8Array.from(atob(data),char=>char.charCodeAt(0));
  return new Response(contents,{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':path==='/index.html'?'private, no-store':'private, no-cache','Referrer-Policy':'no-referrer'}});
}
