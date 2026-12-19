'use strict';
const $=selector=>document.querySelector(selector), view=$('#view'), modal=$('#modal');
const guestId=new URLSearchParams(location.search).get('join');
let online=location.protocol.startsWith('http'),tab=0,people=[],link='',visitor=null,ticket='',guestCount=0,alertId='',loading=false;
const mem={},key='moyi-24-v2:';
function get(k,def=null){try{return JSON.parse(localStorage.getItem(key+k))??def}catch{return mem[k]??def}}
function put(k,v){mem[k]=v;try{localStorage.setItem(key+k,JSON.stringify(v))}catch{toast('浏览器存储不可用，刷新会丢失本机记录')}}
function del(k){delete mem[k];try{localStorage.removeItem(key+k)}catch{}}
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(9))).map(x=>x.toString(16).padStart(2,'0')).join('');
function newDraft(){
 const start=new Date(Date.now()+8*3600000+7*86400000).toISOString().slice(0,10);
 return {title:'',location:'',audience:'',capacity:20,duration:90,start:start+'T14:30',kind:'walk',style:0,reminderMinutes:60};
}

let e=newDraft();
function toast(msg){const t=$('#toast');clearTimeout(t.timer);t.textContent=msg;t.hidden=false;t.timer=setTimeout(()=>t.hidden=true,3500)}
function box(title,body){$('#inside').innerHTML=`<section><div class="titlebar"><h2>${esc(title)}</h2><button class="lite" aria-label="关闭" data-do="close">×</button></div>${body}<div class="error pad" hidden id="issue"></div></section>`;if(!modal.open)modal.showModal()}
function error(err){if(modal.open&&$('#issue')){$('#issue').textContent=err.message;$('#issue').hidden=false}else toast(err.message)}
function button(act,label,cls='',id=''){return `<button type="button" class="${cls}" data-do="${act}" data-id="${esc(id)}">${label}</button>`}
function download(data,name,type='text/plain;charset=utf-8'){
 const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function copy(s){try{await navigator.clipboard.writeText(s);toast('已复制')}catch{box('复制内容',`<textarea rows="8" readonly>${esc(s)}</textarea>`);$('dialog textarea').select()}}
async function api(suffix='',body){
 let response;
 try{response=await fetch('/api/events'+suffix,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})}catch{throw Error('无法连接活动服务，检查主机后重试')}
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('未连接报名服务');
 const result=await response.json();if(!result.ok){let err=Error(result.error||'操作失败');err.status=response.status;err.code=result.code;throw err}return result
}
const scopeKey=d=>JSON.stringify([d.title,d.start,d.location,d.kind,d.duration,d.audience]);
const locked=()=>!!(e.scopeLocked||people.length);
const changedScope=(d,old=e)=>scopeKey(d)!==scopeKey(old);
function checkLocalScope(id){
 const row=get('records',{})[id];
 if(!row||changedScope(row.e)||row.e.scopeVersion!==e.scopeVersion)throw Error('场次已变更或删除，请重新打开活动');
 return row
}
function saveLocal(){
 const all=get('records',{}),previous=all[e.id];
 if(previous?.e.localVersion!==e.localVersion){
  if(previous){e=previous.e;people=previous.people;render()}
  throw Error('其他页面已修改或删除这场活动，请重新打开并核对名单')
 }
 e.localVersion=token();
 if(people.length)e.scopeLocked=true;
 all[e.id]={e,people};put('records',all);put('current',e.id)
}
async function sync(id){
 if(online){const r=await api('/'+id);if(!r.admin)throw Error('请用本机管理地址打开');e=r.event;link=r.url;people=r.people;put('current',id)}
 else{const q=get('records',{})[id];if(!q)throw Error('活动不存在');e=q.e;people=q.people;link='';put('current',id)}
}
async function saveEvent(data){
 data.description=plan(data).desc;
 if(!data.id&&stamp(data)<=Date.now())throw Error('新活动的开始时间须晚于当前时间');
 if(data.id){
  if(!online){
   const row=checkLocalScope(data.id);people=row.people;
   if(row.e.scopeLocked||people.length)e.scopeLocked=true;
  }
  if(locked()&&changedScope(data))throw Object.assign(Error('已有报名记录，请另建空名单活动'),{code:'EVENT_SCOPE_LOCKED'});
  if(e.attendance){
   if(data.capacity!==e.capacity)throw Error('已保留完结统计，不能更改本场名额');
   if(!online)data.attendance=e.attendance
  }
  if(e.scopeVersion)data.scopeVersion=e.scopeVersion;
 }
 if(data.id&&stamp(data)<=Date.now()&&e.start!==data.start)throw Error('改期须选择未来时间');
 if(people.length>data.capacity)throw Error('人数上限不能低于现有报名人数');
 if(!artdesk.prepare(data))throw Error('尚未保存');
 if(online){const r=await api('',data);await sync(r.event.id)}
 else{if(data.capacity<people.length)throw Error('容量小于已报名人数');if(data.start!==e.start||data.reminderMinutes!==e.reminderMinutes)people.forEach(p=>p.reminded=false);
 if(e.posterVersion&&data.title===e.title&&data.location===e.location&&!data.posterVersion)data.posterVersion=e.posterVersion;
 if(data.id&&changedScope(data))data.scopeVersion=token();
 e={...data,id:data.id||token(),closed:!!e.closed,scopeLocked:locked(),localVersion:e.localVersion};saveLocal()}
 await artdesk.commit(e,data)
}
const opts=(arr,current)=>arr.map(([k,v])=>`<option value="${esc(k)}" ${k==current?'selected':''}>${esc(v)}</option>`).join('');
const began=()=>Date.now()>=stamp(e);
const finished=()=>Date.now()>=stamp(e)+60000*e.duration;
const signupState=(n)=>finished()?'活动已结束':began()?'已开场，报名截止':e.closed?'主办方已暂停报名':n>=e.capacity?'本场已满员':'';
const checked=()=>people.filter(p=>p.checked).length;
const percent=(n,d)=>d?Math.round(n*100/d)+'%':'—';
const metrics=arr=>'<div class="metrics">'+arr.map(([label,num])=>`<div class="metric"><small>${label}</small><b>${num}</b></div>`).join('')+'</div>';
function art(){
 return `<figure class="artframe"><div class="spread"><h3>建筑文创海报</h3><div class="row">${palettes.map((p,i)=>`<button title="${['江绿','靛蓝','陶红'][i]}" data-do="style" data-id="${i}" style="background:linear-gradient(130deg,${p[1]} 52%,${p[2]} 52%)" class="swatch ${e.style===i?'chosen':''}"></button>`).join('')}</div></div>${artdesk.form()}<canvas class="art" id="poster" data-do="zoom" aria-label="海报预览"></canvas>
 <div id="posterScope" role="status"></div>
 <div class="row poster-actions">${button('zoom','放大预览','small')}${button('png','下载高清海报 ↓','primary flex')}${button('pngPlain','无二维码印刷稿 ↓','small')}${button('inspect25','送至墨鉴自查','small flex')}</div></figure>`
}
function localGuide(){
 return `<strong>当前报名链接仅限本机，手机无法扫码。</strong><p>请让手机和电脑连接同一可信网络，在 <a href="../index.html" target="_blank" rel="noopener">工作台首页 ↗</a> 打开「手机扫码」，选择局域网地址。回到此处更新链接并试扫，活动期间保持服务开启。</p>
 <div class="row">${button('networkRefresh','更新报名链接','small')}${button('pngPlain','下载无二维码印刷稿','primary small')}</div>`
}
function posterScope(){
 if(!link||dirty)return '当前为无二维码预览，保存活动后可生成专属报名链接。';
 if(isLAN())return '本场仅限同一局域网扫码，印刷前请用手机试扫。';
 return '<strong>仅本机可报名，当前预览不带二维码。</strong> '+button('networkHelp','如何开启手机扫码','lite')
}
async function refreshPosterURL(){
 if(!online||!e.id)return;
 const r=await api('/'+e.id);
 if(!r.admin)throw Error('请重新登录后再试');
 if(changedScope(r.event)||r.event.posterVersion!==e.posterVersion||r.event.capacity!==e.capacity||r.event.style!==e.style||r.event.aiPlan?.subtitle!==e.aiPlan?.subtitle)throw Error('其他页面已更新活动或主图，请从「我的活动」重新打开后核对');
 link=r.url;
 if($('#poster'))artdesk.paint(tab===0?fields():e)
}
async function exportPoster(mode){
 const d=tab===0?fields():e;
 if(!valid(d))throw Error('请先补全活动主题、地点、时间及名额');
 if(e.id)await refreshPosterURL();
 if(mode==='png'&&link&&!isLAN())return box('选择海报用途',localGuide());
 if(modal.open)modal.close();
 const qr=mode!=='pngPlain'&&isLAN()&&!dirty;
 const c=document.createElement('canvas');
 artdesk.output(c,d,3,qr);
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
 if(!blob)throw Error('海报导出失败，请重试');
 if(mode==='inspect25'){
  if(!window.JAReview?.send)throw Error('未加载墨鉴，请先下载海报，再从工作台打开墨鉴自查');
  await window.JAReview.send(blob,d.title+'-活动海报.png',d.title);
  return
 }
 download(blob,qr?'活动海报-局域网报名.png':'活动海报-无二维码印刷稿.png');
 toast(qr?'已导出局域网报名海报，印刷前请试扫':'已导出无二维码印刷稿 · 2160 × 3072')
}
let stagedPlan=null;
function planTools(){
 const p=e.aiPlan;
 return `<section class="plan-tools" aria-labelledby="briefLabel">
  <div class="spread"><label for="aiBrief" id="briefLabel">AI 策划要求 <small>选填</small></label>${online?'<a href="/#ai" target="_blank" rel="noopener">AI 设置 ↗</a>':''}</div>
  <textarea id="aiBrief" rows="2" maxlength="360" placeholder="例如，亲子共同完成一张街角地图。用游戏带动观察，雨天改做室内拼贴。" aria-describedby="planPrivacy">${esc(p?.brief||'')}</textarea>
  <div class="spread">
   <small id="planPrivacy">${online?'模型仅接收设定与要求，请勿填写个人信息。保存前请核对公开文案。':'从桌面启动江岸手记，即可使用 AI 策划。'}</small>
   <button type="button" id="aiGenerate" data-do="aiGenerate" class="accent" ${online?'':'disabled'}>${p?'重新生成策划案':'AI 生成策划案'}</button>
   <button type="button" class="small" id="cancelPlan" hidden>取消</button>
  </div>
  <div id="aiProgress" role="status" aria-live="polite"></div>
  <div id="planActions" class="spread"><span id="planSource"></span><button type="button" class="lite" data-do="planReset" hidden>改用基础方案</button></div>
 </section>`;
}
function editor(){
 return `<div class="columns"><div class="stack"><section class="card"><div class="spread"><h2>AI 活动策划</h2><div class="row"><span class="chip">${e.id?'已保存':'草稿 · 可直接修改'}</span></div></div>
 ${e.id&&locked()?'<div class="note pad" role="status">本场已有报名记录。可调整名额、提醒和配色。更改主题、时间、地点、形式或人群时，须另建活动并重新报名。</div>':''}
 <form id="edit"><small class="edit-help">填好主题、时间和地点等设定，<a href="#aiBrief">让 AI 编排活动流程与招募文案 ↓</a></small><div class="grid">
 <label class="all">活动主题<input name="title" placeholder="例如，巴公房子建筑写生" maxlength="28" required value="${esc(e.title)}"></label>
 <label>活动形式<select name="kind">${opts(Object.entries(kindData).map(([k,a])=>[k,a.name]),e.kind)}</select></label>
 <label>参与人数上限<input type="number" min="1" max="80" name="capacity" required value="${e.capacity}"></label>
 <label class="wide">开始时间 · 北京时间<input type="datetime-local" required name="start" value="${esc(e.start.slice(0,16))}"></label>
 <label>活动时长<select name="duration">${opts([60,90,120,150,180].map(n=>[n,n+' 分钟']),e.duration)}</select></label>
 <label>提前提醒<select name="reminderMinutes">${opts([[5,'5 分钟'],[15,'15 分钟'],[30,'30 分钟'],[60,'1 小时'],[120,'2 小时'],[1440,'1 天']],e.reminderMinutes)}</select></label>
 <label class="wide">适合人群<input required name="audience" placeholder="填写参与人群" maxlength="20" value="${esc(e.audience)}"></label>
 <label class="all">集合地点<input name="location" placeholder="请写明街道和集合点" required maxlength="42" value="${esc(e.location)}"></label></div>
 ${planTools()}
 <div class="spread"><small>${online?'保存后生成本场专属报名链接':'离线保存到此浏览器，可在本机报名'}</small><button class="primary" type="submit">${e.id?'更新策划案':'保存活动与报名表'} →</button></div>
 </form></section><section id="plan" class="card">${planBody()}</section></div>${art()}</div>`
}
function planBody(){
 const p=plan(e);
 return `<div class="spread"><h2>${e.aiPlan?'AI 执行方案':'基础执行方案'}</h2><div class="row">${e.aiPlan&&dirty?button('savePlan','保存方案','small primary'):''}${button('plan','导出完整方案 ↓','small')}</div></div>
 ${e.aiPlan?`<div class="plan-highlight"><small>${esc(e.aiPlan.model||'文本模型')}　·　发布前请核对场地与物料</small><h3>${esc(e.aiPlan.subtitle)}</h3><p>${esc(e.aiPlan.hook)}</p></div>`:''}
 ${metrics([['人数上限',e.capacity],['预算估算','¥'+p.total],['现场人员',Math.ceil(e.capacity/10)+2]])}
 <p>${esc(p.goals)}</p><h3>执行时间表</h3>${p.agenda.map(a=>`<div class="time"><b>${a[0]}</b><div><h4>${a[1]}</h4><p>${esc(a[2])}</p></div></div>`).join('')}
 <hr><h3>筹备、人员与物料</h3><p>${esc(p.runup)}</p><p>${esc(p.roles)}</p><p>${esc(p.kit)}</p><h3>应急安排</h3><p>${esc(p.risk)}</p>
 <div class="spread"><h3>预算明细 · 估算</h3>${e.id?button('budget','调整单价','small'):'<small>保存活动后可调整单价</small>'}</div>${e.aiPlan?'<small>按活动形式估价，人数与金额由系统计算。请按实际物料和场地复核单价。</small>':''}<div>${p.expenses.map(a=>`<div class="listrow"><span class="flex">${esc(a[0])}</span><small>${a[1]} × ¥${a[2]}</small><strong>¥${a[1]*a[2]}</strong></div>`).join('')}</div>
 <div class="spread"><strong>合计　¥${p.total}</strong>${dirty?button('savePlan','保存后查看海报文案 →','primary','1'):button('tab','查看海报文案 →','primary','1')}</div>`
}
function copies(){
 return [plan(e).brief+(link?'\n报名链接（'+(isLAN()?'同一局域网':'仅限本机')+'）｜'+link:''),plan(e).invite+(link?'\n'+(isLAN()?'同一局域网报名':'仅限本机报名')+'｜'+link:''),plan(e).remind];
}
function publicity(){
 const texts=copies();
 return `<div class="columns"><div class="stack"><div class="card"><div class="spread"><h2>${e.aiPlan?'AI 发布文案':'发布文案'}</h2>${button('txt','下载文案包 ↓','small')}</div>
 ${['活动招募','社群短帖','行前提醒'].map((name,i)=>`<div class="spread"><h3>${name}</h3>${button('copy','复制','lite',i)}</div><div class="copy">${esc(texts[i])}</div>`).join('')}</div>
 <div class="card"><h3>发布前核对</h3><p>${link?isLAN()?'二维码用于同一局域网，服务需保持开启。':'本机链接无法用于手机报名。请在工作台首页开启「手机扫码」，再更新本场链接。':'海报未附二维码，请向主办方现场报名。'}</p><small>海报画布 2160 × 3072 PNG · 请核对建筑轮廓、日期及名额。AI 主图为艺术创作，不可作为史料。</small></div></div>${art()}</div>`;
}
function isLAN(){return link&&!/\/\/(127\.0\.0\.1|localhost):/.test(link)}
function roster(){
 if(e.attendance)return `<h2>名单已清理</h2><p>只保留这场活动的匿名统计，原回执已失效。</p>
 ${metrics([['报名人数',e.attendance.enrolled],['到场人数',e.attendance.arrived],['触发提醒',e.attendance.reminded]])}
 <div class="row">${button('tab','查看活动小结 →','primary',3)}</div>`;
 return `<div class="spread"><h2>报名名单</h2><div class="row">${!began()?button('pause',e.closed?'恢复报名':'暂停报名',e.closed?'small primary':'small'):''}${button('refresh','刷新','small')}</div></div>
 <div class="spread"><span class="chip">${signupState(people.length)||'正在报名'}</span><small>正式提醒已触发 ${people.filter(p=>p.reminded).length} 人</small></div>
 ${metrics([['已报名',people.length],['已签到',checked()],['剩余名额',Math.max(0,e.capacity-people.length)]])}
 <div class="bar"><div style="width:${percent(people.length,e.capacity)}"></div></div>
 <div class="spread"><input type="search" id="find" placeholder="按昵称或签到码后四位查找" autocomplete="off" aria-label="查找报名"><label class="filter"><input id="pending" type="checkbox">未签到</label></div><small id="result" role="status" hidden></small><div id="rows">${people.map(p=>`<div class="listrow"><div class="flex"><strong>${esc(p.name)}</strong><small>签到码 ••${esc(p.contact.slice(-4))}　${p.reminded?'已提醒':'待提醒'}</small></div>${button('check',p.checked?'已签到 ✓':'签到',p.checked?'small':'small primary',p.id)}${button('remove','移除','lite danger',p.id)}</div>`).join('')||'<p class="muted">还没有报名。打开报名表，用昵称和自设签到码试一次。</p>'}</div>
 <div class="spread">${signupState(people.length)?'':button('join','＋ 现场报名','primary')}${button('paper','纸质报名表 ↓','small')}${people.length?button('clear','清空本场报名','lite danger'):''}</div>
 <small>仅用于本场签到、提醒与匿名统计。活动结束后清理名单会保留匿名统计。再次点击“已签到”可撤销。</small>`
}
function registration(){
 if(!e.id)return `<section class="card"><h2>先保存活动设定</h2><p>确认时间、地点和名额后，系统将生成报名表。</p>${button('tab','去生成报名表 →','primary',0)}</section>`;
 if(e.attendance)return `<section class="card" id="roster">${roster()}</section>`;
 return `<div class="columns"><section class="card" id="roster">${roster()}</section><div class="stack">
 <section class="card"><div class="spread"><h3>报名入口</h3><span class="chip">${link?isLAN()?'同一局域网':'本机链接':'离线使用'}</span></div>
 ${link?`<canvas id="qr" class="qr"></canvas><input id="share" readonly aria-label="报名网址" value="${esc(link)}"><div class="row">${button('link','复制链接','small')}<a class="button primary flex" target="_blank" rel="noopener" href="/24/?join=${encodeURIComponent(e.id)}">打开报名页 ↗</a></div><p class="muted">${isLAN()?'电脑和手机连接同一可信网络，保持服务运行。':'仅当前主机可用。请在工作台首页开启「手机扫码」，再打开此活动。'}</p>`:'<p>先保存活动，即可获得报名链接。</p>'}</section>
 <section class="card" id="schedule">${scheduleInfo()}</section></div></div>`
}
function scheduleInfo(){
 if(began())return '<h3>行前提醒已结束</h3><p>开场后不再触发提醒。名单中仅记录已在回执页触发正式提醒的人数。</p>';
 return `<div class="spread"><h3>自动提醒</h3><span class="chip">提前 ${ahead(e)}</span></div><p>${esc(plan(e).remind)}</p><div class="row">${button('calendar','加入日历','small')}${button('test','测试提醒','small')}</div>
 <p class="muted">${online?'报名回执页保持打开时，会自动检查到点提醒。测试仅作用于已报名、打开回执页的参与者，现场代报请用日历。':'本机页面保持打开时提醒。'}关闭页面后请依靠导入的日历提醒。</p>`
}

