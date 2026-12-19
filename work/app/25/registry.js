'use strict';
async function registryDB(data){
 const res=await fetch('/api/archive/25',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 const result=await res.json();
 if(!result.ok)throw Error(result.error||'请重新登录工作台');
 return result;
}
async function recoverRegistration(r){
 if(!r.hash)return;
 try{
  const {record}=await registryDB({action:'load',uid:r.hash});
  if(!record)return;
  const saved=parseRegistration(record);
  if(saved&&saved.saved)Object.assign(r,saved,{restored:new Date().toISOString(),dirty:false,auth:false});
 }catch{toast('无法读取历史登记，请检查工作台。')}
}
// Older snapshots could carry a pending flag computed just before the successful save.
// Only remove that exact flag for registered records. Keep all rights and review warnings.
function registeredSnapshot(record){
 if(!record||record['登记状态']!=='已登记'||typeof record['自查待办']!=='string')return record;
 return {...record,'自查待办':record['自查待办'].split(' / ').filter(item=>item!=='来源未登记').join(' / ')};
}
async function saveRegistration(r){
 const i=items.indexOf(r);
 if(i<0||!r.hash)return toast('未取得原图指纹。');
 const record=registeredSnapshot({...records()[i],'登记状态':'已登记','更新时间UTC':new Date().toISOString()});
 delete record['原图隐式字段'];delete record['副本隐式字段'];
 $('form').inert=true;
 r.saving=true;
 try{
  await registryDB({action:'save',record});
  Object.assign(r,{saved:true,dirty:false,updated:record['更新时间UTC']});
  toast('已保存到本机，重新导入相同原图可自动恢复。');
 }catch(ex){toast('登记未保存。'+ex.message)}
 finally{r.saving=false;panel();rail()}
}
async function loadRegistry(){
 const out=$('historyRows');
 try{
  const {rows}=await registryDB();
  out.innerHTML=rows.map(({record:r,uid,updated})=>'<tr><td>'+esc(r['作品'])+'<br><small>'+uid.slice(0,16)+'</small></td><td>'+esc(r['作者或提供方'])+'</td><td>'+esc(r['出处凭证'])+'</td><td>'+esc(r['权利范围'])+'</td><td>'+updated.slice(0,16).replace('T',' ')+'</td><td><button data-erase="'+uid+'">删除</button></td></tr>').join('')||'<tr><td colspan="6">保存来源登记后，可在此查阅记录。</td></tr>';
 }catch{out.innerHTML='<tr><td colspan="6">读取失败，请重新打开工作台。</td></tr>'}
}
async function exportRegistry(format){
 const csv=$('archiveCSV'),json=$('archiveJSON'),status=$('archiveStatus');
 if(csv.disabled||json.disabled)return;
 csv.disabled=json.disabled=true;
 status.textContent='正在读取全部已登记作品…';
 try{
   const rows=[];
   let after='',snapshot='',total=0;
   do{
      const data=await registryDB({action:'export',after,snapshot});
      if(!Array.isArray(data.records)||!Number.isInteger(data.total)||data.total<0||
         (snapshot&&data.snapshot!==snapshot)||(data.after&&data.after<=after))throw Error('登记库发生变化，请重新导出。');
      rows.push(...data.records.map(registeredSnapshot));
      total=data.total;snapshot=data.snapshot;after=data.after;
      status.textContent='已读取 '+rows.length+' / '+total+' 条登记';
   }while(after);
   if(rows.length!==total)throw Error('登记数量不一致，请重新导出。');
   if(!total){status.textContent='登记库为空。保存来源登记后即可整库导出。';return}
   const base='墨鉴-本机登记库-'+todayCN();
   if(format==='csv')exportCSV(rows,base+'.csv');
   else download(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}),base+'.json');
   status.textContent='整库 '+format.toUpperCase()+' 已生成，共 '+total+' 条。页面仅列出最近 500 条。';
 }catch(e){status.textContent='整库导出失败，请重试。'+e.message}
 finally{csv.disabled=json.disabled=false}
}
$('archiveCSV').onclick=()=>exportRegistry('csv');
$('archiveJSON').onclick=()=>exportRegistry('json');
$('historyRows').onclick=async ev=>{
 const uid=ev.target.dataset.erase;
 if(!uid||!confirm('删除该原图的来源登记？磁盘中的原始图片不受影响。'))return;
 try{
  await registryDB({action:'remove',uid});
  for(const r of items)if(r.hash===uid){r.saved=false;r.dirty=true}
  rail();panel();await loadRegistry();
 }catch(ex){toast(ex.message)}
};
