const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({TextDecoder,TextEncoder,Uint8Array,ArrayBuffer,File,console});
ctx.self=ctx;ctx.importScripts=(...files)=>files.forEach(f=>vm.runInContext(fs.readFileSync('dist/'+f.split('?')[0],'utf8'),ctx));
ctx.importScripts('worker.js');
(async()=>{
const {XLSX,parseFile,workbook}=ctx;
const sample=await Promise.all(ctx.samples().map(async file=>parseFile(file.name,new Uint8Array(await file.arrayBuffer()))));
assert.equal(sample[0].temp.size,289);assert.equal(sample[1].temp.size,289);
const bytes=workbook(sample);
fs.writeFileSync('/tmp/shun-test.xlsx',bytes);
const book=XLSX.read(bytes,{type:'array',cellNF:true});
assert.deepEqual([...book.SheetNames],['Temp','Humid']);
assert.equal(book.Sheets.Temp['!ref'],'A1:D290');
assert.equal(book.Sheets.Temp.C2.v,5.7);
assert.equal(book.Sheets.Temp.D2.v,4.8);
assert.equal(book.Sheets.Humid.C2.v,54);
assert.equal(book.Sheets.Temp.B2.w,'15/09/2026 12:00 AM');
function xls(rows,ext='xlsx'){
 const bk=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(bk,XLSX.utils.aoa_to_sheet(rows),'Logger');
 return parseFile('Testo.'+ext,new Uint8Array(XLSX.write(bk,{type:'array',bookType:ext})));
}
// Synthetic Testo export with the metadata that used to mask the real header.
const preamble=[['Instrument name:'],['Start time: 8/21/2026 11:00 AM','','Minimum','Maximum'],
  ['End time: 8/21/2026 11:05 AM','temp [°C]','-3.2','5.1'],['Measurement channels: 1'],
  ['Measured values: 2'],['demo'],[],[],[],[],[]];
for(const format of ['xls','xlsx']){
  const test= xls([...preamble,['id','Date/time','temp[°C]'],[1,'8/21/2026 11:00:00 AM',-3.2],[2,'8/21/2026 11:05:00 AM',5.1]],format);
  assert.equal(test.count,2);assert.equal(test.skipped,0);assert.equal(test.order,'MDY');
  assert.equal(test.humid.size,0);
  assert.deepEqual([...test.temp.values()],[-3.2,5.1]);
  const offset=xls([...preamble,['id','Date/time','temp[°C]','RH'],[1,'21/8/2026 11:00:00 AM',0,53]],format);
  assert.equal(offset.count,1);assert.equal(offset.humid.size,1);
}
assert.equal(xls([['Time','Temperature'],['20/4/2026 15:00',-2.1]]).count,1);
const head=['No.','Date & Time','Temp °C','Humidity'];
const a=xls([head,[1,'7/16/2026 1:03:25 PM',0,46],[2,'7/16/2026 1:03:55 PM',-2.3]]);
assert.equal(a.repeat,1);assert.equal(a.temp.size,1);assert.equal([...a.temp.values()][0],-2.3);assert.equal(a.humid.size,1);
assert.equal([...a.temp.keys()][0],ctx.minute('16/07/2026','13:03:00','DMY',false));
const b=xls([['Date','Time','Temperature'],[46000,0.5,3.4]]);
assert.equal([...b.temp.keys()][0],46000*1440+720);
const c=xls(Array.from({length:12},()=>['Meta']).concat([[1,'13/9/2026 11:45:53',-4,50]]),'xls');
assert.equal(c.count,1);
assert.throws(()=>xls([head,[1,'7/16/2026 1:03:25 PM',0],[2,'16/7/2026 1:04:55 PM',1]]),/Lẫn/);
assert.throws(()=>parseFile('A.csv',Buffer.from('1,2026-02-31,12:34:56,2.5')),/Ngày/);
const csv=parseFile('A&B.csv',Buffer.from('1;2026-12-20;12:34:56;4,3\n2;2026-12-20;12:35:55;0'));
assert.equal([...csv.temp.values()][0],4.3);
const only=XLSX.read(workbook([csv,b]),{type:'array'});
assert.equal(only.SheetNames.length,1);assert.equal(only.Sheets.Temp.C1.v,'A&B');assert.equal(only.Sheets.Temp.C2,undefined);assert.equal(only.Sheets.Temp.C4.v,0);
console.log('PASS: CSV, BIFF8 XLS, XLSX, Excel serials, DMY/MDY conflicts, no header Testo, humidity, sparse data, duplicate minutes, 289 timestamps.');
})().catch(err=>{console.error(err);process.exitCode=1});
