"use strict";
const refs=[
 null,
 [
  "巴公房子复活记",
  "https://www.wuhan.gov.cn/sy/whyw/202205/t20220525_1976737.shtml",
  "文末「巴公房子历史背景」、修缮记录"
 ],
 [
  "112岁巴公房子露出老底子“活起来”",
  "https://www.wuhan.gov.cn/zjwh/whly/202205/t20220524_1976148.shtml",
  "文末历史背景，地上地下层数及大、小巴公"
 ],
 [
  "百年巴公房子变身酒店对外开放",
  "https://www.wuhan.gov.cn/sy/whyw/202412/t20241206_2494358.shtml",
  "开业、茶道及保护沿革"
 ],
 [
  "百年建筑再现峥嵘岁月",
  "https://wlj.wuhan.gov.cn/zwgk_27/zwdt/xydt/202101/t20210125_1616677.shtml",
  "怡和新房、会址考证、纪念馆开放及题字"
 ],
 [
  "八七会议会址纪念馆",
  "https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437249.shtml",
  "馆址、会议、展厅与保护身份"
 ],
 [
  "江汉关博物馆等三馆简介",
  "https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437247.shtml",
  "詹天佑故居博物馆段"
 ],
 [
  "武汉中共中央机关旧址纪念馆",
  "https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437239.shtml",
  "地址、原四民街、建筑组成及展陈"
 ],
 [
  "武汉市第五批市级文物保护单位名单",
  "https://www.wuhan.gov.cn/zwgk/xxgk/zfgb/202306/P020230627599373630990.pdf#page=6",
  "近现代史迹及代表性建筑，见各条总序号"
 ],
 [
  "平和坊开街",
  "https://www.wuhan.gov.cn/zwgk/xxgk/zdjsxm/ssqk/202011/t20201102_1490107.shtml",
  "平和打包厂旧址、一期修缮及获奖"
 ],
 [
  "志愿者带着外地游客“走读”汉口老建筑",
  "https://www.wuhan.gov.cn/zjwh/whly/202304/t20230430_2194202.shtml",
  "平和打包厂段，棉花打包和工业遗迹"
 ],
 [
  "现场实拍！武汉这座不可移动的老建筑 重回百年前模样",
  "https://www.wuhan.gov.cn/sy/whyw/202405/t20240522_2405513.shtml",
  "卜内门洋行，租界志引述、建筑与修缮"
 ],
 [
  "帧帧照片诉说：江岸人间烟火、诗意栖居",
  "https://www.wuhan.gov.cn/sy/whyw/202508/t20250801_2628418.shtml",
  "大智门开通和停用"
 ],
 [
  "武汉市公安局江岸区分局车站派出所相关报道",
  "https://gaj.wuhan.gov.cn/jmzx/jwdt/202410/t20241028_2474727.html",
  "首段，车站位置和建筑风格"
 ],
 [
  "武汉美术馆",
  "https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202310/t20231017_2281350.shtml",
  "汉口馆前身、设计与地址"
 ],
 [
  "古德寺：汉传佛教第一奇观",
  "https://www.wuhan.gov.cn/zjwh/whly/202506/t20250628_2602209.shtml",
  "寺史、圆通宝殿外观、年代及设计争议"
 ],
 [
  "八路军武汉办事处旧址纪念馆",
  "https://wlj.wuhan.gov.cn/zfxxgk/fdzdgknr/jgjj/zsdw/202008/t20200827_1437250.shtml",
  "旧址位置、人员、活动与修复"
 ],
 [
  "武汉市第十批优秀历史建筑保护目录",
  "https://www.wuhan.gov.cn/zwgk/xxgk/zfwj/szfwj/202003/P020191022607748143387.pdf#page=2",
  "二级保护第 1 项，惠罗公司旧址"
 ],
 [
  "《中国日报》跨版聚焦！江岸被世界看见",
  "https://www.wuhan.gov.cn/sy/kwh/202607/t20260706_2817301.shtml",
  "黎黄陂路的长度、沿革、旧名及街头博物馆"
 ],
 [
  "《武汉文史资料》2020 年第 8 期 · 大智门火车站",
  "https://www.whzx.gov.cn/zxzl/wsl/whwszl/202301/P020240129741540350213.pdf#page=54",
  "第 53–54 页，京汉铁路沿线车站、历代站房与四座塔堡"
 ],
 [
  "《武汉文史资料》2023 年第 3 期 · 武汉图书馆",
  "https://www.dxh.gov.cn/YXLKG_16692/wszl/202305/P020250508258021618616.pdf#page=6",
  "第 6 页，金城银行大楼落成及武汉图书馆迁入"
 ]
];
const sites=[];
function place(z,e,alias,street,road,ref,tag,enTag,lines){
  const facts=lines.trim().split('\n').map(s=>{let [keys,r,cn,en]=s.split('|');return {keys:keys.split(' '),r:+r,t:[cn,en]}});
  facts.push({keys:['addr'],r:ref,t:[street+'。',road+'.']});
  sites.push({name:[z,e],alias:[z,e,...alias.split('|')],street:[street,road],ref,tag:[tag,enTag],facts});
}
place('巴公房子','Bagong House','巴公|巴诺夫|巴宫|巴工房子|bagong|ba gong|banov|banoff','鄱阳街、洞庭街、兰陵路与黎黄陂路交会处','Junction of Poyang, Dongting, Lanling and Lihuangpi',1,'红砖里的茶路','Tea and red brick',`
form pair look|2|站在街角，先看看两边的红墙。朝兰陵路的是大巴公，朝黎黄陂路的是小巴公，两座公寓中间围出一方三角形天井。|Follow the red walls around the corner. The larger block faces Lanling Road, the smaller one Lihuangpi Road. Together they enclose a triangular courtyard.
date who use name reason|1|“巴公”指的是俄国茶商巴诺夫兄弟。两人合建了这处高档公寓，1901 年动工，1910 年落成。|The name recalls the Banov brothers, Russian tea merchants. They built these luxury apartments together, starting in 1901 and finishing in 1910.
form style level material|2|红砖外墙背后是砖木结构。地面上三层，另有一层地下室，属于近代古典复兴式建筑。|Behind the red brick is a brick-and-timber structure with three floors above ground and a basement. Its style is Classical Revival.
form corner|1|整栋楼呈三角形。往尖角三楼看，那里的厅室像一顶僧帽，有“俄国缠头尖”的别名。|The plan is triangular. At the pointed end, a third-floor room resembles a monk’s cap and has a nickname referring to a Russian turban.
now opening tea|3|它是中俄万里茶道的遗存。2024 年 12 月 5 日，修缮后的武汉风貌巴公邸酒店在这里开业。|A trace of the China–Russia tea route survives here. The restored building opened as a hotel on 5 December 2024.
protect|1|1993 年入选武汉首批一级优秀历史建筑，2019 年进入中国世界文化遗产预备名单，2021 年列为湖北省文物保护单位。预备名单不等于正式列入世界遗产。|It received city recognition in 1993 and provincial protection in 2021. Its 2019 listing was on China’s tentative list, which does not mean World Heritage inscription.
restore|1|修缮时，工人逐层清除旧涂层，用同色砖粉补墙，还打通了大、小巴公之间的通道。|During repairs, workers exposed and patched the original brick with matching brick powder and linked the two blocks.
`);
place('八七会议会址','August 7 Conference Site','八七|87会议|八·七|怡和新房|august 7|august seventh|aug 7|august seventh|鄱阳街139号','鄱阳街 139 号，原三教街 41 号','139 Poyang Street, formerly 41 Sanjiao Street',5,'二楼的会议','A meeting upstairs',`
date use|4|沿鄱阳街走到 139 号，抬头看二楼。这里曾是商住两用的联排公寓怡和新房，1920 年落成。|At 139 Poyang Street, look up to the second floor. The site was part of Yihe Xinfang, a row of mixed-use apartments completed in 1920.
event name reason who importance|5|1927 年 8 月 7 日，中共中央在此召开紧急会议，决定实行土地革命和武装起义。会议以这一天得名。|On 7 August 1927, the CPC Central Committee held an emergency meeting here, adopting a policy of agrarian revolution and armed uprisings. The date gave the meeting its name.
who quote|5|毛泽东在发言中强调军事工作的重要性，提出政权与武装力量的关系。会议选出了以瞿秋白为首的临时中央政治局。|Mao Zedong spoke of the importance of military affairs and the link between political power and arms. A provisional Political Bureau headed by Qu Qiubai was elected.
opening now title|4|纪念馆在 1978 年 8 月 7 日开放。1980 年 5 月 20 日，邓小平题写了馆标。|The memorial opened on 7 August 1978. Deng Xiaoping wrote the inscription for its name on 20 May 1980.
protect area|5|会址是全国重点文物保护单位。纪念馆占地 982.2 平方米，展厅面积 795 平方米。|The site is protected nationally. The memorial grounds cover 982.2 square metres, including 795 square metres of gallery space.
`);
place('詹天佑故居','Zhan Tianyou Residence','詹天佑|詹天祐|zhan tianyou|zhan tian you|jeme tien|洞庭街65号','洞庭街 65 号，原鄂哈街 9 号','65 Dongting Street, formerly 9 Eha Street',6,'工程师在汉口','An engineer at home',`
live who rail use name|6|门牌从鄂哈街 9 号变成了洞庭街 65 号。1912 年至 1919 年，铁路工程师詹天佑主持汉粤川铁路工程时就住在这里。|Two addresses tell one story. Now 65 Dongting Street, once 9 Eha Street, this was engineer Zhan Tianyou’s home from 1912 to 1919 as he directed the Han–Yue–Chuan railway project.
opening now protect|6|1993 年 4 月 26 日，故居陈列馆开放。2001 年故居成为全国重点文物保护单位，2016 年并入江汉关博物馆。|The exhibition opened on 26 April 1993. National protection followed in 2001 and the museum joined the Jianghanguan Museum in 2016.
area look|6|博物馆占地 782 平方米，建筑面积 920 平方米。500 平方米的陈列空间里，可以从实物、老照片和复原场景中了解这位工程师。|The museum covers 782 square metres of land with 920 square metres of floor area. Its 500 square metres of displays use objects, photographs and reconstructed scenes.
`);
place('武汉中共中央机关旧址','Former CPC Central Offices','中共中央|中央机关|四民街|61号|中央旧址|cpc central|communist party offices','纪念馆位于胜利街 163–171 号，老机关原址为四民街 61、62 号','Memorial at 163–171 Shengli Street, former offices at 61 and 62 Simin Street',7,'门牌里的记忆','The story of No. 61',`
event name use reason who|7|为什么史料里常说“61 号”？1927 年 4 月，中共中央机关从上海迁来，在原四民街 61、62 号办公，“61 号”便成了机关的代称。|Why does No. 61 appear in the records? In April 1927, the CPC Central Committee moved from Shanghai into Nos. 61 and 62 Simin Street. No. 61 became shorthand for its offices.
now form look|7|沿胜利街看，纪念馆包括三座历史建筑。除机关旧址本身，还有唐生智公馆旧址和怡和洋行公寓旧址。|The memorial on Shengli Street spans three historic buildings. The former offices share the site with Tang Shengzhi’s former residence and the former Jardine Matheson apartments.
area protect|7|旧址为全国重点文物保护单位。纪念馆占地 2495 平方米，展厅约 3000 平方米。|This nationally protected site houses a memorial on 2,495 square metres of land with about 3,000 square metres of gallery space.
`);
place('平和打包厂旧址','Pinghe Packing Factory','平和|打包厂|平和坊|pinghe|packing factory|ping he|青岛路10号','青岛路 10 至 12 号（文保名单总序号 40）','10–12 Qingdao Road (municipal list no. 40)',8,'从棉包到书架','From cotton to books',`
who use name look|10|猜猜厂里打包的是什么？是棉花。英国商人在汉口办起打包厂。2023 年的走读记录里，游客还能在这里找到货物滑道和蒸汽阀门。|What was packed here? Cotton. British merchants set up the factory in Hankou. In 2023, visitors still spotted a goods chute and a steam valve.
now form material|9|从红砖墙和高而深的走廊间穿过去，旧厂房如今有了另一个身份。修缮后，书店和设计、文创企业陆续入驻。|Look for the red brickwork and tall, deep corridors. After restoration, the former factory welcomed a bookshop and creative businesses.
date protect|8|武汉市第五批市级文物保护单位名单总序号 40，登记的建成年代是 1905 年。|Entry 40 of Wuhan’s fifth list of municipal heritage sites records 1905 as the construction year.
restore opening prize|9|一期修缮于 2017 年 3 月启动，2018 年 6 月完工，2019 年初投入运营。同年 10 月，保护再利用工程获得联合国教科文组织亚太地区文化遗产保护荣誉奖。|Restoration ran from March 2017 to June 2018. The project opened in early 2019 and received a UNESCO Asia-Pacific heritage conservation award in October that year.
area|9|打包厂建筑群的总建筑面积约 3.3 万平方米。|The factory complex has around 33,000 square metres of floor space.
`);
place('卜内门洋行汉口分行旧址','Brunner Mond, Hankou Branch','卜内门|卜內門|brunner|buneimen|胜利街87号','胜利街 87 号','87 Shengli Street',11,'五座烟囱','Five chimneys',`
form level material area look|11|抬眼数一数红瓦坡顶上的烟囱，长方形的有五座。楼身三层，砖混结构，外墙露出红砖，建筑面积约 1990 平方米。|Count the rectangular chimneys on the pitched red roof. There are five. The three-storey building has exposed red brick and about 1,990 square metres of floor area.
use opening end|11|这么一座洋行，曾主要卖肥皂。按《汉口租界志》的记载，分行在 1900 至 1910 年间开业，1954 年歇业。|This trading house once specialised in soap. The local gazetteer dates the branch’s opening to 1900–1910 and its closure to 1954.
date who design|11|景明洋行在 1921 年设计了这栋大楼，汉协盛营造厂负责施工，1924 年竣工。|Jingming designed the building in 1921. Hanxiesheng carried out construction, completing it in 1924.
restore|11|2022 年公布的修缮方案包括坡屋面、壁炉、室内木门窗和水磨石地面等。|The 2022 restoration plan covered the sloping roof, fireplaces, interior wooden doors and windows, and terrazzo floors.
`);
place('大智门火车站','Dazhimen Station','大智门|老汉口站|dazhimen|da zhi men|旧汉口站','京汉大道与车站路交会处','Junction of Jinghan Avenue and Chezhan Road',13,'火车驶向江边','Rail meets river',`
opening rail use importance|12|想象火车和轮船在这里接力。老站 1903 年启用，车站路等道路把站场与长江码头串在一起，水陆联运由此汇集。|Picture goods changing between trains and boats. The station opened in 1903. Streets including Chezhan Road linked it to the Yangtze wharves, bringing rail and river transport together.
end now|12|1991 年 10 月 1 日，新汉口站建成后，大智门停用。新车站也延续了老站的建筑特色。|The old station went out of service on 1 October 1991 when the new Hankou station was completed. The new station carried on elements of its architecture.
style form look|13|站在京汉大道和车站路的丁字路口，可以找到这座法式风格的老站。它曾是中国第一条长距离准轨铁路的南端终点站。|At the T-junction of Jinghan Avenue and Chezhan Road stands a French-style building. This was the southern terminus of China’s first long-distance standard-gauge railway.
`);
place('金城银行大楼','Kin Cheng Bank Building','金城银行|武汉美术馆|汉口馆|jincheng|kin cheng|wuhan art museum|wuhan museum of art|保华街2号','中山大道保华街 2 号，武汉美术馆汉口馆','2 Baohua Street, Zhongshan Avenue, Wuhan Art Museum, Hankou',14,'银行变画廊','A bank becomes a gallery',`
now use name look|14|今天来这里看画，过去来这里办银行业务。武汉美术馆汉口馆的前身是金城银行大楼，坐落在中山大道与保华街围成的三角地块上。|Today the visitors come for art. The Hankou branch of Wuhan Art Museum occupies the former Kin Cheng Bank building on a triangular plot between Zhongshan Avenue and Baohua Street.
style form design date|14|大楼于 1930 年始建。建筑师庄俊采用了欧式古典复兴风格。|Work began in 1930. Architect Zhuang Jun chose a European Classical Revival style.
`);
place('古德寺圆通宝殿','Yuantong Hall, Gude Temple','古德寺|圆通宝殿|古德庵|gude|gu de|yuantong','工农兵路中段，古德寺天王殿后','Behind Tianwang Hall, Gude Temple, central Gongnongbing Road',15,'看不全的九座塔','The nine pagodas',`
style form look tower|15|站在地面上试着数塔，最多能数到七座。圆通宝殿的殿顶其实有九座佛塔。尖拱门和细长的柱子把视线引向塔尖。|Try counting the pagodas from the ground. You can see at most seven at once, but there are nine on the roof. Pointed arches and tall columns draw the eye upwards.
date use|15|古德寺始建于 1877 年。寺里的圆通宝殿到 1926 年才完工，开工时间有 1914 和 1921 年两说，暂无确切资料能排除其中一种。|Gude Temple dates from 1877. The Buddhist hall was completed in 1926. Sources differ between 1914 and 1921 for the start of construction.
design who material|15|昌宏法师主持建殿，采用了钢筋混凝土结构。关于设计师的具体身份，暂无确切资料。|The monk Changhong oversaw the project, which used reinforced concrete. The designer’s identity has not been verified.
area size|15|殿基是边长 35 米的正方形。大殿外高 25 米，内部高 16 米。|The square base measures 35 metres on each side. The hall is 25 metres high outside and 16 metres inside.
title|15|据报道引述的寺内资料，黎元洪在 1914 年为古德寺题写了寺名。|According to the temple records cited in the report, Li Yuanhong wrote the temple inscription in 1914.
`);
place('八路军武汉办事处旧址','Eighth Route Army Wuhan Office','八路军|长春街57号|eighth route|8th route','长春街 57 号，原中街 89 号','57 Changchun Street, formerly 89 Zhong Street',16,'旧址的两次生命','A second life',`
event use who live|16|办事处最早设在安仁里，1937 年 12 月才搬到这里。同月，周恩来来到这里，负责军事和统战工作。|The office began in Anrenli and moved here in December 1937. That month Zhou Enlai arrived to work on military and united front affairs.
restore opening now title|16|旧址在 1944 年被炸毁，1978 年开始修复。纪念馆在 1979 年 3 月 5 日开放，馆名由叶剑英题写。|Bombing destroyed the site in 1944. Restoration began in 1978. The memorial opened on 5 March 1979, with its name inscribed by Ye Jianying.
end importance|16|办事处曾筹集军需物资、输送青年到抗日前线。1938 年 10 月 25 日武汉失守，工作人员全部撤离。|The office collected supplies and helped young people reach the front. Staff evacuated when Wuhan fell on 25 October 1938.
area look|16|展馆建筑面积约 2625 平方米，复原陈列包括办公室、电台室和会议室。|Exhibits in the roughly 2,625 square metres of floor space include reconstructed offices, a radio room and a meeting room.
`);
const archive=[
['惠罗公司旧址','Huiluo Company','惠罗|huiluo','黎黄陂路 7 号','7 Lihuangpi Road',1920,1],
['汉口俄租界巡捕房旧址','Russian Concession Police Station','巡捕房|russian police','黎黄陂路 8 号','8 Lihuangpi Road',1902,49],
['保安洋行旧址','Baoan Trading House','保安洋行|baoan','青岛路 8 号','8 Qingdao Road',1914,44],
['上海银行汉口分行旧址','Shanghai Bank, Hankou','上海银行|shanghai bank','江汉路 60 号','60 Jianghan Road',1920,39],
['亚细亚火油公司汉口分公司旧址','Asiatic Petroleum, Hankou','亚细亚|火油|asiatic','天津路 1 号','1 Tianjin Road',1924,41],
['东方汇理银行汉口支行旧址','Bank of Indochina, Hankou','东方汇理|indochina|indochine','沿江大道 171 号','171 Yanjiang Avenue',1901,42],
['立兴洋行汉口分行旧址','Lixing Trading House, Hankou','立兴|lixing','沿江大道 183 号','183 Yanjiang Avenue',1901,43],
['英文楚报馆旧址','English Chu Newspaper Office','楚报|chu newspaper','胜利街 99 号','99 Shengli Street',1924,52]];
archive.forEach(([z,e,a,st,rd,y,n])=>{
let ref=n===1?17:8;
place(z,e,a+'|'+st.replace(/ /g,''),st,rd,ref,'补充档案','Listed site',
'date protect|'+ref+'|'+z+'的登记年代是 '+y+' 年。'+(n===1?'武汉市第十批优秀历史建筑目录将其列为二级保护第 1 项。':'见武汉市第五批市级文物保护单位名单总序号 '+n+'。')+'|The municipal register gives '+y+' for this building. '+(n===1?'See the tenth architectural list, Grade II, entry 1.':'See municipal heritage list five, entry '+n+'.'));
});
place('黎黄陂路','Lihuangpi Road','黎黄陂路|黎黄坡路|lihuangpi|li huang pi|lihuangbei','武汉市江岸区','Jiang’an District, Wuhan',18,'街道补记','Street notes',`
date name length|18|黎黄陂路长 604 米，始建于 1900 年，旧称夷玛街，1946 年定名为黎黄陂路。|The 604-metre street dates from 1900. Formerly Yima Street, it was named Lihuangpi Road in 1946.
form now importance|18|2026 年的报道统计这里保留着 17 栋历史建筑，包括老银行、洋行、医院和民居，因而有“街头博物馆”的称呼。|A 2026 report counts 17 historic buildings, including former banks, trading houses, hospitals and homes, giving the street its open-air museum nickname.
`);