function review(){
 if(!e.id)return '<section class="card"><h2>先保存活动</h2><p>保存后即可登记成果与匿名反馈，报名和签到人数将自动汇总。</p>'+button('tab','去生成策划案 →','primary',0)+'</section>';
 const notes=get('memo:'+e.id,{works:'',cost:'',feedback:'',outcome:''});
 return `<div class="columns"><section class="card summary" id="report">${report(notes)}</section><section class="card noPrint"><h2>补充现场记录</h2><p class="muted">报名和签到自动汇总。可选项仅存于当前浏览器，请勿填写个人信息。</p>
 <form id="memo"><label>完成作品（份）<input type="number" name="works" min="0" max="9999" value="${esc(notes.works)}"></label><label>实际支出（元）<input name="cost" type="number" min="0" max="9999999" step=".01" value="${esc(notes.cost)}"></label>
 <label>匿名反馈与数量<textarea name="feedback" rows="2" maxlength="130">${esc(notes.feedback)}</textarea></label><label>下一次调整<textarea name="outcome" rows="2" maxlength="130">${esc(notes.outcome)}</textarea></label>
 <div class="row">${button('report','导出一页小结 ↓','primary flex')}${button('print','打印','small')}</div></form></section></div>`;
}
function report(n){
 const p=plan(e),enrolled=e.attendance?.enrolled??people.length,arrive=e.attendance?.arrived??checked(),gap=p.goal-arrive;
 return `<div class="spread"><span class="kicker">JIANG’AN　 /　 活动小结</span><small>${e.attendance?'已归档 · 匿名统计':finished()?'活动后统计':began()?'活动中 · 实时数据':'活动前预览 · 实时数据'}</small></div><h2>${esc(e.title)}</h2><p>${dateLine(e)}<br>${esc(e.location)}</p>
 ${metrics([['报名人数',enrolled],['到场人数',arrive],['到场率',percent(arrive,enrolled)]])}
 <h3>参与情况</h3><p>共开放 ${e.capacity} 个名额，报名率 ${percent(enrolled,e.capacity)}，未签到 ${enrolled-arrive} 人。到场目标为 ${p.goal} 人，${gap>0?'还差 '+gap+' 人。':'已达到目标。'}</p>
 <h3>成果与经费</h3><p>活动形式为${kindData[e.kind].name}，作品${!n.works?'数量未登记':'共完成 '+esc(n.works)+' 份'}。预算 ¥${p.total}，${!n.cost?'实支待登记。':'实支 ¥'+esc(n.cost)+'，'+(Number(n.cost)>p.total?'超出预算':'预算剩余')+' ¥'+Math.abs(p.total-Number(n.cost)).toFixed(2)+'。'}</p>
 <h3>匿名反馈</h3><p class="copy">${esc(n.feedback||'暂无反馈记录。')}</p><h3>下一步</h3><p>${esc(n.outcome||(gap>0?'下次提前确认到场意向，针对未满名额安排二次招募。':'保留现有分组规模，结合参与者建议调整体验时长。'))}</p><hr><small>仅汇总本活动数据，未附报名人名单。</small>`;
}
function render(){
 $('#status').textContent=online?'本机服务':'离线版';
 $('#overview').innerHTML=`<div class="spread"><div class="brief"><div class="kicker">EVENT STUDIO　 /　 24</div><h1>${esc(e.title||'新建活动')}</h1><small>${dateLine(e)}　 ·　${esc(e.location||'待填写集合地点')}</small></div><div class="row">${button('records','我的活动','small')}${button('new','＋ 新活动','primary small')}</div></div>`;
 $('#tabs').innerHTML=['活动策划','海报文案','报名签到','活动小结'].map((a,i)=>`<button aria-current="${tab===i}" data-do="tab" data-id="${i}"><span>0${i+1}</span> ${a}</button>`).join('');
 if(tab===0||tab===1)artdesk.attach(e);
 view.innerHTML=[editor,publicity,registration,review][tab]();
 if($('#edit')){stagedPlan=e.aiPlan||null;syncPlanTools(e)}
 if($('#poster'))artdesk.paint(e);
 if($('#qr')){const q=$('#qr');q.width=q.height=480;qrOn(q.getContext('2d'),link,0,0,480)}
}
function joinForm(){
 return `<form id="registration"><label>昵称<input required name="name" maxlength="20" autocomplete="off" placeholder="用于本场签到"></label>
 <label>自设签到码<input required name="contact" inputmode="numeric" pattern="[0-9]{6,12}" autocomplete="off" maxlength="12" placeholder="6–12 位数字，勿用手机号或密码"></label>
 <label><input type="checkbox" required name="consent">同意昵称与签到码仅用于本活动报名、签到与提醒，活动后由主办方清理。未签到者开场前可从回执撤回，或联系主办方。</label>${guestId?'<label><input type="checkbox" name="remember">在个人设备上保存本场回执，活动结束一天后再次打开会清理。公用设备请勿勾选。</label><small>默认仅在此标签页暂存回执，刷新可恢复。保存的是私有凭证，请勿转交。</small>':''}<button type="submit" class="primary full">确认报名</button></form>`;
}
function ticketKey(){return 'receipt:'+guestId}
function readTicket(){
 const k=ticketKey();
 let value;
 try{value=JSON.parse(sessionStorage.getItem(key+k)||'null')}catch{}
 value=value||get(k);
 if(!value)return '';
 if(!/^[a-zA-Z0-9_-]{20,100}$/.test(value.id)||value.expiry<Date.now()){forgetTicket();return ''}
 return value.id;
}
function forgetTicket(){
 del(ticketKey());try{sessionStorage.removeItem(key+ticketKey())}catch{}
}
function rememberTicket(keep){
 forgetTicket();
 let record={id:ticket,expiry:stamp(e)+e.duration*60000+86400000};
 if(keep)put(ticketKey(),record);
 else try{sessionStorage.setItem(key+ticketKey(),JSON.stringify(record))}catch{toast('此设备无法暂存凭证，请保持回执页打开')}
}
function resetVisitor(){
 forgetTicket();visitor=null;ticket='';alertId='';$('#alerts').hidden=true;
}
function guestView(){
 $('#status').textContent='参与者';$('#back').hidden=true;$('#guide').hidden=true;
 $('#overview').innerHTML=`<div class="kicker">JIANG’AN　 /　 免费文化活动</div><h1>${esc(e.title)}</h1>`;
 const why=signupState(guestCount);
 view.innerHTML=`<div class="columns"><section class="card"><div class="spread"><h2>${visitor?'报名成功':'活动报名'}</h2><span class="chip" id="seats">${visitor?(visitor.checked?'已签到':'已占位'):why||'剩余 '+Math.max(0,e.capacity-guestCount)+' 席'}</span></div>
 <p>${dateLine(e)}<br>${esc(e.location)}</p><p>${esc(e.description||plan(e).desc)}</p><p class="muted">未成年人须监护人陪同并分别占位。</p>
  ${visitor?`<div class="copy"><h3>${esc(visitor.name)}，请保留签到码</h3><strong>•• ${esc(visitor.contact.slice(-4))}</strong><p>${began()?'行前提醒已结束，签到状态自动更新。':'提前 '+ahead(e)+' 提醒。请保持页面打开，或导入日历后确认提醒已启用。改期后请删除旧日程并重新导入。'}</p></div>${began()?'':'<div class="row">'+button('calendar','加入日历 ↓','primary')+button('notify','允许桌面通知','small')+'</div>'}<small id="poll" role="status">此页每 5 秒更新一次，刷新可恢复当前回执。</small>
 <hr><div class="row">${!began()&&!visitor.checked?button('cancel','取消报名','small danger'):''}${button('forget','忘记本机回执','small')}</div><small>每个标签页仅暂存当前回执。忘记回执后仍占位，无法在此页恢复或自行取消。代报他人请使用其他标签页。已签到或开场后请联系主办方调整。</small>`:why?`<div class="note">${why}。名额更新时会自动刷新。</div>`:joinForm()}
 </section><canvas class="art" id="poster"></canvas></div>`;
 artdesk.guest(e);
}
function filterList(){
 const q=$('#find')?.value.trim().toLowerCase()||'',open=$('#pending')?.checked;
 let count=0;
 document.querySelectorAll('#rows .listrow').forEach((row,i)=>{const p=people[i],match=(!open||!p.checked)&&(!q||p.name.toLowerCase().includes(q)||p.contact.slice(-4)===q);row.hidden=!match;if(match)count++});
 if($('#result')){$('#result').hidden=!q&&!open;$('#result').textContent='匹配 '+count+' 人 · 签到前请核对昵称和后四位'}
}
function refreshRoster(){
 if(!$('#roster'))return;
 const top=$('#rows')?.scrollTop||0,q=$('#find')?.value||'',pending=$('#pending')?.checked,active=document.activeElement===$('#find');
 $('#roster').innerHTML=roster();
 if(!$('#find'))return;
 $('#find').value=q;$('#pending').checked=!!pending;if(active)$('#find').focus({preventScroll:true});filterList();$('#rows').scrollTop=top
}
function showReminder(test){
 if(began())return;
 const message=plan(e).remind;
 $('#alerts').hidden=false;$('#alerts').innerHTML=`<strong>${test?'测试提醒':'活动提醒'}</strong><p>${esc(message)}</p>${button('dismiss','我知道了','small pad')}`;
 if(window.Notification?.permission==='granted')try{new Notification(test?'测试提醒':'活动提醒',{body:message})}catch{}
}
let checking=false,lastState='';
async function poll(){
 if(loading||checking)return;
 checking=true;
 try{
 if(began()){
  $('#alerts').hidden=true;
  if($('#schedule')&&$('[data-do="test"]'))$('#schedule').innerHTML=scheduleInfo()
 }
 if(guestId&&ticket){
  const old=ticket;
  try{const r=await api('/'+guestId+'/ticket/'+ticket);if(loading||ticket!==old)return;
   const changed=!visitor||JSON.stringify(e)!==JSON.stringify(r.event)||visitor?.checked!==r.person.checked||(!$('#view [data-do=cancel]')!==!!(began()||r.person.checked))||(began()&&!!$('#view [data-do=notify]'));
   visitor=r.person;e=r.event;if(changed)guestView();
   const id=r.due?(r.test?'test':e.start+e.reminderMinutes):'';
   if(id&&id!==alertId)showReminder(r.test);
   alertId=id;
   if($('#poll'))$('#poll').textContent=began()?'行前提醒已结束，签到状态自动更新。':'回执页自动检查中 · '+new Date().toLocaleTimeString()+'。关闭页面后请使用日历提醒。';
  }catch(err){
   if(ticket!==old)return;
   if([400,404,410].includes(err.status)){resetVisitor();toast('回执已失效或已撤销');view.innerHTML='<section class="card"><h2>回执已失效</h2><p>'+esc(err.message)+'</p>'+button('retry','查看活动','primary')+'</section>';return}
   if($('#poll'))$('#poll').textContent=err.message;else view.innerHTML='<section class="card">连接中断，正在重试。'+button('forget','忘记本机回执','small')+'</section>';
  }
  return;
 }
 if(guestId){
  try{
    const r=await api('/'+guestId);if(loading||ticket)return;
    const was=!!$('#registration'),wasMessage=$('#seats')?.textContent;
    const changed=JSON.stringify({...r.event,scopeLocked:false})!==JSON.stringify({...e,scopeLocked:false});
    e=r.event;guestCount=r.count;let why=signupState(guestCount);
    if(changed||was===!!why||why&&wasMessage!==why||!$('#seats'))guestView();
    else if(!why)$('#seats').textContent='剩余 '+(e.capacity-guestCount)+' 席'
   }catch(err){
    if(err.status===400||err.status===404)view.innerHTML='<section class="card">'+esc(err.message)+'</section>';
    else if($('#seats'))$('#seats').textContent='连接中断，正在重试'
   }
   return
 }
 if(!e.id)return;
 if(online&&(tab===2||tab===3)&&!modal.open){
  try{const id=e.id,r=await api('/'+id);if(loading||e.id!==id||!r.admin||![2,3].includes(tab))return;
   let different=JSON.stringify(e)!==JSON.stringify(r.event),listChanged=JSON.stringify(people)!==JSON.stringify(r.people);
   e=r.event;people=r.people;
   const linkChanged=link!==r.url;link=r.url;if(tab===2&&(different||linkChanged))render();
   if(tab===2&&(listChanged||lastState!==signupState(people.length))){lastState=signupState(people.length);refreshRoster()}
   if($('#report'))$('#report').innerHTML=report(get('memo:'+id,{}))
  }catch(err){toast(err.message)}
 }
 if(!online&&people.length&&Date.now()>=stamp(e)-e.reminderMinutes*60000&&!began()&&people.some(p=>!p.reminded)){
  people.forEach(p=>p.reminded=true);saveLocal();showReminder(false);refreshRoster()
 }
 if(!online&&tab===2&&lastState!==signupState(people.length)){lastState=signupState(people.length);refreshRoster()}
 }finally{checking=false}
}
async function records(){
 const all=online?(await api()).events:Object.values(get('records',{})).map(q=>q.e);
 box('我的活动',all.map(a=>`<div class="listrow"><div class="flex"><strong>${esc(a.title)}</strong><small>${esc(a.start.replace('T',' '))}</small></div>${button('open','打开','small',a.id)}${button('delete','删除','lite danger',a.id)}</div>`).join('')||'<p>暂无记录，生成策划案后会保存在这里。</p>')
}
function fresh(){
 artdesk.clear();e=newDraft();tempStyle=e.style;dirty=false;people=[];link='';tab=0;del('current');$('#alerts').hidden=true;render();
}
let tempStyle=0,dirty=false;
function fitsPlan(d,p){
 return !!p?.basis&&!changedScope(d,p.basis)&&p.basis.capacity===d.capacity&&$('#aiBrief').value.trim()===p.brief
}
function syncPlanTools(d){
 const mismatch=stagedPlan&&!d.aiPlan;
 const unused=!d.aiPlan&&!!$('#aiBrief').value.trim();
 const note=$('#planSource');
 note.textContent=mismatch?'设定或要求已更改，当前预览为基础方案。请重新生成或改用基础方案。':
  unused?'要求尚未用于策划。点击「AI 生成策划案」后查看结果。':
  d.aiPlan?'已应用 AI 策划 · '+(d.aiPlan.model||'文本模型'):'当前为本地基础方案，可直接保存。';
 note.classList.toggle('caution',Boolean(mismatch||unused));
 $('[data-do=planReset]').hidden=!stagedPlan&&!unused;
 $('#aiGenerate').textContent=stagedPlan?'AI 重新生成策划案':'AI 生成策划案';
}
async function generatePlan(){
 const form=$('#edit');
 if(!form.reportValidity())return;
 const d=fields();
 if(!valid(d))throw Error('请核对活动设定，开始时间不早于 00:30，活动须在当天结束');
 if(!online)throw Error('请从桌面启动江岸手记后再试');
 const payload={title:d.title,location:d.location,audience:d.audience,capacity:d.capacity,start:d.start,duration:d.duration,kind:d.kind,brief:$('#aiBrief').value.trim()};
 const progress=$('#aiProgress'),generate=$('#aiGenerate'),cancel=$('#cancelPlan');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort('timeout'),70000);
 clearTimeout(debounce);
 preview();
 cancel.hidden=false;cancel.onclick=()=>controller.abort('cancel');
 const freeze=[...form.querySelectorAll('button:not(#cancelPlan)')].filter(el=>!el.disabled);
 form.querySelector('.grid').inert=true;$('#aiBrief').readOnly=true;
 freeze.forEach(el=>el.disabled=true);
 generate.textContent='生成中…';
 progress.className='busy';
 progress.textContent='模型正在编排流程、物料、预案与招募文案，通常需要数十秒。';
 const elapsed=document.createElement('span'),startedAt=Date.now();
 elapsed.setAttribute('aria-hidden','true');progress.append(elapsed);
 const tick=setInterval(()=>{
  const seconds=Math.floor((Date.now()-startedAt)/1000);
  elapsed.textContent=' 已等待 '+seconds+' 秒'+(seconds>=35?'，仍在等待模型响应。':'');
 },1000);
 progress.scrollIntoView({block:'nearest',behavior:'smooth'});
 $('#plan').setAttribute('aria-busy','true');
 let ready=false;
 try{
  const response=await fetch('/api/ai/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal});
  const r=await response.json();
  if(!response.ok||!r.ok)throw Error(r.error||'请检查 AI 设置后重试。');
  if(!fitsPlan(d,r.aiPlan))throw Error('返回的策划案与设定不一致，请重试。');
  stagedPlan={...r.aiPlan,model:r.model||r.aiPlan.model||''};
  dirty=true;ready=true;
  const count=r.usage?.total_tokens;
  progress.className='success';
  progress.textContent='AI 策划案已生成'+(Number.isInteger(count)&&count>0?' · '+count+' tokens':'')+'。核对后请保存。';
 }catch(err){
  const cancelled=controller.signal.reason==='cancel';
  progress.className=cancelled?'':'warn';
  progress.textContent=cancelled?'已取消，原方案不变。':'本次未生成新方案。'+(controller.signal.aborted?'模型响应超时，请稍后重试。':
   err instanceof TypeError||err instanceof SyntaxError?'无法连接策划服务，请检查主机和 AI 设置。':err.message);
 }finally{
  clearInterval(tick);clearTimeout(timer);cancel.hidden=true;cancel.onclick=null;
  freeze.forEach(el=>el.disabled=false);
  form.querySelector('.grid').inert=false;$('#aiBrief').readOnly=false;$('#plan').removeAttribute('aria-busy');
  if(ready){
   preview();
   $('#plan').scrollIntoView({behavior:'smooth',block:'start'});
   toast(progress.textContent)
  }else syncPlanTools(fields());
 }
}
function fields(){
 const f=$('#edit'),d=Object.fromEntries(new FormData(f));
 for(const k of ['title','location','audience'])d[k]=d[k].trim();
 for(const k of ['capacity','duration','reminderMinutes'])d[k]=Number(d[k]);
 d.style=tempStyle;if(e.id)d.id=e.id;
 if(fitsPlan(d,stagedPlan))d.aiPlan=stagedPlan;
 return d;
}
function valid(d){
 return d.title&&d.location&&d.audience&&Number.isInteger(d.capacity)&&d.capacity>=1&&d.capacity<=80&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(d.start)&&Number.isFinite(stamp(d))&&new Date(stamp(d)+8*3600000).toISOString().slice(0,16)===d.start&&d.start.slice(11,16)>='00:30'&&Number(d.start.slice(11,13))*60+Number(d.start.slice(14,16))+d.duration<1440;
}
function preview(){
 const d=fields();syncPlanTools(d);artdesk.paint(d);if(!valid(d))return;
 const fork=e.id&&locked()&&changedScope(d);
 $('#edit button[type=submit]').textContent=fork?'另建空名单活动 →':e.id?'更新策划案 →':'保存活动与报名表 →';
 $('#overview h1').textContent=d.title;$('#overview .brief small').textContent=dateLine(d)+'　 ·　'+d.location;
 $('.card .chip').textContent='草稿 · 尚未保存';
 $('#plan').innerHTML=planBodyFor(fork?{...d,id:undefined}:d);
}
function planBodyFor(d){const saved=e;e=d;try{return planBody()}finally{e=saved}}
function changed(next){
 const leaving=dirty||(![0,1].includes(next)&&artdesk.unsaved());
 if(leaving&&!confirm('活动或主图还未保存，放弃修改吗？'))return false;
 if(leaving)artdesk.clear();
 dirty=false;return true
}
function redraw(){
 clearTimeout(debounce);tempStyle=e.style;dirty=false;render();window.scrollTo(0,0)
}
async function update(){
 const d=fields();
 if(!valid(d))throw Error('请填完整设定，开始时间不早于 00:30，活动须在当天结束');
 if(!d.aiPlan&&(stagedPlan||$('#aiBrief').value.trim())){
  $('#aiGenerate').focus();
  throw Error('请重新生成 AI 策划案，或点击「改用基础方案」后保存。');
 }
 if(e.id&&online){
  const before=await api('/'+e.id);
  if(!before.admin)throw Error('请重新登录后再试');
  if(changedScope(before.event)||before.event.scopeVersion!==e.scopeVersion)throw Error('其他页面已修改该场次，请从“我的活动”重新打开');
  people=before.people;
  if(before.event.scopeLocked)e.scopeLocked=true;
 }
 try{await saveEvent(d)}catch(err){
  if(err.code!=='EVENT_SCOPE_LOCKED')throw err;
  e.scopeLocked=true;
  return box('保留原场，另建活动',`<p>「${esc(e.title)}」已有报名记录。原名单、签到、主图、预算和回执将留在原场。原场的报名开关不变。</p>
   <div class="note pad"><b>${esc(d.title)}</b><br>${dateLine(d)}<br>${esc(d.location)}</div>
   <p>新活动使用独立编号${online?'和报名链接':''}，报名与签到均从零开始。须单独通知参与者重新报名。仅可带入为这份新设定刚生成的主图。</p>
   <div class="row">${button('fork','新建活动 · 空名单','primary')}${button('close','返回编辑','small')}</div>`)
 }
 redraw();toast(e.posterVersion?'主图与活动已保存':e.aiPlan?'AI 策划案与活动已保存':'活动已保存 · 可继续生成主图');(e.posterVersion?$('.artframe'):$('#plan')).scrollIntoView({behavior:'smooth',block:'start'});
 return true
}
async function forkEvent(){
 const source=fields(),d={...source};delete d.id;
 if(!source.id||!valid(d)||!changedScope(d)||!locked())throw Error('请返回编辑，核对新场次设定');
 if(stamp(d)<=Date.now())throw Error('请返回编辑，为新活动选择未来时间');
 d.description=plan(d).desc;
 const freshArt=artdesk.prepareFork(source,d);
 if(online){
  const r=await api('',d);
  e=r.event;people=[];link=r.url;put('current',e.id)
 }else{
  e={...d,id:token(),closed:false};people=[];link='';saveLocal()
 }
 if(freshArt)await artdesk.commit(e,source);else artdesk.clear();
 modal.close();$('#alerts').hidden=true;tab=0;redraw();
 toast('已新建独立活动 · 空名单'+(e.posterVersion?'，已保存新主图':'，请生成本场主图'))
}
async function register(f){
 const d=Object.fromEntries(new FormData(f));d.name=d.name.trim();d.consent=!!d.consent;
 if(!d.name||!d.consent||!/^[0-9]{6,12}$/.test(d.contact))throw Error('请填写昵称、签到码与授权');
 if(/^1[3-9][0-9]{9}$/.test(d.contact)||/^1[3-9][0-9]{9}$/.test(d.name))throw Error('请勿填写手机号，请使用昵称与本场专用数字码');
 if(signupState(guestId?guestCount:people.length))throw Error(signupState(guestId?guestCount:people.length));
 let remember=!!d.remember;delete d.remember;
 if(online){
 const result=await api('/'+e.id+'/join',{...d,scopeVersion:e.scopeVersion||''});
 if(guestId){visitor=result.person;ticket=result.ticket;guestCount=result.count;rememberTicket(remember);guestView();return}
 await sync(e.id)
 }else{
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(e.id+'|'+d.contact)))).join('.');
 const row=checkLocalScope(e.id);people=row.people;e=row.e;
 if(signupState(people.length))throw Error(signupState(people.length));
 if(people.some(r=>r.digest===digest||r.contact===d.contact))throw Error('签到码已使用，请更换或确认是否重复报名');
 people.push({id:token(),name:d.name,contact:d.contact.slice(-4),digest,checked:false,reminded:false});saveLocal()
 }
 modal.close();render();toast('报名成功')
}

