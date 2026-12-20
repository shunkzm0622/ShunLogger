import fs from 'node:fs';
import path from 'node:path';
const assets={};
const types={'.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
for(const part of ['','fonts/','lib/']){
  for(const name of fs.readdirSync('dist/'+part)){
    const rel=part+name;
    const type=types[path.extname(name)];
    if(!type||!fs.statSync('dist/'+rel).isFile())continue;
    assets['/'+rel]=[type,fs.readFileSync('dist/'+rel).toString('base64')];
  }
}
fs.mkdirSync('dist/server',{recursive:true});
fs.mkdirSync('dist/.openai',{recursive:true});
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
fs.writeFileSync('dist/server/index.js',fs.readFileSync('server.mjs','utf8')+'\nconst assets='+JSON.stringify(assets)+';\nexport default {fetch(request,env){return serve(request,env,assets)}};\n');
console.log('Worker built with',Object.keys(assets).length,'assets');
