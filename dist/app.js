'use strict';
const $=id=>document.getElementById(id);
const icon=id=>'<svg aria-hidden="true"><use href="icons.svg#'+id+'"/></svg>';
let worker,seq=0,rows=[],directory=null,busy=false,sampleMode=false,exportName='',samplePending=false;
const supported=file=>/\.(csv|xls|xlsx)$/i.test(file.name)&&!file.name.startsWith('~$');
const normalize=name=>name.normalize('NFC').toLowerCase().replace(/\.[^.]+$/,'');
const fmt=n=>n.toLocaleString('vi-VN');
const canPick='showDirectoryPicker' in window && window.top===window.self;
const textName=()=> $('filename').value.trim().replace(/\.xlsx$/i,'').trim();
function notify(message='',error=false){
  $('notice').textContent=message;
  $('notice').hidden=!message;
  $('notice').classList.toggle('error',error);
}
function refresh(){
  const locked=busy||samplePending;
  for(const key of ['pickFolder','choose','filename','resetPlace','sample'])$(key).disabled=locked;
  $('place').disabled=!canPick||locked;
  $('switch').hidden=!canPick;
  $('dest').textContent=directory?directory.name:'Thư mục tải xuống';
  $('resetPlace').hidden=!directory;
  $('clear').disabled=locked||!rows.length;
  $('count').textContent=rows.length;
  $('empty').hidden=!!rows.length;
  $('total').textContent=rows.length?fmt(rows.reduce((n,r)=>n+(r.count||0),0))+' bản ghi':'';
  const loading=rows.some(r=>r.pending);
  const failed=rows.some(r=>r.error);
  $('export').disabled=locked||!rows.length||loading||failed;
  $('export').querySelector('span').textContent=busy?'Đang tạo Excel…':loading?'Đang đọc dữ liệu…':directory?'Tổng hợp & lưu Excel':'Tổng hợp & tải Excel';
  $('sample').hidden=!!rows.length;
  $('items').querySelectorAll('button').forEach(b=>b.disabled=locked);
}
function showRow(r){
  const el=r.el;
  const isCsv=/\.csv$/i.test(r.file.name);
  el.innerHTML='<div class="fileTitle">'+icon(isCsv?'file-text':'file-spreadsheet')+'<div><span></span><small></small><small class="warn"></small></div></div><div class="status"></div><button class="plain">'+icon('x')+'</button>';
  if(isCsv)el.querySelector('svg').classList.add('csv');
  el.querySelector('.fileTitle span').textContent=r.file.name;
  el.querySelector('small').textContent=(sampleMode?'Mẫu · ':'')+(isCsv?'LogTag':'Testo')+' · '+(r.file.size/1024).toLocaleString('vi-VN',{maximumFractionDigits:1})+' KB'+(r.count?' · '+fmt(r.count)+' bản ghi · '+(r.rh?'Temp, Humid':'Temp'):'');
  const warn=[];
  if(r.repeat)warn.push(fmt(r.repeat)+' bản ghi trùng phút, giữ giá trị cuối');
  if(r.skipped)warn.push('Bỏ qua '+fmt(r.skipped)+' dòng thiếu nhiệt độ hợp lệ');
  if(r.missingRH)warn.push(fmt(r.missingRH)+' giá trị độ ẩm không hợp lệ');
  el.querySelector('.warn').textContent=warn.join(' · ');
  const status=el.querySelector('.status');
  status.className='status'+(r.error?' error':r.pending?' reading':'');
  status.innerHTML=icon(r.error?'circle-alert':r.pending?'loader-circle':'circle-check');
  status.append(r.error||(r.pending?'Đang đọc…':'Sẵn sàng'));
  const b=el.querySelector('button');
  b.setAttribute('aria-label','Bỏ '+r.file.name);
  b.onclick=()=>{
    if(busy)return;
    worker.postMessage({action:'remove',id:r.id});
    rows=rows.filter(x=>x!==r);el.remove();notify();
    if(!rows.length)clearAll();else refresh();
  };
}
function startWorker(){
  worker=new Worker('worker.js?v=2');
  worker.onerror=e=>{
    e.preventDefault();if(busy)Audit.finish('failed');busy=samplePending=false;
    rows.forEach(r=>{r.pending=false;r.error='Cần đọc lại file.';showRow(r)});
    notify('Trình xử lý bị gián đoạn. Hãy xóa danh sách và thử lại với ít file hơn.',true);refresh();
  };
  worker.onmessage=({data})=>{
    if(data.action==='sample'){
      samplePending=false;
      if(data.error){notify(data.error,true);refresh();return}
      addFiles(data.files,'Du_lieu_mau',true);return;
    }
    if(data.action==='export'){
      if(data.error){Audit.finish("failed");busy=false;notify(data.error,true);refresh();return}
      save(data.bytes);return;
    }
    const r=rows.find(x=>x.id===data.id);if(!r)return;
    Object.assign(r,data,{pending:false});showRow(r);refresh();
    if(rows.some(x=>x.error))notify('Có file lỗi. Hãy kiểm tra hoặc bỏ các file được đánh dấu trước khi xuất.',true);
  };
}
function clearAll(){
  worker.terminate();startWorker();
  rows=[];sampleMode=false;$('items').replaceChildren();
  $('filename').value='Logger_Summary';notify();refresh();
}
function addFiles(files,folderName='',demo=false){
  if(busy||samplePending)return;
  const usable=files.filter(supported);
  if(!usable.length){notify('Không tìm thấy file .csv, .xls hoặc .xlsx để đọc.',true);return}
  if(sampleMode||folderName)clearAll();
  sampleMode=demo;
  if(folderName)$('filename').value=folderName;
  notify();
  let ignored=files.length-usable.length;
  const names=new Set(rows.map(r=>normalize(r.file.name)));
  for(const file of usable){
    const id=++seq;
    const r={id,file,pending:true,el:document.createElement('div')};
    r.el.className='file';
    rows.push(r);$('items').append(r.el);
    if(names.has(normalize(file.name))){
      r.pending=false;r.error='Trùng tên logger. Bỏ file trùng hoặc đổi tên trước khi thêm.';
    }else{
      names.add(normalize(file.name));
      worker.postMessage({action:'parse',file,id});
    }
    showRow(r);
  }
  if(ignored)notify('Đã bỏ qua '+ignored+' file tạm hoặc không đúng định dạng.',true);
  if(rows.some(r=>r.error))notify('Có tên logger bị trùng. Vui lòng kiểm tra danh sách trước khi xuất.',true);
  refresh();
}
function handleError(e){
  if(e.name!=='AbortError')notify(e.name==='NotAllowedError'||e.name==='SecurityError'?'Trình duyệt chưa cấp quyền truy cập thư mục. Bạn có thể dùng chế độ tải xuống mặc định.':e.message,true);
}
$('choose').onclick=()=>$('files').click();
$('files').onchange=e=>{addFiles([...e.target.files]);e.target.value=''};
$('folder').onchange=e=>{
  const files=[...e.target.files];
  if(files.length)addFiles(files.filter(f=>f.webkitRelativePath.split('/').length===2),files[0].webkitRelativePath.split('/')[0]);
  e.target.value='';
};
$('pickFolder').onclick=async()=>{
  if(!canPick){$('folder').click();return}
  try{
    const dir=await window.showDirectoryPicker({id:'logger-source',mode:'read'});
    const files=[];
    for await (const entry of dir.values())if(entry.kind==='file' && supported(entry))files.push(await entry.getFile());
    addFiles(files,dir.name);
  }catch(e){
    if(e.name==='SecurityError'||e.name==='NotAllowedError')$('folder').click();
    else handleError(e);
  }
};
$('place').onclick=async()=>{
  try{
    directory=await window.showDirectoryPicker({id:'logger-out',mode:'readwrite'});
    notify();refresh();
  }catch(e){handleError(e)}
};
$('resetPlace').onclick=()=>{directory=null;notify();refresh()};
$('clear').onclick=clearAll;
$('sample').onclick=()=>{samplePending=true;refresh();worker.postMessage({action:'sample'})};
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('guide').onclick=e=>{if(e.target===$('guide')&&e.clientX<$('guide').getBoundingClientRect().left)$('guide').close()};
$('filename').oninput=()=>notify();
const drop=$('drop');
document.addEventListener('dragover',e=>{e.preventDefault();if(!busy)drop.classList.add('over')});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)drop.classList.remove('over')});
document.addEventListener('drop',async e=>{
  e.preventDefault();drop.classList.remove('over');
  if(busy||samplePending||$('guide').open||$('audit').open)return;
  const entries=[...e.dataTransfer.items].map(item=>item.webkitGetAsEntry?.()).filter(Boolean);
  const dirs=entries.filter(entry=>entry.isDirectory);
  if(!dirs.length){addFiles([...e.dataTransfer.files]);return}
  if(entries.length!==1){notify('Chỉ kéo một thư mục mỗi lần để xác định tên file đầu ra.',true);return}
  try{
    const reader=dirs[0].createReader(),files=[];
    while(true){
      const batch=await new Promise((ok,no)=>reader.readEntries(ok,no));
      if(!batch.length)break;
      for(const entry of batch)if(entry.isFile && supported(entry))files.push(await new Promise((ok,no)=>entry.file(ok,no)));
    }
    addFiles(files,dirs[0].name);
  }catch(e){handleError(e)}
});
$('export').onclick=async()=>{
  const base=textName();
  if(!base||/[\\/:*?"<>|\x00-\x1f]/.test(base)||/\.$/.test(base)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(base)){
    notify('Nhập tên file hợp lệ, không kèm đường dẫn.',true);$('filename').focus();return;
  }
  if(busy||!rows.length||rows.some(r=>r.pending||r.error))return;
  exportName=base+'.xlsx';
  Audit.start({output:exportName,loggers:rows.length,readings:rows.reduce((n,r)=>n+r.count,0),demo:sampleMode});
  if(rows.some(r=>r.file.name.toLowerCase()===exportName.toLowerCase())&&directory){
    if(!confirm('Tên file kết quả trùng tên một file đầu vào. Chỉ tiếp tục nếu thư mục lưu khác thư mục nguồn.')){Audit.finish('cancelled');return;}
  }
  busy=true;notify();refresh();
  try{
    if(directory && await directory.requestPermission({mode:'readwrite'})!=='granted')throw Error('Chưa có quyền lưu. Chọn lại nơi lưu hoặc dùng thư mục tải xuống.');
    worker.postMessage({action:'export',ids:rows.map(r=>r.id)});
  }catch(e){Audit.finish(e.name==='AbortError'?'cancelled':'failed');busy=false;handleError(e);refresh()}
};
async function save(bytes){
  let result='failed';
  const blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  try{
    if(directory){
      let existing;
      try{existing=await directory.getFileHandle(exportName)}
      catch(e){if(e.name!=='NotFoundError')throw e}
      if(existing){
        if(rows.some(r=>r.file.name.toLowerCase()===exportName.toLowerCase())){
          notify('Để bảo vệ file gốc, hãy chọn một tên khác hoặc thư mục khác.',true);return;
        }
        if(!confirm('Ghi đè file '+directory.name+'/'+exportName+' đã có?')){result='cancelled';return;}
      }
      const handle=existing||await directory.getFileHandle(exportName,{create:true});
      const stream=await handle.createWritable();
      try{await stream.write(blob);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
      result='saved';
      notify('Đã lưu '+directory.name+'/'+exportName+' · '+rows.length+' logger.');
    }else{
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=exportName;
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      result='generated';
      notify('Đã tạo '+exportName+' · '+rows.length+' logger. Kiểm tra mục tải xuống của trình duyệt.');
    }
  }catch(e){notify('Không thể lưu file. Kiểm tra quyền ghi, đóng file Excel đang mở hoặc chọn nơi lưu mặc định.',true)}
  finally{Audit.finish(result);busy=false;refresh()}
}
startWorker();refresh();