async function action(a,id){
 if(dirty&&a==='budget'||['png','pngPlain','inspect25'].includes(a)&&e.id&&(dirty||artdesk.unsaved()))throw Error('请先保存活动与主图，确保海报内容和报名页一致');
 switch(a){
 case 'aiGenerate':await generatePlan();break;
 case 'planReset':
  if((stagedPlan||$('#aiBrief').value.trim())&&!confirm('清除当前草稿的 AI 方案和补充要求，改用本地基础方案？保存后才会更新报名页。'))return;
  stagedPlan=null;$('#aiBrief').value='';$('#aiProgress').textContent='';$('#aiProgress').className='';
  dirty=true;preview();break;
 case 'savePlan':if($('#edit').reportValidity()&&await update()&&id==='1'){tab=1;redraw()}break;
 case 'tab':if(changed(Number(id))){tab=Number(id);redraw()}break;
 case 'new':if(changed()){fresh();$('#edit [name=title]').select()}break;
 case 'fork':await forkEvent();break;
 case 'records':await records();break;
 case 'open':if(changed()){await sync(id);modal.close();$('#alerts').hidden=true;tab=0;redraw()}break;
 case 'delete':
  if(!confirm('永久删除这场活动及其全部报名和小结？'))return;
  if(online)await api('/'+id+'/delete',{});else{let all=get('records',{});delete all[id];put('records',all)}
  await artdesk.remove(id);del('memo:'+id);del('rate:'+id);del('receipt:'+id);if(e.id===id)fresh();modal.close();toast('本场活动已删除');break;
 case 'refresh':await sync(e.id);render();toast('名单已刷新');break;
 case 'guide':
  box('从策划到复盘',`<p><b>01　活动策划</b>　修改主题后按关键词推荐形式，未匹配时默认手作，可手动更换。确认地点和日期，可填写策划要求，点「AI 生成策划案」预览并核对执行方案、预算与物料。保存后同步报名页、海报副标题和招募文案。更改设定后请重新生成。未接通 AI 时可使用基础方案。</p><p><b>02　海报文案</b>　系统按主题、集合地点识别建筑，手工指定优先。检查建筑名，可补充立面与轮廓。点「AI 生成主图」向已配置的模型请求新图。配色仅调整版面。确认主图后保存活动，同步至报名页。变更标题或地点请重新核对并生成对应主图。正式发布前请确认建筑、场地与集合安排。</p><p><b>03　报名签到</b>　打开报名页试填昵称和签到码。参与者刷新可恢复回执。主办端可暂停报名、测试提醒、按昵称筛选签到。活动后先导出小结，再清空名单。离线版仅支持本机报名与页面提醒。</p><p><b>04　活动小结</b>　签到并填写作品数、费用和匿名反馈。保存小结后清空本场报名。</p><div class="note pad">需要手机报名时，在工作台首页开启「手机扫码」，仅限可信局域网。关闭回执页后，请通过日历接收提醒。</div>`);break;
 case 'close':modal.close();break;
 case 'artCreate':await artdesk.create();break;
 case 'artImport':artdesk.importForm();break;
 case 'artAccept':await artdesk.accept();break;
 case 'artConfig':await artdesk.settings();break;
 case 'artAuto':artdesk.reset();break;
 case 'artBack':artdesk.restore();break;
 case 'artReload':artdesk.clear();artdesk.attach(e);artdesk.paint(e);break;
 case 'artSave':
  if(tab===0){if($('#edit').reportValidity())await update()}
  else{await saveEvent({...e});redraw();toast('主图与活动已保存')}
  break;
 case 'style':
  tempStyle=Number(id);
  if(tab===0){dirty=true;preview();document.querySelectorAll('.swatch').forEach(x=>x.classList.toggle('chosen',x.dataset.id===id));toast('配色已预览，请保存活动设定')}
  else{const d={...e,style:tempStyle};if(e.id&&!artdesk.unsaved())await saveEvent(d);else e=d;render()}
  break;
 case 'zoom':if(artdesk.ready()){box('海报预览','<canvas class="art" id="zoom"></canvas>');artdesk.output($('#zoom'),tab===0?fields():e,2)}break;
 case 'networkHelp':box('手机扫码报名',localGuide());break;
 case 'networkRefresh':
  await refreshPosterURL();
  if(!isLAN())throw Error('手机扫码尚未开启，请在工作台选择并启用局域网地址');
  modal.close();if(tab===1)render();toast('已更新局域网报名链接，下载前请试扫');break;
 case 'png':case 'pngPlain':case 'inspect25':await exportPoster(a);break;
 case 'txt':download('\uFEFF'+copies().map((s,i)=>['活动招募','社群短帖','行前提醒'][i]+'\n'+s).join('\n\n')+'\n\n'+(e.aiPlan?'AI 辅助生成':'本地基础方案')+' · 发布前请核实内容','宣传与提醒.txt');break;
 case 'plan':{
  const d=fields();
  if(!valid(d))throw Error('请先补全活动设定');
  if(!d.aiPlan&&(stagedPlan||$('#aiBrief').value.trim()))throw Error('请重新生成 AI 策划案或改用基础方案后导出');
  if(e.id&&locked()&&changedScope(d))delete d.id;
  download(documentHTML('活动策划案'+(dirty||!d.id?' · 草稿':''),planHTML(d)),'活动策划案.html','text/html;charset=utf-8');break
 }
 case 'report':
  if(!$('#memo').reportValidity())return;
  if(online){await sync(e.id);$('#report').innerHTML=report(get('memo:'+e.id,{}))}
  download(documentHTML('活动小结',$('#report').innerHTML),'活动小结.html','text/html;charset=utf-8');break;
 case 'print':if(!$('#memo').reportValidity())return;window.print();break;
 case 'copy':await copy(copies()[Number(id)]);break;
 case 'link':await copy(link);break;
 case 'join':box('现场报名',joinForm());break;
 case 'paper':download(documentHTML('单人报名表',paperForm(e)),'活动报名表.html','text/html;charset=utf-8');break;
 case 'calendar':download(calendar(e),'活动提醒.ics','text/calendar;charset=utf-8');break;
 case 'test':
  if(began())throw Error('活动已开场，行前提醒已结束');
  if(!people.length)throw Error('请先报名再测试');
  if(online){await api('/'+e.id+'/test',{});toast('已触发测试，约 5 秒后查看报名回执页')}
  else{render()}
  showReminder(true);break;
 case 'retry':location.reload();break;
 case 'forget':
  if(!confirm('仅删除本机保存的私有回执，报名名额不会释放，之后如要取消请联系主办方。继续吗？'))return;
  resetVisitor();location.reload();break;
 case 'cancel':{
  if(!ticket||began()||visitor?.checked)throw Error('请联系主办方调整报名');
  if(!confirm('取消本场报名并立即释放名额？原回执将永久失效。'))return;
  await api('/'+e.id+'/cancel',{ticket});resetVisitor();
  guestCount=Math.max(0,guestCount-1);guestView();toast('已取消报名。请同步删除已导入的日历提醒。');break
 }
 case 'pause':{
  if(began())throw Error('已开场，无法恢复报名');
  if(online){await api('/'+e.id+'/close',{closed:!e.closed});await sync(e.id)}
  else{e.closed=!e.closed;saveLocal()}
  refreshRoster();toast(e.closed?'已暂停报名，已报名者仍可签到':'已恢复报名');break
 }
 case 'budget':{
 const prices=plan(e).expenses.slice(0,6);
 box('本场预算单价',`<p>仅保存在当前浏览器。价格为整数元，数量随人数调整，机动金按小计 10% 向上取整。</p><form id="rates"><div class="grid">${prices.map(([name,n,v],i)=>`<label>${esc(name)} × ${n}<input type="number" name="unit${i}" step="1" min="0" max="100000" required value="${v}"></label>`).join('')}</div><div class="spread">${button('resetBudget','恢复预估','small')}<button type="submit" class="primary">保存单价</button></div></form>`);break
 }
 case 'resetBudget':del('rate:'+e.id);modal.close();render();$('#plan').scrollIntoView({block:'end'});break;
 case 'dismiss':$('#alerts').hidden=true;break;
 case 'notify':if(!window.Notification)throw Error('浏览器不支持通知，请使用页面提醒或日历');toast((await Notification.requestPermission())==='granted'?'通知已允许':'未开启通知，页面提醒仍然可用');break;
 case 'clear':{
  const archive=finished();
  if(!confirm(archive?'清理本场的昵称、签到码和回执？仅保留匿名报名、到场及提醒人数，仍可导出小结。':'活动尚未结束。继续将清空报名、签到与到场统计，回执将失效。若需保留匿名统计，请在活动结束后清理。'))break;
  if(online){await api('/'+e.id+'/clear',{archive});await sync(e.id)}
  else{
   if(archive&&people.length)e.attendance={enrolled:people.length,arrived:checked(),reminded:people.filter(p=>p.reminded).length};
   people=[];saveLocal()
  }
  render();toast(e.attendance?'已清理名单，匿名统计保留在活动小结中':'已清空本场报名')
  break
 }
 case 'check':case 'remove':{
  const p=people.find(x=>x.id===id);if(!p)throw Error('请刷新名单');
  if(a==='remove'&&!confirm('移除该报名并释放名额？'))return;
  if(online){await api('/'+e.id+'/modify',a==='check'?{id,checked:!p.checked}:{id,remove:true});await sync(e.id)}
  else{if(a==='check')p.checked=!p.checked;else people=people.filter(x=>x.id!==id);saveLocal()}
  refreshRoster();break
 }
 }
}
let debounce;
document.addEventListener('input',ev=>{
 if(ev.target.id==='building'||ev.target.id==='features')artdesk.updateInput(ev.target.id);
 if(ev.target.id==='find'||ev.target.id==='pending'){filterList();$('#rows').scrollTop=0}
 if(ev.target.form?.id==='edit'){
  dirty=true;if(ev.target.name==='title')$('#edit [name=kind]').value=infer(ev.target.value);
  $('#aiProgress').textContent='';$('#aiProgress').className='';
  clearTimeout(debounce);debounce=setTimeout(()=>{if($('#edit'))preview()},160)
 }
 if(ev.target.form?.id==='memo'){
  if(!$('#memo').checkValidity())return;const data=Object.fromEntries(new FormData($('#memo')));if(e.id)put('memo:'+e.id,data);
  $('#report').innerHTML=report(data);
 }
});
document.addEventListener('click',async ev=>{
 const btn=ev.target.closest('[data-do]');if(!btn||loading)return;
 loading=true;try{await action(btn.dataset.do,btn.dataset.id)}catch(err){error(err)}finally{loading=false}
});
document.addEventListener('submit',async ev=>{
 if(!['edit','registration','rates'].includes(ev.target.id))return;
 ev.preventDefault();if(loading)return;loading=true;
 try{if(ev.target.id==='edit')await update();else if(ev.target.id==='registration')await register(ev.target);else if(ev.target.id==='rates'){
 if(!e.id||dirty)throw Error('请先保存活动设定');
 const rates=Array.from(new FormData(ev.target).values(),Number);
 if(!rates.every(n=>Number.isInteger(n)&&n>=0&&n<=100000))throw Error('请输入 0 至 100000 元的整数');
 put('rate:'+e.id,rates);modal.close();render();$('#plan').scrollIntoView({block:'end'});toast('单价已保存到当前浏览器')
 }}
 catch(err){error(err)}finally{loading=false}
});
async function init(){
 if(guestId){
  $('#back').hidden=true;$('#guide').hidden=true;
  try{
   if(!/^[a-zA-Z0-9_-]{8,64}$/.test(guestId))throw Error('报名链接无效');
   const r=await api('/'+guestId);e=r.event;guestCount=r.count;ticket=readTicket();if(ticket)await poll();if(!visitor&&!ticket&&!view.innerHTML.trim())guestView()
  }catch(err){view.innerHTML='<div class="card">'+esc(err.message)+'</div>'}
 }else{
  if(online){try{await api()}catch(err){if(err.status===403){view.innerHTML='<section class="card">管理员登录已过期。'+button('retry','重新登录','primary')+'</section>';return}if(!['localhost','127.0.0.1'].includes(location.hostname)){view.innerHTML='<div class="card">请使用本次活动的完整报名链接或二维码。</div>';return}view.innerHTML='<section class="card">无法连接主办服务，请双击桌面图标重新连接。'+button('retry','重试','primary')+'</section>';return}}
  const site=(new URLSearchParams(location.search).get('site')||'').trim();
  if(site&&site.length<=60&&!/[\x00-\x1f\x7f<>]/.test(site)){
   e={...newDraft(),title:[...site].slice(0,23).join('')+'建筑漫步',audience:'街区文化爱好者'};
   redraw();artdesk.setSite(site);dirty=true;
   history.replaceState({},'',location.pathname);
   toast('已新建地点草稿，请核对时间和名额，并填写实际集合点')
  }else{
   const id=get('current');if(id)try{await sync(id)}catch{del('current')}
   redraw()
  }
 }
 setInterval(poll,5000)
}

