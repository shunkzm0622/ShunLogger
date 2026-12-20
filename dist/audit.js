'use strict';
const Audit=(()=>{
  const el=id=>document.getElementById(id);
  const modal=el('audit'), state=el('historyState'), list=el('history');
  const labels={saved:'Đã lưu',generated:'Đã tạo file',failed:'Lỗi',cancelled:'Đã hủy'};
  const dateOptions={timeZone:'Asia/Ho_Chi_Minh'};
  const day=new Intl.DateTimeFormat('en-GB',{...dateOptions,day:'2-digit',month:'2-digit',year:'numeric'});
  const time=new Intl.DateTimeFormat('en-GB',{...dateOptions,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  let active=null,cursor=null,token=0;
  const pending=new Map();
  async function request(path,payload){
    const options={cache:'no-store',credentials:'same-origin',redirect:'error',headers:{'X-Shun-Audit':'1'},signal:AbortSignal.timeout(15000)};
    if(payload)Object.assign(options,{keepalive:true,method:'POST',body:JSON.stringify(payload),headers:{...options.headers,'Content-Type':'application/json'}});
    const r=await fetch('/api/audit'+path,options);
    if(!r.ok)throw Error(String(r.status));
    return r.json();
  }
  function warn(){
    const count=[...pending.values()].filter(r=>r.failed).length;
    el('auditAlert').hidden=!count;
    el('auditWarning').textContent='Chưa đồng bộ nhật ký cho '+count+' lần tổng hợp. Hãy thử lại trước khi đóng trang.';
  }
  async function sync(run){
    if(run.sending)return;
    run.sending=true;
    try{
      if(!run.started){
        await request('',run.start);
        run.started=true;
      }
      if(run.finish){
        await request('',run.finish);
        pending.delete(run.start.id);
      }
      run.failed=false;
      if(modal.open)load();
    }catch{run.failed=true}
    finally{run.sending=false;warn()}
  }
  function start(meta){
    const id=crypto.randomUUID();
    active={start:{...meta,id,action:'start'},time:performance.now()};
    pending.set(id,active);
    sync(active);
  }
  function finish(status){
    const run=active;active=null;
    if(!run)return;
    run.finish={action:'finish',id:run.start.id,status,elapsed:Math.round(performance.now()-run.time)};
    sync(run);
  }
  function cell(parent,tag,text,label){
    const child=document.createElement(tag);
    child.textContent=text;
    if(label)child.dataset.label=label;
    parent.append(child);return child;
  }
  function render(row){
    const item=document.createElement('div');item.className='auditGrid';
    const stamp=cell(item,'time',day.format(row.started));
    cell(stamp,'small',time.format(row.started));
    const file=cell(item,'strong',row.output);
    if(row.demo)cell(file,'small','Dữ liệu mẫu');
    cell(item,'span',row.loggers.toLocaleString('vi-VN'),'Logger');
    cell(item,'span',row.readings.toLocaleString('vi-VN'),'Bản ghi');
    const seconds=row.elapsed===null?'—':row.elapsed<1000?row.elapsed+' ms':(row.elapsed/1000).toLocaleString('vi-VN',{maximumFractionDigits:2})+' s';
    cell(item,'span',seconds,'Thời lượng');
    const tag=cell(item,'em',labels[row.status]||'Chưa có kết quả');
    if(row.status)tag.className=row.status;
    list.append(item);
  }
  async function load(append=false){
    const version=++token;
    if(!append){cursor=null;list.replaceChildren();el('auditLabels').hidden=true}
    el('moreHistory').hidden=true;
    state.hidden=false;state.textContent='Đang tải lịch sử…';
    try{
      const result=await request(cursor?'?before='+cursor:'');
      if(version!==token||!modal.open)return;
      result.rows.forEach(render);
      cursor=result.next;
      el('moreHistory').hidden=!cursor;
      state.hidden=!!list.childElementCount;
      el('auditLabels').hidden=!state.hidden;
      state.textContent='Chưa có lần tổng hợp nào. Lịch sử sẽ xuất hiện khi bạn xuất Excel.';
    }catch(err){
      if(version!==token)return;
      state.textContent=['401','403'].includes(err.message)?'Chỉ chủ sở hữu Shun Logger có quyền xem lịch sử.':'Chưa tải được lịch sử. Vui lòng làm mới hoặc đăng nhập lại.';
      el('moreHistory').hidden=!cursor;
    }
  }
  el('auditRetry').onclick=async()=>{
    el('auditRetry').disabled=true;
    await Promise.all([...pending.values()].map(sync));
    el('auditRetry').disabled=false;
  };
  el('openAudit').onclick=()=>{modal.showModal();load()};
  el('moreHistory').onclick=()=>load(true);
  el('reloadAudit').onclick=()=>load();
  el('closeAudit').onclick=()=>modal.close();
  function clearView(){token++;cursor=null;list.replaceChildren();state.textContent='';el('auditLabels').hidden=true}
  modal.addEventListener('close',clearView);
  window.addEventListener('pagehide',()=>{modal.close();clearView()});
  return {start,finish};
})();
