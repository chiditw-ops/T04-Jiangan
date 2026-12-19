"use strict";
// Subject-free questions may use ordinary question terms or the vocabulary of
// the active site's sourced translation. Unknown proper names still fail closed.
const guideQuestionWords = new Set(`a shape seen from above about across address after an and apartment apartments approach architect architectural
architecture are area artefact artefacts artifact artifacts at award awarded awards back bank
basement basements be before began begin beginning below belowground big blocks bombed bombing
branch building buildings built by called can chairman charge chief chiefs chimney chimneys city
class classified close closed collection collections company completed complex conference
conservation construct construction convene convened could count courtyard current currently
damage damaged date day decided decision declaration describes designed designer destroy
destroyed destruction details did direct directed director directors display displays distance
do does down duration during early east emergency end engineer entrance entrances erected estate
evacuated evacuation event events exact exactly excluding exhibit exhibition exhibits exterior
facade factory famous far features finished first floor floors for form former founded founder
founding from front function gallery gates get goods got grade graded ground hall happen
happened has have he head headed headquarters heads hear height held her here heritage high him
his historic historical history hold holdings house how i importance important in inscribed
inscription inscriptions inside interesting intersection interval is it item items its kept know
large lasted later layout lead learn leave led left length level levels like listed live lived
located long look made main managed managing many material materials me mean meaning meet
meeting memorial merchant meter meters metre metres month more move moved much museum name named
near nearby north noted now number object objects occupation of office offices old on once open
opened opening operate operated operating operation or original originally out outside oversaw
oversee packed pagodas pieces place please policy position post preserved project propose
proposed protected protection purpose rail railroad railway railways ran ranked read really
rebuild rebuilt receive received recorded red refurbishing registered relic relics relocated
relocation remain remains renovated renovation repairs represent responsible restoration
restorations restored retained right road roads roof room rooms run saved see seen selected sell
serve served service serving set she shop shortly shut shutdown side signed sir site size sold
south space square staircase staircases stairs stairway stairways stand start started station
status steps still stood stop storey storeys stories story street style suffered supervise
supervised survive survived symbol symbolize take tall tell that the their then there these they
this those timber to today together took total tower towers transportation true upper use used
uses vacated visible visit visitors served serve line railway combines combined influences styles towers completed completion blocks divided big little da xiao wall walls was were west what when where which who why win withdrawal
withdrawn wood wooden work worked write wrote year years you`.split(/\s+/));
const guideRecordWords = sites.map(s=>new Set(s.facts.flatMap(f=>
  f.t[1].toLowerCase().match(/[a-z]+/g)||[])));

