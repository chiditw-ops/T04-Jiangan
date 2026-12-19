'use strict';
const kindData={
 walk:{name:'街区漫步',subtitle:'把老街，读成一封寄给自己的信。',hook:'抬头看屋檐，低头找砖纹。沿着街角散步，把你眼里的江岸画在一张小卡上。',output:'一张街角手绘明信片',materials:'硬卡纸、纸夹、铅笔',unit:5,
 a:'沿预先踏勘的步行线，在两处安全停留点各找一种窗格或砖纹。领队示范用线条简化轮廓，收队员确认人数。',b:'回到集合点，按观察笔记画一张街角明信片。两人一组交换作品，落单者与主讲互评，在背面写一句寄语。',risk:'单程控制在 400 米内，选平坦公共步道。雨天改在已确认的室内备选点，用自绘街景卡练习。',bring:'请穿舒适的鞋，带水和雨具。'},
 print:{name:'版画工坊',subtitle:'一块小版，印下江岸的颜色。',hook:'老街的纹样能变成自己的印章吗？来试试不用刻刀的纸版套印。',output:'一张双色套印纪念卡',materials:'泡沫版、水性印泥、印纸',unit:12,
 a:'讲师示范用钝头笔压线。小组选择门牌、砖纹或水波，先画一份镜像草图，再将线稿压到泡沫版上。',b:'在工作台试印，检查反向文字和缺墨位置。叠印第二色并平放晾干，在卡片背面签名。',risk:'选有洗手点、通风且避雨的工作台，不用刻刀或溶剂。先询问材料过敏情况，提供纯绘画替代。',bring:'请穿耐脏衣物，自带作品袋。'},
 photography:{name:'摄影采风',subtitle:'借一束光，重新认识一条街。',hook:'只带一部手机，练习用三张照片讲完一个街角的故事。',output:'一组有标题的三联照片',materials:'构图卡、纸框、便签',unit:4,
 a:'示范远中近景。小组在勘察过的街角依次寻找全景、局部和细节，避开人脸、车牌与住宅内部。',b:'回到集合点，每人挑三张照片排成故事，写下标题。小组交换建议，展示前先征得授权。',risk:'不得占道、攀爬或站到车行区域。雨天改在许可室内用桌面静物练构图。',bring:'请带充足电量的手机和雨具。'},
 read:{name:'阅读交流',subtitle:'读一段文字，听一座城的回声。',hook:'带来一段自己的文字，在江岸交换关于一条街、一座房子的记忆。',output:'一页共读摘记',materials:'摘记本、书签、铅笔',unit:6,
 a:'主持人朗读自写短文，展示从人、地、物三个角度做摘记。每人写出一条想追问的线索。',b:'四人小组轮流分享并整理摘记，用不同颜色区分个人记忆和有出处的史实。',risk:'预订可避雨的安静空间。未经同意不录音，不公开转载参与者作品。',bring:'欢迎带一段自己的短文。'},
 sound:{name:'声音采集',subtitle:'让街巷变成一张声音地图。',hook:'闭眼一分钟，听听脚步、风和远处的车铃。用耳朵写下江岸。',output:'一张街区声音地图',materials:'地图底纸、彩笔、纸板',unit:5,
 a:'主持人示范听辨远近和节奏。在两处安全停留点各静听一分钟，给声音命名并标记方向。',b:'回到集合点，共同绘制声音地图，轮流用拍手或拟声复现一段街巷节奏。',risk:'不在车道边闭眼，不录制私人谈话。暴雨时在许可室内改做节奏游戏。',bring:'请带水，活动中无需录音设备。'},
 craft:{name:'手作体验',subtitle:'把街巷的故事，折进一件小物。',hook:'让颜色和形状开口说话。用一双手做一件属于江岸的纪念品。',output:'一枚主题拼贴书签',materials:'彩卡、预裁纸片、胶棒',unit:8,
 a:'导师介绍主题与拼贴方法。每人选择三个主题元素，在纸上搭配主色与留白，组内互提建议。',b:'按构图粘贴预裁纸片，压平后写下创作说明。逐组展出并介绍书签的灵感。',risk:'预订避雨工作台，纸材提前裁切，现场不用刀具。胶水不适者改用折纸。',bring:'请自带作品袋，其他材料现场提供。'}
};
function infer(s){
  const rules=[['print',/版画|拓印|刻印|印章|丝印/],['photography',/旅拍|照片|摄影|拍照|影像|镜头/],['read',/读|诵|诗|书会|文学|分享会|写作/],['sound',/声|听|音乐|歌|乐会/],['walk',/漫步|街|走|游|citywalk|寻访|探访|散步|建筑|路|巷|江滩/i]];
  return rules.find(a=>a[1].test(s))?.[0]||'craft';
}
function esc(x){return String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))}
const pad=n=>('0'+n).slice(-2);
function stamp(e){return Date.parse(e.start.slice(0,16)+':00+08:00')}
function week(e){return '周'+'日一二三四五六'[new Date(e.start.slice(0,10)+'T12:00:00Z').getUTCDay()]}
function at(e,delta=0){return new Date(stamp(e)+(480+delta)*60000).toISOString().slice(11,16)}
function dateLine(e){return e.start.slice(0,10).replaceAll('-','.')+' '+week(e)+' '+at(e)+'–'+at(e,e.duration)+'（北京时间）'}
function ahead(e){return e.reminderMinutes===1440?'1 天':e.reminderMinutes>=60?(e.reminderMinutes/60)+' 小时':e.reminderMinutes+' 分钟'}
function preparations(e,left){
 if(left<=-e.duration)return '本场已结束。核对到场和实支，导出匿名小结后按约定清理本场资料。';
 if(left<=0)return '本场已开场。核对签到与人员分工，按现场进度执行安全检查与收尾。';
 const permit='核实场地许可、无障碍条件与备用点';
 const work=left>=7*1440?'提前 7 天'+permit+'，提前 3 天试跑并备齐材料。':
  left>=3*1440?'今天'+permit+'，提前 2 天试跑并备齐材料。':
  left>=1440?'立即'+permit+'，今天试跑并备齐材料。':
  left>30?'现在'+permit+'，同步安排人员、物料和路线检查。':
  '立即核实许可、现场人员、路线与物资。条件未落实请暂停报名，另择场次。';
 const roster=left>=2*1440?'前一日核对名单。':'开场前核对最新名单。';
 const reminder=left<=e.reminderMinutes?'已进入提醒时段，请在回执页确认提醒，必要时通过原报名渠道补发。':'提前 '+ahead(e)+' 提醒参与者。';
 return work+roster+reminder;
}
function plan(e){
 const base=kindData[e.kind],ai=e.aiPlan,k={...base},n=Number(e.capacity),groups=Math.ceil(n/4),leads=Math.ceil(n/10),stock=Math.ceil(n*11/10),goal=Math.ceil(n*4/5);
 if(ai)for(const key of ['a','b','risk','bring','materials','output','hook'])k[key]=ai[key];
 else if(e.planBring)k.bring=e.planBring;
 const expenses=[[k.materials,stock,k.unit],['引导牌与备用文具',1,35],['饮用水',n+leads+2,2],['带组协助补贴',leads,60],['主讲与统筹',2,160],['场地预留',1,200]];
 const rates=e.id?get('rate:'+e.id,[]):[];
 expenses.forEach((a,i)=>{if(Number.isInteger(rates[i])&&rates[i]>=0&&rates[i]<=100000)a[2]=rates[i]});
 const subtotal=expenses.reduce((v,a)=>v+a[1]*a[2],0);expenses.push(['机动金（上取整）',1,Math.ceil(subtotal/10)]);
 const total=expenses.reduce((v,a)=>v+a[1]*a[2],0);
 const mins=Number(e.duration),part=Math.round((mins-35)*.5);
 const left=(stamp(e)-Date.now())/60000;
 const agenda=[
 [left>0&&left<30?'立即':at(e,-30),'布场与分工','统筹确认许可、天气、疏散路线与集合标识。协助员清点 '+stock+' 份材料，检查通道。'],
 [at(e),'签到与开场','按昵称和签到码后四位核对，四人一组，最多 '+groups+' 组。主讲介绍「'+e.title+'」和边界，演示求助方式。'],
 [at(e,10),'主题体验',k.a],
 [at(e,10+part),'分组创作',k.b],
 [at(e,mins-25),'作品交流',ai?ai.share+' 仅展示获授权内容。':'按小组并行分享，每人 2 分钟。主讲选 '+Math.min(groups,2)+' 组介绍作品，仅展示获授权内容。'],
 [at(e,mins-10),'反馈与清点','统计作品份数，收集匿名建议。协助员逐组清点人数，确认个人物品与材料归还。'],
 [at(e,mins),'散场','统筹复核现场、回收废料。次日完成小结，删除本场报名资料。']
 ];
 const desc=e.planBring&&e.description?e.description:'面向'+e.audience+'，每人完成'+k.output.replace(/[。！？]+$/,'')+'。'+k.bring;
 const kit='材料按人数上浮 10% 并向上取整。'+k.materials+'各 '+stock+' 份，签到台、急救包各 1 套，方向牌 2 块。';
 const roles='主讲 1 人负责内容示范，统筹 1 人负责场地、签到与应急，另配 '+leads+' 名协助员分组带队。';
 const goals='面向'+e.audience+'，限 '+n+' 人。每人完成'+k.output.replace(/[。！？]+$/,'')+'。目标到场 '+goal+' 人，至少收回 '+Math.ceil(goal*3/5)+' 份匿名反馈。';
 const runup=(ai?ai.prep+' ':'')+preparations(e,left);
 const risk=k.risk+' 未成年人须监护人陪同并分别占位。遇恶劣天气且无可用备选点时暂停，统筹通过原报名渠道公告，再确认改期。';
 const brief='【'+e.title+'】\n'+k.hook+'\n\n'+dateLine(e)+'\n集合地点｜'+e.location+'\n'+desc+'\n免费，限 '+n+' 人。未成年人须监护人陪同并分别报名。';
 const invite=week(e)+'一起参加「'+e.title+'」吧！'+(ai?.invite||k.hook)+'\n'+dateLine(e)+'，在'+e.location+'集合，免费限 '+n+' 人。'+k.bring;
 const remind='你报名的「'+e.title+'」将于 '+dateLine(e)+' 开始。集合地点为'+e.location+'。请带好签到码。'+k.bring;
 return {agenda,kit,roles,goals,runup,risk,brief,invite,remind,expenses,total,desc,goal};
}
function planHTML(e){
 const p=plan(e);
 return '<h2>'+esc(e.title)+'</h2><p>'+esc(dateLine(e))+' · '+esc(e.location)+'</p>'+
 (e.aiPlan?'<p><strong>'+esc(e.aiPlan.subtitle)+'</strong></p><small>AI 策划 · '+esc(e.aiPlan.model||'文本模型')+' · 流程时间与预算由系统计算</small>':'<small>本地基础方案</small>')+
 '<h3>参与目标</h3><p>'+esc(p.goals)+'</p><h3>筹备与人员</h3><p>'+esc(p.runup)+'</p><p>'+esc(p.roles)+'</p><p>'+esc(p.kit)+'</p><h3>现场流程</h3>'+
 p.agenda.map(a=>'<div class="time"><b>'+a[0]+'</b><div><strong>'+a[1]+'</strong><p>'+esc(a[2])+'</p></div></div>').join('')+
 '<h3>应急与参与边界</h3><p>'+esc(p.risk)+'</p><h3>经费估算 · ¥'+p.total+'</h3><table><tr><th>项目</th><th>数量</th><th>单价</th><th>小计</th></tr>'+
 p.expenses.map(a=>'<tr><td>'+esc(a[0])+'</td><td>'+a[1]+'</td><td>¥'+a[2]+'</td><td>¥'+a[1]*a[2]+'</td></tr>').join('')+
 '</table><small>按活动形式估价，请按实际物料复核单价。场地与人员安排须在发布前落实。报名仅用于本活动的签到与提醒。</small>'+
 (e.aiPlan?'<h3>招募文案</h3><p class="copy">'+esc(p.brief)+'</p><h3>社群短帖</h3><p class="copy">'+esc(p.invite)+'</p><h3>行前提醒</h3><p class="copy">'+esc(p.remind)+'</p>':'');
}
function documentHTML(title,body){
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>@page{size:A4;margin:14mm}body{color:#153e37;max-width:760px;padding:22px;margin:auto;font:15px/1.6 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}h2{font-size:28px;margin:8px 0}h3{margin:16px 0 5px;font-size:18px}p{margin:3px 0}small{color:#4b655d}table{border-collapse:collapse;width:100%;text-align:left}td,th{border-bottom:1px solid #d2dcd2;padding:3px 5px}.time,.metrics,.spread{display:flex;gap:15px;align-items:baseline}.metric{flex:1;padding:9px;border:1px solid #d2dcd2}.metric b{display:block;font-size:28px}.spread{justify-content:space-between}.time{margin:9px 0;break-inside:avoid}.time b,.kicker,h3{color:#ac4026}.copy{white-space:pre-line}header{border-bottom:2px solid #164338;padding-bottom:9px;font-weight:bold}footer{margin-top:20px;border-top:1px solid #a2b9b0;padding-top:10px;font-size:12px}@media print{body{padding:0;font-size:10pt;line-height:1.32}h2{font-size:17pt}h3{font-size:12pt;margin-top:9px}.time{margin:5px 0}button{display:none}td,th{padding:2px}}</style><header class="spread">岸上手帖　/　'+esc(title)+'<button onclick="window.print()">打印或另存 PDF</button></header>'+body+'<footer>江岸文化活动　 /　 请以组织者确认的安排为准</footer></html>'
}
function calendar(e){
 const format=t=>new Date(t).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const safe=s=>s.replaceAll('\\','\\\\').replaceAll(',','\\,').replaceAll(';','\\;').replace(/\r?\n/g,'\\n');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//JiangAn//Events 24//CN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+e.id+'@jiang-an.local','DTSTAMP:'+format(Date.now()),'DTSTART:'+format(stamp(e)),'DTEND:'+format(stamp(e)+60000*e.duration),'SUMMARY:'+safe(e.title),'LOCATION:'+safe(e.location),'DESCRIPTION:'+safe(plan(e).desc),'BEGIN:VALARM','TRIGGER:-PT'+e.reminderMinutes+'M','ACTION:DISPLAY','DESCRIPTION:'+safe(e.title+' 即将开始'),'END:VALARM','END:VEVENT','END:VCALENDAR'];
 return lines.map(s=>{let line='',n=0;for(const ch of s){let size=new TextEncoder().encode(ch).length;if(n+size>74){line+='\r\n ';n=1}line+=ch;n+=size}return line}).join('\r\n')+'\r\n';
}

function paperForm(e) {
 return '<h2>'+esc(e.title)+'</h2><p>'+esc(dateLine(e))+'</p><p>'+esc(e.location)+'</p><p>'+esc(plan(e).desc)+'</p><h3>一人一表 · 请勿填写手机号或证件号</h3><p>昵称　________________________ </p><br><p>自设签到码（6–12 位数字）　________________________ </p><br><p>□ 同意昵称、签到码仅用于本场活动报名、签到与提醒。活动结束后由主办方清理，可联系主办方撤回。</p><h3>工作人员填写</h3><p>□ 同意事项已核对　　□ 名额已确认　　□ 已录入系统　　□ 已签到</p><br><p>请单独收取并妥善保管，活动结束后销毁。纸质报名不触发线上通知，请协助参与者添加日历提醒。</p>';
}
