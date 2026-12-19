'use strict';
const hostGuide=location.hostname==='127.0.0.1';
let syncChain=Promise.resolve();
async function historyDB(data){
 const res=await fetch('/api/archive/23',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 const body=await res.json();
 if(!body.ok)throw Error(body.error||'档案读取失败');
 return body;
}
function archiveAnswer(ans){
 if(!hostGuide)return;
 const hits=ans.items.map(f=>{const i=f.site??ans.current;return [i,f.index??sites[i].facts.indexOf(f)]}).filter(v=>v[1]>=0);
 const {current,origin,q,en,provider,manual,model,parts,partLang,years,lookup}=ans;
 syncChain=syncChain.then(()=>historyDB({action:'save',record:{current,origin,q,en,provider,manual,model,parts,partLang,years,lookup,hits}})).catch(()=>tip(T('本次提问未保存，请重新登录工作台。','Question not saved. Reopen the workstation.')));
}
async function refreshLogs(){
 if(!hostGuide)return;
 try{
  const {rows}=await historyDB();
  const stored=rows.map(({record:r})=>{
   const items=r.hits.filter(([site,index])=>!!sites[site]?.facts[index]).map(([site,index])=>({...sites[site].facts[index],site,index}));
   return {...r,items,unknown:!items.length};
  });
  if(!logs.length&&!pending){logs=stored;draw()}
 }catch{tip(T('未能读取提问记录。','Could not load question history.'))}
}
on('history',()=>{
 historySnapshot=logs.slice();
 const info=hostGuide?T('主机保留最近 25 次问答。请勿输入私人资料。','This workstation stores the last 25 questions. Avoid personal information.'):T('记录仅在本页保留。','History stays in this page.');
 const list=historySnapshot.map((r,i)=>'<button class="old" data-old="'+i+'">'+escapeText(r.q)+'<small>'+escapeText(sites[r.current].name[en])+' · '+(r.provider==='ai'?'AI':T('本地','Local'))+'</small></button>').join('');
 showPanel(T('提问记录','History'),'<p>'+info+'</p>'+(list?'<button id="clearLog">'+T('清空记录','Clear history')+'</button>'+list:'<p>'+T('尚未提问。','No questions yet.')+'</p>'));
 if(list)on('clearLog',async()=>{
  if(!confirm(T('确定清除提问记录？','Clear all history?')))return;
  try{
   if(hostGuide){await syncChain;await historyDB({action:'clear'})}
   logs=[];historySnapshot=[];by('shelf').close();pick(current);
  }catch{tip(T('清空失败，请重新登录。','Unable to clear history. Please sign in again.'))}
 });
});
refreshLogs();
