// Local test identity and an isolated, ephemeral SQLite database. Excluded from the deployment.
import http from 'node:http';
import app from './dist/server/index.js';
import {localDB} from './local-db.mjs';
const env={DB:localDB(),AUDIT_OWNER_EMAIL:'demo@sites.test'};
http.createServer(async(req,res)=>{
 const body=[];for await(const b of req)body.push(b);
 const headers=new Headers(req.headers);
 headers.set('oai-authenticated-user-id','preview');
 headers.set('oai-authenticated-user-email',env.AUDIT_OWNER_EMAIL);
 const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers,body:body.length?Buffer.concat(body):undefined});
 const response=await app.fetch(request,env);
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
}).listen(Number(process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port')+1] : process.env.PORT||3000),'127.0.0.1');
