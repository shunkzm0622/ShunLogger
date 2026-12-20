'use strict';
// Calendar arithmetic uses UTC throughout so a browser's time zone cannot shift logger times.
const epoch = Date.UTC(1899,11,30);
const txt = v => String(v ?? '').trim();
const number = v => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s=txt(v).replace(',','.');
  return /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s) && Number.isFinite(+s) ? +s : null;
};
function csvRows(bytes){
  let s;
  try { s = new TextDecoder(bytes[0]===255 && bytes[1]===254?'utf-16le':'utf-8',{fatal:true}).decode(bytes); }
  catch { s=new TextDecoder('windows-1252').decode(bytes); }
  const lines=s.split(/\r\n?|\n/);
  const delims=[',',';','\t'];
  const score=d=>lines.slice(0,80).filter(line=>line.split(d).length>=4).length;
  const sep=delims.sort((a,b)=>score(b)-score(a))[0];
  return lines.map(line=>{
    if(!line.includes('"')) return line.split(sep);
    let q=false, col='', row=[];
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if(c==='"'){
        if(q && line[i+1]==='"'){col+='"';i++}else q=!q;
      }else if(!q && c===sep){row.push(col);col=''}else col+=c;
    }
    row.push(col); return row;
  });
}
function layout(rows,csv){
  // Testo includes a summary ("End time: ...", "temp [°C]") above the table.
  // Prefer a genuine date header. A standalone Time header is a last resort.
  let fallback;
  for(let i=0;i<Math.min(60,rows.length);i++){
    const headers=(rows[i]||[]).slice(0,30).map(x=>txt(x).toLowerCase());
    const find=r=>headers.findIndex(x=>r.test(x));
    const v=find(/temp|°\s*c|nhiệt/), h=find(/humid|%\s*rh|\brh\b|độ ẩm/);
    if(v<0)continue;
    const d=headers.findIndex(x=>/date|ngày/.test(x)&&!/(?:start|end|stop)\s*date|\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/.test(x));
    const t=find(/^(?:time(?:stamp)?\b|giờ|thời gian)/);
    if(d>=0&&d!==v) return {d,t:/time|giờ|thời gian/.test(headers[d])?d:t,v,h,start:i+1};
    if(!csv&&t>=0&&t!==v&&!fallback) fallback={d:t,t,v,h,start:i+1};
  }
  if(fallback)return fallback;
  if(csv) return {d:1,t:2,v:3,h:4,start:0};
  return {d:1,t:1,v:2,h:3,start:12};
}
function dateOrder(rows,l){
  let order='';
  for(let i=l.start;i<rows.length;i++){
    const m=txt(rows[i]?.[l.d]).match(/^(\d{1,2})[./-](\d{1,2})[./-]\d{4}/);
    if(!m) continue;
    const curr=+m[1]>12?'DMY':+m[2]>12?'MDY':'';
    if(curr && order && curr!==order) throw Error('Lẫn ngày/tháng và tháng/ngày ở dòng '+(i+1)+'.');
    if(curr) order=curr;
  }
  return order||'DMY';
}
function minute(date,time,order,is1904){
  let day, clock='', second=0;
  if(typeof date==='number'){
    if(!Number.isFinite(date)||date<0||date>=2958466) return null;
    day=Math.floor(date)+(is1904?1462:0);
    second=Math.round((date-Math.floor(date))*86400);
  }else{
    const m=txt(date).match(/^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})(?:[T\s]+(.+))?$/);
    if(!m) return null;
    let [y,mo,d]=m[1].length===4?[+m[1],+m[2],+m[3]]:order==='MDY'?[+m[3],+m[1],+m[2]]:[+m[3],+m[2],+m[1]];
    const dt=new Date(Date.UTC(y,mo-1,d));
    if(y<1900||y>9999||dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d) return null;
    day=(dt.getTime()-epoch)/86400000;
    clock=m[4]||'';
  }
  if(typeof time==='number'){
    if(!Number.isFinite(time)||time<0||time>=1) return null;
    second=Math.round(time*86400);clock='';
  }else if(txt(time)) clock=txt(time);
  if(clock){
    const m=clock.trim().match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.\d+)?)?\s*(am|pm)?$/i);
    if(!m || +m[2]>59 || +m[3]>59 || +m[1]>23 || (m[4]&&(+m[1]<1||+m[1]>12)))return null;
    const hour=m[4]? +m[1]%12+(/pm/i.test(m[4])?12:0):+m[1];
    second=hour*3600+Number(m[2])*60;
  }
  return day*1440+Math.floor(second/60);
}
function parseFile(name,bytes){
  const csv=/\.csv$/i.test(name);
  let rows, is1904=false;
  if(csv) rows=csvRows(bytes);
  else{
    if(bytes[0]===80 && bytes[1]===75){
      const entries=fflate.unzipSync(bytes,{filter:entry=>entry.name==='xl/workbook.xml'});
      if(!entries['xl/workbook.xml'])throw Error('Không tìm thấy sổ Excel hợp lệ.');
    }
    let book;
    try { book=XLSX.read(bytes,{type:'array',sheets:0,dense:true,cellHTML:false,cellStyles:false,cellText:false,cellFormula:false,cellDates:false}); }
    catch { throw Error('Không mở được file Excel. Kiểm tra định dạng hoặc mật khẩu.'); }
    is1904=!!book.Workbook?.WBProps?.date1904;
    const sheet=book.Sheets[book.SheetNames[0]];
    if(!sheet || !sheet['!ref']) throw Error('Trang tính đầu tiên trống.');
    const range=XLSX.utils.decode_range(sheet['!ref']);
    range.e.c=Math.min(range.s.c+29,range.e.c);
    rows=XLSX.utils.sheet_to_json(sheet,{header:1,raw:true,blankrows:true,range});
  }
  if(rows[0]?.[0]==='STT' && rows[0]?.[1]==='Date & Time') throw Error('Đây là file tổng hợp. Hãy bỏ file này khỏi danh sách.');
  const l=layout(rows,csv), order=dateOrder(rows,l);
  const temp=new Map(), humid=new Map();
  let count=0, repeat=0, skipped=0, missingRH=0;
  for(let i=l.start;i<rows.length;i++){
    const r=rows[i]||[], dv=r[l.d], val=number(r[l.v]);
    if(!txt(dv)&&val===null) continue;
    if(val===null){if(txt(dv))skipped++;continue;}
    const k=minute(dv,l.d===l.t?undefined:r[l.t],order,is1904);
    if(k===null)throw Error('Ngày hoặc giờ không hợp lệ ở dòng '+(i+1)+'.');
    if(temp.has(k))repeat++;
    temp.set(k,val);
    const h=number(r[l.h]);
    if(h!==null) humid.set(k,h);
    else if(txt(r[l.h])) missingRH++;
    count++;
  }
  if(!count) throw Error('Không tìm thấy dữ liệu ngày giờ và nhiệt độ hợp lệ.');
  return {name:name.replace(/\.[^.]+$/,''),temp,humid,count,repeat,skipped,missingRH,order};
}
const xmlHeader='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const mainNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkgNS='http://schemas.openxmlformats.org/package/2006/relationships';
const esc=x=>String(x).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function column(n){let col='';while(n){n--;col=String.fromCharCode(65+n%26)+col;n=Math.floor(n/26)}return col}
function worksheet(all,key){
  const loggers=all.filter(a=>a[key].size);
  const keys=new Set();
  for(const a of loggers)for(const k of a[key].keys())keys.add(k);
  if(keys.size>1048575 || loggers.length>16382)throw Error('Vượt giới hạn số hàng hoặc cột của Excel.');
  const times=[...keys].sort((a,b)=>a-b);
  const labels=['STT','Date & Time',...loggers.map(a=>a.name)];
  const cols=labels.map((_,i)=>column(i+1));
  const out=['<worksheet xmlns="'+mainNS+'"><dimension ref="A1:'+cols.at(-1)+(times.length+1)+'"/><sheetViews><sheetView workbookViewId="0"><pane xSplit="2" ySplit="1" topLeftCell="C2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="8" customWidth="1"/><col min="2" max="2" width="24" customWidth="1"/><col min="3" max="'+cols.length+'" width="18" customWidth="1"/></cols><sheetData><row r="1">'];
  labels.forEach((v,i)=>out.push('<c r="'+cols[i]+'1" t="inlineStr" s="1"><is><t>'+esc(v)+'</t></is></c>'));
  out.push('</row>');
  times.forEach((time,i)=>{
    const r=i+2;
    let row='<row r="'+r+'"><c r="A'+r+'"><v>'+(i+1)+'</v></c><c r="B'+r+'" s="2"><v>'+time/1440+'</v></c>';
    for(let j=0;j<loggers.length;j++){
      const val=loggers[j][key].get(time);
      if(val!==undefined)row+='<c r="'+cols[j+2]+r+'"><v>'+val+'</v></c>';
    }
    out.push(row+'</row>');
  });
  out.push('</sheetData></worksheet>');
  return out.join('');
}
function workbook(data){
  const all=data.slice().sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'}));
  if(!all.length) throw Error('Chưa có file hợp lệ.');
  const sheets=all.some(a=>a.humid.size)?['Temp','Humid']:['Temp'];
  const parts={};
  const put=(path,s)=>parts[path]=fflate.strToU8(xmlHeader+s);
  const rel=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+relNS+'/'+type+'" Target="'+target+'"/>';
  const relations=s=>'<Relationships xmlns="'+pkgNS+'">'+s+'</Relationships>';
  const override=(name,kind)=>'<Override PartName="/xl/'+name+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+kind+'+xml"/>';
  put('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+override('workbook','sheet.main')+override('styles','styles')+sheets.map((_,i)=>override('worksheets/sheet'+(i+1),'worksheet')).join('')+'</Types>');
  put('_rels/.rels',relations(rel(1,'officeDocument','xl/workbook.xml')));
  put('xl/workbook.xml','<workbook xmlns="'+mainNS+'" xmlns:r="'+relNS+'"><sheets>'+sheets.map((name,i)=>'<sheet name="'+name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
  put('xl/_rels/workbook.xml.rels',relations(sheets.map((_,i)=>rel(i+1,'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+rel(3,'styles','styles.xml')));
  put('xl/styles.xml','<styleSheet xmlns="'+mainNS+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy h:mm AM/PM"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  sheets.forEach((s,i)=>put('xl/worksheets/sheet'+(i+1)+'.xml',worksheet(all,s.toLowerCase())));
  return fflate.zipSync(parts,{level:4});
}
