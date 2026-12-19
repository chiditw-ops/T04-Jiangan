'use strict';
// 核验跟随原图 SHA-256 与建筑主题。模型、导入文件和本地绘图均不会自动通过。
const reviewProfiles={
 station:{
  link:'https://www.whzx.gov.cn/zxzl/wsl/whwszl/202301/P020240129741540350213.pdf#page=54',
  source:'武汉市政协《武汉文史资料》PDF 第 54 页 · 大智门车站站房',
  items:['中厅四角各一座圆润收顶的塔堡，前后可有遮挡，没有红色中塔','正面中厅有醒目的大半圆拱窗，双翼低矮、横向延伸','保留站房与街道关系，没有虚构的站前水池或街角转楼']
 },
 bagong:{
  link:'https://www.wuhan.gov.cn/sy/whyw/202412/t20241206_2494358.shtml',
  source:'武汉市政府《百年巴公房子变身酒店对外开放》',
  items:['清水红砖立面，地上三层，基座与楼层比例合理','转角门窗、阳台和山花与所选视角的实物一致','两翼延伸方向与街道关系吻合，没有增建塔楼']
 },
 general:{
  link:'../23/建筑与史料索引.html',source:'',
  items:['主体轮廓、层数、材料与参照物一致','屋顶、门窗、立面比例和标志构件可核对','视角与周围环境可信，没有杜撰的附属建筑或水景']
 }
};
function profileOf(t){
 const name=window.Heritage?.detect?.(t)||t;
 return /大智门|老汉口站|旧汉口站|dazhimen/i.test(name)?'station':/巴公|巴宫|bagong/i.test(name)?'bagong':'general';
}
const originNames={model:'在线 AI 生成',imported:'导入 AI 原画',station:'本地程序绘图 · AI 辅助设计'};
const reviewNames={pending:'待核对',pass:'已人工核对',reject:'需替换'};
function originText(items){return [...new Set(items.map(a=>originNames[a.origin]))].join(' / ')}
function reviewClean(v,n){return typeof v==='string'?v.replace(/[\x00-\x1f]/g,' ').trim().slice(0,n):''}
function knownCredit(s){return !!s&&!['原作者未提供模型','未记录','未提供','未知'].includes(s)}
function reviewState(a,t,saved){
 const key=profileOf(t),profile=reviewProfiles[key];
 const fresh={version:1,profile:key,sha:a.sha,topic:t,status:'pending',source:profile.source,notes:'',when:'',checks:[false,false,false,false]};
 if(!saved||saved.version!==1||saved.sha!==a.sha||saved.topic!==t||saved.profile!==key)return fresh;
 const source=reviewClean(saved.source,300),notes=reviewClean(saved.notes,220);
 const checks=fresh.checks.map((_,i)=>saved.checks?.[i]===true);
 const when=reviewClean(saved.when,32);
 if(!Number.isFinite(Date.parse(when)))return fresh;
 const status=saved.status==='reject'?'reject':
    saved.status==='pass'&&source&&knownCredit(a.model)&&checks.every(Boolean)?'pass':'pending';
 return {...fresh,source,notes,checks,when,status};
}
function reviewLabels(r){
 return [...reviewProfiles[r.profile].items,'已核对图案来源、使用范围与 AI 标识'];
}
function reviewEvidence(a){
 const r=a.review;
 return {file:a.code,sha256:a.sha,vectorSha256:a.vectorDigest||null,origin:originNames[a.origin],credit:a.model,style:a.style,source:r.source,
  status:reviewNames[r.status],checkedAt:r.when,notes:r.notes,reference:reviewProfiles[r.profile].link,
  checks:reviewLabels(r).map((label,i)=>({label,confirmed:r.checks[i]})),previous:a.previous||null};
}
function reviewLine(a,i){
 return '<div class="checkLine" data-state="'+a.review.status+'"><strong>'+reviewNames[a.review.status]+'</strong><button data-review="'+i+'" aria-label="核对原貌 '+esc(a.style)+'">核对原貌 ↗</button><button data-change="'+i+'" aria-label="替换 '+esc(a.style)+'">替换</button></div>';
}
function reviewSummary(){
 const r=state.batch.items.map(a=>a.review.status),fails=r.filter(v=>v==='reject').length;
 $('#reviewTotal').textContent='原貌核对　'+r.filter(v=>v==='pass').length+' / 3'+(fails?'　'+fails+' 幅需替换，已暂停整组出稿':r.includes('pending')?'　请根据实景或史料逐幅核对':'　请保存整组，留存核对记录');
 $('#reviewTotal').classList.toggle('error',!!fails);
 $('#reviewTotal').hidden=false;
}
function reviewDialog(i){
 const a=state.batch.items[i],r=a.review,p=reviewProfiles[r.profile],labels=reviewLabels(r);
 const idx='ABC'[i];
 dialog('原貌核对 · '+idx+'　'+a.style,
  '<div class="revGrid"><div class="revFig"><img alt="待核原画" src="'+a.url+'"><small>'+esc(originNames[a.origin])+'　·　'+a.code+'</small>'+
  '<div class="revTabs">'+state.batch.items.map((item,k)=>'<button class="'+(i===k?'primary':'outline')+'" data-review="'+k+'">'+'ABC'[k]+' · '+reviewNames[item.review.status]+'</button>').join('')+'</div></div>'+
  '<div class="revForm"><p><b>'+esc(state.t)+'</b>　<a href="'+p.link+'" target="_blank" rel="noopener noreferrer">'+(p.source?'打开参考史料':'查看史料索引')+' ↗</a>'+(r.profile==='station'?'　<a target="_blank" rel="noopener noreferrer" href="https://www.wuhan.gov.cn/sy/whyw/202508/t20250801_2628418.shtml">查看政府实拍 ↗</a>':'')+'</p>'+
  '<small>请对照资料和现场照片。看不清的部位保留待核，构图建议不能代替史实。</small>'+
  labels.map((s,k)=>'<label class="revCheck"><input type="checkbox" data-hist="'+k+'" '+(r.checks[k]?'checked':'')+'><span>'+esc(s)+'</span></label>').join('')+
  '<label class="revField">图案模型或来源<input id="creditField" maxlength="90" placeholder="例如 OpenAI Image" value="'+esc(knownCredit(a.model)?a.model:'')+'" '+(a.origin!=='imported'?'readonly':'')+'></label>'+
  '<label class="revField">建筑核对依据<input id="sourceField" maxlength="300" value="'+esc(r.source)+'" placeholder="输入实景照片编号、资料名称或原文网址"></label>'+
  '<label class="revField">核对说明<textarea rows="2" maxlength="220" id="histNotes" placeholder="如中塔多出一层，需替换">'+esc(r.notes)+'</textarea></label>'+
  (r.when?'<small>上次记录　'+esc(new Date(r.when).toLocaleString('zh-CN'))+'　'+reviewNames[r.status]+'</small>':'')+
  '<p id="revError" class="error" role="alert"></p>'+
  '<div class="buttons revActions"><button id="flagImage" class="outline">标记需替换</button><button id="holdImage">暂存待核</button><button id="approveImage" class="primary">确认核对</button></div>'+
  '<small>点「保存整组」将本次记录存入订单库。切换图案前，请先确认或暂存。</small></div></div>');
 function update(status){
  const checks=labels.map((_,k)=>$('[data-hist="'+k+'"]').checked),source=reviewClean($('#sourceField').value,300);
  const credit=a.origin==='imported'?reviewClean($('#creditField').value,90):a.model;
  if(status==='pass'&&(!checks.every(Boolean)||!source||!knownCredit(credit))){
   $('#revError').textContent='请逐项核对，并补全图案来源与建筑核对依据。';return;
  }
  if(a.origin==='imported')a.model=credit||'未记录';
  a.review={...r,status,when:new Date().toISOString(),source,checks,notes:reviewClean($('#histNotes').value,220)};
  render();
  const next=state.batch.items.findIndex((it,k)=>k!==i&&it.review.status==='pending');
  if(status==='pass'&&next!==-1){reviewDialog(next);return}
  $('#popup').close();
  notice(idx+' · '+reviewNames[status]+'。'+(status==='reject'?'请用该图下方的「替换」重新选图。':'')+'点「保存整组」存入订单库。',status==='reject'?'error':'done');
 }
 $('#flagImage').onclick=()=>update('reject');
 $('#holdImage').onclick=()=>update('pending');
 $('#approveImage').onclick=()=>update('pass');
}
function replaceDialog(i){
 const batch=state.batch,old=batch.items[i];
 dialog('替换 '+('ABC'[i])+' · '+old.style,'<p>仅替换这一幅及对应三款印稿。其余两幅的核对与印厂规格保留。新图须重新核对。</p>'+
 '<div class="revForm"><label class="revField">同一建筑的 AI 原画，限 14 MB<input id="newArt" type="file" accept="image/png,image/jpeg,image/webp"></label>'+
 '<label class="revField">新图模型或来源<input id="newCredit" maxlength="90" placeholder="请填写新图的真实来源"></label></div>'+
 '<p id="newErr" role="alert" class="error"></p><div class="buttons"><button class="outline" id="cancelNew">取消</button><button id="swapOne" class="primary">替换并核对</button></div>');
 $('#cancelNew').onclick=()=>$('#popup').close();
 $('#swapOne').onclick=async()=>{
  const f=$('#newArt').files[0],model=reviewClean($('#newCredit').value,90),msg=$('#newErr');
  if(!f||!knownCredit(model)){msg.textContent='请选择一张原画并填写新图来源。';return}
  if(f.size>14*1024*1024){msg.textContent='新图超过 14 MB。';return}

  lock(true);$('#dBody').inert=true;
  try{
   const group=batch.items.map(a=>({...a,sha256:a.sha}));
   group[i]={url:await dataURL(f),style:f.name.replace(/\.[^.]+$/,''),model,building:batch.t,origin:'imported'};
   const a=(await verify(group,true))[i];
   if(a.sha===old.sha||sameArt(a.pixels,old.pixels))throw Error('新图与原图相同或过于相似，请重新选择。');
   if(!$('#popup').open||state.batch!==batch)return;
   a.review=reviewState(a,batch.t);a.previous={sha:old.sha,style:old.style,source:old.model,status:reviewNames[old.review.status],reason:old.review.notes};
   const items=batch.items.map((v,k)=>k===i?a:{...v});
   putBatch({...batch,items});
   reviewDialog(i);
  }catch(e){msg.textContent=e.message||'无法读取图片，原图已保留。'}
  finally{$('#dBody').inert=false;lock(false)}
 };
}
function canPrint(items){
 const bad=items.find(a=>a.review.status==='reject');
 if(bad){
  reviewDialog(state.batch.items.indexOf(bad));
  $('#revError').textContent='这幅画已标记需替换，暂停导出。请关闭此窗口，在图案下方点「替换」。';
  return false;
 }
 const pending=items.filter(a=>a.review.status==='pending');
 if(!pending.length)return true;
 return confirm(pending.map(a=>a.style).join('、')+' 尚未完成原貌和来源核对。只能作为待核校样，请勿用于生产。继续下载待核校样吗？');
}
async function vectorFingerprint(svg){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(svg))),b=>b.toString(16).padStart(2,'0')).join('');
}
async function includeStationSources(entries,items){
 for(let i=0;i<items.length;i++){
  const a=items[i];
  if(a.origin!=='station'||!a.vectorDigest||a.id!=='DZM-V1-0'+(i+1)||!window.StationArt?.svg)continue;
  const svg=window.StationArt.svg(i);
  // 避免把新版本的原稿误附在旧版本的历史订单中。
  if(await vectorFingerprint(svg)!==a.vectorDigest)continue;
  entries.push(['矢量原稿/'+('ABC'[i])+'_'+safeName(a.style)+'_'+reviewNames[a.review.status]+'.svg',svg]);
 }
}
async function stationDraft(){
 if(state.busy)return;
 const t='大智门火车站';
 const typed=$('#theme').value.trim();
 if(typed&&profileOf(typed)!=='station'&&!confirm('切换到大智门火车站建筑制图？当前图组可通过「上一组」查看。'))return;
 lock(true);notice('正在根据站房轮廓绘制三款图案…','working');
 try{
  const items=await verify((await window.StationArt.create()).map(a=>({...a,origin:'station'})),true);
  for(let i=0;i<items.length;i++)items[i].vectorDigest=await vectorFingerprint(window.StationArt.svg(i));
  putBatch({items,t,note:'',imported:false});
  notice('已用本地程序绘制三幅大智门站房示意图。AI 辅助设计，未调用图像模型。请逐幅核对建筑原貌。','done');
 }catch(e){notice('本地制图未完成。'+e.message,'error')}
 finally{lock(false)}
}

