importScripts('lib/xlsx.js','lib/fflate.js','engine.js?v=2');
const cache=new Map();
function samples(){
  const rows=[['Instrument name: Demo'],['Start time: 15/09/2026 00:00:00','','Minimum','Maximum'],
    ['End time: 16/09/2026 00:00:00','temp [°C]'],['Measurement channels: 2'],
    ['Measured values: 289'],['Demo'],[],[],[],[],[],['id','Date/time','temp[°C]','Humidity %RH']];
  let csv='';
  for(let i=0;i<289;i++){
    const dt=new Date(Date.UTC(2026,8,15,0,5*i));
    const [date,time]=dt.toISOString().slice(0,19).split('T');
    csv+=[i+1,date,time,(5.2+0.45*Math.cos(i/8)).toFixed(1),Math.round(54+2*Math.sin(i/7))].join(',')+'\n';
    rows.push([i+1,date.split('-').reverse().join('/')+' '+time,+(4.8+0.52*Math.sin(i/9)).toFixed(1),Math.round(55+3*Math.cos(i/7))]);
  }
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'Data');
  return [new File([csv],'LogTag-01.csv'),new File([XLSX.write(wb,{type:'array',bookType:'xls'})],'Testo-02.xls')];
}
let queue=Promise.resolve();
self.onmessage=({data})=>{queue=queue.then(async()=>{
  const {action,id,file,ids}=data;
  try{
    if(action==='remove'){cache.delete(id);return;}
    if(action==='sample'){postMessage({action,files:samples()});return;}
    if(action==='parse'){
      const result=parseFile(file.name,new Uint8Array(await file.arrayBuffer()));
      cache.set(id,result);
      const {count,repeat,skipped,missingRH,humid}=result;
      postMessage({action,id,count,repeat,skipped,missingRH,rh:humid.size});
    }
    if(action==='export'){
      const bytes=workbook(ids.map(key=>cache.get(key)));
      postMessage({action,bytes},[bytes.buffer]);
    }
  }catch(e){postMessage({action,id,error:e.message||'Không thể đọc dữ liệu.'});}
}).catch(()=>{});};
