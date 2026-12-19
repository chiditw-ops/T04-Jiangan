'use strict';
const factoryDefaults=goods.map(g=>[g.w,g.h]),rangeHints=['宽 120–210，高 85–150，宽高比 1.25–1.56','印花宽 180–300，高 200–340，高宽比 1.00–1.35','直切正方形，边长 55–110'];

function draftDiff(){return !state.batch||state.t!==$('#theme').value.trim()||state.batch.note!==$('#features').value.trim()}
function currentJob(){
 if(state.busy||!state.batch)return false;
 if(!draftDiff()&&!state.failed)return true;
 $('#theme').focus();toast('请先完成新图生成，或恢复正在展示的稿件');return false;
}
function readJob(){return {version:'LP-3',theme:state.t,layout:state.v,bleed:state.b,target:state.target,adapt:state.adapt,sizes:goods.map(g=>[g.w,g.h]),artIds:state.batch.items.map(a=>a.code),reviews:state.batch.items.map(a=>({sha256:a.sha,status:a.review.status,when:a.review.when,source:a.review.source,origin:originNames[a.origin]}))}}
function jsonJob(){return JSON.stringify(readJob(),null,2)}
function jobError(a){
 if(!a||!['LP-2','LP-3'].includes(a.version)||typeof a.theme!=='string'||!a.theme.trim()||a.theme.length>60||a.theme.trim()!==a.theme||/[\x00-\x1f]/.test(a.theme)||![2,3,5].includes(a.bleed))return '订单参数不符合当前版本，请使用巷印导出的 JSON。';
 if(('target' in a&&(!Number.isInteger(a.target)||a.target<100||a.target>300))||('adapt' in a&&typeof a.adapt!=='boolean'))return '印厂目标需为 100 到 300 的整数，适配选项需为布尔值。';
 if(a.version==='LP-3'&&![0,1].includes(a.layout)||a.version==='LP-2'&&(![0,1].includes(a.color)||!['auto','tea','lane','boat'].includes(a.mode)||'layout' in a))return '订单构图格式异常。';
 if(!Array.isArray(a.sizes)||a.sizes.length!==3||a.sizes.some(pair=>!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isInteger)))return '请填入整数毫米尺寸。';
 let [[w,h],[u,v],[s,t]]=a.sizes;
 if(w<120||w>210||h<85||h>150||w/h<1.25||w/h>1.56)return '明信片尺寸超出适配范围。'+rangeHints[0];
 if(u<180||u>300||v<200||v>340||v/u<1||v/u>1.35)return '帆布袋印花尺寸超出适配范围。'+rangeHints[1];
 if(s!==t||s<55||s>110)return '冰箱贴需为 55–110 mm 直切正方形。';
 return '';
}
function preflight(){
 const a=readJob(),err=jobError(a);
 if(err)return err;
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  const m=metrics(i,j),lb=labelBox(m.w,m.h);
  if(a.layout&&(m.x<4||m.y<4||m.y+m.ih>m.h-4||(m.x<lb.offset+lb.bw+.999&&m.y+m.ih>m.h-lb.offset-lb.bh-.999)))return '排版越过安全区或覆盖标识，请调整订单。';
  if(a.layout&&a.adapt&&m.ppi<a.target)return '原画像素不足，请调整印厂目标。';
  const doc=new DOMParser().parseFromString(plate(a.theme,i,j,a.layout,a.bleed),'image/svg+xml');
  const node=doc.documentElement,image=node.querySelector('image');
  if(node.tagName!=='svg'||doc.querySelector('parsererror,script,foreignObject,style,iframe,[href],[stroke-dasharray],text')||node.querySelectorAll('image').length!==1||image?.getAttributeNS('http://www.w3.org/1999/xlink','href')!==state.batch.items[i].url||!node.querySelector('[aria-label="AI生成"] path'))return '稿件校验异常，已停止打包。';
  if(!['width','height'].every((k,n)=>node.getAttribute(k)===dimensions(j,a.bleed)[n]+'mm'))return '画布尺寸异常，请重新应用规格。';
 }
 return '';
}
function report(){return ['巷印  /  制版预检','主题　'+state.t+'　·　'+(state.v?'全图留边':'满版'),'本次输出　9 款内嵌原画 SVG 与 9 款打样 PDF','校验项目　订单范围、SVG 解析、毫米画布、内嵌图片、辅助线、路径标识。','印厂目标 '+state.target+' PPI　'+(state.v&&state.adapt?'已按像素适配画面，保留订单净尺寸。':'原比例铺放，请人工确认清晰度和裁切。')+'PDF 为 300 dpi 输出画布。下列 PPI 按原画像素和实际放置宽度计算，画布像素不代表原画细节。','',...goods.flatMap((g,j)=>[g.name+'　净尺寸 '+g.w+' × '+g.h+' mm　画布 '+dimensions(j,state.b).join(' × ')+' mm　输出 '+pixels(j,state.b).join(' × ')+' px',...state.batch.items.map((a,i)=>{const m=metrics(i,j);return 'ABC'[i]+(j+1)+'　'+a.style+'　'+a.width+' × '+a.height+' px　原画置入 '+mmPair(m)+'　有效 '+m.ppi+' PPI'+(m.ppi<state.target?'（低于目标，请调整）':'（达到目标）')+(m.small?'　图案短边不足 30 mm，请复核实样':'')+(m.limited?'　已按像素缩小图案':'')+(m.trim?'　净裁后约减去原画面积 '+m.trim+'%':'')}),'']),'建筑原貌与来源（人工）',...state.batch.items.map((a,i)=>'ABC'[i]+'　'+a.style+'　'+reviewNames[a.review.status]+'　'+(a.review.source||'未填依据')),'详见原貌核对记录和素材来源表，待核校样请勿投产。','','请由印厂复核 4 mm 安全区、线宽、尺寸、面料、刀模、ICC 色彩与实样。'].join('\r\n')}
function checkJob(){
 if(!currentJob())return false;
 const err=preflight();if(err){toast(err);return false}
 return confirmRisk(allMetrics());
}