// Recognize a harmless introduction request without repeated ambiguous
// regular-expression alternatives on untrusted visitor input.
const guideIntroTokens = '你好 能 想 可以给我 详细 再 讲讲 一下子 我想听 请问 好 请 来 想听 我想 帮我 给我 能否 能不能 可以 说说 帮忙 介绍下 讲一下 关于 听听 导览 这 里 儿 个 地方 栋 座 建筑 它 是 什么 一段 几句 吗 呢 的 吧 下 建筑物 老房子 房子 老街 纪念馆 这栋楼 大楼 旧址 故居 庙 遗址 会址 车站 寺庙 的来历 这座楼 有 不 老 公交站外 历史 故事 讲 介绍 一下 说 看 新 tellme a story the about it this building its history historical facts background describe introduce more please give me what is of overview an here house site'.split(' ');
function isGuideIntroduction(text){
 const reachable = new Uint8Array(text.length+1);
 reachable[0]=1;
 for(let i=0;i<text.length;i++){
   if(!reachable[i])continue;
   for(const token of guideIntroTokens){
     if(text.startsWith(token,i))reachable[i+token.length]=1;
   }
 }
 return reachable[text.length]===1;
}
function parseAsk(q,current=0,lang=0){
 const norm=s=>s.toLowerCase().normalize('NFKC').replace(/[\s.．,、·\-，？?！!。]+/g,'');
 const full=norm(q); let z=full;let en=/[一-龥]/.test(q)?(/^(what|which|who|when|how|tell|where|why|could|please|is|was|are)\b/i.test(q.trim())?1:0):/[a-z]{2,}/i.test(q)?1:lang;
 const extras=[['巴公邸','巴宫房子','巴公公寓','bagongbuilding'],['八七会议','87会议会址','august7meeting'],['詹天佑旧居','zhantianyousformerresidence'],['中共中央机关旧址','中共中央机关','中共中央旧址'],['平和打包厂','平和打包厂旧厂房'],['卜内门洋行','brunnermond'],['大智门车站','dazhimenrailwaystation'],['武汉美术馆汉口馆','jinchengbank'],['gudetemple','yuantonghall'],['八路军武汉办事处','八路军办事处'],['惠罗公司'],['俄租界巡捕房'],[],[],['亚细亚火油公司'],['东方汇理银行'],['立兴洋行'],['英文楚报馆'],[]];
 const matches=sites.flatMap((x,i)=>x.alias.concat(extras[i]||[]).map(norm).filter(a=>a&&z.includes(a)).map(a=>({a,i}))).sort((a,b)=>b.a.length-a.a.length);
 const best=matches.find(m=>m.i!==18)||matches[0]; if(best){current=best.i;z=z.replace(best.a,'')}
 const s=sites[current],r={current,en,q,items:[],unknown:false};
 const unknown=()=>({...r,unknown:true}),keys=(...k)=>s.facts.filter(f=>f.keys.some(key=>k.includes(key)));
 if(matches.find(m=>m.i!==current&&!best.a.includes(m.a)&&!['黎黄陂路','lihuangpi'].includes(m.a)
     &&!(current===1&&m.i===3&&m.a==='中共中央'&&!/机关|旧址/.test(z))))return unknown();
 if(!full||full.length>200)return unknown();
 if(/breakfast|lunch|dinner|favoritefood|favouritefood|早餐|晚餐|午餐|早饭|午饭|晚饭|爱吃|吃什么|吃啥|爱好|血型|星座|私人生活/.test(z))return unknown();

 // Permit an elliptical follow-up only if the building is already selected and
 // the words describe its attributes, not the name of a different landmark.
 const levelWord=/几层|多少层|多少楼|多少个楼层|几楼|楼层|层数|地下室|floors?|storeys?|stories|levels?|basement/;
 const floorQuestion=levelWord.test(z)&&!/面积|价格|租|多高|高度|层高|floorarea|floorspace|height|price/.test(z);
 const floorOnly=/(?:地面以上|地面以下|地面上|地上|地下室|地下|地面|不算|不含|包含|算不算|算上|包括|一共|总共|共计|共有|总计|有|总|共|是|还|到底|才|就|实际|整栋|建筑|房子|楼房|建筑物|大楼|主楼|楼层|层数|多少|几|个|层|楼|高|的|呢|呀|吗|啊|了|那么|那|这里|这|栋|座|它)/g;
 const floorFollowUp=floorQuestion&&!z.replace(/^(?:您好|你好|请问|请|可否|麻烦|我想知道|我想了解|帮忙|能告诉我|告诉我|还有|再问一下|顺便问下)+/,'').replace(floorOnly,'');
 const when=/哪(?:一|几)?年|哪(?:一)?天|何年|何时|什么时候|啥时候|哪月|几月份?|几日|几号|几几年|具体时间|日期|时间|年代|年份|[0-9]{4}年|when|year|date|whattime/;
 const meeting=/会议(?!会址)|开会|会场|会上|召开|议题|开的是|开的会|哪年开|哪一年开|举行|会期|会议室|开了会|meeting|conference(?!site)|held|takeplace|tookplace|convene/.test(full);
 const build=/原建筑|建筑物|原址建筑|哪年建|始建|开工|动工|兴建|建成|建造|建于|建的|竣工|修建|修好|建好|落成|建起|所建|盖好|盖成|盖的|建房|房龄|construction|construct|built|build(?!ing)|completed|finished|erected/.test(z);
 const namedMemorial=/纪念馆|开馆|开放|对外|建馆|题写|馆标|馆名|题字|museum|memorial|opened|opening|inscription|inscribed/.test(z);
 const nonHistoric=/门票|预约|票价|周末|今天|明天|开放时间|几点|时间表|怎么走|路线|导航|电话|美食|停车|打车|票务|howmuch|admission|ticket|hours|price|schedule|today|visit(?:or|ing)?time|howdoiget|parking|nearby/;

 // Resolve the subject before matching attributes. Never substitute the previous
 // site for an unrecognised named place, or infer an answer from a bare year.
 if(/琴台|新四军|武汉博物馆|汉阳馆|武昌馆|另一个馆|分馆|港口|qintai|otherbranch|newfourth|hanyang|wuchang|出生|生于|生卒|逝世|哪天去世|去世时间|born|birthplace|died|death|今年|今日|今晚|此刻|每晚|几元|价格|收多少钱|几点|票价|旅馆|星级|宾馆预订|wherecanistay|pernight|hotelfee/.test(z))return unknown();
 if(/黄鹤楼|晴川阁|江汉关|武汉大学|武大|归元寺|长江大桥|武汉站|江汉路步行街|龙王庙|东湖|滕王阁|故宫|埃菲尔|铁塔|长城|白宫|yellowcrane|eiffel|greatwall|tajmahal|bigben|forbiddencity|wuhanuniversity|whitehouse|toweroflondon/.test(z))return unknown();
 if(!best){
  const plain=z.replace(/^(?:您好|你好|请问|请|可否|麻烦|我想知道|我想了解|帮忙|能告诉我|告诉我|那|还有|再问一下|顺便问下|那么|先问问)+/,'');
  const common=/^(保留|保存|剩下|处长|负责人|当时|留存|历史上|被炸|炸毁|遭到|被毁|受损|重建|遭受|空袭|轰炸|主持|工程师|承担|次会议|一场会议|次会|次开会|如今|总|本|旧时|从地面|从地上|地面|九座|七座|塔|数到|旧楼|机关|办公|分行|公馆|开会|主殿|老建筑|主持|曾经|创办|这|那|它|此|该|这里|当时|现在|原来|以前|建筑|老房子|房子|旧址|大楼|公寓|陈列馆|周恩来|纪念馆|会址|会议|会场|老站|车站|酒店|大殿|故居|楼|馆|开馆|建成|始建|修建|修复|修缮|竣工|完工|开业|开工|开放|召开|建于|地址|具体|是|到底|街|原址|谁|哪|多少|几|何|什么|怎么|有|为什么|多久|面积|高度|层数|设计|名字|过去|曾经|曾是|最初|原本|占地|保护|现在|总建筑|多大|展厅|房屋|用|外墙|门牌|历史|展馆|曾用|由|数|长|大巴公|小巴公|获|得|古建筑|上面|顶|毛泽东|瞿秋白|住|修|在哪里|位于|多|打包|本来|何人|做过|其|起|干|在|老楼|分|铁路|高|前身|遗产|多少|原址|停用|停运|设计师|风格|楼顶|三层|墙|门|谁|活动|何时|由来|英商|外观|票|保护|别名|长度|现在|旧时|状态|车站|意义|多高|几楼|主要|转角|总面积|总共|朝向|为什么|文物|砖|材料|坐落|楼层|价值|前身|用途|住过|地理|建造|启用|开业|修好|修过|房屋|大概|当初|最早|还有|开始|想听|希望|给|做什么|获奖|主题|原先|干嘛|什么人|开门|接着|曾用名|做|最早|后来|当年|造成|讲|介绍|建|讲解|看点|旧|风格|参观|从前|原|共|为啥|看|以前|刚才|上次|档案|离|重要|举办|立面|职能|字|题|藏品|对外|原先|道路|现状|这里面|保护|什么时候|故事)/;
  if(/[一-龥]/.test(plain)&&!common.test(plain)&&!floorFollowUp&&
      !/^(一共|整栋|按|地面上|地上|地下|不含|算上|展览|那次|这次|开会|开的是|开的会|召开|楼房|公寓楼|地面以上|地面以下|会期|原建筑|原房子|啥时候|烟囱|佛塔|屋顶|塔顶|上面|主楼|陈列|馆藏|办事处|洋行|分行|当初|车站|迁来|停止|出资|具体|出入口|打包厂|火车站|老厂房|厂房|原来)/.test(plain))return unknown();
  if(/博物馆|车站|寺庙|银行|公寓|酒店|纪念馆|大殿/.test(plain)){
    const types=[[/博物馆|纪念馆/,[1,2,3,9]],[/车站/,[6]],[/寺庙|大殿/,[8]],[/银行/,[7,13,15]],[/公寓|酒店/,[0,1]]];
    if(types.some(([p,a])=>p.test(plain)&&!a.includes(current)))return unknown();
  }
  if(en){
    const words=q.toLowerCase().match(/[a-z]+/g)||[];
    if(words.some(w=>!guideQuestionWords.has(w)&&!guideRecordWords[current].has(w)))return unknown();
  }
 }
 if(/[a-z]{2,}/i.test(z)&&/museumof|theatre|palace|monument|castle|cathedral|university|school|bridge|oxford|sydney|london|paris|church|apartmentsin|hospital|avenuein/.test(z))return unknown();
 if(/虚构|传言|详细住址|居然|扮演|扮成|隐藏|编造|幽灵|英文小说|扯|造假|剧本|乱编|imagine|makeup|invent|folktale/.test(z))return unknown();
 if(/哪家|谁|who/.test(z)&&/经营|股东|租|翻修|修复|住|lived|tenant|owner|occupant|resident|landlord|owns|owned|manag/.test(z)&&![2,9].includes(current))return unknown();
 // Never use an address or a historic opening date to answer a practical
 // request for tickets, transport, or the current opening schedule.
 if(floorQuestion&&/电梯|停车|车库|总统套|客房|房号|房间|餐厅|餐馆|大堂|咖啡|办公室在|住在|住几楼|garage|parking|lift|elevator|restaurant|bedroom|suite|whichroom/.test(z))return unknown();
 if(levelWord.test(z)&&/多高|高度|层高|层距|height|howtall|howhigh/.test(z))return unknown();
 if(/门票|预约|票价|开放时间|几点|周末|导航|电话|路线|停车|几号线|地铁|公交|怎么去|怎么走|要多久|有多远|开门时间|开门吗|开不开|闭馆|周[一二三四五六日天]|(?:今天|明天|现在|还)(?:开放|开门|去|有票|能)|howmuch|admission|ticket|hours|price|schedule|weekend|opentoday|howdoiget|parking|nearby|what(?:time|daysoftheweek)(?:does|is|can)/.test(z))return unknown();
 if(!best&&/展馆|住宅|展厅|铁路|塔|宝殿/.test(z)&&!s.facts.some(f=>f.t[0].includes(z.match(/展馆|住宅|展厅|铁路|塔|宝殿/)[0]))&&!/展馆|展厅/.test(z))return unknown();
 if(current!==9&&/空袭|损毁|炸毁|被炸|轰炸|被毁|bombed|bombing|destroyed|destruction/.test(z))return unknown();
 if(/不再通车|停止营运|停止运行|最后一班|停止使用|停运|closedown|outofservice|nolonger/.test(z)&&current===6)return {...r,items:[s.facts[1]]};
 const sourced=(...tags)=>({...r,items:s.facts.filter(f=>tags.some(k=>f.keys.includes(k)))});
 if(current===0){
  if(/动工|开工|建造|建成|施工|build|construct/.test(z)&&/多少年|几年|多久|相隔|howlong|howmanyyears/.test(z))return sourced('date');
  if(/砖粉|色差|补墙|修墙|修砖|补砖|brickdust|brickpowder|brickrepair/.test(z))return sourced('restore');
  if(/轮廓|平面形状|什么形状|俯瞰|shape|fromabove|birdseye/.test(z))return sourced('corner');
 }
 if(current===6&&/哪两.{0,4}(城|地)|哪两个市|两端|哪到哪|which.*cities|what.*cities|which.*connect/.test(z))return sourced('railLine');
 if(current===7&&/开工|始建|动工|began|started/.test(z)&&/完工|落成|建成|竣工|completed|finished/.test(z))return sourced('date','completion');
 if(current===8&&/底座|边长|殿基|每边|baseof|sidelength|eachside/.test(z))return sourced('size');
 const primary=(...tags)=>{
   const items=keys(...tags).slice(0,2);
   return items.length?{...r,items}:unknown();
 };
 if(floorFollowUp&&current!==1){
   if(/地下|地下室/.test(z)&&current!==0)return unknown();
   return primary('level');
 }
 if(current===0){
  if(/大巴公|小巴公|大小巴公|两个巴公|两座公寓|larger|smaller|twoblocks|twoapartments|twohalves|dabagong|xiaobagong/.test(full)&&/为什么|为何|叫|由来|区别|得名|名字|分别是|分成|区分|各住|住哪|who|why|name|difference|divided|blocks/.test(full))return primary('pairOrigin');
  if(/最初|原来|初建|原本|建成时|original/.test(z)&&/套|分隔|apartments/.test(z))return primary('apartments');
  if(/楼梯|台阶|stair/.test(z)){
    if(/台阶|多少级|多高|谁修|谁做|哪年造|多少阶|steps|howtall|whobuilt|howhigh|whomade/.test(z))return unknown();
    return primary('stairs');
  }
  if(/(?:具体|酒店|宾馆|hotel).*(?:价格|多少钱|电话|预约|餐厅|房费|房间|几间|客房)|价格|房费|roomrate/.test(z))return unknown();
  if(/大面向|小面向/.test(z)||/大巴公|小巴公/.test(q)&&/哪|面向|朝|靠/.test(z))return primary('pair');
 }
 if(current===1){
  // The place, the meeting and the later memorial have independent dates.
  // The place alias may consume the whole event name, so consult full as well.
  if(/参会人数|多少人|多少位|几位|几人|出席|旁听|谁(?:主持|出席|参加|参会)|主持人|主持会议|参加者|开了多久|持续|时长|多长时间|几点|attend|delegate|participants?|howlong|chair(?:ed|man)|whopresided/.test(z))return unknown();
  if(floorQuestion||/在哪一层|在哪层|第几层|第几楼|哪一层|楼层安排|楼层分布|layout/.test(z)){
    if(/地下|basement|belowground/.test(z))return unknown();
    if(/总|共|有几层|几层高|多少层|层数|楼层安排|楼层分布|展厅|展览|layout|howmany|floors|storeys|levels/.test(z))return primary('levels');
    if(meeting||/会址|场地|会场|开会|举行|会议室|原址/.test(z)||/whichfloor|whatfloor/.test(z))return {...r,items:[s.facts[0]]};
    return primary('levels');
  }
  if(/题写|题字|馆标|馆名|谁题|题的|inscrib|inscription/.test(z))return primary('title');
  if(/何时建馆|哪年建馆|何时建立纪念馆|(?:纪念馆|博物馆).*(?:成立|始建|修建|落成|建成)|museum.*built|memorial.*built/.test(z))return unknown();
  if(/开馆|开放|对外|开幕|(?:何时|哪年)开门|opened|when.*open|year.*open|date.*open|openingdate/.test(z))return primary('opening');
  if(/毛泽东|瞿秋白|提出|发言|选出|政治局|枪杆|mao|quqiubai/.test(z))return primary('quote');
  if(/地址|门牌|路口|哪条街|哪条路|地点|在哪(?:里|儿)|什么地方|address|where(?:was|did)|location/.test(z))return primary('addr');
  if(/具体有几人|人数|哪些人|参会者|参会人员|谁来参会|列席|名单|代表|代表团|会后|参会|缺席|absent|who(?:went|joined|attended)/.test(z))return unknown();
  if(build&&when.test(z)&&!/谁|什么人|哪位|哪些人|何人|who|howlong|duration|多少年|多久/.test(z))return primary('date');
  if(/出资|承建|设计|建造者|哪国|谁建|谁盖|建筑师|住户|谁住|房主|owner|builder|architect|whobuilt|designed/.test(z))return unknown();
  if(when.test(z)&&/保护|列入|文保|国家|遗产|翻修|维修|复原|修缮|修复|还原|登记|陈列|展览|装修|listed|protect|restor|renov|display|reopen/.test(z))return unknown();
  if(when.test(z)&&!build&&!nonHistoric.test(z)){
    if(namedMemorial)return unknown();
    const isEvent=meeting||/八七会议$|87会议$|august7conference$/.test(best?.a||'');
    if(isEvent)return primary('event');
    if(!/建筑|公寓|房屋|房子|建造|楼房|楼栋|建筑年代|building|apartment|yihexinfang/.test(z)&&!/怡和新房/.test(full))return unknown();
  }
  if(/决议|决定|议题|讨论|会议内容|谁召开|谁开会|为何得名|名字来历|来由|agenda|decide|policy|convene/.test(z))return primary('event');
 }
 if(current===2){
  if(/展出什么|有什么可看|能看到什么|能看什么|看什么|陈列什么|展示什么|whatcan(?:visitors|i|we|you)see|ondisplay|whatisdisplayed/.test(z))return primary('look');
  // Here construction can refer to the railway project, rather than to
  // construction of the residence (whose date is not in these sources).
  if(/铁路|铁道|railway|railroad/.test(z)){
    if(/通车|完工|开工|造价|多少公里|长度|全程|多长|始发|终点|起点|途经|线路|竣工|哪年建成|cost|length|howlong|station|completed|opened/.test(z))return unknown();
    if(/主持|修建|负责|承担|任职|工程|建设|哪条|哪一条|哪个|什么|主管|修的|work|direct|supervis|oversaw|responsible|which|what/.test(z))return primary('rail');
  }
  if(/定级|藏品|馆藏|文物件数|collection|objects?|grade[ds]?|arte?facts?|items?|relics?/.test(z)){
    if(/价值|年代|清单|名单|具体是哪些|哪件|谁捐|原件|哪年征集|worth|price|donat|listof|whichitems/.test(z))return unknown();
    return primary('collection');
  }
  if(/居住|起居|住了多久|什么时间住|住到|在哪段时间|哪几年住|railway|railroad/.test(z)&&!/面积|建筑|为何|为什么/.test(z))return primary('live');
 }
 if(current===3){
  if(/办公地点|哪些机构|什么机构|谁在.{0,5}办公|机关用途|政治局常委|中央秘书厅|(?:以前|过去|当年|原来|曾经).{0,8}(?:做什么|什么地方|干什么|做啥|用途)|usedfor|workedhere|whatwas|whoseoffice/.test(z))return primary('officeUse');
  if(/几座|哪几栋|几栋|几幢|包括哪些|由哪|howmanybuildings|howmanyhistoricbuildings/.test(z))return primary('form');
  if(/称|代号|61号|六十一号|代名/.test(z))return primary('name');
 }
 if(current===5){
  if(/设计|施工|承建|建筑师|designed|architect|contractor/.test(z))return primary('design');
  if(/出入口|几个入口|几扇门|entrances?/.test(z))return primary('gates');
  if(/烟囱|chimneys?/.test(z))return /烟囱.*(?:多高|材料|砖|谁|年份|尺寸|位置)|height|madeof/.test(z)?unknown():primary('form');
 }
 if(current===6){
  if(/站房|塔堡|拱窗|stationbuilding|towers|semicircular/.test(z)&&!/设计者|建筑师|谁设计|材料|造价|高度|尺寸|cost|architect|designed|height|material/.test(z))return primary('stationHall');
  if(/铁路|铁路线|哪条线|哪一条线|railway|railroad|whichline|whatline/.test(z)&&/哪|什么|全线通车|京汉|which|what|serve|terminus|jinghan/.test(z)&&!/长度|车速|用时|设计|造价|长多少|kilomet|speed|cost|long|designer/.test(z))return primary('railLine');
  if(/何时启用|启用|开始使用|投入运营|投入使用|投入运行|开始运营|开始营运|建成通车|通车时间|开始通车|通车日期|beginservice|openforservice|beganoperation/.test(z)&&!/停止|停用|停运|停驶|停业/.test(z))return primary('opening');
  if(/始建|开工|哪年建的|哪年建造|建于|什么时候建|built|construction/.test(z))return primary('groundbreaking');
  if(/哪两条路|哪两条街|交口|哪条大道|whichroads|whichstreets|intersection/.test(z))return primary('addr');
 }
 if(current===7){
   if(/图书馆|library/.test(z)&&/迁|开放|开馆|move|open/.test(z))return primary('library');
   if(/竣工|落成|完工|建成|completed|finished|completion/.test(z)&&when.test(z))return primary('completion');
   if(/建筑师|设计师|哪位设计|设计者|architect(?!ur)/.test(z))return primary('design');
 }
 if(current===8){
   if(/风格|样式|建筑元素|融合|哥特|希腊|伊斯兰|缅甸|玫瑰花窗|柱头|style|influences|gothic|greek|islamic/.test(z)&&!/建筑师|设计师|谁设计|designer|whodesigned/.test(z))return primary('styleMix');
   if(/题写|题名|寺名|题字|谁题|inscription|inscribed/.test(z))return primary('title');
   if(/佛塔|塔尖|塔的|塔身|塔具体|塔是|pagoda|tower/.test(z)&&/什么材料|材质|用什么|谁建|谁设计|高度|多高|高多少|多大|height|madeof|material/.test(z))return unknown();
   if(/塔|pagoda|tower/.test(z)&&/为什么|象征|原因|寓意|why|symbol/.test(z))return primary('meaning');
 }
 if(current===9){
   if(/哪些人|哪些历史人物|哪些人物|谁在这里工作|whoworked|whichpeople/.test(z))return primary('event','director');
   if(/轰炸|炸毁|被毁|损毁|遭炸|被炸|空袭|重建|修复|修缮|修葺|重修|修好|bomb|destroy|destruction|damage|rebuild|rebuilt|restor|repair/.test(z)){
     if(/多少|谁|哪国|死伤|经过|部队|方式|几次|飞机|何人|who|whichcountry|howmany|howmuch|casualt|whydid/.test(z))return unknown();
     return primary('restore');
   }
   if(/撤离|撤退|撤出|离开|失守|撤走|evacuat|withdraw|vacat|leave|left/.test(z))return primary('end');
   if(/原来|原先|最初|原址|最早|original/.test(z)&&/办公|位置|地点|哪里|在哪|地址|何处|address|where/.test(z))return primary('event');
   if(/处长|负责人|谁负责管理|主任|主事人|director|chief|who(?:was|is)?(?:the)?(?:head|lead|led|ran|oversaw|managed|incharge)|headof|inchargeof/.test(z)){
     if(/馆长|纪念馆|副处长|现任|目前|现在|current|museum|memorial|today|deputy/.test(z))return unknown();
     return primary('director');
   }
   if(/题写|馆名|题字|inscription|inscribed/.test(z))return primary('title');
 }
 if(/原建筑|这栋|这个|该建筑|这里|始建|建成|修建|落成|所建|竣工|开建|建的|建于|哪年建|年代|built|construct/.test(z)&&[2,3,9].includes(current)&&/建成|修建|始建|落成|竣工|开建|建的|建于|哪年建|所建|年代|built|construct/.test(z))return unknown();
 if(current===1&&/会场.*几楼|会场.*哪层|开会.*几楼/.test(z))return {...r,items:[s.facts[0]]};
 if(/地址|门牌|几号|哪个路口|哪两条街|哪个路段|哪条街|哪一个路口|地处哪里|坐落于|whereis|whatstreet|location|address/.test(z)&&!/几号开|几号召|几号举|今天|明天|几号建|电话|商场|附近|停车|导航|地铁|车程|乘车|线路|怎么走|怎么去|路线|花费|到达|旁边|酒店房间/.test(z))return primary('addr');

 // 省略主语的追问仅接受普通指代，防止用当前建筑回答陌生专名。
 if(!best){
   if(en&&/^[A-Z]/.test(q.trim())&&/\b[A-Z][a-z]+/.test(q.trim().replace(/^[A-Z][a-z]+/,'').replace(/\b(The|This|Its|What|Is|Where|How|Why|Building|Site|House|When|Was|Built|Who|It|There|History|Please|Tell|Me|About|Can|You)\b/g,'')))return unknown();
   const clean=z.replace(/^(您好|你好|请问|请|我想知道|帮忙|能告诉我|告诉我|那|还有|再问一下|顺便问下|那么|先问问)+/,'');
   if(!en&&!floorFollowUp&&/^[一-龥]{2,}?(?:在哪里|在哪儿|在哪|何时|什么时候|哪年|哪一年|几层|多高|的历史|的地址|的建筑|的设计师|怎么去)/.test(clean)&&!/^(这|那|它|此|该|这里|当时|现在|原来|以前|建筑|老房子|房子|旧址|大楼|公寓|陈列馆|周恩来|纪念馆|会址|会议|会场|老站|车站|酒店|大殿|故居|楼|馆|开馆|建成|始建|修建|修复|修缮|竣工|完工|开业|开工|开放|召开的|建于|地址|具体|是|到底|街|原址)/.test(clean))return unknown();
 }
 if(/附近|地标排行|纪念品|值钱|多重|宽度|窗户数量|多少扇|几扇|几间|几户|户数|多少户|多少间|租多少钱|租金|多少砖|多少块|多少米远|多宽|何时拆|多深|客流|有多贵|多少套|建筑成本|开销|有几人|多少位|开放日|对外开放时间|购票|几时开门|几点关门|买票|demolish|capacity|howmanywindows|howmanyrooms|howmanyfamilies|howmanybricks|howwide|width|howheavy|门票|票务|收费|免费|打卡|几点|周[一二三四五六日天末]|开门|闭馆|关门|周围|附近|景点|可不可以|能不能进|可以进|可以去|酒店价格|现在开放|是否开放|对外开放吗|还开放|还开吗|还营业|有没有开放|参观吗|客房|房间|租金|造价|造工|花了|耗资|多少人|谁住|老板|产权|归谁|传闻|灵异|怪事|故事是真的吗|凶案|秘闻|自杀|死了|拍摄|拍电影|拍照|打车|坐车|距离|咖啡|商店|附近|餐厅|吃饭|几号线|房租|工资|买卖|房东|何时拆|拆除|会不会|何时倒塌|怎么去|有多远|导游|联系电话|领导人|为什么建|为何建|whybuilt|whywas.*built|is.*open|canivisit|allowed|visiting|openingtime|whatime|whattime|time.*close|weekdays|tomorrow|reservation|fare|entrancefee|rooms|howfar|nearby|restaurant|owner|howcaniget|howdoiget|directions|有票|票价|怎么走|导航|停车|路线|民宿|多少钱|开放时间|开放吗|营业|人流|预约|电话|联系|网红|鬼|闹|传说|绯闻|住一晚|天气|明天|今日|今天几点|美食|推荐吃|总统|身高|生日|几岁|后代|爱人|妻子|女儿|到底是谁|房价|地铁|公交|参观时间|ticket|price|cost|admission|hours|phone|weather|busroute|metro|parking|ghost|booka|howmuch|opentoday|weekend/.test(z))return unknown();
 if(!best&&/[\u4e00-\u9fa5]{2,}(?:故居|博物馆|旧址|大楼|大厦|银行|车站|火车站|大学|公馆|洋行|教堂|会址|公司|酒店|寺庙|大桥|大街|花园|黄鹤楼)/.test(z)&&!/这个|这栋|这里|这座|这家|那座|那个|哪家|曾是|现在|后来/.test(z))return unknown();
 const take=(...indices)=>({...r,items:indices.map(i=>s.facts[i]).filter(Boolean)});
 if(current===2&&/从事|任职|工作|任期/.test(z))return primary('live');
 if(/谁.*住过|谁.*在这儿住|谁.*在这里住/.test(z)&&![2,9].includes(current))return unknown();
 if(/设计师|谁设计|设计者|designer|whodesigned|architect(?!ure|ural)/.test(z)&&!keys('design').length)return unknown();
 if(/谁建|谁造|谁修建|谁出资|谁投资|出资人|建造者|whobuilt|whofunded|financed/.test(z)&&![0,4,5,8].includes(current))return unknown();
 if(/何时建|什么时候建|建于|始建|落成|建成|竣工|建造年代|when.*built/.test(z)&&[2,3,9].includes(current))return unknown();
 if(/何时修缮|哪年修缮|什么时候修缮|when.*restor/.test(z)&&![4,9].includes(current))return unknown();
 if(/什么时候开馆|哪年开馆|何时开馆|when.*open/.test(z)&&!keys('opening').length)return unknown();
 if(current===0){
   if(/大.*小|大和小|哪两|两栋|两幢|两座|天井|朝向|分别朝|larger|smaller/.test(z))return take(0);
   if(/尖|转角|拐角|三角|绰号|corner|triangular/.test(z))return take(3);
   if(/万里茶道|酒店|宾馆|hotel/.test(z)&&!/设计|装修|投资|楼层|几层|地址|哪里|在哪|where/.test(z))return take(4);
   if(/谁|什么人|哪国|国籍|俄国|茶商|来历|旧称|得名|由来|为什么叫|为何叫|取名|为啥叫|名字|who|named|russian/.test(z)&&!/题|修复|修缮|装修|入驻|施工|承建|屋主|住|居|租|设计|购买|收购|管理|经营|deco|restore|manage|own|live/.test(z))return take(1);
 }
 if(current===1){
   if(/毛泽东|瞿秋白|提出|发言|选出|政治局|枪杆|mao|quqiubai/.test(z))return take(2);
   if(/馆标|题字|邓小平|开馆|何时开放|什么时候开放|inscrib|open/.test(z))return take(3);
   if(/召开|举行|决议|决定|议题|会议内容|由来|得名|discuss/.test(z)&&!build)return take(1);
 }
 if(current===2&&/什么时候住|住了|住过|哪年住|哪个铁路|修的什么|在哪年|工作|工程师|职业|职业|多久|lived|livehere|engineer|rail/.test(z))return take(0);
 if(current===3&&/代称|迁|搬|什么时候来|何时来|从哪|move/.test(z))return take(0);
 if(current===4&&/如今|现在|现在做|改造成|当前|当下|today|now|currently|atpresent/.test(z)&&/做|干嘛|用途|用来|作用|变成|经营|used|use|purpose|business/.test(z)&&!/当年|从前|过去|原来|以前|比较|then|before|originally/.test(z))return primary('now');
 if(current===4&&/打包的|打包啥|打的|生产|棉花|英商|货物|滑道|阀门|packed|packhere|packaged/.test(z))return take(0);
 if(current===5&&/肥皂|做.*生意|经销|销售|售卖|sell|sold/.test(z))return take(1);
 if(current===6&&/停|停止|废弃|结束|关闭|告别|closed?|shutdown|outofservice|stop/.test(z))return take(1);
 if(current===7&&/前身|原先|以前|原来|曾经|如今|现在|usedtobe|before/.test(z))return take(0);
 if(current===8&&/数塔|多少塔|几座|多少座|几尊|几个塔|多少个塔|几根塔|几座塔|数到|九塔|七塔|pagodas?|towers?/.test(z))return take(0);
 if(current===9){
  if(/周恩来|进驻|移到|搬|迁|到这里|来这里|原先|最早|zhou|move/.test(z))return take(0);
  if(/撤离|离开|失守|作用|贡献|做了什么|工作内容|evacuat/.test(z))return take(2);
  if(/炸|损毁|重建|重修|题写|馆名|纪念馆.*开|bomb|inscribed/.test(z))return take(1);
 }
 if(current===18&&/几栋|多少栋|多少建筑|多少幢|街头博物馆|howmany/.test(z))return take(1);
 const checks=[
 ['addr',/在哪|哪里|地址|哪条路|哪条街|什么路|什么街|哪个位置|什么地方|什么区|哪一条|哪一个区|地[点址]|路口|门牌|哪儿|坐落|什么位置|位于|在哪条|位置|何处|哪个区|whereis|whereexactly|wheredoes|wheredo|wherecan|located|address|location|whichstreet/],
 ['design',/设计|建筑师|设计者|architect(?!ure|ural)|designed|designer/],
 ['protect',/文保|文物|保护|遗产|protected|heritage|listed/],
 ['restore',/修缮|修复|维修|改造|翻新|restor|renovat/],
 ['end',/停用|歇业|关闭|撤离|停运|什么时候关|shutdown|closed|stopoperat/],
 ['tower',/几座塔|几座佛塔|塔有|佛塔|pagoda|tower/],['pair',/大小|大巴公|小巴公|两座|两栋|twoblock/],['corner',/拐角|尖角|缠头|转角|三角形|corner/],
 ['title',/题写|题字|题的|inscription|calligraph/],['area',/占多大|占多少|面积|多大|占地|几平方|squaremet|area|howbig/],['length',/多长|长度|howlong|length/],
 ['size',/多高|高度|howtall|height/],['level',levelWord],['material',/材质|材料|用什么建|什么做的|什么砌|建筑结构|构造|什么结构|什么建材|砖木|砖混|material|structure|madeof/],
 ['style',/风格|建筑样式|式样|style|architectural/],['prize',/获奖|奖项|什么奖|得奖|荣誉|prize|award/],['tea',/茶道|tearoad|tearoute/],
 ['opening',/开馆|开业|开张|开放|设立|开通|启用|何时开|opened|when.*open|inaugurat/],
 ['event',/会议|开会|搬来|迁|历史事件|发生|进驻|happen|move|meeting/],
 ['live',/居住|住过|住了|居多久|住在|lived|stay/],['rail',/铁路|工程|railway|railroad/],
 ['who',/谁建|谁造|谁出资|谁修|投资|建造者|什么人|谁是|是谁|谁主持|人物|哪国人|whobuilt|whowas|whowere|builder|financed|whofound/],
 ['date',/动工|盖的|盖成|结束施工|始造|开建|年代|哪年|哪一年|几几年|年份|开工|竣工|始建|建造|何年|落成|建起|建的|修建|修的|修好|建于|建成|多久历史|年建|多少年|何时建|几时建|when|built|date|year|howold|complete/],
 ['name',/名字|名称|来历|旧称|得名|由来|为什么叫|为啥叫|原名|曾用名|名叫|命名|俗称|旧名|别名|named|nameof|itsname/],
 ['now',/今天|如今|现在|变成|改成|today|now|current|present/],
 ['use',/干嘛|做啥|做的|生产什么|干啥|起什么|何用|干什么|做什么|作用|原来|以前|用途|前身|过去|经营|打包什么|卖什么|做啥|用来|干啥|最初|用处|usedfor|usedto|purpose|original|whatwas|whatdid/],
 ['form',/长什么样|构造|建筑特色|特点|建筑特征|看点|外观|几根|烟囱|chimney|architecture|特色|有什么可看|看什么|features|looklike|seehere|appearance|unique/],
 ['importance',/意义|重要|特别|特殊|价值|important|significant/]];
 const hits=checks.filter(([,test])=>test.test(z)).map(([k])=>k);
 if(/何时|什么时候|几时|哪年/.test(z)&&!hits.length&&!best&&/^(它|这栋楼|这里|这座建筑|是)*(何时|什么时候|几时|哪年)(的|呢|啊)*$/.test(z))hits.push('date');
 if(hits.some(k=>['end','opening','event','restore','title','live','protect','prize'].includes(k))&&hits.includes('date'))hits.splice(hits.indexOf('date'),1);
 if(hits.includes('now')&&!keys('now').length)return unknown();
 if(hits.includes('area')&&hits.includes('level')&&/floorarea/.test(z))hits.splice(hits.indexOf('level'),1);
 if(hits.includes('style')&&hits.includes('design')&&/建筑设计风格|什么设计风格/.test(z))hits.splice(hits.indexOf('design'),1);
 if(/(何时|哪年|什么时候).*(开放|开馆|开业|开张|停用|停运|撤离|修复|开会|召开)/.test(z))hits.splice(hits.indexOf('date')>=0?hits.indexOf('date'):hits.length,1);
 if(hits.length===1&&hits[0]==='date'&&/when/.test(z)&&!/built|construct|complet|date|year|found|establish|finish|start|whenwasit|whenwasthis|whenwasthat/.test(z))return unknown();
 if(!hits.length){
  if(z&&!isGuideIntroduction(z))return unknown();
  r.items=s.facts.slice(0,Math.min(3,s.facts.length));return r;
 }
 let found=hits.map(k=>keys(k)[0]).filter(Boolean);
 if(!found.length)return unknown();
 r.items=[...new Set(found)].slice(0,3);
 return r;
}
