import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function localDB(){
  const sqlite=new DatabaseSync(':memory:');
  for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(fs.readFileSync('drizzle/'+f,'utf8'));
  return {prepare(sql){
    const stmt=sqlite.prepare(sql);
    return {bind(...args){return {all:()=>({results:stmt.all(...args)}),first:()=>stmt.get(...args),run:()=>stmt.run(...args)}}};
  }};
}