function allMetrics(v=state.v,target=state.target,adapt=state.adapt){
 return goods.flatMap(({w,h})=>state.batch.items.map(a=>fitMetrics(a,w,h,v,state.b,target,adapt)))
}
function noteRisk(ms,target=state.target){
 const lo=ms.filter(m=>m.ppi<target).length,small=ms.filter(m=>m.small).length,crop=Math.max(...ms.map(m=>m.trim));
 return [lo&&lo+' 款低于 '+target+' PPI',small&&small+' 款图案短边小于 30 mm',crop&&'满版裁后最多减去原图面积 '+crop+'%'].filter(Boolean).join('，')
}
function confirmRisk(ms){
 const note=noteRisk(ms);
 return !note||confirm(note+'。建议取消并在清晰度预检中适配全图。仍要导出作为校样吗？')
}
function renderQuality(){
 const q=$('#quality'),ms=allMetrics(),note=noteRisk(ms);
 q.hidden=false;q.classList.toggle('attention',!!note);
 const j=state.j,m=ms[j*3],a=ms.slice(j*3,j*3+3),same=a.every(r=>mmPair(r)===mmPair(m));
 $('#qtext').textContent=note||(ms.length+' 款达到 '+state.target+' PPI 目标　·　'+goods[j].name+'图案 '+(same?mmPair(m):'按原图分别排版'));
}
function qualityDialog(){
 if(!currentJob())return;
 dialog('九款印稿 · 清晰度预检',
  '<div class="qa-head"><label for="target">印厂目标 <input id="target" type="number" step="1" min="100" max="300" inputmode="numeric" value="'+state.target+'"> PPI</label><span>请按印厂要求输入 100–300 的整数</span></div>'+
  '<div class="qa-modes"><label><input type="radio" name="quality" value="auto">智能留边</label><label><input type="radio" name="quality" value="fit">留边放大</label><label><input type="radio" name="quality" value="bleed">满版裁切</label></div>'+
  '<p id="fitNote"></p><div id="qualityResult" aria-live="polite"></div>'+
  '<p><small>置入尺寸为原画在印稿中的宽高。有效 PPI 按原画像素和实际宽度计算，向下取整。PDF 输出画布为 300 dpi。若图案缩得太小，请更换更高像素的原画，或先跟印厂确认可接受的精度。</small></p>'+
  '<div class="buttons"><button type="button" id="qualityCancel" class="outline">取消</button><button type="button" id="qualityApply" class="primary">应用到九款</button></div>');
 const mode=()=>$('#dBody [name=quality]:checked').value;
 $('#dBody [value="'+(!state.v?'bleed':state.adapt?'auto':'fit')+'"]').checked=true;
 const compute=()=>{
  const target=$('#target').valueAsNumber,adapt=mode()==='auto',v=mode()==='bleed'?0:1;
  const invalid=!Number.isInteger(target)||target<100||target>300;
  $('#qualityApply').disabled=invalid;
  $('#fitNote').textContent=adapt?'按像素自动限制图案宽高，保留整幅原画。订单尺寸、出血不变。':v?'尽量填满留边区，保留完整原图。像素不足时可能低于印厂目标。':'将原画铺至出血边缘，居中裁去超出净尺寸的部分。请确认屋顶和门窗。';
  if(invalid){$('#qualityResult').innerHTML='<p class="error">目标精度需为 100–300 的整数。</p>';return null}
  const ms=allMetrics(v,target,adapt),note=noteRisk(ms,target);
  $('#qualityResult').innerHTML='<p class="'+(note?'error':'qa-pass')+'">'+(note||'全部 9 款达到所选目标，原画无裁切。')+'</p><div class="qgrid">'+goods.map((g,j)=>{
   const group=ms.slice(j*3,j*3+3);
   return '<section><h3>'+g.name+' · '+g.w+' × '+g.h+' mm</h3>'+group.map((m,i)=>'<div><b>'+('ABC'[i])+(j+1)+'　'+esc(state.batch.items[i].style)+'</b><strong class="'+(m.ppi<target?'error':'')+'">'+m.ppi+' PPI</strong><small>'+mmPair(m)+(m.limited?' · 已缩放':'')+(m.trim?' · 裁去 '+m.trim+'%':'')+'</small></div>').join('')+'</section>';
  }).join('')+'</div>';
  return {target,v,adapt}
 };
 $('#dBody').querySelectorAll('input').forEach(i=>i.oninput=compute);
 $('#qualityCancel').onclick=()=>$('#popup').close();
 $('#qualityApply').onclick=()=>{const settings=compute();if(!settings)return;Object.assign(state,settings);render();$('#popup').close();toast('已更新九款排版，订单尺寸不变')};
 compute()
}

