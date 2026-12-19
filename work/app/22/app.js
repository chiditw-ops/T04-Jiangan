"use strict";
const $=s=>document.querySelector(s);
const icons={download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',cut:'M3 6h15v15M6 3v15h15M9 3v2M21 9h-2',p0:'M2 5h20v14H2ZM12 8v8M5 10h4m6-2h4v3h-4z',p1:'M4 8h16l1 13H3ZM8 10V6a4 4 0 0 1 8 0v4',p2:'M3 3h16v16H3ZM7 22h15V7M8 14l4-5 3 3M8 8h.1',expand:'M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6'};
const icon=(i,s=18)=>'<svg aria-hidden="true" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>';
document.querySelectorAll('[data-ico]').forEach(b=>b.innerHTML=icon(b.dataset.ico));
let timer=0;
function toast(s){clearTimeout(timer);$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').textContent='',3000)}
function switchOn(q,fn){document.querySelectorAll(q).forEach((el,i)=>{el.classList.toggle('active',fn(i));el.setAttribute('aria-pressed',fn(i))})}
$('#themes').innerHTML=themes.map((t,i)=>'<button data-theme="'+i+'">'+t+'</button>').join('');
$('#products').innerHTML=goods.map((g,j)=>'<button data-j="'+j+'">'+icon('p'+j)+' '+g.name+'</button>').join('');
function dialog(title,content){
$('#dTitle').textContent=title;$('#dBody').innerHTML=content;
if(!$('#popup').open)$('#popup').showModal();$('#popup').scrollTop=0
}
$('#close').onclick=()=>$('#popup').close();
$('#popup').onclick=e=>{if(e.target===$('#popup')){let r=$('#popup').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#popup').close()}};

const state={t:'',j:2,v:1,b:3,target:300,adapt:true,i:0,batch:null,prev:null,failed:false,busy:false};
const seen=new Set();
const thumbnails=new Map();
function thumb(im){
 const c=document.createElement('canvas');c.width=c.height=24;
 const ctx=c.getContext('2d');ctx.drawImage(im,0,0,24,24);
 return ctx.getImageData(0,0,24,24).data;
}
function sameArt(a,b){
 let sum=0;
 for(let i=0;i<a.length;i+=4){
  for(let k=0;k<3;k++)sum+=Math.abs(a[i+k]-b[i+k]);
  if(sum>2550)return false;
 }
 return true;
}
const actionTargets='#form input,#form button,#details textarea,#themes button,#config,#qualityOpen,#factory,#source,#info,#back,#archiveList,#importArt,#importModel,#products button,[data-c],#bleed,#undo,#stationArt';
function notice(s='',key=''){
 const box=$('#notice');box.hidden=!s;box.className=key;box.textContent=s;
}
function guard(){
 const name=$('#theme').value.trim(),ref=window.Heritage?.detect?.(name);
 $('#refHint').textContent=ref?'已匹配 '+ref:name?'建议注明城市和外观':'选填';
 const dirty=draftDiff()||state.failed;
 $('#pending').hidden=!dirty||state.busy||!state.batch;
 document.querySelectorAll('#gallery button,#archiveSave,#all,#proof,#source,#info,#factory,#qualityOpen').forEach(el=>el.disabled=dirty||state.busy);
 $('#gallery').inert=dirty||state.busy;
 $('#gallery').classList.toggle('stale',dirty);
 $('#create').innerHTML=!dirty&&state.batch?'再生成三幅 <span>↗</span>':'AI 生成三幅 <span>↗</span>';
}
function lock(busy){
 state.busy=busy;
 document.querySelectorAll(actionTargets).forEach(el=>el.disabled=busy);
 $('#gallery').setAttribute('aria-busy',busy);
 guard();
}
function render(){
 if(!state.batch){guard();return}
 let {t,j,v,b,batch}=state,g=goods[j];
 $('#chosen').textContent=t;
 $('#origin').textContent=originText(batch.items)+' · '+batch.items[0].code;
 $('#back').hidden=!state.prev;$('#emptyStudio').hidden=true;
 document.documentElement.style.setProperty('--toteWidth',goods[1].w/360*100+'%');
 document.documentElement.style.setProperty('--cardWidth',Math.min(86,59*g.w/g.h)+'%');
 switchOn('[data-theme]',i=>themes[i]===$('#theme').value.trim());switchOn('[data-j]',i=>i===j);switchOn('[data-c]',i=>i===v);
 $('#gallery').innerHTML=batch.items.map((a,i)=>{
  const m=metrics(i,j);
  return '<article class="card"><button class="scene" data-open="'+i+'" aria-label="放大查看'+esc(a.style)+'"><div class="paper '+['','tote','magnet'][j]+'">'+plate(t,i,j,v,b,false,true)+'</div><span class="enlarge">'+icon('expand',16)+'</span></button><div class="cardInfo"><div><b><span class="micro">0'+(i+1)+'</span>'+esc(a.style)+'</b><small>'+a.width+' × '+a.height+' px　·　有效 '+m.ppi+' PPI</small></div><button class="outline" data-open="'+i+'">查看印稿 ↗</button></div>'+reviewLine(a,i)+'</article>'
 }).join('');
 $('#specName').textContent=g.name+(j===1?' · 印花区':' · 正面成品');$('#size').textContent=g.w+' × '+g.h+' mm';$('#dim').textContent=dimensions(j,b).join(' × ')+' mm';$('#method').textContent=g.desc;
 $('#status').textContent=v?'全图留边，原画完整保留。':'满版模式居中裁切，请检查建筑边缘。';
 reviewSummary();renderQuality();
 guard();
}
async function verify(group,reload=false){
 if(!Array.isArray(group)||group.length!==3)throw Error('需要三幅原画才能更新本组，请检查生图服务。');
 const items=[];
 for(let item of group){
  const url=item?.url;
  if(typeof url!=='string'||url.length>35e6||!/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/i.test(url))throw Error('返回的图片无法直接嵌入印稿，请核对图片格式。');
  const im=new Image();im.src=url;await im.decode();
  const width=im.naturalWidth,height=im.naturalHeight;
  if(Math.min(width,height)<128||width*height>48000000)throw Error('原画尺寸异常，请核对图像规格。');
  let sha=String(item.sha256||'').trim().toLowerCase();
  if(window.crypto?.subtle){
   const d=atob(url.slice(url.indexOf(',')+1)),buf=new Uint8Array(d.length);
   for(let i=0;i<d.length;i++)buf[i]=d.charCodeAt(i);
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),n=>n.toString(16).padStart(2,'0')).join('');
   if(sha&&sha!==actual)throw Error('原画数据与来源指纹不一致，请检查图像服务。');
   sha=actual
  }
  if(!/^[0-9a-f]{64}$/.test(sha))throw Error('缺少可核对的原画指纹，请检查图像来源或改用本机浏览器。');
  const code=crc(bytes(url)).toString(16).toUpperCase().padStart(8,'0');
  const pixels=thumb(im);
  if((!reload&&seen.has(code))||items.some(a=>a.code===code||sameArt(a.pixels,pixels))||(!reload&&Array.from(thumbnails.values()).some(prev=>sameArt(prev,pixels))))throw Error('返回了重复图案，本次没有替换原稿。请检查模型是否支持随机出图。');
  const clean=s=>String(s??'').replace(/[\x00-\x1F]/g,' ').trim();
  items.push({url,code,origin:['model','station','imported'].includes(item.origin)?item.origin:'model',width,height,pixels,art:clean(item.art),sha,building:clean(item.building),features:clean(item.features),style:clean(item.style)||('原画 '+'ABC'[items.length]),id:clean(item.id)||code,seed:clean(item.seed),model:clean(item.model)||'未记录'});
 }
 return items;
}
function putBatch(b){
 if(!b)return;
 if(state.batch&&state.batch!==b)state.prev=state.batch;
 state.batch=b;state.failed=false;state.t=b.t;
 b.items.forEach(a=>{a.review=reviewState(a,b.t,a.review);seen.add(a.code);thumbnails.set(a.code,a.pixels)});
 $('#theme').value=b.t;$('#features').value=b.note;
 notice();render();
}
async function init(){
 prepareJob();lock(true);
 $('#stationArt').onclick=stationDraft;
 const site=new URLSearchParams(location.search).get('site');
 if(!state.batch&&site&&window.Heritage?.catalog?.includes(site)&&!$('#theme').value.trim()){
  $('#theme').value=site;
  switchOn('[data-theme]',i=>themes[i]===site);
  notice('已从讲解页带入「'+site+'」。请确认主题后再选择制图方式。');
 }
 $('#buildingList').innerHTML=(window.Heritage?.catalog||[]).map(t=>'<option value="'+esc(t)+'"></option>').join('');
 lock(false);
}
$('#config').onclick=()=>Heritage.configure();
$('#undo').onclick=()=>putBatch(state.batch);

$('#back').onclick=()=>putBatch(state.prev);
for(const el of [$('#theme'),$('#features')])el.oninput=()=>{
 switchOn('[data-theme]',i=>themes[i]===$('#theme').value.trim());
 guard();
};
$('#form').onsubmit=async e=>{
 e.preventDefault();if(state.busy)return;
 const t=$('#theme').value.trim(),note=$('#features').value.trim();
 if(!t||t.length>60||/[\x00-\x1F]/.test(t)){notice('请填写具体的历史建筑名，最多 60 个字符。','error');return}
 lock(true);let pending=true;
 const onProgress=s=>{if(pending)notice('「'+t+'」 '+String(s),'working')};
 onProgress('正在创作三幅新图。完成前保留上一组供比对。');
 try{
  const items=await verify(await Heritage.create({topic:t,features:note,count:3,kind:'print',onProgress}));
  putBatch({items,t,note,imported:false});
  notice('已为「'+t+'」生成三幅新图。请核对建筑特征，切换产品查看印稿。','done');
 }catch(err){
  state.failed=true;
  notice('未生成新稿。'+(err?.message||'请检查生图设置后重试。')+(state.batch?' 下方保留上一组。':''),'error');
 }finally{pending=false;lock(false)}
};
$('#bleed').onchange=e=>{state.b=+e.target.value;render()};
function proof(i=state.i){
 state.i=i;let {t,j,v,b,batch}=state,g=goods[j],a=batch.items[i],m=metrics(i,j);
 dialog('印刷校样 · '+esc(t),'<div class="proofStage"><div><div class="canvas"><div class="sheet" style="--ratio:'+((g.w+2*b)/(g.h+2*b))+'">'+plate(t,i,j,v,b,true)+'</div></div><div class="guide"><em>粉色实线</em> 为成品裁切边　<i>蓝色虚线</i> 为 4 mm 安全区<br>导出不带辅助线，右下角的“AI生成”会保留。</div></div><div><div class="zoomTags">'+batch.items.map((it,k)=>'<button data-open="'+k+'" class="'+(k===i?'active':'')+'">'+esc(it.style)+'</button>').join('')+'</div><h3>'+esc(a.style)+' / '+g.name+'</h3><div class="brief">'+g.desc+'<br>成品'+(j===1?'印花':'')+'　'+g.w+' × '+g.h+' mm　·　出血 '+b+' mm<br>画布　'+dimensions(j,b).join(' × ')+' mm<br>原画　'+a.width+' × '+a.height+' px　·　<b class="'+(m.ppi<state.target?'error':'')+'">'+m.ppi+' PPI</b><br>'+(v?'全图留边 · '+mmPair(m):'满版裁后约减去原画面积 '+m.trim+'%')+'<br>印厂目标　'+state.target+' PPI'+(m.limited?' · 已按原画像素缩小图案':'')+(m.small?' · 图案偏小，请复核':'')+'<br>打样 PDF　'+pixels(j,b).join(' × ')+' px</div><div class="zoomTags">'+goods.map((g,k)=>'<button data-proof="'+k+'" class="'+(k===j?'active':'')+'">'+g.name+'</button>').join('')+'</div><div class="buttons"><button data-png class="outline">净图 PNG</button><button data-svg class="outline">SVG</button><button data-pdf class="primary">打样 PDF</button><button class="outline" data-review="'+i+'">'+reviewNames[a.review.status]+' · 原貌</button><button class="outline" data-transfer>送到标识自查 ↗</button></div><p id="pdfStatus"><small>SVG 内嵌位图。PDF 输出为 300 dpi，实际细节以原画 PPI 为准。净图不含出血。</small></p></div></div>')
}
$('#proof').onclick=()=>{if(currentJob())proof()};
$('#source').onclick=()=>{
 if(!currentJob())return;
 let {t,batch}=state;
 dialog('素材来源 · '+esc(t),'<p>'+esc(originText(batch.items))+'。'+'每幅原画分别用于三款产品，右下角标识由路径字形生成。请在授权范围内使用。</p><table><tr><th>建筑与图案</th><th>来源与编号</th><th>画面线索</th></tr>'+batch.items.map((a,i)=>'<tr><td>'+esc(a.building||t)+'<br>'+esc(a.style)+'</td><td>'+esc(originNames[a.origin])+'<br>'+esc(a.model)+'<br>'+a.code+'</td><td>'+esc(a.features||batch.note||'以建筑名为主题')+(a.art?'<br><small>'+esc(a.art)+'</small>':'')+'<br><b>'+reviewNames[a.review.status]+'</b>　'+esc(a.review.source||'尚未填写依据')+'</td></tr>').join('')+'</table><p>图像为艺术创作，建筑细节请比照现场。印刷前请检查生成模型条款、商标及图案权利。</p><div class="buttons"><button class="primary" data-csv>'+icon('download')+' 导出 9 项来源表 CSV</button></div>');
};
$('#info').onclick=()=>currentJob()&&dialog('打样指南','<div class="checktext">'+esc(manual(state.t,state.v,state.b))+'</div><div class="buttons"><button class="outline" data-guide>下载指南</button></div>');
$('#all').onclick=async()=>{
 let {t,v,b}=state,out=$('#all'),old=out.innerHTML;
 if(!checkJob()||!canPrint(state.batch.items))return;
 lock(true);
 try{
  let entries=[];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   out.textContent='正在打包 '+(3*i+j+1)+' / 9';
   const svg=plate(t,i,j,v,b),stem=fileName(t,i,j,v,b);
   entries.push(['SVG/'+stem+'.svg',svg]);
   const pdf=await outputPDF(svg,j,b);entries.push(['PDF/'+stem+'.pdf',new Uint8Array(await pdf.arrayBuffer())]);
  }
  await includeStationSources(entries,state.batch.items);
  entries.push(['原貌核对记录.json',JSON.stringify(state.batch.items.map(reviewEvidence),null,2)]);
  entries.push(['素材来源表.csv',csv(t,v,b)],['打样指南.txt','\uFEFF'+manual(t,v,b)],['订单参数.json',jsonJob()],['制版预检.txt','\uFEFF'+report()]);
  save('巷印_'+safeName(t)+'_'+state.batch.items[0].code+(state.batch.items.every(a=>a.review.status==='pass')?'_九款印刷稿.zip':'_九款待核校样.zip'),zip(entries),'application/zip');toast('已打包 9 款 SVG、PDF 和素材来源表');
 }catch(e){toast('批量生成失败，可在印刷校样中逐件下载')}
 finally{out.innerHTML=old;lock(false)}
};
document.addEventListener('click',async e=>{
 let el=e.target.closest('button');if(!el||state.busy||!el.closest('main,#popup'))return;
 let d=el.dataset,{t,i,j,v,b}=state;
 if('theme' in d&&el.closest('#themes')){
  $('#theme').value=themes[+d.theme];if(themes[+d.theme]!==state.t)$('#features').value='';notice();$('#theme').oninput();
 }
 if('j' in d){state.j=+d.j;render()}
 if('c' in d){state.v=+d.c;render()}
 if('review' in d&&currentJob())return reviewDialog(+d.review);
 if('change' in d&&currentJob())return replaceDialog(+d.change);
 if('transfer' in d&&currentJob())return sendPrint(i,j);
 if('open' in d&&currentJob())proof(+d.open);
 if('proof' in d){state.j=+d.proof;render();proof()}
 if('guide' in d)save('巷印_'+safeName(t)+'_打样指南.txt','\uFEFF'+manual(t,v,b),'text/plain');
 if('csv' in d)save('巷印_'+safeName(t)+'_素材来源表.csv',csv(t,v,b),'text/csv');
 if(('svg' in d||'pdf' in d||'png' in d)&&(!currentJob()||!canPrint([state.batch.items[i]])||!confirmRisk([metrics(i,j)])))return;
 if('svg' in d)save(fileName(t,i,j,v,b)+'.svg',plate(t,i,j,v,b),'image/svg+xml');
 if('pdf' in d||'png' in d){
  let msg=$('#pdfStatus');msg.textContent='正在生成…';
  lock(true);$('#dBody').inert=true;
  try{
   if('png' in d)await imagePNG(i,j);
   else save(fileName(t,i,j,v,b)+'.pdf',await outputPDF(plate(t,i,j,v,b),j,b),'application/pdf');
   msg.textContent='已生成，请检查下载目录。'
  }catch{msg.textContent='生成失败，请下载 SVG 或使用桌面版 Edge 重试。'}
  finally{$('#dBody').inert=false;lock(false)}
 }
});
async function sendPrint(i,j){
 const a=state.batch.items[i],{t,v,b}=state;
 if(a.review.status!=='pass'){
  reviewDialog(i);
  $('#revError').textContent='原貌与来源核对通过后，才可以送到标识自查。';
  return;
 }
 if(!confirmRisk([metrics(i,j)]))return;
 const msg=$('#pdfStatus');
 lock(true);$('#dBody').inert=true;
 try{
  if(typeof window.JAReview?.send!=='function')throw Error('尚未连接标识自查，请重新启动工作台，或下载净图后手动导入。');
  msg.textContent='正在准备含 AI 标识的净图…';
  const blob=await imagePNG(i,j,true);
  await window.JAReview.send(blob,fileName(t,i,j,v,b)+'_净图.png',t);
  msg.textContent='已送到标识自查。';
 }catch(err){msg.textContent=err.message||'无法传送，请先下载净图。'}
 finally{$('#dBody').inert=false;lock(false)}
}
init();

