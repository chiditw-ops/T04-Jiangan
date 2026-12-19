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
async function saveRegistration(r){
 const i=items.indexOf(r);
 if(i<0||!r.hash)return toast('未取得原图指纹。');
 const record={...records()[i],'登记状态':'已登记','更新时间UTC':new Date().toISOString()};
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
$('historyRows').onclick=async ev=>{
 const uid=ev.target.dataset.erase;
 if(!uid||!confirm('删除该原图的来源登记？磁盘中的原始图片不受影响。'))return;
 try{
  await registryDB({action:'remove',uid});
  for(const r of items)if(r.hash===uid){r.saved=false;r.dirty=true}
  rail();panel();await loadRegistry();
 }catch(ex){toast(ex.message)}
};
