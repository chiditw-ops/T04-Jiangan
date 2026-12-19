/* 巷印 · AI 原画装帧与路径标识 */
"use strict";
const themes=["巴公房子","江汉关","大智门火车站"];

const goods=[{name:'明信片',w:148,h:100,desc:'横版正面 · 350 g 白卡纸'},{name:'帆布袋',w:240,h:280,desc:'白底 360 × 400 mm 袋 · 正面居中转印'},{name:'冰箱贴',w:65,h:65,desc:'方形覆膜磁贴 · 直角裁切'}];
const esc=t=>String(t).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[s]));
const num=n=>Number(n.toFixed(3)),seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const C=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const R=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
const P=(d,c,l='',s=0)=>'<path d="'+d+'" fill="'+c+'"'+(s?' stroke="'+l+'" stroke-width="'+s+'"':'')+'/>';
const L=(d,c,s=5)=>P(d,'none',c,s);
const G=(x,y,z,a,g,zy=z)=>'<g transform="translate('+x+' '+y+') rotate('+a+') scale('+num(z)+' '+num(zy)+')">'+g+'</g>';
const glyphs={"A": "M0 100L32 0 64 100M11 68H53", "I": "M31 0V100M6 0H56M6 100H56", "生": "M24 8Q19 31 6 44M20 28H90M50 3V91M16 58H86M3 91H97", "成": "M4 95Q15 79 15 54V25H95M15 46H43L39 77H27M58 4Q61 67 86 95Q93 98 95 78M82 42Q70 76 40 96M73 3L87 14"};
function letters(t,x,y,size,c,k=1.24,s=8){
let chars=Array.from(t),latin=/^[ A-Z]+$/.test(t),d=latin?64:100;
if(chars.some(a=>a!=' '&&!glyphs[a]))return '<text x="'+x+'" y="'+(y+size*.87)+'" text-anchor="middle" font-family="Noto Sans SC, sans-serif" font-size="'+size+'" font-weight="700" fill="'+c+'">'+esc(t)+'</text>';
return G(x-(k*100*(chars.length-1)+d)*size/200,y,size/100,0,chars.map((a,i)=>a==' '?'':G(i*100*k,0,1,0,L(glyphs[a],c,s))).join(''));
}
const AI=(x,y,size,c)=>letters('AI',x-size*1.21,y,size,c,.88,13)+letters('生成',x+size*.9,y,size,c,1.25,9);

