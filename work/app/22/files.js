'use strict';
async function fileDB(data){
 const response=await fetch('/api/archive/22',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 const reply=await response.json();
 if(!reply.ok)throw Error(reply.error||'请重新登录工作台');
 return reply;
}
function dataURL(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(Error('原图读取失败'));
  reader.readAsDataURL(file);
 });
}
$('#importArt').onclick=()=>$('#artFiles').click();
$('#artFiles').onchange=async e=>{
 const files=[...e.target.files];e.target.value='';
 if(files.length!==3)return notice('请选择同一主题的三张不同 AI 原图。','error');
 const t=$('#theme').value.trim(),note=$('#features').value.trim();
 if(!t)return notice('请先填写这组原画的建筑名。','error');
 if(files.some(x=>x.size>14*1024*1024))return notice('单张原图不得超过 14 MB。','error');
 const model=$('#importModel').value.trim()||'原作者未提供模型';
 lock(true);
 try{
  const group=await Promise.all(files.map(async f=>({url:await dataURL(f),origin:'imported',model,style:f.name.replace(/\.[^.]+$/,''),building:t,features:note})));
  const items=await verify(group,true);
  putBatch({items,t,note,imported:true});
  notice('已导入三幅 AI 原画，可调整规格或保存整组印稿。','done');
 }catch(ex){notice(ex.message,'error')}finally{lock(false)}
};
$('#archiveSave').onclick=async()=>{
 if(!currentJob())return;
 const {batch}=state;
 lock(true);
 try{
  const images=batch.items.map(({pixels,sha,...image})=>({...image,sha256:sha}));
  await fileDB({action:'save',record:{job:readJob(),images,note:batch.note,imported:!!batch.imported}});
  notice('原画、来源、核对记录和九款规格已保存到订单库。','done');
 }catch(ex){notice('保存失败。'+ex.message,'error')}finally{lock(false)}
};
async function browse(){
 try{
  const {rows}=await fileDB();
  dialog('订单库 · 最近 500 组',rows.map(r=>'<div class="orderLine"><div><b>'+esc(r.title)+'</b><small>'+r.updated.slice(0,19).replace('T',' ')+'</small></div><button class="outline" data-readjob="'+r.uid+'">打开</button><button data-deljob="'+r.uid+'">删除</button></div>').join('')||'<p>还没有保存的印稿。生成或导入三张原画后，点「保存整组」。</p>');
 }catch(ex){notice('读取失败。'+ex.message,'error')}
}
$('#archiveList').onclick=browse;
$('#dBody').addEventListener('click',async e=>{
 const {deljob,readjob}=e.target.dataset;
 if(!deljob&&!readjob)return;
 if(deljob&&!confirm('确定删除这组原画和订单？'))return;
 lock(true);$('#dBody').inert=true;
 try{
  if(deljob){await fileDB({action:'remove',uid:deljob});return await browse()}
  const {record}=await fileDB({action:'load',uid:readjob});
  if(!record)throw Error('该订单已删除。');
  const {job,images,note,imported}=record,err=jobError(job);
  if(err)throw Error(err);
  const items=await verify(images.map(a=>({...a,origin:a.origin||(imported?'imported':'model')})),true);
  items.forEach((a,i)=>{
   a.review=reviewState(a,job.theme,images[i].review);
   a.previous=images[i].previous||null;
   if(a.origin==='station'&&/^[0-9a-f]{64}$/.test(images[i].vectorDigest||''))a.vectorDigest=images[i].vectorDigest;
  });
  job.sizes.forEach(([w,h],i)=>Object.assign(goods[i],{w,h}));
  Object.assign(state,{b:job.bleed,target:job.target,adapt:job.adapt,v:job.layout});
  $('#bleed').value=state.b;
  putBatch({items,t:job.theme,note,imported});
  $('#popup').close();notice('已恢复三张原画及九款规格。未保存核对记录的旧稿按待核处理。','done');
 }catch(ex){$('#popup').close();notice(ex.message,'error')}
 finally{lock(false);$('#dBody').inert=false}
});