// 活动主图只在明确请求时生成，预览、配色、导出均复用已解码的同一张图。
const artdesk=(()=>{
 const availability=()=>typeof Heritage!=='undefined'&&!!Heritage;
 const auto=d=>{
  if(!availability())return '';
  const direct=Heritage.detect(d.title);
  if(direct)return direct;
  if(!d.location)return '';
  return Heritage.detect(d.location)||''
 };
 const context=d=>JSON.stringify([d.id||'',d.title,d.location]);
 const identifier=d=>JSON.stringify([d.id||'',d.posterVersion||'']);
 const current=()=>$('#edit')?fields():e;
 let bound=null, generation=0, brief, guestCache;
 const encode=(d,b)=>JSON.stringify([context(d),b.topic.trim(),b.features.trim()]);
 const candidate=d=>brief?.image&&brief.image.signature===encode(d,brief)?brief.image:null;
 const usable=d=>brief&&!brief.pending&&!brief.blocked?candidate(d):null;
 const recordKey=d=>(online?'server':'local')+'-'+d.id;
 const labels={write:'put',read:'get',remove:'delete'};

 async function store(action,d,value){
  const db=await new Promise((ok,fail)=>{
   const req=indexedDB.open('moyi-event-art-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('posters');
   req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)
  });
  try{
   return await new Promise((ok,fail)=>{
    const tx=db.transaction('posters',action==='read'?'readonly':'readwrite');
    const table=tx.objectStore('posters'),key=recordKey(d);
    const task=action==='write'?table.put(value,key):table[labels[action]](key);
    tx.oncomplete=()=>ok(task.result);tx.onabort=()=>fail(tx.error);
   })
  }finally{db.close()}
 }
 async function decode(raw){
  if(!raw||!/^data:image\/(png|jpeg|webp);base64,/i.test(raw.url))throw Error('未收到有效主图');
  const img=new Image();img.src=raw.url;
  try{await img.decode()}catch{throw Error('主图解码失败，请重新生成')}
  if(!img.naturalWidth||!img.naturalHeight)throw Error('主图尺寸无效');
  return {...raw,img}
 }
 async function loadSaved(d){
  try{
   const r=await store('read',d);
   if(r&&r.version===d.posterVersion&&r.context===context(d))return r
  }catch{}
  if(online){
   const item=(await api('/'+d.id+'/poster')).poster;
   if(item&&item.version===d.posterVersion)return {...item,topic:item.building,features:''}
  }
  throw Error('本场主图未能读取，请重试或另生成一幅')
 }
 async function attach(d){
  const record=identifier(d);
  if(record===bound)return;
  bound=record;
  const seq=++generation;
  const b=brief={topic:auto(d),features:'',manual:false,image:null,blocked:false,pending:false,changed:false,msg:''};
  if(!d.posterVersion){if(!availability())b.msg='请从完整工作台打开生图组件。';return}
  b.pending=true;b.msg='正在读取活动主图…';
  try{
   const raw=await loadSaved(d);
   const image=await decode(raw);
   if(seq!==generation)return;
   b.topic=raw.topic||raw.building;b.features=raw.features||'';
   b.manual=!!raw.manual||b.topic!==auto(d);b.image={...image,signature:encode(d,b)};
   b.msg=''
  }catch(err){b.msg=err.message;b.blocked=true}
  finally{if(seq===generation){b.pending=false;paint(current(),true)}}
 }
 function form(){
  return `<div class="arttools">
   <div class="arttitle"><label for="building">历史建筑</label>${button('artConfig','生图设置','lite')}</div>
   <div class="artline"><datalist id="sites24">${(window.Heritage?.catalog||[]).map(n=>'<option value="'+esc(n)+'"></option>').join('')}</datalist><input id="building" list="sites24" maxlength="60" value="${esc(brief.topic)}" autocomplete="off" placeholder="输入建筑名称" aria-describedby="artHelp">${button('artCreate','生成主图','accent')}</div>
   <div class="artextra"><button type="button" class="lite" data-do="artAuto">按主题识别</button><details ${brief.features?'open':''}><summary>补充建筑特征</summary>
   <label><textarea id="features" rows="2" maxlength="180" placeholder="选填，例如三角转角、红砖墙和拱窗">${esc(brief.features)}</textarea></label></details></div>
   <small id="artHelp"></small>
   <div class="artextra">${button('artImport','导入 AI 主图或第 22 题原画','lite')}<small>导入免费 · 新绘用 1 张额度</small></div>
   <div class="artmessage" role="status" id="artMessage"></div>
   <div id="artActions" class="artline"></div>
  </div>`
 }
 function paint(d,sync=false){
  const canvas=$('#poster');if(!canvas||guestId||!brief)return;
  const b=brief;
  if(!b.manual)b.topic=auto(d);
  if(sync||!b.manual)$('#building').value=b.topic;
  if(sync){$('#features').value=b.features;$('#features').closest('details').open=!!b.features}
  const img=usable(d),previous=candidate(d);
  const help=$('#artHelp'),msg=$('#artMessage'),actions=$('#artActions');
  const inferred=auto(d),manual=b.manual&&b.topic.trim()!==inferred;
  help.textContent=!b.topic.trim()?'请手动输入建筑名称。':manual?(inferred?'主题识别为「'+inferred+'」，使用上方指定建筑。':'使用上方指定建筑。'):(inferred?'已按活动主题或地点识别。':'请手动输入建筑名称。');
  const generating=b.pending&&b.creating;
  for(const c of document.querySelectorAll('#building,#features,[data-do="artAuto"],[data-do="artConfig"],[data-do="artCreate"],[data-do="artImport"]'))c.disabled=b.pending;
  const controls=document.querySelectorAll('[data-do="png"],[data-do="pngPlain"],[data-do="inspect25"],[data-do="zoom"]');
  const ready=!!img&&valid(d);
  for(const c of controls){if(c.tagName==='BUTTON')c.disabled=!ready;c.setAttribute('aria-disabled',String(!ready))}
  $('#posterScope').innerHTML=posterScope();
  $('#posterScope').classList.toggle('local-link',!!link&&!isLAN());
  $('[data-do="artCreate"]').textContent=generating?'创作中…':img?'再生成一幅':'AI 生成主图';
  actions.replaceChildren();
  msg.classList.toggle('warn',!!b.blocked);
  msg.classList.toggle('busy',!!b.pending);
  if(b.msg)msg.textContent=b.msg;
  else if(img)msg.textContent=img.building+' · '+img.style+(b.changed||!d.id?' · 主图待保存，报名页尚未更新':dirty?' · 主图已保存，活动设定待更新':' · 主图已保存');
  else msg.textContent=b.image?'信息已更改，请重新导入或生成对应主图。':'可导入有权使用的 AI 建筑图，导出时保留 AI 标识。';
  if(b.blocked&&previous)actions.innerHTML=button('artBack','恢复上一幅','small');
  if(b.blocked&&d.posterVersion&&!previous)actions.innerHTML=button('artReload','重读已保存主图','small');
  if(img&&(b.changed||dirty))actions.innerHTML=button('artSave',d.id?'保存并更新活动':'保存活动与主图','small primary flex');
  if(!valid(d)){canvas.hidden=true;return}
  canvas.hidden=false;
  poster(canvas,d,!dirty&&isLAN()?link:'',2,img||{status:b.pending?(generating?'正在创作建筑主图':'正在读取主图'):b.blocked?'主图尚未就绪':b.topic.trim()?'请导入或生成主图':'请先指定历史建筑'});
 }
 function updateInput(target){
  const b=brief;
  if(target==='building')b.manual=true;
  b.topic=$('#building').value;b.features=$('#features').value;
  b.msg='';b.blocked=false;
  paint(current())
 }

 function setSite(site){
  brief.topic=site;brief.manual=true;brief.msg='';paint(current(),true)
 }
 function importForm(){
  if(brief.pending)return;
  const d=current();
  if(!valid(d))throw Error('请先填好活动主题、时间、集合地点及名额，再导入主图');
  box('导入已有 AI 建筑图',`<p>可选择第 22 题的原画，或有权用于本场活动的 AI 建筑图。图片在本机处理，导入不消耗生图额度。</p>
   <label>图中建筑名称<input id="importBuilding" maxlength="60" required value="${esc(brief.topic)}" placeholder="请核对实际建筑名称"></label>
   <label class="upload24">选择 JPG、PNG 或 WebP，最多 14 MB<input type="file" accept="image/jpeg,image/png,image/webp" id="importArt"></label>
   <label class="upload24"><input type="checkbox" id="rights24">我有权使用此图，已核对建筑外观，并同意海报标注「AI生成」。</label>
   <small>保存后，报名页会展示压缩图。请保留原始文件与来源记录。</small>
   <div class="row pad">${button('artAccept','导入并预览','primary')}${button('close','取消','small')}</div>`)
 }
 async function accept(){
  const b=brief,d=current(),topic=$('#importBuilding').value.trim();
  if(!topic||/[\x00-\x1f\x7f]/.test(topic))throw Error('请填写图中建筑名称');
  const file=$('#importArt').files[0];
  if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size===0||file.size>14*1024*1024)throw Error('请选择有效的 JPG、PNG 或 WebP，最多 14 MB');
  if(!$('#rights24').checked)throw Error('请先确认图像权利和建筑外观');
  if(!valid(d))throw Error('请先补全活动设定');
  const assigned=auto({title:topic,location:''}),inferred=auto(d);
  if(assigned&&inferred&&assigned!==inferred&&!confirm('主题指向「'+inferred+'」，主图为「'+assigned+'」。确认用于本次活动？'))return;
  const seq=++generation;
  const url=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=()=>reject(Error('主图读取失败，请换一张图片'));
   reader.readAsDataURL(file)
  });
  const image=await decode({url,building:topic,style:'AI 主图 · 本地导入',sample:false});
  if(seq!==generation||!modal.open||b!==brief)return;
  const w=image.img.naturalWidth,h=image.img.naturalHeight;
  if(Math.min(w,h)<128||w*h>36000000||Math.max(w,h)/Math.min(w,h)>10)throw Error('请使用短边至少 128 像素、总像素不超过 3600 万的常规比例图片');
  b.topic=topic;b.manual=true;b.features='';b.changed=true;b.blocked=false;b.msg='';
  b.image={...image,signature:encode(d,b),createdFor:scopeKey(d)};
  modal.close();paint(d,true);toast('已导入主图，保存活动后更新报名页')
 }
 async function create(){
  const b=brief,d=current();
  if(b.pending)return;
  clearTimeout(debounce);
  if(!b.manual)b.topic=auto(d);
  if($('#edit'))preview();
  if(!valid(d))throw Error('请先补全活动时间、地点和主题');
  if(!b.topic.trim()){ $('#building').focus();throw Error('请先输入历史建筑名称') }
  if(!availability())throw Error('生图组件未载入，请从完整工作台打开');
  const topic=b.topic.trim(),features=b.features.trim(),seq=++generation;
  b.msg='正在准备建筑构图…';b.pending=true;b.creating=true;b.blocked=false;
  const edit=$('#edit');
  if(edit)edit.inert=true;
  paint(d);
  try{
   const [raw]=await Heritage.create({topic,features,count:1,kind:'poster',onProgress:m=>{
     if(seq===generation&&$('#artMessage'))$('#artMessage').textContent=String(m)
   }});
   const image=await decode(raw);
   if(seq!==generation)return;
   if(image.url===b.image?.url)throw Error('返回图与上一幅重复，请重新生成');
   if(auto({title:topic,location:''})&&auto({title:raw.building,location:''})&&auto({title:topic,location:''})!==auto({title:raw.building,location:''}))throw Error('生成建筑与指定名称不一致，请检查建筑特征');
   b.image={...image,building:raw.building||topic,style:raw.style||'建筑插画',sample:false,signature:encode(d,b),createdFor:scopeKey(d)};
   b.msg='';b.changed=true
  }catch(err){
   b.msg='本次未生成新图。'+(err.message||'请检查设置后重试')+(d.posterVersion?' 已保存的报名页未变。':'');b.blocked=true
  }finally{
   if(edit)edit.inert=false;
   b.pending=false;b.creating=false;
   if(seq===generation)paint(current())
  }
 }
 function imageData(img){
  // Canvas only contains decoded pixels. It drops the prompt, metadata and original file name.
  const c=document.createElement('canvas');
  // Match poster_store.check_jpeg's pixel limit as well as the preview's long edge.
  // Round down so a near-square image cannot cross the limit through rounding.
  const w=img.naturalWidth,h=img.naturalHeight;
  const q=Math.min(1,2160/Math.max(w,h),Math.sqrt(4500000/(w*h)));
  c.width=Math.floor(q*w);c.height=Math.floor(q*h);
  if(Math.min(c.width,c.height)<128)throw Error('主图短边不足 128 像素，请换用更清晰的常规比例图片');
  const x=c.getContext('2d');x.fillStyle='#fffefa';x.fillRect(0,0,c.width,c.height);
  x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);
  for(const quality of [.95,.88,.78]){
   const jpeg=c.toDataURL('image/jpeg',quality);
   if(!jpeg.startsWith('data:image/jpeg;base64,'))throw Error('当前浏览器未能导出 JPEG，请换用新版 Edge 或 Chrome');
   const encoded=jpeg.split(',')[1];
   if(encoded&&encoded.length<=4000000)return encoded
  }
  throw Error('主图过大，未保存，请换一幅')
 }
 function prepareFork(source,d){
  const img=usable(source);
  if(!brief?.changed||!img||img.sample||img.createdFor!==scopeKey(d))return false;
  if(online)d.poster={building:img.building,style:img.style||'建筑插画',sample:false,image:imageData(img.img)};
  else d.posterVersion=token();
  return true
 }
 function prepare(d){
  if(!brief)return;
  const image=usable(d);
  if(brief.pending)throw Error('主图加载中，请稍候');
  const same=d.id&&d.title===e.title&&d.location===e.location;
  if(!image){
   if(!same&&e.posterVersion&&!confirm('新主题尚无对应主图，保存后将移除原报名页图片。继续吗？'))return false;
   return true
  }
  if(!brief.changed&&same)return true;
  if(online){
   d.posterVersion=e.posterVersion||'';
   d.poster={building:image.building,style:image.style||'建筑插画',sample:!!image.sample,image:imageData(image.img)}
  }else{d.posterVersion=token()}
  return true
 }
 async function commit(d,source){
  const img=usable(source);
  if(!d.posterVersion){
   if(d.id)try{await store('remove',d)}catch{}
   if(img&&online){brief.msg='主图未写入，请检查本机服务版本';brief.blocked=true}
   return
  }
  if(!img)return;
  bound=identifier(d);
  const b=brief;
  b.changed=false;b.msg='';img.signature=encode(d,b);
  const data={context:context(d),version:d.posterVersion,topic:b.topic.trim(),features:b.features.trim(),
    manual:b.manual,url:img.url,sample:!!img.sample,building:img.building,style:img.style};
  try{await store('write',d,data)}
  catch{b.msg=online?'主图已同步。当前浏览器无法保存原图，请先下载海报。':'本机无法持久化主图，请先下载 PNG。'}
 }
 function clear(){bound=null;generation++}
 function restore(){brief.blocked=false;brief.msg='';paint(current())}
 function reset(){brief.manual=false;brief.features='';brief.msg='';brief.blocked=false;paint(current(),true)}
 function output(canvas,d,scale,withQR=!dirty&&isLAN()){
  const img=usable(d);
  if(!img)throw Error('请先导入或生成与当前主题匹配的主图');
  poster(canvas,d,withQR&&isLAN()?link:'',scale,img)
 }
 async function guest(d){
  const canvas=$('#poster');if(!canvas)return;
  canvas.hidden=true;
  if(!d.posterVersion)return;
  try{
   if(!guestCache||guestCache.version!==d.posterVersion){
    const p=(await api('/'+d.id+'/poster')).poster;
    if(!p||p.version!==d.posterVersion)return;
    guestCache=await decode(p)
   }
   if(canvas.isConnected&&e.posterVersion===guestCache.version){
    poster(canvas,d,'',2,guestCache);canvas.hidden=false
   }
  }catch{}
 }
 function ready(){return !!usable(current())}
 return {attach,form,paint,prepare,prepareFork,commit,clear,create,updateInput,restore,reset,output,guest,ready,importForm,accept,setSite,
  unsaved:()=>brief?.changed&&!!usable(current()),
  remove:id=>store('remove',{id}).catch(()=>{}),
  settings:()=>{if(!availability())throw Error('生图组件未载入');return Heritage.configure()}}
})();


init();
