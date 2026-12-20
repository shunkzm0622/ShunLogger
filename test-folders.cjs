const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const elements=new Map();
class FakeElement {
 constructor(){this.value='';this.classList={toggle(){},add(){},remove(){}}}
 querySelector(){return new FakeElement()}
 querySelectorAll(){return []}
 append(){}
 replaceChildren(){}
 addEventListener(){}
}
class FakeWorker{
 terminate(){}
 postMessage(data){if(data.action==='parse')this.onmessage({data:{...data,count:8,rh:0}});if(data.action==='export')this.onmessage({data:{...data,bytes:new Uint8Array([0,1])}})}
}
let output,finished=false,source='A';
const inputFolder={get name(){return source},async *values(){yield {kind:'file',name:'X.xls',getFile:async()=>new File(['test'],'X.xls')}}};
const saveFolder={name:'B',requestPermission:async()=>'granted',getFileHandle:async(name,options)=>{
 if(!options) throw new DOMException('missing','NotFoundError');
 output=name;
 return {createWritable:async()=>({write:async blob=>assert.equal(blob.size,2),close:async()=>{finished=true}})};
}};
const window={showDirectoryPicker:async opts=>opts.mode==='read'?inputFolder:saveFolder};
const events=[];const Audit={start:data=>events.push(data),finish:status=>events.push(status)};
const context=vm.createContext({Audit,window,Blob,Worker:FakeWorker,document:{getElementById(id){if(!elements.has(id))elements.set(id,new FakeElement());return elements.get(id)},createElement(){return new FakeElement()},addEventListener(){}}});
vm.runInContext(fs.readFileSync('dist/app.js','utf8'),context);
(async()=>{
 await elements.get('pickFolder').onclick();
 assert.equal(elements.get('filename').value,'A');
 await elements.get('place').onclick();
 for(const folder of ['A','FZ-S29','Kho lạnh C2.1']){
   source=folder;await elements.get('pickFolder').onclick();
   assert.equal(elements.get('filename').value,folder);
   assert.equal(elements.get('dest').textContent,'B');
   finished=false;
   await elements.get('export').onclick();
   await new Promise(resolve=>setImmediate(resolve));
   assert.equal(output,folder+'.xlsx');assert.ok(finished);assert.equal(events.at(-1),'saved');assert.equal(events.at(-2).output,output);assert.equal(events.at(-2).loggers,1);assert.equal(events.at(-2).readings,8);
   console.log('Simulated directory picker PASS: B/'+output);
 }
})().catch(err=>{console.error(err);process.exitCode=1});
