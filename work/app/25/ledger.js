'use strict';
// No browser storage, remote requests or image bytes in the recovery format.
const rightsDefaults=()=>({scope:'',until:'',permanent:false,aiPart:false,declared:false});
const todayCN=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
function sameHash(r){return !!r.hash&&items.some(q=>q!==r&&q.hash===r.hash)}
function matchesRecord(r){
 const f=$('ledgerScope').value,term=$('search').value.trim().toLocaleLowerCase();
 if(term&&![r.file.name,r.hash,r.source.name,r.source.proof,r.source.remark,r.source.scope].some(value=>String(value??'').toLocaleLowerCase().includes(term)))return false;
 if(f==='commercial')return r.source.usage===usage[2];
 if(f==='ok')return !issues(r).length;
 return inQueue(r,f);
}
const filteredRecords=()=>items.filter(matchesRecord);
$('search').oninput=ledger;
$('ledgerScope').onchange=ledger;
$('extract').onclick=()=>exportCSV(records().filter((_,i)=>matchesRecord(items[i])),'墨鉴-筛选结果.csv');
$('restore').onclick=()=>{if(!items.length)return toast('请先导入对应原图');$('restoreFile').click()};
function parseRegistration(row){
 if(!row||typeof row!=='object'||Array.isArray(row)||typeof row['原图SHA256']!=='string'||!/^[A-Fa-f0-9]{64}$/.test(row['原图SHA256']))return null;
 const str=(k,max=180)=>{const v=row[k]??'';if(typeof v!=='string'||v.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v))throw Error('字段异常');return v};
 try{
  const kind=str('来源类别'),rights=str('权利范围'),use=str('计划用途');
  if(!category.includes(kind)||!grants.includes(rights)||!usage.includes(use))return null;
  const d={kind,rights,usage:use,name:str('作者或提供方'),proof:str('出处凭证'),remark:str('其他素材',1200),checked:row['复查第三方权益']==='已确认',scope:str('地区与渠道'),until:str('授权截止日',10),permanent:row['无期限限制']===true,aiPart:row['含AI素材']===true,declared:row['已核对发布声明']===true};
  if(d.until&&(!/^\d{4}-\d\d-\d\d$/.test(d.until)||new Date(d.until).toISOString().slice(0,10)!==d.until))return null;
  const manual=['found','absent','review'].find(k=>tags[k]===row['人工复核'])||'';
  const saved=Boolean(row['登记状态']==='已登记'&&d.kind!==category[0]&&d.name.trim()&&d.proof.trim());
  const updated=str('更新时间UTC',36);
  return {source:d,saved,manual,updated};
 }catch{return null}
}
async function restoreFile(file){
 if(!file||!items.length)return;
 if(file.size>64*1024*1024)throw Error('台账超过 64 MB，请分批处理');
 const v=version;
 let rows;
 try{rows=JSON.parse(await file.text())}catch{throw Error('JSON 文件损坏或格式不符')}
 if(v!==version)return;
 if(!Array.isArray(rows)||rows.length>100000||!rows.length)throw Error('仅支持 1–100000 行墨鉴 JSON 台账');
 const seen=new Map(),conflict=new Set(),needed=new Set(items.map(r=>r.hash));let invalid=0;
 for(const row of rows){
  if(typeof row?.['原图SHA256']==='string'&&!needed.has(row['原图SHA256'].toLowerCase()))continue;
  const data=parseRegistration(row);if(!data){invalid++;continue}
  const id=row['原图SHA256'].toLowerCase();
  if(seen.has(id)&&JSON.stringify(seen.get(id))!==JSON.stringify(data))conflict.add(id);
  seen.set(id,data)
 }
 const eligible=items.filter(r=>r.hash&&seen.has(r.hash)&&!conflict.has(r.hash)),edited=eligible.filter(r=>r.dirty||r.saved).length;
 const msg='匹配 '+eligible.length+' 件，未匹配或冲突 '+(items.length-eligible.length)+' 件。文件中有 '+invalid+' 条无效记录、'+conflict.size+' 个冲突指纹。';
 $('restoreNote').textContent=msg;$('restoreNote').hidden=false;
 if(!eligible.length)return;
 if(!confirm(msg+'\n仅恢复来源、用途和人工复核，其中 '+edited+' 件已有登记或改动将被替换。不会恢复标识、OCR、图片或写入授权。请确认台账来源可信。'))return;
 const stamp=new Date().toISOString();
 for(const r of eligible){
  const q=seen.get(r.hash);Object.assign(r,q,{source:{...q.source},restored:stamp,dirty:true,auth:false});
 }
 $('restoreNote').textContent='已恢复 '+eligible.length+' 件。'+msg+' 请重新核实权利范围与到期日。';
 rail();panel();ledger();
}
$('restoreFile').onchange=e=>{const file=e.target.files[0];e.target.value='';restoreFile(file).catch(err=>toast(err.message))};
let bgIndex=0;
$('backdrop').onclick=()=>{
 bgIndex=(bgIndex+1)%4;
 view.style.background=['','#fff','#050505','repeating-conic-gradient(#ccd4cf 0 25%, #fff 0 50%) 0 / 20px 20px'][bgIndex];
 $('backdrop').textContent=['底色','白底','黑底','棋盘'][bgIndex];
};
reset();
