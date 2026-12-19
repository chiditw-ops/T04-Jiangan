'use strict';

// 印刷海报以 720×1024 为逻辑画布，主画面取自已解码的 AI 建筑图，信息、二维码与标识在本机排版。
function qrOn(c, url, x, y, n) {
  const qr=new QRCode(0,0);
  qr.addData(url); qr.make();
  const size=qr.getModuleCount(), step=n/(size+8);
  c.save();
  c.fillStyle='#fff'; c.fillRect(x,y,n,n);
  c.fillStyle='#0f2528';
  for(let row=0;row<size;row++) for(let col=0;col<size;col++) if(qr.isDark(row,col))
    c.fillRect(x+(col+4)*step,y+(row+4)*step,step+.3,step+.3);
  c.restore();
}
const palettes=[
  ['#f7efcf','#173e38','#f27044','#78a68e','#e8b844','#b43b29'],
  ['#fff2d7','#1a325d','#f3896d','#6996ad','#e7b060','#99284b'],
  ['#ffead6','#512938','#de4d29','#b47769','#ffac54','#872e1f']
];
function poster(canvas, e, url='', scale=2, art=null) {
  canvas.width=720*scale;canvas.height=1024*scale;
  const c=canvas.getContext('2d');c.scale(scale,scale);
  const [paper,ink,hot,sky,glow,red]=palettes[e.style]||palettes[0];
  const serif='"Noto Serif SC", "Source Han Serif SC", STSong, SimSun, serif', sans='"Microsoft YaHei", "Noto Sans SC", sans-serif';
  function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
  function text(s,x,y,n,weight=600,f=ink,font=sans,max=650){
    c.font=weight+' '+n+'px '+font;c.fillStyle=f;c.fillText(s,x,y,max)
  }
  function rows(s,n){
    const arr=[...s], total=Math.ceil(arr.length/n);
    return Array.from({length:total},(_,i)=>arr.slice(i*Math.ceil(arr.length/total),(i+1)*Math.ceil(arr.length/total)).join(''));
  }
  rect(0,0,720,1024,paper);
  rect(42,34,16,16,red);rect(62,34,16,16,hot);rect(42,54,16,16,hot);rect(62,54,16,16,red);
  text('江 岸  /  街 区 文 化 计 划',92,61,19,700);
  text('WUHAN     •     JIANG’AN',444,60,17,700,ink,'Arial');
  rect(42,88,636,2,ink);
  const t=rows(e.title,11);
  const sz=t.length>2?38:t.length===2?55:Math.min(102,638/[...e.title].length);
  let top=t.length>2?137:t.length===2?148:Math.max(174,108+sz);
  t.forEach((s,i)=>text(s,39,top+i*sz*1.15,sz,900,ink,serif,634));
  text(e.aiPlan?.subtitle||e.planCaption||kindData[e.kind].subtitle,44,t.length>2?265:248,23,500,ink,sans,565);
  let m=e.start.slice(5,7), d=e.start.slice(8,10);
  if(art?.img){
    const iw=art.img.naturalWidth, ih=art.img.naturalHeight;
      // Keep the complete roof line even for a square or unusually tall source.
      const ratio=Math.min(692/iw,459/ih);
      const w=iw*ratio, h=ih*ratio;
      const left=(720-w)/2, top=278+(471-h)/2;
      rect(0,278,720,471,paper);
      rect(left-2,top-2,w+4,h+4,ink);
    c.imageSmoothingQuality='high';
      c.drawImage(art.img,left,top,w,h);
  }else{
    rect(0,278,720,473,sky);rect(36,314,648,401,paper);
    c.textAlign='center';
    text('J I A N G ’ A N    /    2 4',360,461,20,600,red,'Arial');
    text(art?.status||'请选择建筑并生成主图',360,539,37,700,ink,serif,540);
    c.textAlign='left';
  }
  rect(0,749,720,275,ink);
  text(m+'.'+d,40,836,74,800,paper,'Arial',210);
  text(e.start.slice(0,4)+'  /  '+week(e),278,796,21,500,paper,sans,210);
  text(e.start.slice(11,16)+' — '+at(e,e.duration),276,834,27,600,paper,'Arial',213);
  if(url)qrOn(c,url,536,776,142);
  else {
    c.save();c.translate(607,843);c.rotate(-.11);
    c.strokeStyle=glow;c.lineWidth=4;c.strokeRect(-57,-57,114,114);
    text('江岸',-49,-5,46,900,glow,serif,99);
    text('相见',-49,44,46,900,glow,serif,99); c.restore();
  }
  rows(e.location,21).forEach((s,i)=>text(s,44,882+i*30,24,600,paper,sans,474));
  text('免费参与     /     限 '+e.capacity+' 人     /     '+(url?'同一局域网扫码报名':'请向活动组织者报名'),44,952,20,500,glow,sans,624);
  rect(44,971,631,1,sky);
  text('JIANG’AN     COMMUNITY     ARTS',46,1005,15,500,paper,'Arial');
  if(art?.img){
    c.textAlign='right';
    text('AI生成',692,1007,18,600,paper,sans,88);
    c.textAlign='left';
  }
}