function editJob(){
 let form='<form id="jobForm" class="setup" novalidate><p>按成品净尺寸填写整数毫米，不含出血。明信片限横版，帆布袋按 360 × 400 mm 袋身正中印花，磁贴限方形直切。</p>';
 form+=goods.map((g,j)=>'<div class="jobRow"><div class="desc"><b>'+g.name+(j===1?' · 印花区':'')+'</b><small>'+rangeHints[j]+'</small></div><label>'+(j===2?'边长':'宽')+'<input aria-label="'+g.name+'宽" type="number" step="1" inputmode="numeric" id="jw'+j+'" value="'+g.w+'">mm</label>'+(j===2?'':'<label>高<input aria-label="'+g.name+'高" type="number" step="1" inputmode="numeric" id="jh'+j+'" value="'+g.h+'">mm</label>')+'</div>').join('');
 form+='<p id="jobFlags"></p><p id="jobErr" role="alert"></p><div class="jobLinks"><button type="button" id="jobDefault">恢复原尺寸</button><button type="button" id="jobImport" class="outline">读入订单</button><input type="file" id="jobFile" accept=".json,application/json"><button type="button" class="outline" id="jobSave">保存订单</button><button type="submit" class="orange">应用规格</button></div><p><small>订单记录尺寸、构图、目标 PPI、出血与原图编号，无法凭参数重现 AI 原画。若换一组原画，请手动核实是否沿用这些规格。</small></p></form>';
 dialog('印厂规格与订单',form);
 let a=readJob(),getSize=()=>goods.map((g,j)=>[$('#jw'+j).valueAsNumber,$('#j'+(j===2?'w':'h')+j).valueAsNumber]);
 function refresh(){a.sizes=getSize();const err=jobError(a);$('#jobErr').textContent=err;$('#jobFlags').textContent=a.theme+'　/　'+(a.layout?'全图留边':'满版')+'　/　单边出血 '+a.bleed+' mm'+'　·　'+a.target+' PPI'+(a.layout&&a.adapt?' 智能适配':'')+(err?'':'　·　画布 '+a.sizes.map(pair=>pair.map(v=>v+2*a.bleed).join('×')).join('、')+' mm');return !err}
 
 function fill(pairs){pairs.forEach(([w,h],j)=>{$('#jw'+j).value=w;if(j!==2)$('#jh'+j).value=h});refresh()}
 $('#jobDefault').onclick=()=>fill(factoryDefaults);
 $('#jobForm').oninput=e=>{if(e.target.type==='number')refresh()};
 $('#jobImport').onclick=()=>$('#jobFile').click();
 $('#jobFile').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;e.target.value='';try{
 if(file.size>32768)throw Error();const obj=JSON.parse(await file.text()),err=jobError(obj);if(err){$('#jobErr').textContent=err;return}
 if((obj.theme!==state.t||Array.isArray(obj.artIds)&&obj.artIds.join(',')!==state.batch.items.map(a=>a.code).join(','))&&!confirm('原单主题为“'+obj.theme+'”。图案指纹或主题不同。仅套用尺寸、出血、精度与构图，保留当前原画“'+state.t+'”吗？'))return;
 a={...readJob(),bleed:obj.bleed,layout:obj.layout??state.v,sizes:obj.sizes,target:obj.target??300,adapt:obj.adapt??true};fill(a.sizes);
 }catch{$('#jobErr').textContent='无法读取此文件，请选择巷印订单 JSON（不超过 32 KB）。'}};
 $('#jobSave').onclick=()=>{if(refresh())save('巷印_'+safeName(a.theme)+'_订单参数.json',JSON.stringify(a,null,2),'application/json')};
 $('#jobForm').onsubmit=e=>{e.preventDefault();if(!refresh())return;
 a.sizes.forEach(([w,h],j)=>{goods[j].w=w;goods[j].h=h});
 state.v=a.layout;state.b=a.bleed;state.target=a.target;state.adapt=a.adapt;
 $('#bleed').value=a.bleed;
 render();$('#popup').close();toast('已应用订单，九款画布同步更新')};
 refresh();
}

function prepareJob(){$('#qualityOpen').onclick=qualityDialog;$('#factory').onclick=()=>{if(currentJob())editJob()}}
