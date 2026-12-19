'use strict';
const badge=(title,desc,kind='')=>'<div class="notice '+kind+'"><b>'+icon(kind==='good'?'ok':kind==='warn'?'warn':'info')+esc(title)+'</b><p>'+esc(desc)+'</p></div>';
const hint=t=>'<p class="hint">'+esc(t)+'</p>';
const line=(k,v)=>'<div class="between"><span>'+k+'</span><b>'+esc(v)+'</b></div>';
const field=(id,label,placeholder,value)=>'<label>'+label+'<input id="'+id+'" maxlength="180" placeholder="'+placeholder+'" value="'+esc(value)+'"></label>';
const check=(id,label,b)=>'<label class="check"><input type="checkbox" id="'+id+'" '+(b?'checked':'')+'>'+esc(label)+'</label>';
const select=(id,label,arr,v)=>'<label>'+label+'<select id="'+id+'">'+arr.map(x=>'<option '+(v===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>';
const pretty=obj=>'<pre>'+esc(JSON.stringify(obj,null,2))+'</pre>';
const marker=r=>r.meta.hits.length?(r.meta.hits.every(h=>h.valid)?'已读到':'字段待核'):r.meta.block?'需复核':'未读到';
function panel(){
  const el=$('body'),r=selected;
  if(!r){el.innerHTML=hint('先选择图片，查看标识并登记来源。');return}
  if(tab===0){
    const found=r.state==='found',a=r.ocr,evidence=a?.evidence?.join('、')?.slice(0,140);
    let text,b;
    if(a){
      const corrected=a.evidence?.find(v=>/a[工《〈亅丄][生合绘创制]/i.test(v.replace(/\s+/g,'')));
      text=found?(corrected?'按字形识别为 AI 提示。原文「'+corrected+'」，请放大核对。':'命中提示文字'+(evidence?'「'+evidence+'」':'')+'，请核对位置、字高和语义。'):'OCR 未匹配到提示文字。请放大核对四角、水印和低对比区域。';
      b=a.review?badge('识别有歧义，待人工复核','存在否定词、模糊文字或不完整提示。请对照原图与识别原文，人工确认。','warn'):badge(found?'发现显式标识线索':'未发现显式标识',text,found?'good':'warn');
    }else if(!local)b=badge('当前为离线复核','双击桌面图标重新启动工作台，以启用自动文字识别。');
    else if(r.error)b=badge('自动识别未完成',r.error,'warn')+'<button id="retry" class="link">重试识别</button>';
    else b=badge('正在排队识别','本机按顺序处理图片，可先放大原图并登记来源。');
    el.innerHTML=b+
      (a?'<details><summary>查看 OCR 原文</summary><pre>'+esc(a.text?.slice(0,5000)||'未提取到文字')+'</pre>'+hint((a.engine||'本机 OCR')+(a.cached?' · 命中近期同图结果':a.retried?' · 已自动重试成功':''))+'</details>':'')+
      '<div class="sect"><h3>放大核对</h3><div class="choice">'+
      '<button data-corner="br">右下</button><button data-corner="bl">左下</button><button data-corner="tr">右上</button><button data-corner="tl">左上</button><button data-corner="fit">全图</button></div>'+
      hint('复核「AI / 人工智能」及「生成 / 合成」文字。本图短边的 5% 约为 '+Math.ceil(Math.min(r.w,r.h)*.05)+' px，放大只改变预览。')+
      '<div class="choice"><button data-set="found">有标识</button><button data-set="absent">无标识</button><button data-set="review">待确认</button></div>'+
      hint(r.manual?'已记录人工判断，原始检测结果仍会导出。':'自动判断仅供筛查。人工结果优先计入台账。')+'</div>'+
      '<div class="sect">'+line('文件元数据',marker(r)+' AIGC')+
      '<button class="outline" id="nextTab">查看或补加标识 '+icon('next')+'</button></div>'+
      '<div class="sect">'+line('素材来源',r.saved?'已登记':'未登记')+
      '<button class="link" id="goSource">'+(r.saved?'查看来源记录':'登记素材来源')+icon('next')+'</button></div>';
    if($('retry'))$('retry').onclick=()=>retryOCR([r]);
    el.querySelectorAll('[data-corner]').forEach(button=>button.onclick=()=>{
      const dest=button.dataset.corner;
      zoom(dest==='fit'?1:4);
      view.scrollLeft=dest.endsWith('r')?view.scrollWidth:0;
      view.scrollTop=dest.startsWith('b')?view.scrollHeight:0;
      if(matchMedia('(max-width:730px)').matches)view.scrollIntoView({block:'center'});
    });
    document.querySelectorAll('[data-set]').forEach(b=>{
      b.classList.toggle('on',r.manual===b.dataset.set);
      b.onclick=()=>{r.manual=b.dataset.set;r.dirty=true;rail();panel()};
    });
    $('nextTab').onclick=()=>changeTab(1);$('goSource').onclick=()=>changeTab(2);
  }
  if(tab===1){
    const m=r.meta,hits=m.hits;
    if(hits.length){
      el.innerHTML=badge('读取到 '+hits.length+' 条 AIGC 记录','仅查看原始标识，禁止覆盖。字段识别不能证明记录真实。',hits.every(h=>h.valid)?'good':'warn')+
      hits.map(h=>'<div class="sect"><h3>'+esc(h.origin)+' · '+(h.valid?'七字段齐全':'字段待核对')+'</h3>'+line('Label',({'1':'属于生成合成','2':'可能生成合成','3':'疑似生成合成'})[h.obj.Label]||'未知')+pretty(h.obj)+'</div>').join('')+hint(m.block)+hashDetails(r);
      return;
    }
    if(m.block){el.innerHTML=badge('当前文件仅供检查',m.block,'warn')+hint('未解析到完整记录并不代表没有标识。')+hashDetails(r);return}
    if(r.out){
      el.innerHTML=badge('副本已写入并读回','已从新文件重新解析七个字段。'+(r.out.band?'另附底边「AI 生成」标识。':'原有图像字节保持不变。'),'good')+
      '<div class="sect"><h3>'+esc(r.out.read.origin)+' · '+esc(r.out.name)+'</h3><button class="solid" id="download">'+icon('download')+' 下载标识副本</button>'+pretty(r.out.read.obj)+'</div>'+
      hint('可再次导入下载文件核对。原图和副本在台账中分开记录。')+hashDetails(r);
      $('download').onclick=()=>download(r.out.blob,r.out.name);return;
    }
    el.innerHTML=badge('原图未读到 AIGC 字段','仅对确认属于 AI 生成、且有权添加标识的图片写入新副本。')+
      '<div class="sect"><h3>添加首次制作标识</h3>'+
      field('provider','服务提供者名称或代码','名称或代码，支持中文',r.provider)+field('uid','制作编号','提供者分配的唯一编号',r.uid)+
      hint('Label = 1 · 首次写入时制作和传播信息一致。')+
      (m.band?hint(m.band):check('band','同时在画面外追加「AI 生成」底边，导出 PNG。',r.band))+
      check('auth','已确认生成属性、资料无误，并有权标识。',r.auth)+
      '<button id="write" class="solid" '+(r.busy?'disabled':'')+'>'+(r.busy?'正在校验…':'生成副本并读回')+'</button></div>'+hashDetails(r);
    for(const key of ['provider','uid','band','auth'])if($(key))$(key).oninput=()=>{r[key]=$(key).type==='checkbox'?$(key).checked:$(key).value;r.dirty=true};
    $('write').onclick=async()=>{
      if(!r.auth)return toast('请先核对信息和标识权限');
      if(!r.provider.trim()||!r.uid.trim())return toast('需要填写提供者和内容编号');
      const provider=r.provider.trim(),uid=r.uid.trim(),band=r.band;
      if(items.some(q=>q!==r&&[...q.meta.hits,q.out?.read].some(h=>h?.obj.ContentProducer===provider&&h.obj.ProduceID===uid)))return toast('同一提供者的制作编号已在队列中使用');
      r.busy=true;$('write').disabled=true;
      try{
        const file=band?await Marks.addBand(r.file):r.file;
        const blob=await Marks.write(file,provider,uid),read=(await Marks.inspect(blob)).hits[0];
        if(!read?.valid||read.obj.ProduceID!==uid||read.obj.ContentProducer!==provider||read.obj.Label!=='1'||read.obj.ContentPropagator!==provider||read.obj.PropagateID!==uid||read.obj.ReservedCode1!==''||read.obj.ReservedCode2!=='')throw Error('读回校验失败，未生成副本');
        const name=r.file.name.replace(/\.[^.]+$/,'')+'-AIGC.'+(blob.type==='image/png'?'png':'jpg');
        r.out={blob,read,band,name,hash:await Marks.digest(blob)};r.dirty=true;rail();
      }catch(e){toast(e.message)}
      finally{r.busy=false;if(selected===r&&tab===1){panel();el.scrollTop=0}}
    };
  }
  if(tab===2){
    const d=r.source;
    el.innerHTML='<form id="form">'+select('kind','来源类别',category,d.kind)+
      field('name','作者、提供方或模型','署名、机构或生成工具',d.name)+
      field('proof','出处或授权凭证','来源链接、授权单号或生成记录',d.proof)+
      '<div class="row">'+select('rights','授权范围',grants,d.rights)+select('usage','计划用途',usage,d.usage)+'</div>'+
      '<label>其他素材与限制<textarea id="remark" maxlength="1200" rows="2" placeholder="列出字体、摄影、商标和相应凭证，可换行">'+esc(d.remark)+'</textarea></label>'+
      '<details class="rights" '+(d.usage!==usage[0]?'open':'')+'><summary>商用范围与期限</summary>'+
      field('scope','地区及渠道','如 中国大陆 · 自有电商与展览',d.scope)+
      '<label>授权截止日<input type="date" id="until" value="'+esc(d.until)+'"></label>'+
      check('permanent','已确认无期限限制',d.permanent)+
      check('aiPart','混合素材中包含 AI 生成内容',d.aiPart)+
      check('declared','已核对发布渠道的生成内容声明',d.declared)+'</details>'+
      check('checked','已复查字体、肖像、商标及其他第三方权益。',d.checked)+
      '<button class="solid" type="submit" id="save">'+(r.saved?'已登记 · 更新记录':'保存本次登记')+'</button></form>'+
      '<div id="advice">'+advice(r)+'</div>'+hint('保存后登记入库。再次导入相同原图可恢复，原图不入库。');
    $('form').inert=!!r.saving;
    for(const key of Object.keys(d))$(key).oninput=()=>{
      if(key==='usage'&&$(key).value!==usage[0])document.querySelector('.rights').open=true;
      d[key]=$(key).type==='checkbox'?$(key).checked:$(key).value;r.dirty=true;r.saved=false;
      $('save').textContent='保存本次登记';$('advice').innerHTML=advice(r);rail();
    };
    $('form').onsubmit=e=>{
      e.preventDefault();
      if(!d.kind||d.kind===category[0]||!d.name.trim()||!d.proof.trim())return toast('请填写来源类别、作者和凭证');
      saveRegistration(r);
    };
  }
}
function advice(r){const a=issues(r);return hint(a.length?'待办 · '+a.join(' / '):'已完成登记自查，发布前仍需人工审核。')}
function hashDetails(r){return '<details><summary>文件指纹 · SHA-256</summary><pre>原图\n'+(r.hash||'当前浏览器未启用')+(r.out?'\n副本\n'+r.out.hash:'')+'</pre></details>'}
function showLedger(on){
  $('work').hidden=on;$('ledger').hidden=!on;$('workspace').classList.toggle('on',!on);$('register').classList.toggle('on',on);
  if(on){ledger();loadRegistry()}else size();
}
$('register').onclick=()=>showLedger(true);$('workspace').onclick=()=>showLedger(false);
function ledger(){
  $('summary').textContent='筛选 '+filteredRecords().length+' / '+items.length+' 件作品　·　'+items.filter(r=>r.saved).length+' 件已登记　·　'+items.filter(r=>r.out).length+' 份标识副本';
  $('rows').innerHTML=items.map((r,i)=>{
    if(!matchesRecord(r))return '';const d=r.source,a=issues(r);
    return '<tr><td><b>'+esc(r.file.name)+'</b><br><small>'+r.hash.slice(0,16)+'</small></td><td>'+tags[status(r)]+(r.manual?' · 人工':'')+'</td><td>'+marker(r)+(r.out?'<br>副本已读回':'')+'</td><td>'+esc(d.kind===category[0]?'待补':d.kind)+'<br>'+esc(d.name)+'</td><td>'+esc(d.rights)+'</td><td><span class="chip '+(a.length?'warn':'good')+'">'+(a.length?a.join(' / '):'已自查')+'</span></td><td><button data-edit="'+i+'" class="link">登记</button></td></tr>';
  }).join('')||'<tr><td colspan="7">暂无符合条件的记录</td></tr>'; $('extract').disabled=!filteredRecords().length;
}
$('rows').onclick=e=>{const b=e.target.closest('[data-edit]');if(!b)return;showLedger(false);$('filter').value='all';showIndex(items[b.dataset.edit]);changeTab(2);document.querySelector('.inspect').scrollIntoView({block:'nearest'})};
function records(){
  return items.map(r=>({
    '作品':r.file.name,'原图SHA256':r.hash,'尺寸':r.w+'x'+r.h,'自动显式检测':tags[r.state],'检测依据':r.ocr?.review?'疑似或语义不确定':r.ocr?.evidence?.length?'命中 '+r.ocr.evidence.length+' 处提示文字':r.error?'识别服务未完成':'','人工复核':tags[r.manual]||'未复核','显式结论':tags[status(r)],
    '原图隐式检测':marker(r),'原图隐式字段':JSON.stringify(r.meta.hits),'保护提示':r.meta.block,'登记状态':r.saved?'已登记':'未确认','来源类别':r.source.kind,'作者或提供方':r.source.name,'出处凭证':r.source.proof,'权利范围':r.source.rights,'计划用途':r.source.usage,'其他素材':r.source.remark,'复查第三方权益':r.source.checked?'已确认':'待复核','地区与渠道':r.source.scope,'授权截止日':r.source.until,'无期限限制':r.source.permanent,'含AI素材':r.source.aiPart,'已核对发布声明':r.source.declared,'恢复自台账':r.restored||'','相同原图':sameHash(r)?'是':'否','自查待办':issues(r).join(' / '),'副本名':r.out?.name||'','副本SHA256':r.out?.hash||'','副本追加底边':r.out?.band?'是':'否','副本隐式字段':JSON.stringify(r.out?.read?.obj||{}),'更新时间UTC':r.updated||'','导出时间UTC':new Date().toISOString()
  }));
}
$('json').onclick=()=>download(new Blob([JSON.stringify(records(),null,2)],{type:'application/json'}),'墨鉴-来源台账.json');
$('csv').onclick=()=>exportCSV(records());
function exportCSV(data,filename='墨鉴-来源台账.csv'){
  if(!data.length)return;
  const quote=x=>'"'+(/^[\s\x00-\x1f]*[=+@-]/.test(String(x))?"'":'')+String(x).replaceAll('"','""')+'"';
  const fields=[...new Set(data.flatMap(row=>Object.keys(row)))];
  const rows=[fields,...data.map(row=>fields.map(k=>Object.hasOwn(row,k)?row[k]??'':''))].map(row=>row.map(quote).join(',')).join('\r\n');
  download(new Blob(['\ufeff',rows],{type:'text/csv;charset=utf-8'}),filename);
};
window.onbeforeunload=e=>{if(items.some(r=>r.dirty)){e.preventDefault();e.returnValue=true}};
const initialVersion=version;

