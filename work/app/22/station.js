/* 大智门正立面图案。几何原作，非测绘。史料与照片只用于观察特征，未嵌入外部素材。 */
(() => {
'use strict';
const historyURL='https://www.whzx.gov.cn/zxzl/wsl/whwszl/202301/P020240129741540350213.pdf#page=54';
const photoURL='https://www.wuhan.gov.cn/sy/whyw/202508/t20250801_2628418.shtml';
const model='AI 辅助设计 · 本地程序制图（未调用图像模型）';
const building='大智门火车站';
const features='主厅四角塔堡、弧面盔顶、中央半圆拱窗与低矮双翼。原创结构示意，非测绘。史料见《武汉文史资料》2020 年第 8 期第 53 页 '+historyURL+' ，立面参照武汉市政府所载新旧对比照 '+photoURL;
const editions=[
 ['晴空归雁','赭红日轮、归雁与向远处收束的铁轨。'],
 ['星夜列车','群星、弦月与蒸汽列车组成夜行主题。'],
 ['玉兰春讯','玉兰花枝与装饰拱框围绕春日站房。']
];
const size=2304, tau=Math.PI*2;
const round=x=>Math.round(x*100)/100;
const point=(x,y,r,a)=>[round(x+r*Math.cos(a)),round(y+r*Math.sin(a))].join(' ');
const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const paint=(c,k,w)=>' fill="'+c+'"'+(w?' stroke="'+k+'" stroke-width="'+w+'"':'');
const path=(d,c,k,w)=>'<path d="'+d+'"'+paint(c,k,w)+'/>';
const line=(d,c,w=2)=>path(d,'none',c,w);
const rect=(x,y,w,h,c,k,s)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"'+paint(c,k,s)+'/>';
const dot=(x,y,r,c,k,w)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"'+paint(c,k,w)+'/>';
const oval=(x,y,rx,ry,c,k,w)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'"'+paint(c,k,w)+'/>';
const at=(x,y,art,s=1,a=0,sy=s)=>'<g transform="translate('+x+' '+y+') rotate('+a+') scale('+s+' '+sy+')">'+art+'</g>';
const mirror=art=>art+at(1000,0,art,-1,0,1);
const fade=(s,a)=>'<g opacity="'+a+'">'+s+'</g>';
const gradient=(name,colors)=>'<linearGradient id="'+name+'" x2="0%" y2="100%">'+colors.map((c,i)=>'<stop offset="'+round(100*i/(colors.length-1))+'%" stop-color="'+c+'"/>').join('')+'</linearGradient>';
const arc=(x,y,r)=>'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 0 1 '+(2*r)+' 0';
const diamond=(x,y,r,c)=>at(x,y,path('M0 -1Q.08 -.1 .77 0Q.08 .1 0 1Q-.08 .1 -.77 0Q-.08 -.1 0 -1Z',c),r);

// 主厅和两侧翼楼按同一套轮廓绘制。后方塔堡因前后遮挡只露出部分屋面。
function elevation(i){
 const [K,D,M,R,S,F,H,G,W]=[
  ['#142f3c','#205664','#478583','#bb4a31','#bf8460','#e9bf84','#fff1c7','#ffcd60','#356972'],
  ['#10203b','#193859','#426781','#783947','#815453','#cf9258','#ffe2a1','#ffc152','#ffe077'],
  ['#1b4343','#306158','#558375','#a34c43','#b68d71','#ecd5ae','#fff9e4','#d8a045','#74a899']
 ][i];
 // 局部坐标 y=0 为站房基线，窗户包含拱券、玻璃、格栅和压顶。
 function sash(x,y,w,h,arch=false,light=false){
  const u=w/2, curve=arch?u:0;
  const d=arch?arc(0,curve,u)+'V'+h+'H'+(-u)+'Z':'M-'+u+' 0 h'+w+'v'+h+'h-'+w+'Z';
  let s=path(d,K,H,6)+path(d,light?W:D,K,1.9);
  s+=rect(-u+2,curve+2,w-4,Math.max(1,h-curve-4),light?W:M);
  s+=fade(path('M'+(-u+1)+' '+(curve+1)+'h'+(w-2)+'L'+(1-u)+' '+(h-1)+'Z',K),.32);
  s+=line('M0 0V'+h+'M-'+u+' '+round(curve+(h-curve)*.37)+'H'+u,K,2.4);
  if(arch)s+=line('M-'+u+' '+curve+'H'+u+'M0 '+curve+'L'+point(0,curve,u,Math.PI*1.26)+'M0 '+curve+'L'+point(0,curve,u,Math.PI*1.74),K,1.5);
  s+=rect(-u-5,h,w+10,4,H)+rect(-u-2,h+4,w+7,2.5,S);
  return at(x,y,s);
 }
 function cornice(x,y,w){
  return at(x,y,rect(0,0,w,4,K)+rect(1,1,w-2,3,H)+rect(3,4,w-6,5,S)+rect(5,5,w-10,1.5,F)+rect(3,9,w-6,3,H)+rect(5,12,w-10,3,K));
 }
 function pier(x,y,h,w=14){
  return at(x,y,rect(-w/2,0,w,h,F)+rect(-w/2,0,3,h,H)+rect(w/2-3,0,4,h,S)+
   times(Math.floor((h-16)/13),j=>rect(-w/2,12+13*j,w,1,S))+
   rect(-w/2-2,0,w+4,7,H)+rect(-w/2-2,h-10,w+4,10,H)+rect(-w/2,h-7,w,5,S));
 }
 const wing=rect(18,-149,280,149,F,K,2)+rect(18,-16,280,14,S)+
  rect(18,-138,280,9,S)+rect(18,-78,280,12,S)+rect(18,-77,280,5,H)+
  rect(18,-86,280,3,H)+rect(18,-151,280,6,D)+cornice(11,-153,290)+
  times(6,j=>sash(45+42*j,-128,21,35,false,i===1&&j%2===0)+sash(45+42*j,-61,25,40,true,i===1&&j!==2))+
  pier(23,-139,133)+pier(108,-139,133,11)+pier(191,-139,133,11)+pier(273,-139,133)+
  times(5,j=>rect(61+42*j,-115,4,26,S)+rect(60+42*j,-115,2,26,H))+
  rect(14,-5,272,6,D);
 function tower(){
  // 顶部为弧面盔顶，两侧向檐口外翻，顶部有小栏与细杆。
  const roof='M-56 -277 Q-30 -310 -25 -365 L25 -365 Q30 -310 56 -277 Z';
  let v=rect(-47,-272,94,272,F,K,3)+rect(-45,-13,90,12,S)+
   rect(-45,-224,90,6,S)+rect(-47,-177,94,7,S)+rect(-44,-97,87,6,S);
  v+=path(roof,D,K,3)+path('M-53 -279Q-27 -313 -24 -363H-12Q-14 -324 -25 -279Z',M)+
    path('M50 -279Q26 -317 24 -363H15Q16 -314 28 -279Z',K);
  for(let n=-3;n<=3;n++)v+=line('M'+n*7+' -362Q'+n*8+' -316 '+n*16+' -279',n>=1?M:H,1.3);
  v+=rect(-27,-368,54,6,K)+rect(-29,-367,58,1.6,H)+
    rect(-20,-376,40,8,D)+line('M-19 -378H19M-26 -361H26M0 -375V-417',K,2.1)+
    times(5,j=>rect(-17+j*8,-377,2.3,8,G))+dot(0,-386,4,G,K,1.5)+dot(0,-403,2.7,K);
  v+=oval(0,-315,14,20,K,H,3)+oval(0,-315,10,16,M,K,1.3)+line('M0 -331V-299M-10 -315H10',K,2);
  v+=path('M-12 -331L0 -341L12 -331L0 -335Z',H,K,1.5);
  v+=rect(-49,-277,98,25,F,K,2)+times(9,j=>rect(-42+10*j,-269,4,12,S)+rect(-44+10*j,-269,3.3,12,H))+
   cornice(-58,-281,116)+cornice(-55,-254,110);
  for(const x of [-35,35])v+=pier(x,-240,66,14)+pier(x,-161,65,12)+pier(x,-86,79,14);
  v+=sash(0,-232,29,45,true,i===1)+sash(0,-153,30,45,false,i===1)+sash(0,-77,36,64,true);
  v+=cornice(-50,-177,100)+cornice(-51,-99,102)+rect(-49,-9,98,10,D)+rect(-49,-9,98,3,H);
  return v;
 }
 let s=mirror(wing)+mirror(at(380,-8,tower(),.88));
 // 主厅四坡低屋面，中轴无塔楼。半圆窗用同心拱与放射窗棂展开。
 s+=path('M354 -247L408 -302H592L646 -247Z',R,K,3)+
   times(19,j=>line('M'+(405+j*10)+' -299L'+(366+j*15)+' -248',S,1.3))+
   line('M405 -303H595',K,5)+line('M406 -305H594',H,1.5)+
   rect(353,-244,294,242,F,K,3)+times(16,j=>line('M362 '+(-229+j*13)+'h276',S,1))+
   rect(365,-233,270,9,S)+rect(364,-205,272,5,H)+cornice(351,-250,298);
 const cy=-96, r=98;
 s+=path(arc(500,cy,r+12)+'Z',H,K,2)+
   times(25,j=>line('M'+point(500,cy,r+1,Math.PI+j*Math.PI/24)+'L'+point(500,cy,r+12,Math.PI+j*Math.PI/24),S,2.3))+
   path(arc(500,cy,r)+'Z',i===1?G:M,K,4)+
   path('M402 -96A98 98 0 0 1 542 -184L462 -96Z',i===1?H:D)+
   path('M502 -96L563 -171A98 98 0 0 1 581 -151L541 -96Z',i===1?F:W);
 s+=line(arc(500,cy,r),K,5)+line(arc(500,cy,r-7),F,2);
 for(let n=1;n<12;n++){
  const a=Math.PI+n*Math.PI/12;
  s+=line('M500 -96L'+point(500,cy,r-1,a),K,n%3===0?4:2);
 }
 s+=line(arc(500,cy,64),K,3)+line(arc(500,cy,36),K,3)+path(arc(500,cy,18)+'Z',H,K,3);
 s+=path('M487 -213H513L508 -189H492Z',H,S,1.6)+
   rect(389,-97,222,8,H,K,2)+rect(383,-89,234,14,S)+rect(390,-87,220,6,H)+
   rect(375,-77,250,77,S)+rect(375,-75,250,8,K);
 for(let j=0;j<5;j++){
  const x=410+j*45;
  s+=rect(x-17,-64,34,61,K)+rect(x-15,-61,30,15,i===1?G:M)+rect(x-15,-43,30,38,D)+
     rect(x-1,-64,2,58,F)+rect(x-13,-41,10,23,i===1?W:M)+rect(x+3,-41,10,23,i===1?W:M);
 }
 for(let j=0;j<6;j++)s+=pier(387.5+j*45,-70,69,9);
 s+=mirror(pier(378,-232,146,15)+pier(378,-78,78,16))+
  mirror(at(322,0,tower()))+rect(267,-2,466,5,K)+rect(354,3,292,5,H)+rect(348,8,304,5,S)+rect(342,13,316,4,K);
 return s;
}

function clouds(x,y,s,c) {
 const a=path('M-160 0Q-152 -10 -115 -8Q-104 -38 -66 -25Q-48 -82 8 -70Q34 -65 48 -40Q79 -46 90 -20Q118 -27 135 -8Q161 -9 180 0Z',c)+
   rect(-127,7,210,4,c)+rect(108,7,38,4,c)+rect(-70,17,86,2,c);
 return at(x,y,a,s);
}
function birds(x,y,s,c) {
 const bird=path('M-39 -7Q-14 -10 0 1Q13 -13 37 -16Q11 -5 1 11Q-13 -2 -39 -7Z',c);
 return at(x,y,bird+at(58,25,bird,.55,9)+at(-56,50,bird,.69,-4),s);
}
function branch(x,y,s,turn,c,d,f){
 let b=line('M0 0Q46 -142 180 -200',c,6);
 for(let j=0;j<8;j++){
  let t=(j+1)/9, u=round(92*t+88*t*t),v=round(-284*t+84*t*t),a=j%2?-2:84;
  const leaf=path('M0 0Q-32 -35 0 -81Q33 -35 0 0',j%3?c:d)+line('M0 0V-66M0 -17L-11 -32M0 -28L11 -46',f,1.6);
  b+=at(u,v,leaf,.62+(j*13%5)*.083,a);
 }
 return at(x,y,b,s,turn);
}
function daylight(){
 let s=rect(0,0,1000,1000,'url(#sky)')+dot(500,394,282,'#f6bf63');
 for(let j=0;j<39;j++){
  const t=-Math.PI+(j-8)*Math.PI/22;
  s+=path('M'+point(500,394,292,t)+'L'+point(500,394,730,t-.012)+'L'+point(500,394,730,t+.012)+'Z','#85bba4');
 }
 s+=dot(500,394,288,'none','#ffe4a6',3)+dot(500,394,276,'url(#disc)')+
  times(10,j=>rect(275-6*j,240+j*18,450+12*j,1+j*.36,'#f9bb6a'))+
  clouds(68,295,1.1,'#ffe7b3')+clouds(878,216,.96,'#fff2cc')+clouds(965,360,.64,'#ffdda2')+
  clouds(163,399,.65,'#fff3cf')+birds(523,193,1.17,'#122f39')+
  rect(0,674,1000,326,'#da7c42')+
  times(20,j=>path('M500 683L'+(-650+j*118)+' 1000h-42Z','#c86235'))+
  times(10,j=>rect(0,692+j*j*3.5,1000,1+j*.3,'#f1b166'))+
  at(0,681,elevation(0));
 // 轨道作为前景纹样，和站房以台阶隔开。
 for(let j=0;j<15;j++){
  const y=716+j+j*j*1.5,w=82+j*j*1.34;
  s+=rect(500-w,y,w*2,3+j*.86,'#442f2a')+rect(500-w,y,w*2,1+j*.18,'#f6cc79');
 }
 s+=mirror(path('M446 710L461 710L261 1000H198Z','#153c43')+path('M448 710H456L234 1000H212Z','#fff0c7'));
 for(let j=0;j<2;j++){
  const colors=j?['#133a3d','#285547','#628366']:['#235f52','#5e8659','#e4ad49'];
  s+=mirror(branch(-47,954+j*58,1.38,-14+j*15,...colors));
 }
 return s+mirror(branch(-25,67,.85,65,'#12444a','#246159','#8baa74'));
}
function locomotive(){
 const K='#0a1830',D='#253857',M='#b87949',H='#f5c272';
 const wheel=(r)=>dot(0,0,r,K,H,3)+dot(0,0,r-6,D,M,2)+times(12,j=>line('M0 0L'+point(0,0,r-7,tau*j/12),H,2))+dot(0,0,r*.25,K,H,3);
 let s=rect(-22,-39,1080,13,K)+line('M-10 -39H169M720 -39H1000',H,3);
 for(let j=0;j<2;j++){
  const car=rect(0,-116,286,83,K,H,2)+rect(-5,-123,296,9,D,H,2)+
    times(7,k=>rect(k*38+12,-103,29,39,H)+rect(k*38+14,-101,24,5,M)+rect(k*38+25,-103,2,39,K))+
    line('M4 -56H282M4 -49H282',M)+at(43,-21,wheel(17))+at(239,-21,wheel(17));
  s+=at(j*298-82,0,car);
 }
 const engine=rect(3,-63,343,27,K,H,2)+rect(23,-144,86,82,D,H,2)+
  rect(13,-150,104,10,K,H,2)+rect(40,-129,51,42,H,K,3)+rect(65,-130,3,42,K)+
  rect(106,-113,200,54,D,H,2)+rect(109,-104,195,7,M)+rect(133,-124,36,13,H)+
  path('M240 -113V-138L231 -156H281L272 -138V-113Z',K,H,2)+
  times(5,j=>rect(126+j*41,-113,5,52,K))+rect(307,-111,10,53,M)+
  path('M318 -103H338V-88H318Z',H)+path('M321 -52H343L369 -15H346Z',M)+
  at(62,-30,wheel(25))+at(134,-43,wheel(40))+at(218,-43,wheel(40))+at(290,-29,wheel(24))+
  line('M59 -28L139 -45H218L288 -28',H,6);
 return s+at(520,0,engine);
}
function night(){
 const G='#ecba69',P='#ffe2a1';
 let s=rect(0,0,1000,1000,'url(#sky)')+
  times(11,j=>dot(500,460,224+25*j,'none','#405377',j%3?1:2))+
  times(68,j=>diamond(36+(j*137)%925,36+(j*j*11+j*121)%418,3+(j*47%9),j%2?G:P))+
  dot(499,196,110,'none',G,1.5)+dot(499,196,96,P)+dot(539,170,92,'#172747')+
  diamond(548,185,43,G)+diamond(583,215,12,P)+diamond(477,128,9,P)+
  times(10,j=>dot(500,196,110+8*j,'none','#79706c',.8))+
  fade(clouds(110,382,.75,'#8c6973')+clouds(868,332,.87,'#8c6973'),.64)+
  rect(0,740,1000,260,'#0b1a30')+at(0,737,elevation(1))+
  rect(0,789,1000,165,'#304869')+times(14,j=>rect(0,795+j*11,1000,1.4,'#56718a'));
 for(let j=0;j<12;j++)s+=dot(778-j*42,776-j*3,15+1.55*j,'#f8cc7e');
 s+=path('M787 792Q687 771 573 768L325 746Q693 741 777 769Z','#f8cc7e')+
  at(0,945,locomotive())+rect(0,944,1000,5,G)+rect(0,953,1000,4,G)+
  times(44,j=>rect(j*24,958,10,9,G));
 return s;
}
function flower(x,y,s,a) {
 const leaf=path('M0 0C-70 -40 -44 -118 5 -154C57 -90 54 -45 0 0Z','url(#petal)','#a65956',2.4)+
    line('M0 0Q15 -69 6 -135M-3 -6Q-22 -64 -9 -101M8 -10Q32 -61 21 -93','#d39b83',1.6);
 let f=times(7,k=>at(0,0,leaf,.91+k*.012,k*360/7));
 f+=times(5,k=>at(0,0,leaf,.62,k*72+21));
 f+=dot(0,0,24,'#a0463e')+times(22,k=>at(0,0,line('M0 0V-28','#a0463e',2.5)+dot(0,-29,4,'#efb84c'),1,k*360/22))+
   dot(0,0,13,'#efbe47')+times(9,k=>at(0,0,dot(0,-11,2,'#b6602f'),1,k*40));
 return at(x,y,f,s,a);
}
function spring(){
 let s=rect(0,0,1000,1000,'#f0dac2')+rect(49,48,902,905,'#21544f')+
  path(arc(500,495,412)+'V916H88Z','url(#sky)','#d1a553',7)+
  line(arc(500,495,392)+'V899H108V495','#fcf4d6',4)+
  dot(641,274,110,'#e97955')+dot(641,274,119,'none','#c77b4a',2)+
  clouds(658,286,.74,'#fff8dd')+clouds(381,274,.62,'#fff8dd')+
  birds(483,212,.82,'#15524f')+
  at(47,688,elevation(2),.906)+
  rect(50,706,900,246,'#20514c')+
  times(10,j=>line('M55 '+(719+j*22)+'Q500 '+(783+j*22)+' 945 '+(719+j*22),'#447962',3));
 for(let k=0;k<5;k++)s+=branch(31+k*213,995,.96+(.13*(k%3)),-13+(k%4)*12,'#669262','#89ac7b','#d3c375');
 s+=branch(0,371,1.5,-15,'#587f54','#34735d','#c6b272')+
  at(1000,0,branch(16,346,1.12,9,'#527749','#42705b','#b4b780'),-1,0,1);
 for(const [x,y,r,a] of [[129,117,.56,5],[88,237,.32,-15],[920,114,.44,23],[145,782,.76,-5],[324,878,.55,16],[513,819,.9,21],[676,895,.34,10],[828,809,.71,-20],[927,702,.38,0]]){
  s+=flower(x,y,r,a);
 }
 return s;
}
function svg(i,mark=true){
 if(!Number.isInteger(i)||i<0||i>=editions.length)throw Error('请选择一幅大智门图案');
 const [name,story]=editions[i];
 const defs=gradient('sky',[['#126269','#61a696','#f9ce77'],['#0c1d3b','#253f6a','#cf7751'],['#8bbbae','#e6edd0','#fedcaf']][i])+
  gradient('disc',['#ea653d','#ffa346','#f5bf64'])+gradient('petal',['#fff9e6','#fff0df','#e7a59a']);
 const border=rect(13,13,974,974,'none','#fff2cc',3)+rect(21,21,958,958,'none','#e3b264',1.5);
 const footer=mark?rect(754,927,210,39,'#132f35')+'<text x="859" y="954" text-anchor="middle" fill="#fff5d8" font-size="22" font-weight="bold" font-family="Microsoft YaHei, sans-serif">AI 辅助 · 结构示意</text>':'';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 1000 1000" stroke-linejoin="round" stroke-linecap="round">'+
  '<title>'+building+' · '+name+'</title><desc>'+model+'。'+features+'。'+story+'装饰图形不代表现场景物。</desc><defs>'+defs+'</defs>'+
  [daylight,night,spring][i]()+border+footer+'</svg>';
}
async function create(){
 const list=[];
 for(let i=0;i<editions.length;i++){
  const [style,story]=editions[i];
  const img=new Image(),src=URL.createObjectURL(new Blob([svg(i,false)],{type:'image/svg+xml;charset=utf-8'}));
  try{
   img.src=src;
   await img.decode();
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=size;
   canvas.getContext('2d').drawImage(img,0,0,size,size);
   list.push({url:canvas.toDataURL('image/png'),width:size,height:size,building,style,features,model,id:'DZM-V1-0'+(i+1),art:story+'装饰图形不代表现场景物，需人工核对。'});
   canvas.width=canvas.height=1;
  }finally{URL.revokeObjectURL(src)}
 }
 return list;
}
window.StationArt=Object.freeze({create,svg});
})();
