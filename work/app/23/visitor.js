'use strict';
const by=id=>document.getElementById(id), to=(id,str)=>by(id).textContent=str, on=(id,fn)=>by(id).onclick=fn;
const escapeText=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let current=0,en=0,answer=null,logs=[],speed=1,talking=false,rec=null,session=0;
let pending=null,historySnapshot=[];
const T=(cn,eng)=>en?eng:cn, code=n=>String(n).padStart(2,'0'), tip=t=>to('notice',t);
const numLink=n=>'<a href="'+refs[n][1]+'" target="_blank" rel="noopener noreferrer" title="'+escapeText(refs[n][0])+'">['+code(n)+']</a>';
const refTitle=n=>'<a href="'+refs[n][1]+'" target="_blank" rel="noopener noreferrer">['+code(n)+'] '+escapeText(refs[n][0])+' ↗</a>';
const questions=[
 ['谁建的？','Who built it?','date who'],['原来做什么？','Original use?','use'],['哪年建成？','When was it built?','date'],['在哪条街？','Where is it?','addr'],['建筑风格？','Architectural style?','style'],['开馆或开业时间？','When did it open?','opening'],['由谁设计？','Who designed it?','design'],['发生过什么？','What happened here?','event'],['怎样修缮？','Restoration?','restore'],['什么时候停用？','When did it close?','end'],['有几座塔？','How many pagodas?','tower'],['哪段时间住过？','Who lived here?','live'],['几层楼？','How many floors?','level'],['多长？','How long?','length'],['面积多大？','What is the area?','area'],['文保信息？','Protected status?','protect']
];
// Where several different dates or numbers occur, offer explicit follow-ups
// from the active site's archive. The normal parser must still resolve them.
const siteQuestions={
  0:[['地面上几层？','How many floors above ground?','level'],['保留了多少座楼梯？','How many staircases were retained?','stairs']],
  1:[['会议是哪年举行的？','When was the conference held?','event'],['原公寓何时落成？','When was the building completed?','date'],['纪念馆何时开馆？','When was the memorial opened?','opening']],
  2:[['馆藏有多少件？','How many graded items?','collection'],['主持修建了哪条铁路？','Which railway did he work on?','rail']],
  6:[['老站哪年停用？','When did the station close?','end']],
  9:[['处长是谁？','Who was the director?','director'],['旧址何时被炸毁？','When was it destroyed?','restore']]
};
function renderCatalog(){
 const q=by('search').value.trim().toLowerCase().replace(/\s/g,'');
 by('lookupAI').disabled=!q;
 let list='',group=-1,hitCount=0;
 sites.forEach((s,i)=>{
  const found=q?s.facts.filter(f=>f.t.some(t=>t.toLowerCase().replace(/\s/g,'').includes(q))):[]; if(q&&!found.length&&![...s.alias,...s.street,...s.tag].join('|').toLowerCase().replace(/\s/g,'').includes(q))return;hitCount++;
  const g=i<10?0:i<18?1:2;
  if(group!==g){list+='<h3>'+[T('重点建筑 · 10','Featured · 10'),T('补充档案 · 08','Archives · 08'),T('街道补记','Street notes')][g]+'</h3>';group=g}
  list+='<button class="site '+(i===current?'sel':'')+'" data-site="'+i+'" aria-pressed="'+(i===current)+'"><span>'+code(i+1)+'</span><div>'+escapeText(s.name[en])+'<small>'+escapeText(found.length?(found[0].t[en].slice(0,74)+(found[0].t[en].length>74?"…":"")):i<10?s.tag[en]:s.street[en])+'</small></div></button>';
 });
 by('catalog').innerHTML=list?(q?'<div class="resultCount">'+T('本地匹配 '+hitCount+' 处 · 点击查看史料',hitCount+' local matches · Select a site')+'</div>':'')+list:'<p class="noMatch">'+T('本地没有文字匹配。点上方「AI 查资料」试试按含义查找。','No exact matches. Try AI search above to look for related records.')+'</p>';
}
const noEvidence=()=>T('暂无确切资料。当前档案无法确认这个问题，试试推荐问题或查阅史料索引。','No verified information is available for this question. Try a suggested question or check the source index.');
// Each milestone points to an existing bilingual entry with its own source.
const timelines={
 0:[[1,'动工与落成','Construction'],[5,'保护历程','Heritage status'],[4,'修缮后开业','Hotel opening']],
 1:[[0,'公寓落成','Apartment building'],[1,'会议召开','Conference'],[3,'纪念馆开放','Memorial opening']],
 6:[[4,'建站与启用','Station opening'],[5,'铁路全线通车','Full railway service'],[6,'现存站房落成','Present station building'],[1,'老站停用','Closure']],
 7:[[1,'始建','Construction began'],[3,'落成与图书馆迁入','Completion and library move'],[0,'今日用途','Present use']]
};
function localYears(q,items,follow=false){
 if(!/多少年|几年|多久|年差|早晚|相隔|相差|how many years|how long|years apart/i.test(q))return null;
 if(!follow&&!/动工|开工|建造|始建|建设|施工|修缮|建成|build|construct|complete|restore/i.test(q))return null;
 if(!items.some(f=>/动工|开工|始建|启动/.test(f.t[0]))||!items.some(f=>/落成|完工|建成|竣工/.test(f.t[0])))return null;
 const dates=[...new Set(items.flatMap(f=>f.t[0].match(/(?:18|19|20)\d\d(?= 年)/g)||[]).map(Number))].sort((a,b)=>a-b);
 return dates.length===2&&items.every(f=>!(/两说|争议/.test(f.t[0])))?dates:null;
}
function yearAnswer(a){
 const y=a.years;
 if(!Array.isArray(y)||y.length!==2||!y.every(n=>Number.isInteger(n)&&a.items.some(f=>f.t[en].includes(String(n))))||y[1]<=y[0])return '';
 const n=y[1]-y[0];
 return T('按年份计算，'+y[0]+' 年在前，'+y[1]+' 年在后，相隔 '+n+' 年。','By calendar year, '+y[0]+' came first, '+n+(n===1?' year':' years')+' before '+y[1]+'.');
}
function excerpt(a,f,i){
 const part=a.parts?.[i];
 if(a.partLang!==Number(en)||typeof part!=='string'||!part||!f.t[en].includes(part))return f.t[en];
 return part;
}
function renderAnswer(s){
 const waiting=!!pending, empty=answer.unknown;
 const crossSite=answer.items.some(f=>f.site!=null&&f.site!==current);
 const text=empty?'<p>'+(waiting?T('正在核对中英文史料与出处…','Checking bilingual records and their sources…'):noEvidence())+'</p>':answer.items.map((f,i)=>{
  const siteName=crossSite?'<strong>'+escapeText(sites[f.site??current].name[en])+'</strong> ':'';
  return '<p>'+siteName+escapeText(excerpt(answer,f,i))+' '+numLink(f.r)+'</p>';
 }).join('');
 const references=Array.from(new Set(answer.items.map(f=>f.r)));
 let status='';
 if(waiting){
  status='<div class="aiLine busy"><span>'+T('AI 查询中'+(empty?'':' · 先看本地匹配'),'Searching with AI'+(empty?'':' · Local results below'))+'</span><button id="endSearch">'+T('用本地结果','Use local results')+'</button></div>';
 }else if(answer.provider==='ai'){
  status='<div class="aiLine"><span>'+T('AI 史料问答','AI guide')+'</span><small>'+escapeText(answer.model)+'</small></div>';
 }else if(answer.provider==='local'){
  const reason=answer.manual?T('已选择本地检索','Local search selected'):T('AI 暂不可用 · 本地检索','AI unavailable · Local search');
  status='<div class="aiLine offline"><span>'+reason+'</span><button id="retryAI">'+T('重试 AI','Retry AI')+'</button></div>';
 }
 const timeline=!empty&&!waiting&&!crossSite&&timelines[current];
 const dates=timeline?'<button id="compareDates">'+T('核对年代','Compare dates')+'</button>':'';
 by('answer').innerHTML=status+'<h2>'+escapeText(answer.q||s.tag[en])+'</h2>'+(yearAnswer(answer)?'<p><strong>'+escapeText(yearAnswer(answer))+'</strong></p>':'')+text+'<div class="srcs">'+(references.length?'<b>'+T('出处','Sources')+'</b>'+references.map(refTitle).join(''):'')+dates+'<button id="allFacts">'+T('本站全部记录 →','All site records →')+'</button></div>';
 if(timeline)on('compareDates',()=>showPanel(s.name[en]+T(' · 年代对照',' · Timeline'),timeline.map(([index,zh,eng])=>{
  const fact=s.facts[index];
  return '<p><b>'+T(zh,eng)+'</b><br>'+escapeText(fact.t[en])+'<small>'+refTitle(fact.r)+'</small></p>';
 }).join('')));
 if(by('endSearch'))on('endSearch',()=>{const job=pending;job.controller.abort();finish(job,{...job.local,manual:true})});
 if(by('retryAI'))on('retryAI',()=>ask(answer.q,answer.origin,answer.lookup));
}
function draw(){
 const s=sites[current];
 document.documentElement.lang=en?'en':'zh-CN';
 for(const [id,label] of Object.entries({brand:T('街角有声','Old Town Audio'),library:T('史料索引','Sources'),lang:T('English','中文'),dir:T('建筑目录','Browse sites'),openNav:T('☰　目录与资料查询','☰　Browse & search'),next:T('下一站　→','Next　→'),counter:'JIANG’AN　/　'+code(current+1)+' – 19',placeName:s.name[en],history:T('提问记录','History')+' ('+logs.length+')',send:T('问 AI','Ask AI'),micLang:T('中','EN'),lookupAI:T('AI 查资料','AI search')}))to(id,label);
 by('question').placeholder=T('用中文或英文提问','Ask about a site');
 by('search').placeholder=T('搜索地点、人物或年代','Person, place or year');
 updateVoiceInfo();
 by('address').innerHTML=escapeText(s.street[en])+' '+numLink(s.ref);
 if(answer.unknown&&!pending){to("address",T("这条提问没有可确证的记录。","No matching record for this question."));to("placeName",T("未找到确切资料","No verified answer"));to("counter",T("当前浏览 · ","Browsing · ")+s.name[en])} renderCatalog();speakerLabel();renderAnswer(s);
 by('dir').title=T('跨建筑检索','Search all records');
 by('voice').setAttribute('aria-label',T('中文语音提问，切换 English 可用英语提问','Ask by voice in English'));
 by('question').setAttribute('aria-label',by('question').placeholder);
 by('search').setAttribute('aria-label',by('search').placeholder);
 by('dismiss').setAttribute('aria-label',T('关闭','Close'));
 by('closeNav').setAttribute('aria-label',T('关闭目录','Close sites'));
 by('speed').title=T('播放速度','Playback speed');
 to('exportCard',T('下载双语讲解','Bilingual notes'));
 to('summaryCount',recordCount+T(' 条双语记录 · '+(refs.length-1)+' 份出处',' records · '+(refs.length-1)+' sources'));
 on('allFacts',()=>{cancelInput();cancelSearch();stopVoice();answer={q:'',items:s.facts,unknown:false};draw()});
 let prompts=questions.filter(([cn,eg,tag])=>{if(tag==='date who'&&![0,4,5].includes(current))return false;if(tag==='date'&&[6,7,9].includes(current))return false;if(tag==='use'&&[0,1,2,6,8,9].includes(current))return false;return s.facts.some(f=>tag.split(' ').every(k=>f.keys.includes(k)))});
 const relevant=siteQuestions[current]||[];
 prompts=[...relevant,...prompts.filter(v=>!relevant.some(x=>x[2]===v[2]))];
 prompts=prompts.filter(v=>{const r=parseAsk(v[en],current,en);return !r.unknown&&r.current===current&&r.items.some(f=>v[2].split(' ').some(k=>f.keys.includes(k)))});
 prompts.sort((a,b)=>Number(b[2]==='addr')-Number(a[2]==='addr'));
 by('suggest').innerHTML=prompts.slice(0,4).map(x=>'<button>'+x[en]+'</button>').join('');
}
function cancelSearch(){
 if(!pending)return;
 clearTimeout(pending.timer);clearTimeout(pending.slow);
 pending.controller.abort();
 pending=null;
}
function pick(n){
 cancelSearch();cancelInput();stopVoice();current=n;
 answer={q:'',items:sites[n].facts.slice(0,3),unknown:false};
 by('nav').classList.remove('shown');tip('');by('search').value='';draw();
 if(innerWidth<=760)window.scrollTo(0,0);
}
function verifiedRecords(d){
 // Use identifiers to retrieve the exact local translations and source URLs.
 if(!d?.ok||!Number.isInteger(d.current)||!sites[d.current]||typeof d.unknown!=='boolean'||!Array.isArray(d.items)||d.unknown!==!d.items.length)throw Error('Invalid answer');
 const items=d.items.map(({site,index,r})=>{
  const f=sites[site]?.facts[index];
  if(!Number.isInteger(site)||!Number.isInteger(index)||!f||f.r!==r)throw Error('Source mismatch');
  return {...f,site,index};
 });
 return {current:d.current,items,en:d.en,years:d.years,parts:d.parts,partLang:Number(d.en),unknown:d.unknown,provider:'ai',model:typeof d.model==='string'?d.model.slice(0,70):''};
}
function finish(job,result){
 if(job!==pending)return;
 clearTimeout(job.timer);clearTimeout(job.slow);pending=null;tip('');
 if(!job.langChanged&&typeof result.en==='boolean')en=Number(result.en);
 answer={...result,q:job.q,en,origin:job.origin,lookup:job.lookup};
 current=answer.current;
 archiveAnswer(answer);logs.unshift(answer);logs=logs.slice(0,25);draw();
 if(job.read)speak();
}
async function ask(q,origin=current,lookup=false){
 q=q.trim();
 if(/sk-[\w-]{18,}|(?:^|\D)1[3-9]\d{9}(?!\d)|\S+@\S+\.\S+|[\x00-\x1f]/.test(q)){tip(T('请勿填写密钥、联系方式或换行。','Do not enter credentials or contact details.'));return}
 if(!q){tip(T('请输入问题或地名。','Enter a question or place.'));return}
 if(q.length>140){tip(T('问题较长，请缩短至 140 字以内。','Please shorten the question to 140 characters.'));return}
 if(pending?.q===q&&pending.origin===origin)return;
 cancelInput();cancelSearch();stopVoice();tip('');
 const previous=answer;
 const context=previous?.q&&!previous.unknown&&previous.current===origin&&!lookup?
   previous.items.slice(0,4).map(f=>[f.site??origin,f.index??sites[f.site??origin].facts.indexOf(f)]).filter(x=>x[1]>=0):[];
 const local={...parseAsk(q,origin,en),provider:'local'};
 local.years=localYears(q,local.items);
 if(!lookup&&local.unknown&&context.length&&/^(?:那|那么|它们|这两|and |how many years|how far apart|how about )/i.test(q)&&/相隔|相差|隔了|差了|years apart|how many years between/i.test(q)){
  const related=context.map(([site,index])=>({...sites[site].facts[index],site,index}));
  const years=localYears(q,related,true);
  if(years&&related.every(f=>f.site===origin))Object.assign(local,{items:related,years,unknown:false});
 }
 
 if(lookup&&local.unknown){
  const key=q.toLowerCase().replace(/\s/g,'');
  const found=sites.flatMap((s,site)=>s.facts.map((f,index)=>({...f,site,index}))).filter(f=>f.t.some(t=>t.toLowerCase().replace(/\s/g,'').includes(key))).slice(0,6);
  if(found.length)Object.assign(local,{current:found[0].site,items:found,unknown:false});
 }
 const controller=new AbortController();
 const job={q,origin,lookup,local,controller,timer:setTimeout(()=>controller.abort(),48000)};
 job.slow=setTimeout(()=>{if(pending===job)tip(T('AI 仍在核对史料，可先查看本地结果。','Still checking sources. Local results are available below.'))},8000);
 pending=job;answer=local;current=local.current;en=Number(local.en);
 by('search').value='';by('question').value='';
 by('search').blur();by('question').blur();by('nav').classList.remove('shown');
 draw();
 by('hero').scrollIntoView({block:'start'});
 try{
  const response=await fetch('/api/ai/guide',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q,current:origin,en:!!en,context}),signal:controller.signal});
  if(!response.ok)throw Error('Search unavailable');
  finish(job,verifiedRecords(await response.json()));
 }catch{finish(job,local)}
}
let clip=null,clipUrl='',audioJob=null,preparing=false,cachedVoice=null;
function audioStatus(text){to('audioStatus',text)}
function speakerLabel(){
 const busy=talking||!!pending?.read;
 by('player').classList.toggle('playing',talking&&!preparing);
 by('speak').setAttribute('aria-pressed',String(busy));
 const label=pending?T('▶　回答后播报','▶　Listen when ready'):answer?.q?T('▶　听回答','▶　Listen to answer'):T('▶　听讲解','▶　Listen');
 to('speak',busy?(preparing||pending?T('■　取消','■　Cancel'):T('■　停止朗读','■　Stop')):label);
}
function clearClip(){
 if(clip){clip.onerror=clip.onended=null;clip.pause();clip=null}
 if(clipUrl){URL.revokeObjectURL(clipUrl);clipUrl=''}
}
function stopVoice(){
 session++;
 if(pending)pending.read=false;
 if(audioJob)audioJob.abort();
 audioJob=null;clearClip();
 if(talking)window.speechSynthesis?.cancel();
 talking=preparing=false;audioStatus('');speakerLabel();
}
function narration(){
 const lang=en?'en-US':'zh-CN',records=[],parts=[];
 let previous=-1;
 for(const f of answer.items){
  const site=f.site??current,index=f.index??sites[site].facts.indexOf(f);
  if(site!==previous)parts.push(sites[site].name[en]+(en?'.':'。'));
  parts.push(excerpt(answer,f,records.length));records.push({site,index});previous=site;
 }
 if(yearAnswer(answer))parts.unshift(yearAnswer(answer));
 return {lang,records,text:answer.unknown?noEvidence():parts.join(en?' ':'')};
}
function playClip(source,token,fallback){
 if(token!==session)return;
 clearClip();
 const audio=new Audio();
 clip=audio;audio.playbackRate=speed;
 audio.onended=()=>{if(token===session&&clip===audio)stopVoice()};
 const failed=()=>{
  if(token!==session||clip!==audio)return;
  clearClip();fallback();
 };
 audio.onerror=failed;
 audio.src=typeof source==='string'?source:(clipUrl=URL.createObjectURL(source));
 audio.play().then(()=>{
  if(token!==session||clip!==audio)return;
  preparing=false;speakerLabel();audioStatus('');
 }).catch(failed);
}
function browserVoice(payload,token,backup=false){
 if(token!==session)return;
 const fail=()=>{
  if(token!==session)return;
  if(backup){backup=false;return loadVoice(payload,token)}
  stopVoice();
  audioStatus(T('播放失败，请再次点击朗读，或检查浏览器声音设置与语言包。','Audio unavailable. Tap Listen again or check your browser and language pack.'));
 };
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return fail();
 const voices=speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith(en?'en':'zh'));
 const voice=voices.find(v=>v.localService&&v.lang.toLowerCase()===payload.lang.toLowerCase())||voices.find(v=>v.localService)||voices[0];
 const sections=payload.text.split(/(?<=[。！？])|(?<=[.!?])\s+/).filter(s=>s.trim());
 function next(){
  if(token!==session)return;
  let text=sections.shift()?.trim();
  if(!text){stopVoice();return}
  if(text.length>190){
   const cut=Math.max(text.lastIndexOf(' ',186),text.lastIndexOf('，',186));
   const pos=cut>60?cut+1:185;sections.unshift(text.slice(pos));text=text.slice(0,pos);
  }
  const u=new SpeechSynthesisUtterance(text);u.lang=payload.lang;u.rate=speed;
  if(voice)u.voice=voice;
  u.onstart=()=>{if(token===session){preparing=false;speakerLabel();audioStatus(T('正在使用浏览器朗读','Using browser speech'))}};
  u.onend=next;u.onerror=fail;
  try{speechSynthesis.speak(u)}catch{fail()}
 }
 next();
}
async function loadVoice(payload,token){
 if(token!==session)return;
 if(cachedVoice?.text===payload.text&&cachedVoice.lang===payload.lang){
  playClip(cachedVoice.blob,token,()=>browserVoice(payload,token));
  return;
 }
 const controller=new AbortController();
 audioJob=controller;
 const timer=setTimeout(()=>controller.abort(),16000);
 try{
  const r=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal});
  if(!r.ok)throw Error('Narration unavailable');
  const blob=await r.blob();
  if(blob.size<=44)throw Error('Empty audio');
  if(token!==session)return;
  cachedVoice={lang:payload.lang,text:payload.text,blob};
  playClip(blob,token,()=>browserVoice(payload,token));
 }catch{browserVoice(payload,token)}
 finally{clearTimeout(timer);if(audioJob===controller)audioJob=null}
}
function speak(){
 cancelInput();tip('');
 if(talking||pending?.read){stopVoice();return}
 if(pending){pending.read=true;speakerLabel();audioStatus(T('查到结果后自动朗读。','The answer will play when ready.'));return}
 const token=++session,payload=narration();
 talking=preparing=true;speakerLabel();audioStatus(T('正在准备语音…','Preparing audio…'));
 if(!en&&!answer.q&&answer.items.length<=3&&location.protocol!=='about:'){
  playClip('audio/'+code(current+1)+'.wav',token,()=>browserVoice(payload,token));
 }else if(!en)browserVoice(payload,token);
 else if(yearAnswer(answer)&&window.speechSynthesis?.getVoices().some(v=>/^en/i.test(v.lang)))browserVoice(payload,token,true);
 else loadVoice(payload,token);
}
function micState(on){
 by('voice').classList.toggle('listening',on);
 by('voice').setAttribute('aria-pressed',String(on));
}
// Only the signed-in PC can offer the bundled recognizer. Other devices
// keep browser dictation. No microphone is opened until the visitor asks.
const voiceCapability=(async()=>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
 try{
  const response=await fetch('/api/voice/status',{signal:controller.signal});
  if(!response.ok)return false;
  const status=await response.json();
  return status.ok===true&&status.offline===true;
 }catch{return false}
 finally{clearTimeout(timer)}
})();
let hasOfflineInput=false;
function updateVoiceInfo(){
 if(hasOfflineInput){
  by('voice').title=T('中文由浏览器识别。切换 English 可在本机识别英语录音。','Speak in English. Audio stays on this computer. Only text goes to the AI service.');
  to('note',T('中文语音由浏览器识别。切换 English 后，英语录音仅在本机处理。AI 只接收文字查询，请勿输入个人信息。主机提问保留最近 25 条。','English audio stays on this computer. Only text goes to the AI service to search public records. Host history retains 25 entries. Avoid personal details.'));
 }else{
  by('voice').title=T('点击使用浏览器语音输入，可能需联网','Browser dictation may use a network service');
  to('note',T('语音由浏览器识别，可能需要联网。AI 只接收文字查询，请勿输入个人信息。主机提问保留最近 25 条。','Browser dictation may use a network service. Text questions go to AI to search public records. Host history retains 25 entries. Avoid personal details.'));
 }
}
voiceCapability.then(available=>{
 hasOfflineInput=!!(available&&(window.AudioContext||window.webkitAudioContext)&&navigator.mediaDevices?.getUserMedia);
 updateVoiceInfo();
});
function pcm16(chunks,rate){
 const total=chunks.reduce((n,a)=>n+a.length,0);
 const src=new Float32Array(total);
 let offset=0;
 for(const a of chunks){src.set(a,offset);offset+=a.length}
 const length=Math.min(14*16000,Math.floor(total*16000/rate));
 const bytes=new ArrayBuffer(length*2),out=new DataView(bytes);
 // Normally the audio context already samples at 16 kHz. Fold down
 // hardware-rate samples on engines that select their own sample rate.
 for(let i=0;i<length;i++){
  const start=Math.floor(i*rate/16000),end=Math.max(start+1,Math.floor((i+1)*rate/16000));
  let sum=0;
  for(let p=start;p<end;p++)sum+=src[p];
  const sample=Math.max(-1,Math.min(1,sum/(end-start)));
  out.setInt16(i*2,Math.round(sample*(sample<0?32768:32767)),true);
 }
 return bytes;
}
async function dictateEnglish(active,Context){
 const controller=new AbortController(),chunks=[];
 let stream,ctx,input,processor,mute,timer,closed=false,samples=0,lastVoice=0,voiced=0;
 function close(){
  if(closed)return;
  closed=true;clearTimeout(timer);
  if(processor)processor.onaudioprocess=null;
  for(const node of [processor,input,mute])node?.disconnect();
  stream?.getTracks().forEach(t=>{t.onended=null;t.stop()});
  if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
 }
 active.abort=()=>{close();clearTimeout(timer);controller.abort()};
 const fail=reason=>{if(rec===active){cancelInput();tip(reason)}};
 async function finish(){
  if(closed||rec!==active)return;
  const rate=ctx.sampleRate;
  close();active.finish=null;micState(false);
  if(samples<rate*.4||voiced<rate*.08){
   fail('No clear speech detected. Try again or type your question.');
   return;
  }
  tip('Transcribing English on this computer…');
  timer=setTimeout(()=>controller.abort(),24000);
  try{
   const r=await fetch('/api/voice/transcribe',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:pcm16(chunks,rate),signal:controller.signal});
   if(!r.ok)throw Error('Transcription failed');
   const data=await r.json();
   if(rec!==active)return;
   const q=data.ok&&typeof data.text==='string'&&data.text.trim();
   if(!q)throw Error('No transcript');
   cancelInput();by('question').value=q;ask(q);
  }catch{fail('Could not recognize the question. Try again or type it instead.')}
  finally{clearTimeout(timer)}
 }
 try{
  try{ctx=new Context({sampleRate:16000})}catch{ctx=new Context()}
  const resume=ctx.resume().catch(()=>{});
  stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  if(rec!==active){stream.getTracks().forEach(t=>t.stop());return}
  timer=setTimeout(()=>fail('The microphone did not start. Try again or type your question.'),4000);
  await resume;
  if(rec!==active)return;
  if(ctx.state!=='running')throw Error('Audio suspended');
  input=ctx.createMediaStreamSource(stream);
  processor=ctx.createScriptProcessor(1024,1,1);
  mute=ctx.createGain();mute.gain.value=0;
  processor.onaudioprocess=e=>{
   if(closed||rec!==active)return;
   const frame=e.inputBuffer.getChannelData(0).slice();
   chunks.push(frame);samples+=frame.length;
   let energy=0;
   for(const value of frame)energy+=value*value;
   if(Math.sqrt(energy/frame.length)>.005){lastVoice=samples;voiced+=frame.length}
   if(samples>=ctx.sampleRate*14||(voiced>=ctx.sampleRate*.18&&samples-lastVoice>=ctx.sampleRate*1.3))finish();
  };
  input.connect(processor);processor.connect(mute);mute.connect(ctx.destination);
  stream.getAudioTracks().forEach(t=>t.onended=finish);
  clearTimeout(timer);timer=setTimeout(finish,14000);
  active.finish=finish;micState(true);
  tip('Listening in English on this computer. Pause or tap the microphone to send (14 s max).');
 }catch{fail('Microphone unavailable. Check permission or type your question instead.')}
}
function cancelInput(){if(!rec)return;const active=rec;rec=null;active.onresult=active.onstart=active.onerror=active.onend=null;try{active.abort()}catch{}micState(false);tip('')}
async function dictate(){
 if(rec?.finish){rec.finish();return}
 if(rec){cancelInput();tip('');return}
 stopVoice();
 const Context=window.AudioContext||window.webkitAudioContext;
 if(en&&Context&&navigator.mediaDevices?.getUserMedia){
  const request=rec={abort(){}};
  tip('Starting the microphone…');
  const available=await voiceCapability;
  if(rec!==request)return;
  if(available)return dictateEnglish(request,Context);
  rec=null;
 }
 const Engine=window.SpeechRecognition||window.webkitSpeechRecognition;
 const fallback=T('未能听清或未取得麦克风权限，请用键盘输入。','Voice input unavailable. Check microphone access or type your question.');
 if(!Engine)return tip(fallback);
 try{
  const active=rec=new Engine();active.lang=en?'en-US':'zh-CN';active.interimResults=false;active.maxAlternatives=1;
  tip(T('正在连接麦克风…','Starting the microphone…'));
  active.onstart=()=>{if(rec===active){micState(true);tip(T('请用中文提问，说完会自动查询。','Listening in English. Your question will be sent when you finish.'))}};
  active.onresult=e=>{
   if(rec!==active)return;
   const q=e.results[0][0].transcript.trim();cancelInput();
   if(!q){tip(fallback);return}
   by('question').value=q;ask(q);
  };
  active.onerror=()=>{if(rec===active){cancelInput();tip(fallback)}};
  active.onend=()=>{if(rec===active){rec=null;micState(false);tip(fallback)}};
  active.start();
 }catch{cancelInput();tip(fallback)}
}
function showPanel(title,html){cancelInput();stopVoice();to('sTitle',title);by('sBody').innerHTML=html;by('shelf').showModal()}
on('library',()=>showPanel(T('史料索引 · '+(refs.length-1)+' 份','Sources · '+(refs.length-1)),'<p>'+T('武汉市政府、市文化和旅游局、市公安局等公开资料。馆藏地址和文保名单不能作为当前开放时间。英文为导览译文。','Public records from Wuhan municipal authorities. Translations are for visitors. Listings do not verify current opening hours.')+'</p><p><a href="建筑与史料索引.html" target="_blank" rel="noopener">'+T('打开 '+recordCount+' 条双语记录与打印版 ↗','Open '+recordCount+' bilingual records for printing ↗')+'</a></p>'+refs.slice(1).map((v,i)=>'<p>'+refTitle(i+1)+'<small>'+escapeText(v[2])+'</small></p>').join('')));
on('dismiss',()=>by('shelf').close());
on('sBody',e=>{const b=e.target.closest('[data-old]');if(b){cancelSearch();stopVoice();answer=historySnapshot[+b.dataset.old];current=answer.current;en=answer.en;by('shelf').close();draw();by('hero').scrollIntoView({block:'start'})}});
on('catalog',e=>{const b=e.target.closest('[data-site]');if(b){const term=by('search').value.trim();pick(+b.dataset.site);if(term){const found=sites[current].facts.filter(f=>f.t.some(t=>t.toLowerCase().replace(/\s/g,'').includes(term.toLowerCase().replace(/\s/g,''))));if(found.length){answer={q:T('史料命中 · ','Matches · ')+term,items:found,unknown:false};draw()}}}});
on('lang',()=>{cancelInput();stopVoice();if(pending)pending.langChanged=true;en=1-en;tip('');draw()});
on('speak',speak);on('voice',dictate);on('speed',()=>{speed=speed===1?1.2:speed===1.2?.8:1;to('speed',speed.toFixed(1)+' ×');if(clip)clip.playbackRate=speed;else if(talking){stopVoice();speak()}});
on('suggest',e=>{if(e.target.tagName==='BUTTON')ask(e.target.textContent)});
on('next',()=>pick((current+1)%sites.length));on('openNav',()=>{cancelInput();stopVoice();by('nav').classList.add('shown');by('search').focus()});on('closeNav',()=>by('nav').classList.remove('shown'));
by('search').oninput=renderCatalog;by('ask').onsubmit=e=>{e.preventDefault();ask(by('question').value)};
by('lookup').onsubmit=e=>{e.preventDefault();ask(by('search').value,current,true)};
window.addEventListener('pagehide',()=>{cancelInput();stopVoice();if(pending){cancelSearch();draw()}});
const signedSite=new URLSearchParams(location.search).get('site');
const fromSign=/^(?:0[1-9]|10)$/.test(signedSite||'');
if(fromSign)by('home').hidden=true;
pick(fromSign?Number(signedSite)-1:0);


document.addEventListener('keydown',e=>{if(e.key==='Escape'&&by('nav').classList.contains('shown')){by('nav').classList.remove('shown');by('openNav').focus()}});
on('exportCard',()=>{
 const s=sites[current],rows=[s.name.join('  /  '),'街角有声  •  江岸老街  •  AI 辅助整理与英译  •  '+edition,''];
 for(const [i,f] of s.facts.entries())rows.push(code(i+1)+'   ['+code(f.r)+']',f.t[0],f.t[1],'');
 rows.push('来源  /  Sources');
 for(const n of new Set(s.facts.map(f=>f.r)))rows.push('['+code(n)+']  '+refs[n][0],refs[n][2],refs[n][1],'');
 rows.push('以上为馆藏与历史记录，实际开放情况请咨询场馆。','Historical records only. Confirm current access with the venue.');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',rows.join('\r\n')],{type:'text/plain;charset=utf-8'}));
 link.download='江岸导览-'+s.name[0]+'-'+edition+'.txt';document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),60000);
});