// 标签占位参与排版，图像完整且不被右下角标注遮住。
function labelBox(w,h){
 const S=Math.max(2.1,Math.min(5.2,Math.min(w,h)*.028));
 const offset=Math.max(4,.022*Math.min(w,h));
 return {S,offset,bw:5.12*S,bh:1.7*S};
}
function fitMetrics(art,w,h,v,b,target,adapt){
 const {width,height}=art,{offset,bw,bh}=labelBox(w,h);
 const margin=Math.max(4.5,Math.min(w,h)*.043);
 let scale=Math.max((w+2*b)/width,(h+2*b)/height);
 let limited=false,y;
 if(v){
  // 先按留边净空缩放。横版优先利用侧边放置标注，方形或竖向图片留出底部标注带。
  scale=Math.min((w-2*margin)/width,(h-2*margin)/height);
  if((w-scale*width)/2<offset+bw+1 && (h-scale*height)/2<offset+bh+1){
   scale=Math.min(scale,(h-margin-offset-bh-1)/height);
  }
  const limit=25.4/(target+.001);
  if(adapt&&scale>limit){scale=limit;limited=true}
 }
 const iw=scale*width,ih=scale*height,x=(w-iw)/2;
 y=(h-ih)/2;
 if(v&&x<offset+bw+1)y=Math.min(y,h-ih-offset-bh-1);
 const ppi=Math.floor(25.4/scale);
 return {w,h,iw,ih,x,y,ppi,limited,small:v&&Math.min(iw,ih)<30,trim:v?0:Math.round((1-w*h/(iw*ih))*100)};
}
function metrics(i,j,v=state.v,b=state.b){
 const {w,h}=goods[j];
 return fitMetrics(state.batch.items[i],w,h,v,b,state.target,state.adapt);
}
function mmPair(m){return [m.iw,m.ih].map(n=>+n.toFixed(2)).join(' × ')+' mm'}
function joinery(X,Y,iw,ih,ink){
 // 留白较多的袋身采用与建筑长窗呼应的细框，纯路径，保留全部原画像素。
 const x=(X-iw)/2,y=(Y-ih)/2;
 if(x<1600||y<2350||iw<2800||ih<2800)return '';
 const color='#b27549',k=0.5*X,r=Math.min(iw*.54,y*.61),gap=Math.min(650,x*.28),top=y-gap,bottom=Y-y+gap;
 const arch=(rad,weight,c)=>L('M'+(k-rad)+' '+top+' A'+rad+' '+rad+' 0 0 1 '+(k+rad)+' '+top,c,weight);
 let lines=arch(r,32,ink)+arch(r-130,17,color)+arch(0.33*r,28,ink);
 for(let a=1;a<10;a++){
  const t=Math.PI*a/10,pt=rad=>(k+Math.cos(t)*rad)+' '+(top-Math.sin(t)*rad);
  lines+=L('M'+pt(.335*r)+' L'+pt(r-130),color,19)
 }
 lines+=C(k,top-r*.155,r*.065,color);
 lines+=L('M'+(x-gap)+' '+top+' H'+(X-x+gap)+' V'+bottom+' H'+(x-gap)+' Z',ink,35);
 lines+=L('M'+(x-gap*.77)+' '+(top+gap*.23)+' H'+(X-x+gap*.77)+' V'+(bottom-gap*.23)+' H'+(x-gap*.77)+' Z',color,16);
 const cy=bottom+Math.min(y*.22,900);
 for(let sign of [-1,1])lines+=L('M'+(k+sign*(iw*.35))+' '+cy+' H'+(k+sign*680),color,24);
 return lines+C(k,cy,124,ink)+C(k+350,cy,58,color)+C(k-350,cy,58,color)
}
// 坐标按每毫米 100 个单位计算，所有产品的标识都在成品边界内。
function plate(topic,i,j,v=state.v,mm=state.b,guides=false,cut=false){
 const {w,h,iw,ih,x,y}=metrics(i,j,v,mm),a=state.batch.items[i];
 const U=100,b=cut?0:mm,X=w*U,Y=h*U,W=(w+2*b)*U,H=(h+2*b)*U;
 const cream='#fff9e9',ink='#123b35',M=U*4,label=labelBox(w,h),S=label.S*U;
 const BW=label.bw*U,BH=label.bh*U,offset=label.offset*U;
 let art=R(-U*b,-U*b,W,H,cream);
 if(v&&j===1)art+=joinery(X,Y,iw*U,ih*U,ink);
 if(v)art+=R(x*U-35,y*U-35,iw*U+70,ih*U+70,ink)+R(x*U-21,y*U-21,iw*U+42,ih*U+42,cream);
 art+='<image x="'+num(x*U)+'" y="'+num(y*U)+'" width="'+num(iw*U)+'" height="'+num(ih*U)+'" preserveAspectRatio="none" xlink:href="'+a.url+'"/>';
 art+='<g aria-label="AI生成">'+R(X-offset-BW,Y-offset-BH,BW,BH,ink,S*.16)+AI(X-offset-BW/2,Y-offset-BH/2-S/2,S,cream)+'</g>';
 if(guides)art+='<g stroke-width="'+(Math.min(w,h)*.42)+'" fill="none"><rect x="'+M+'" y="'+M+'" width="'+(X-2*M)+'" height="'+(Y-2*M)+'" stroke="#46ccee" stroke-dasharray="95 72"/><rect width="'+X+'" height="'+Y+'" stroke="#fd4586"/></g>';
 const meta=[topic,a.building,a.style,originNames[a.origin],a.model,a.id,'AI生成',goods[j].name,w+' × '+h+' mm','单边出血 '+b+' mm',v?'全图留边':'满版',reviewNames[a.review.status],a.review.source,a.sha].map(esc).join(' · ');
 return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:dc="http://purl.org/dc/elements/1.1/" width="'+(w+2*b)+'mm" height="'+(h+2*b)+'mm" viewBox="'+[-U*b,-U*b,W,H].join(' ')+'" overflow="hidden" stroke-linejoin="round" stroke-linecap="round"><title>'+esc(topic)+' · '+esc(a.style)+' / '+goods[j].name+' · AI生成</title><metadata><dc:description>'+meta+'</dc:description></metadata>'+art+'</svg>';
}

