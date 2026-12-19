'use strict';
const $=s=>document.getElementById(s), esc=s=>String(s??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]));
const paths={
 back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',scan:'M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M2 12h20',ledger:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',info:'M12 8v.01M12 11v5M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0',download:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',add:'M5 12h14M12 5v14',minus:'M5 12h14',expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',stack:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',close:'M6 6l12 12M6 18L18 6',ok:'M7 12l3 3 7-7M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0',warn:'M12 8v5m0 3v.1M12 2L2 21h20z'
};
const icon=s=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[s]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
const local=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)&&/^https?:$/.test(location.protocol);
$('mode').innerHTML='<i class="dot '+(local?'found':'review')+'"></i>'+(local?'本机 OCR':'人工复核');
let items=[],selected=null,tab=0,scale=1,reading=false,version=0,timer,seq=0;
const tags={found:'发现标识',absent:'未见标识',review:'待复核',waiting:'等待识别',processing:'识别中'};
const status=r=>r.manual||r.state;
const category=['请选择','AI 生成','自有拍摄','原创绘制','公有领域','第三方授权','混合素材'];
const grants=['待核对','仅内部测试','允许非商用','已核对商用范围','授权受限'];
const usage=['内部测试','公开展示','商业发布'];
function issues(r){
  const d=r.source, problems=[];
  if(!r.saved)problems.push('来源未登记');
  if(!d.rights||d.rights===grants[0]||d.rights===grants[4]||d.usage!==usage[0]&&d.rights===grants[1]||d.usage===usage[2]&&d.rights!==grants[3])problems.push('核对授权');
  if(!d.checked)problems.push('复查第三方权益');
  if(!r.manual||r.manual==='review')problems.push('显式待复核');
  if((d.kind===category[1]||r.meta.hits.length||r.out)&&status(r)!=='found')problems.push('原图显式待补');
  if(d.kind===category[1]&&!r.meta.hits.length&&!r.out)problems.push('隐式待补');
  if(r.meta.hits.some(hit=>!hit.valid))problems.push('隐式字段待核对');
  if(r.meta.block&&!r.meta.hits.length)problems.push('元数据受限');
  if(d.kind===category[6]&&!d.remark.trim())problems.push('补齐混合素材凭证');
  if(d.kind!==category[1]&&d.kind!==category[6]&&d.kind!==category[0]&&(r.meta.hits.length||status(r)==='found'||r.out))problems.push('来源与标识不符');
  if(d.usage===usage[2]&&!d.scope?.trim())problems.push('补商用地区与渠道');
  if(d.usage!==usage[0]&&(d.kind===category[1]||d.aiPart||r.meta.hits.length||r.out)&&!d.declared)problems.push('核对发布声明');
  if(d.until&&d.until<todayCN())problems.push('授权已到期');
  if(d.usage!==usage[0]&&[category[5],category[6]].includes(d.kind)&&!d.until&&!d.permanent)problems.push('核对授权期限');
  if(d.until&&d.permanent)problems.push('授权期限冲突');
  if(d.aiPart&&!r.meta.hits.length&&!r.out&&!problems.includes('隐式待补'))problems.push('隐式待补');
  if(d.aiPart&&status(r)!=='found'&&!problems.includes('原图显式待补'))problems.push('原图显式待补');
  if(r.out)problems.push('另导入并复核副本');
  return problems;
}
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3800)}
function download(blob,name){
  const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(blob);
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
function changeTab(i){
  tab=+i;
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',+b.dataset.tab===tab));
  panel();$('body').scrollTop=0;
}
function showIndex(row,scroll=true){
  selected=row;scale=1;
  $('filename').textContent=row?row.file.name:'预览原图';
  $('pos').textContent=row?String(items.indexOf(row)+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0'):'—';
  $('info').textContent=row?row.meta.type+' · '+row.w+' × '+row.h+' px':'';
  $('empty').hidden=!!row;$('original').hidden=!row;
  if(row){$('original').src=row.url;size()}else $('original').removeAttribute('src');
  $('prev').disabled=$('next').disabled=items.length<2;
  rail();panel();$('body').scrollTop=0;
  if(scroll)document.querySelector('.item.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function inQueue(r,f=$('filter').value){return f==='all'||(f==='todo'?!r.saved:f==='urgent'?issues(r).length>0:f==='duplicate'?sameHash(r):f==='meta'?r.meta.hits.length>0:status(r)===f)}
function move(d){const list=items.filter(r=>inQueue(r)),i=list.indexOf(selected);if(list.length)showIndex(list[i<0?0:(i+d+list.length)%list.length])}
function rail(){
  const shot=selected?.file.shot;
  $('credit').hidden=!shot;
  $('photoType').textContent=shot?'建筑实拍 · 来源已标注':'ORIGINAL VIEW';
  if(shot)$('credit').innerHTML='<a target="_blank" rel="noreferrer" href="'+shot.url+'">'+shot.by+' · Wikimedia Commons</a>　<a target="_blank" rel="noreferrer" href="'+shot.license+'">CC BY-SA '+shot.ver+'</a> · '+shot.change;

  $('prev').disabled=$('next').disabled=items.length<2;
  const n=items.length,group=s=>items.filter(r=>status(r)===s).length,failures=items.filter(r=>r.error).length,done=items.filter(r=>!r.error&&!['waiting','processing'].includes(r.state)).length;
  $('count').textContent=n;$('total').textContent=done+' / '+n+(local?'　已处理':'　已读元数据');
  $('retryAll').hidden=!failures;$('retryAll').textContent=failures+' 张未完成 · 重新识别';
  $('line').style.width=(n?done/n*100:0)+'%';
  $('tip').textContent='支持多选、拖放或粘贴图片';
  $('stats').innerHTML=['found','absent','review'].map(s=>'<span><i class="dot '+s+'"></i>'+tags[s]+'<strong>'+group(s)+'</strong></span>').join('')+'<span>已登记 <strong>'+items.filter(r=>r.saved).length+'</strong></span>';
  const f=$('filter').value;
  $('queue').innerHTML=items.map((r,i)=>{
    if(!inQueue(r,f))return '';
    return '<button class="item '+(r===selected?'selected':'')+'" data-idx="'+i+'"><img alt="" src="'+r.url+'"><div><b>'+esc(r.file.name)+'</b><small><i class="dot '+status(r)+'"></i>'+(r.error?'识别未完成':tags[status(r)])+(r.manual?' · 人工':'')+'</small></div></button>';
  }).join('')||'<p class="hint">此处暂无作品</p>';
  $('clear').disabled=!n;$('csv').disabled=$('json').disabled=!n;
  if(selected)$('pos').textContent=String(items.indexOf(selected)+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');
  const choices=items.filter(r=>inQueue(r));
  $('prev').disabled=$('next').disabled=choices.length<1||(choices.length===1&&choices[0]===selected);
  if(f!=='all')$('pos').textContent=(choices.indexOf(selected)+1||'—')+' / '+choices.length;
  if(!$('ledger').hidden)ledger();
}
const view=$('viewport');
function size(){
  if(!selected||!view.clientHeight)return;
  const pad=parseFloat(getComputedStyle(view).paddingLeft)*2;
  const ratio=Math.min((view.clientWidth-pad)/selected.w,(view.clientHeight-pad)/selected.h)*scale;
  $('original').style.width=Math.floor(selected.w*ratio)+'px';$('original').style.height=Math.floor(selected.h*ratio)+'px';
  view.classList.toggle('large',scale>1);$('fit').textContent=scale===1?'适应':Math.round(scale*100)+'%';
  $('zoomout').disabled=scale===1;$('zoomin').disabled=scale===8;
}
function zoom(z){
  const x=(view.scrollLeft+view.clientWidth/2)/view.scrollWidth,y=(view.scrollTop+view.clientHeight/2)/view.scrollHeight;
  scale=Math.max(1,Math.min(8,z));size();view.scrollLeft=view.scrollWidth*x-view.clientWidth/2;view.scrollTop=view.scrollHeight*y-view.clientHeight/2;
}
new ResizeObserver(size).observe(view);
let drag;
view.onpointerdown=e=>{if(scale>1){drag=[e.clientX+view.scrollLeft,e.clientY+view.scrollTop];view.setPointerCapture(e.pointerId)}};
view.onpointermove=e=>{if(drag){view.scrollLeft=drag[0]-e.clientX;view.scrollTop=drag[1]-e.clientY}};
view.onlostpointercapture=view.onpointerup=view.onpointercancel=()=>drag=null;
$('zoomin').onclick=()=>zoom(scale*2);$('zoomout').onclick=()=>zoom(scale/2);$('fit').onclick=()=>zoom(1);
$('expand').onclick=()=>document.body.classList.toggle('big');
view.onclick=()=>{if(scale===1)document.body.classList.remove('big')};
view.ondblclick=()=>zoom(scale===1?2:1);
$('next').onclick=()=>move(1);$('prev').onclick=()=>move(-1);
$('queue').onclick=e=>{let b=e.target.closest('[data-idx]');if(b)showIndex(items[b.dataset.idx],false)};
$('filter').onchange=()=>{const rows=items.filter(r=>inQueue(r));showIndex(rows.includes(selected)?selected:rows[0]||null,false)};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>changeTab(b.dataset.tab));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')document.body.classList.remove('big');
  if($('guide').open||$('work').hidden||e.target.matches('input,select,textarea'))return;
  if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);
});
function reset(){
  photoEpoch++;version++;items.forEach(r=>URL.revokeObjectURL(r.url));items=[];tab=0;
  $('filter').value='all';$('search').value='';$('ledgerScope').value='all';$('restoreNote').textContent='';$('restoreNote').hidden=true;
  view.style.background='';$('backdrop').textContent='底色';showIndex(null);changeTab(0);
}
let photoEpoch=0;
async function importFiles(files,initial=false){
  if(!initial&&files.length){
    photoEpoch++;
    if(items.length&&items.every(r=>r.file.shot&&!r.dirty&&!r.saved&&!r.auth&&!r.band&&!r.uid&&!r.provider))reset();
  }
  if(!files.length)return;
  const v=version,invalid=[]; $('filter').value='all';

  for(const [idx,file] of Array.from(files).entries()){
    if(version!==v)return;
    if(items.length>=50){toast('最多 50 张，超出部分未载入');break}
    let url;
    try{
      if(file.size>24*1024*1024)throw Error('超过 24 MB');
      const meta=await Marks.inspect(file);
      url=URL.createObjectURL(file);
      const img=new Image();img.src=url;await img.decode();
      const w=img.naturalWidth,h=img.naturalHeight;if(w*h>32e6)throw Error('图片超过 3200 万像素');
      const hash=await Marks.digest(file);
      if(version!==v){URL.revokeObjectURL(url);return}
      const r={file,url,w,h,meta,hash,state:local?'waiting':'review',manual:'',saved:false,dirty:false,
        source:{kind:category[0],rights:grants[0],usage:usage[0],name:'',proof:'',checked:false,remark:'',...rightsDefaults()},
        provider:'',uid:'',auth:false,band:false};
      if(file.shot){
        const s=file.shot;
        Object.assign(r.source,{kind:category[5],name:s.by,proof:s.url,remark:'CC BY-SA '+s.ver+' '+s.license+' · '+s.change});
      }
      await recoverRegistration(r);
      if(v!==version){URL.revokeObjectURL(url);return}
      items.push(r);if(!selected)showIndex(r,false);else rail();
      processOCR();
    }catch(err){if(url)URL.revokeObjectURL(url);invalid.push(file.name+'：'+err.message)}
  }
  if(invalid.length)toast('跳过 '+invalid.length+' 项。'+invalid[0]);
}
async function ocrBlob(r){
  const img=await createImageBitmap(r.file);
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const ratio=Math.min(1,3000/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close();
  const png=await Marks.toPNG(canvas);
  if(png.size<16*1024*1024)return png;
  return await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('无法转换图像')),'image/jpeg',.96));
}
function retryOCR(rows){
  for(const r of rows)if(r.error){r.error='';r.state='waiting';r.ocr=null}
  rail();if(!tab)panel();processOCR();
}
$('retryAll').onclick=()=>retryOCR(items);
async function requestOCR(body,row){
  for(let tries=0;tries<2;tries++){
    if(!items.includes(row))throw Error('已取消');
    let reply;
    try{
      reply=await fetch('/api/ocr',{method:'POST',body,redirect:'error',signal:AbortSignal.timeout(90000)});
    }catch(e){
      if(tries)throw Error('本机服务连接中断，请确认工作台仍在运行后重试。');
    }
    if(reply&&(![429,502,503,504].includes(reply.status)||tries)){
      if(reply.status===403)throw Error('工作台会话已过期，请重新打开工作台。');
      const result=await reply.json();
      if(!result.ok||typeof result.detected!=='boolean')throw Error(result.error||'未取得识别结果');
      if(tries)result.retried=true;
      return result;
    }
    await new Promise(resolve=>setTimeout(resolve,600));
  }
}
async function processOCR(){
  if(reading||!local)return;
  reading=true;
  try{
    while(true){
      const r=items.find(q=>q.state==='waiting');if(!r)break;
      r.state='processing';rail();if(selected===r&&!tab)panel();
      try{
        const body=await ocrBlob(r);
        const result=await requestOCR(body,r);
        r.ocr=result;r.state=result.review?'review':result.detected?'found':'absent';r.error='';
      }catch(e){r.error=e.message;r.state='review'}
      rail();if(selected===r&&!tab)panel();
    }
  }finally{reading=false}
}
$('files').onchange=e=>{const files=[...e.target.files];e.target.value='';importFiles(files)};
$('upload').onclick=()=>$('files').click();
$('clear').onclick=()=>{if(confirm('清空当前队列？本机已保存的登记仍保留，未保存的编辑会丢失。'))reset()};
$('dirTop').onclick=$('folder').onclick=()=>$('directory').click();
$('directory').onchange=ev=>{
 const list=Array.from(ev.target.files).filter(f=>/\.(png|jpe?g|webp)$/i.test(f.name)).sort((a,b)=>a.webkitRelativePath.localeCompare(b.webkitRelativePath,'zh-CN',{numeric:true}));
 ev.target.value='';
 if(!list.length)return toast('所选文件夹没有可用的 PNG、JPEG 或 WebP 图片');
 const left=items.every(r=>r.file.shot&&!r.dirty&&!r.saved&&!r.auth&&!r.band&&!r.uid&&!r.provider)?50:50-items.length;
 if(!left)return toast('队列已满，请导出当前登记表后清空队列');
 if(list.length>left&&!confirm('文件夹有 '+list.length+' 张图片，本批只能载入前 '+left+' 张。继续吗？'))return;
 importFiles(list.slice(0,left));
};
document.ondragover=e=>{e.preventDefault();document.body.classList.add('drag')};
document.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drag')};
document.ondrop=e=>{e.preventDefault();document.body.classList.remove('drag');showLedger(false);importFiles([...e.dataTransfer.files])};
document.onpaste=e=>{if(e.clipboardData?.files.length&&!e.target.matches('input,textarea')){showLedger(false);importFiles([...e.clipboardData.files])}};
$('help').onclick=()=>$('guide').showModal();$('dismiss').onclick=()=>$('guide').close();

if(!location.hash.startsWith('#from=')) window.addEventListener('DOMContentLoaded',async()=>{
 const epoch=photoEpoch;
 try {
 const files=await Promise.all(['江汉关夜景','江汉路 · 石雕窗饰','江汉路 · 街角楼宇'].map(async(name,i)=>{
  const resp=await fetch('hankou'+i+'.jpg');
  if(!resp.ok)throw Error();
  const file=new File([await resp.blob()],name+'.jpg',{type:'image/jpeg'});
  const ver=i?'3.0':'2.0';
  file.shot={by:i?'Vmenkov':"The Fool's Age of Wandering",ver,
   url:'https://commons.wikimedia.org/wiki/File:'+['Wuhan_Custom_House.jpg','Hankou_Jianghan_Lu_-_P1050129.jpg','Hankou_Jianghan_Lu_-_P1050139.JPG'][i],
   license:'https://creativecommons.org/licenses/by-sa/'+ver+'/',change:['添加来源水印','缩放、加水印','旋转、缩放、加水印'][i]};
  return file;
 }));
 if(epoch===photoEpoch&&!items.length)await importFiles(files,true);
 }catch{toast('建筑照片加载失败，仍可导入自己的图片。')}
});