// Supplementary records are appended to preserve the three spoken excerpts.
function addRecord(site,keys,source,zh,english){
  sites[site].facts.push({keys:keys.split(' '),r:source,t:[zh,english]});
}
addRecord(0,'apartments',1,'市政府刊载的修缮记录记载，巴公房子初建时有 29 套公寓，后来被分隔为 437 间。这里说的是历史格局。','The restoration account describes 29 apartments in the original building. Residents later divided them into 437 rooms. These are historic figures.');
addRecord(0,'stairs',3,'据 2024 年开业报道，原有的 10 座木楼梯全部得到保留。缺失的雕花由木匠参照原有样式补配。','A report from 2024 describes the retention of all ten original wooden staircases. Carpenters recreated missing carvings using the surviving patterns.');
addRecord(1,'levels level',4,'按武汉市文化和旅游局记载，纪念馆初建时一楼布展、二楼复原会场、三楼办公。','The cultural authority describes the initial layout of the memorial. The ground floor held an exhibition, the second recreated the meeting room and the third housed offices.');
addRecord(2,'collection',6,'武汉市文化和旅游局的博物馆简介记载，馆内有 43 件定级藏品，其中一级 3 件、二级 2 件、三级 11 件。','The museum profile lists 43 graded items, including three first-grade, two second-grade and eleven third-grade objects.');
addRecord(3,'opening',7,'武汉中共中央机关旧址纪念馆于 2016 年 9 月正式开放。','The memorial at the former CPC Central Offices opened in September 2016.');
addRecord(5,'gates',11,'这栋楼有两处出入口。临街的一处供对外经营使用，背面的一处主要供办公使用。','The building had two entrances. The one facing the street served customers. The one at the rear was mainly for office use.');
addRecord(5,'protect',11,'2011 年 12 月 29 日，卜内门洋行汉口旧址被确定为不可移动文物。','On 29 December 2011 the former Brunner Mond site in Hankou was identified as immovable cultural heritage.');
addRecord(6,'date groundbreaking',12,'据武汉市政府刊载的图文史料，大智门火车站于 1898 年始建，1903 年投入使用。','The account published by the city dates the start of construction at Dazhimen to 1898 and its entry into service to 1903.');
addRecord(8,'meaning',15,'武汉市政府刊载的报道将殿顶九座佛塔解释为象征五佛四菩萨，并记载从地面最多能看到七座。报道未解释具体遮挡原理。','The city’s published account links the nine pagodas to five Buddhas and four bodhisattvas. At most seven can be seen from the ground. The specific sightline geometry is not documented.');
addRecord(9,'director',16,'据纪念馆介绍，李涛担任办事处设在安仁里时的处长。1937 年 12 月迁至现址后，处长为钱之光。','The memorial identifies Li Tao as director when the office was in Anrenli. Qian Zhiguang held the post after the move in December 1937.');
// Append, never renumber. Saved visits and voice clips address a fact by site and local index.
addRecord(0,'pairOrigin occupants',2,'大巴公、小巴公也是两位俄国茶商兄弟的称呼。兄弟俩合建了相连的两座公寓，各占一座。大巴公靠兰陵路，小巴公靠黎黄陂路。','The two names refer to the Banov brothers, Russian tea merchants who built the adjoining apartments. Each had a block of his own. Da Bagong faces Lanling Road and Xiao Bagong faces Lihuangpi Road.');
addRecord(3,'officeUse function',7,'原汉口四民街 61 号和 62 号曾是中共中央政治局常委会和中央秘书厅的办公地点。中共中央机关在 1927 年 4 月从上海迁到武汉。','At 61 and 62 Simin Street, the Standing Committee of the Political Bureau and the Central Secretariat had their offices. The CPC central offices moved from Shanghai to Wuhan in April 1927.');
addRecord(6,'railLine terminus',19,'大智门站服务于京汉铁路，也就是连接北京与汉口的铁路。1906 年全线通车。车站启用和铁路全线通车是两件事。','Dazhimen Station served the Beijing to Hankou Railway, known as the Jinghan Railway. The entire line opened in 1906, a different milestone from the opening of the station.');
addRecord(6,'stationHall facade',19,'《武汉文史资料》记载，大智门现存的站房在 1917 年改建落成。正面中央有一扇大半圆拱窗，两侧各有两座塔堡。楼上办公，楼下售票、候车。','According to the Wuhan historical journal, the present station building was completed in 1917. A large semicircular window occupies the centre, with two towers on either side. Offices were upstairs, with ticket sales and waiting rooms below.');
addRecord(7,'completion library',20,'汉口金城银行大楼于 1931 年落成。武汉图书馆在 1952 年底迁入，次年元旦在这里向读者开放。','The Kin Cheng Bank Building in Hankou was completed in 1931. Wuhan Library moved in at the end of 1952 and opened to readers there on New Year’s Day in 1953.');
addRecord(8,'styleMix motifs',15,'圆通宝殿的尖拱窗和玫瑰花窗有哥特式特征，柱头借鉴古希腊样式，门拱带有伊斯兰建筑风格，屋顶佛塔结合了中式廊亭与缅甸佛塔的形态。','Yuantong Hall combines Gothic-style pointed and rose windows, classical Greek column capitals and arches inspired by Islamic architecture. Its rooftop pagodas blend the forms of Chinese pavilions and Burmese temple towers.');
const recordCount=sites.reduce((n,s)=>n+s.facts.length,0);
const edition='2026-12-19';
