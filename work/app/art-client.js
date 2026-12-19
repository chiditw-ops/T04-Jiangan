/* 江岸手记 • 共用的模型绘图客户端。只将建筑与构图指令交给本机服务。 */
(()=>{'use strict';

const catalog=[
 ['巴公房子','巴公|巴宫房子|巴工房子|巴公邸|bagong','武汉汉口黎黄陂路，三层红砖公寓。非常窄的尖角立面，一列深色高窗和小阳台，角顶小山花，两侧长翼沿分岔街道向远处延伸，浅色腰线。'],
 ['大智门火车站','大智门|老汉口站|旧汉口站|dazhimen','武汉汉口京汉铁路大智门站现存站房，横向低矮的法式四堡式建筑。正面中厅的核心是一扇巨大的半圆拱窗，窗的直边在下方。主厅前后四角各一座塔堡，深灰蓝色内收弧面金属盔顶，前后塔堡可部分遮挡，低矮附翼。正面平视，保留立面的水平比例。中厅屋顶没有中央高塔、钟楼或尖顶。前方为平坦街道，不画水池、河流，不画街角洋楼。'],
 ['古德寺圆通宝殿','古德寺|圆通宝殿|古德庵|gude','汉口工农兵路，浅灰米色南亚风格方形佛殿，尖拱回廊、细柱、镂空圆形花窗，屋顶有九座佛塔，地面视角至多可见七座，不画传统中式大屋顶。'],
 ['江汉关大楼','江汉关|汉口海关|hankow customs','武汉汉口沿江大道海关，方形浅色石材基座楼群，中央一座高耸的四面大钟塔，深色钟针，端正欧式古典柱廊。'],
 ['平和打包厂旧址','平和打包厂|平和坊|平和工厂|pinghe','汉口青岛路真实红砖棉花打包工业厂房，厚砖墙、高而深的通廊，重复工业窗、钢制构件和货物滑道，远离住宅楼风格。'],
 ['卜内门洋行汉口分行旧址','卜内门|卜內門','胜利街的三层清水红砖楼，红瓦坡顶，五座长方形砖烟囱，门窗节奏整齐。'],
 ['金城银行大楼','金城银行|武汉美术馆|汉口馆','汉口中山大道上的银行旧建筑，三角街区，典雅古典复兴立面、浅色高柱、横向檐口。'],
 ['黎黄陂路','黎黄陂路|黎黄坡路|lihuangpi','武汉江岸区步行街历史街景，以巴公房子三角红砖街角为视觉中心、两侧长街翼，树影、沿街咖啡和低层近代建筑。'],
 ['八七会议会址','八七会议|87会议|怡和新房','汉口鄱阳街139号怡和新房，三层联排公寓临街面，二层为重要空间，聚焦建筑与门窗。'],
 ['詹天佑故居','詹天佑|詹天祐','汉口洞庭街65号历史住宅与庭院，小尺度民居，结合铁路工程图的线条。'],
 ['武汉中共中央机关旧址','中共中央机关|四民街61','汉口胜利街的三栋历史建筑，以旧机关的临街立面和入口为焦点，避免人物画像与标语。'],
 ['八路军武汉办事处旧址','八路军武汉办事处','武汉长春街历史建筑办事处旧址，展现真实建筑外立面，避免人物画像与标语。'],
 ['黄鹤楼','黄鹤楼','武汉蛇山黄鹤楼，五层黄琉璃瓦、重檐攒尖顶、红柱与白栏，江水在远处。'],
 ['惠罗公司旧址','惠罗公司','汉口黎黄陂路7号历史商号旧楼，表现历史街区商业建筑的实际立面。'],
 ['汉口俄租界巡捕房旧址','巡捕房','武汉汉口黎黄陂路8号巡捕房旧址，按历史建筑本体绘制。'],
 ['保安洋行旧址','保安洋行','武汉汉口青岛路8号历史洋行的建筑本体。'],
 ['上海银行汉口分行旧址','上海银行','汉口江汉路60号历史银行建筑，强调街道立面。'],
 ['亚细亚火油公司汉口分公司旧址','亚细亚火油','汉口天津路1号，近代商贸办公建筑，保留特有立面。'],
 ['东方汇理银行汉口支行旧址','东方汇理','汉口沿江大道171号，历史银行与长江滨水街景。'],
 ['立兴洋行汉口分行旧址','立兴洋行','汉口沿江大道183号，近代贸易洋行和江边历史街景。'],
 ['英文楚报馆旧址','英文楚报馆|楚报馆','汉口胜利街99号报馆历史建筑，点缀旧印刷元素。']
];
function match(text){text=String(text||'').toLowerCase().replace(/\s/g,'');return catalog.find(([n,a])=>[n,...a.split('|')].some(x=>text.includes(x)))}
function detect(t){return match(t)?.[0]||''}
const styles=[
 ['晴日套印','复古旅行丝网版画、套色油墨、清晰的明暗几何形状和细腻颗粒，橘红、墨绿、奶油色'],
 ['月色木刻','精工手刻铜版，深蓝与金色的凹刻线交织，窗户温暖如琥珀，细腻明暗排线'],
 ['寄春手绘','建筑师的精致钢笔淡彩、灵动留白与水彩晕染，浅天青与柔和珊瑚色'],
 ['街角纸雕','多层镂空纸艺，纸的截面与细微投影可见，孔雀绿、象牙白和朱砂红'],
 ['花窗珐琅','掐丝珐琅工艺图案，极细描金与光泽釉色，以窗花与砖纹为装饰节奏，青绿与胭脂红'],
 ['雨后石印','写实建筑石版画风格，细致的石笔质感与有光泽的石板路倒影，灰蓝、赭石、松绿'],
 ['江城绣色','丝线刺绣插画，针脚走向贴合门窗结构，月白、暖金、靛蓝细密交织'],
 ['秋光剪影','现代艺术装饰风，鲜明色块，弧线呼应立面秩序，焦糖、朱橙和青黛']
];
const angles=['从斜侧三分之四视角看主立面','正对标志性立面对称构图','从街道转角以略低角度仰视','从街对面二层视点斜望屋顶与立面','从左下方向右上方构图，强调透视','以右侧前景引导视线，完整展现核心立面'];
const detail=['前景以稀疏梧桐叶框景','屋顶两只小飞鸟作点景','斜落的树影投在空旷街面','一辆老自行车靠在墙旁，尺度很小','少量银杏叶随风飘落','前景白玉兰枝错落，勿遮挡主体','细微的涟漪映出建筑倒影','石铺路面的小水洼映出檐角'];
function pick(a){return a[crypto.getRandomValues(new Uint32Array(1))[0]%a.length]}
const local=/^https?:$/.test(location.protocol)&&['127.0.0.1','localhost'].includes(location.hostname);
const offline='请双击桌面上的「T04-江岸手记」重新连接绘图服务。';
async function api(route,data){
 if(!local)throw Error(offline);
 let res;try{res=await fetch('/api/art/'+route,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(data||{})})}catch{throw Error('本机服务连接中断，请检查服务窗口。确认剩余额度后再重新绘图。')}
 if(res.status===403)throw Error('仅限本机管理员，请回到首页重新登录。');
 const r=await res.json().catch(()=>null);
 if(!r?.ok)throw Error(r?.error||'请启动新版 T04 服务。');
 return r;
}
let batch=null,busy=false;
window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=''}});
let imageHashes=[];
function make(d,kind,count,model){
 const [topic,extra]=d,found=match(topic);
 let building=found?.[0]||topic;
 let features=(found?.[2]||'请参考该建筑公开可辨认的真实外立面与所在城市环境。');
 if(found&&topic!==building&&!found[1].split('|').includes(topic))features+=' 用户题名：'+topic.slice(0,28)+'。';
 if(extra)features+=' 补充外观线索：'+extra;
 let last='';try{last=localStorage.getItem('moyi-art-last')||''}catch{}
 let pool=styles.filter(x=>!last.split('|').includes(x[0])),jobs=[];
 for(let i=0;i<count;i++){
   const st=pick(pool);pool=pool.filter(x=>x!==st);
   // The three plates of one site must agree on geometry. Vary colour and medium.
   const station=building==='大智门火车站';
   const view=station?'沿正面中轴平视完整车站，中央半圆拱窗必须清晰，塔顶、两翼不可被遮挡':
     building==='巴公房子'?'从尖角前方平视，长翼沿街道分开，完整保留红砖三层的尖角轮廓':pick(angles);
   const decor=pick(detail.slice(0,6));
   jobs.push({kind,building,features,style:st[0],art:st[1]+'。'+view+'。'+decor+'。建筑占画面约'+(station?65:pick([59,62,65,68,70]))+'%。',seed:crypto.getRandomValues(new Uint32Array(4)).join('-')});
 }
 try{localStorage.setItem('moyi-art-last',jobs.map(a=>a.style).join('|'))}catch{}
 return {jobs,done:[],ticket:'',model};
}
async function signature(img){
 const im=new Image();im.src=img.url;await im.decode().catch(()=>{throw Error('图片解码失败，请换用另一模型。')});
 if(im.naturalWidth!==img.width||im.naturalHeight!==img.height)throw Error('原图尺寸不符，已停止导入。');
 const c=document.createElement('canvas');c.width=17;c.height=16;
 const ctx=c.getContext('2d');ctx.drawImage(im,0,0,17,16);
 const px=ctx.getImageData(0,0,17,16).data;let bits='';
 const g=i=>px[i]*3+px[i+1]*6+px[i+2];
 for(let i=0;i<272;i++)if(i%17<16)bits+=g(i*4)>g(i*4+4)?'1':'0';
 return bits;
}
// Store only non-reversible comparison features, never a source image, title, or credential.
const fingerprintKey='moyi-art-fingerprints-v1';
let recent=[];
function mergeRecent(){
 try{
  const raw=JSON.parse(localStorage.getItem(fingerprintKey)||'{}');
  if(Array.isArray(raw.sig))recent=[...new Set(recent.concat(raw.sig.filter(x=>typeof x==='string'&&/^[01]{256}$/.test(x))))].slice(-30);
  if(Array.isArray(raw.sha))imageHashes=[...new Set(imageHashes.concat(raw.sha.filter(x=>typeof x==='string'&&/^[0-9a-f]{64}$/i.test(x))))].slice(-100)
 }catch{}
}
function saveRecent(){
 try{localStorage.setItem(fingerprintKey,JSON.stringify({sig:recent,sha:imageHashes}))}catch{}
}
async function create({topic,features='',count=1,kind,onProgress=()=>{}}){
 if(busy)throw Error('正在绘图，请稍候。');
 if(!String(topic||'').trim())throw Error('请填入历史建筑的名称。');
 if(![1,3].includes(count))throw Error('请选择 1 张或 3 张。');
 if(!local)throw Error(offline);
 busy=true;
 try{
 const cfg=await api('status');
 if(!cfg.ready)throw Error('请先点「绘图设置」配置比赛生图密钥。');
 let d=[topic.trim(),features.trim()];
 const key=JSON.stringify([kind,...d,count,cfg.model]);
 if(batch?.key!==key)batch={key,...make(d,kind,count,cfg.model)};
 const b=batch;
 if(!b.tickets)b.tickets=[];
 const complete=()=>b.done.filter(Boolean).length;
 const start=Date.now();
 const progress=()=>{
     const seconds=Math.floor((Date.now()-start)/1000);
     onProgress('已出图 '+complete()+' / '+count+' · '+cfg.model+' · '+seconds+' 秒'+(seconds>=100?' · 模型仍在处理，请勿重复提交':'，请保持页面打开'));
 };
 progress();const tick=setInterval(progress,1000);
 const answers=await Promise.allSettled(b.jobs.map(async (job,i)=>{
   if(b.done[i])return;
   let answer;
   try{answer=b.tickets[i]?await api('recover',{ticket:b.tickets[i]}):await api('create',job)}
   catch(err){if(b.tickets[i]&&/过期/.test(err.message))b.tickets[i]='';throw err}
   if(answer.recover){b.tickets[i]=answer.recover;throw Error(answer.message.replace('点击重试取图','保持输入不变再点生成取图'))}
   b.tickets[i]='';
   const img=answer.image,sig=await signature(img);
   mergeRecent();
   if((img.sha256&&imageHashes.includes(img.sha256))||recent.some(prev=>prev.split('').filter((v,i)=>v!==sig[i]).length<7)){
     job.art+=' 请重新选择季节及镜头位置。';throw Error('检测到近似原作，已拦截。请再生成一幅。')
   }
   recent=recent.slice(-29);recent.push(sig);if(img.sha256)imageHashes=[...imageHashes.slice(-99),img.sha256];
   saveRecent();
   b.done[i]=img;
   progress()
 }));
 clearInterval(tick);
 const failure=answers.find(x=>x.status==='rejected');
 if(failure){
   if(!complete()&&!b.tickets.some(Boolean))batch=null;
   throw Error(failure.reason.message+(complete()?' 已保留 '+complete()+' 张，保持参数不变再点生成，只补缺少的图。':''))
 }
 batch=null;return b.done;
 }finally{busy=false}
}
async function configure(){
 const p=document.createElement('dialog');
 p.id='heritageOptions';
 p.style.cssText='box-sizing:border-box;margin:auto;position:fixed;inset:0;border:1px solid #c8c7b5;max-height:91dvh;overflow:auto;padding:24px;width:min(430px,94vw);max-width:94vw;border-radius:18px;color:#153c36;background:#fffdf6;text-align:left;font:14px/1.65 "Microsoft YaHei",sans-serif;box-shadow:0 20px 90px #11221f33';
 p.innerHTML='<form method="dialog" style="display:block;padding:0;margin:0;background:none;border:0"><button type="button" aria-label="关闭绘图设置" data-exit style="float:right;color:#214a43;background:none;font-size:24px">×</button><div style="letter-spacing:2px;font-size:11px;color:#976237">JIANG’AN　/　SAIG</div><h2 style="font:700 23px/1.4 SimSun,serif;margin:8px 0">绘图设置</h2><p role="status" style="white-space:pre-line;overflow-wrap:anywhere;margin:12px 0;line-height:1.6"></p><section hidden><label style="display:block;margin:12px 0">绘图模型<select style="box-sizing:border-box;display:block;margin:6px 0 12px;width:100%;height:45px;color:#153c36;background:#fff;border:1px solid #bbb8aa;border-radius:7px;padding:0 10px"></select></label><label>更换比赛密钥（选填）<input type="password" autocomplete="new-password" maxlength="320" style="box-sizing:border-box;display:block;margin:6px 0 12px;width:100%;height:45px;color:#153c36;background:#fff;border:1px solid #bbb8aa;border-radius:7px;padding:0 10px" placeholder="留空沿用当前配置"></label><div style="font-size:13px">新密钥只在本次服务内存中使用。只将建筑名、外观与构图描述发给比赛服务，不发送报名资料。生成三款会使用 3 张额度，一张海报用 1 张。预览、换产品和导出不耗额度。</div><div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap"><button type="submit" style="border:0;border-radius:8px;background:#15473b;color:white;padding:10px 15px">应用设置</button><button data-reset type="button" style="border:1px solid #abb8ac;border-radius:8px;background:none;color:#15473b;padding:10px">恢复启动配置</button></div></section></form>';
 document.body.append(p);
 p.onclose=()=>p.remove();p.showModal();
 const q=s=>p.querySelector(s),msg=q('p'),sel=q('select');
 q('[data-exit]').onclick=()=>p.close();
 if(!local){msg.textContent=offline;return}
 async function refresh(r){
  msg.textContent=r.ready?'已连接本机服务 · '+r.source:'本机还没有密钥';
  sel.replaceChildren(...r.models.map(m=>new Option(m,m,false,r.model===m)));
  q('section').hidden=false;
  if(r.ready)try{let z=await api('quota');msg.textContent+='\n比赛图片剩余 '+z.left+' 张'}catch{msg.textContent+='\n暂未查到图片额度，生成前请先核对。'}
 }
 async function run(action,d){
  msg.textContent='正在检查本机配置…';
  try{let r=await api(action,d);q('input').value='';await refresh(r)}catch(e){msg.textContent=e.message}
 }
 q('form').onsubmit=e=>{e.preventDefault();run('config',{model:sel.value,key:q('input').value.trim()})};
 q('[data-reset]').onclick=()=>run('config',{reset:true,model:sel.options[0].value});
 await run('status')
}
window.Heritage=Object.freeze({detect,create,configure,catalog:catalog.map(x=>x[0])});
})();
