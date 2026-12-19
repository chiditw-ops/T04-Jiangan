"use strict";
const encoder=new TextEncoder(),bytes=t=>encoder.encode(t);
function save(name,body,type='application/octet-stream'){
let url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');
a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
const crcTable=Array.from({length:256},(_,v)=>{for(let i=0;i<8;i++)v=v&1?0xedb88320^(v>>>1):v>>>1;return v>>>0});
function crc(a){let n=-1;for(let v of a)n=crcTable[(n^v)&255]^(n>>>8);return (~n)>>>0}
const u16=n=>[n&255,(n>>>8)&255],u32=n=>[...u16(n),...u16(n>>>16)];
function zip(entries){
let parts=[],cd=[],offset=0,cds=0,date=new Date(),time=date.getHours()*2048+date.getMinutes()*32+(date.getSeconds()>>1),day=(date.getFullYear()-1980)*512+(date.getMonth()+1)*32+date.getDate();
for(let [name,data] of entries){
let n=bytes(name),d=typeof data=='string'?bytes(data):data;
let attrs=[...u16(20),...u16(2048),0,0,...u16(time),...u16(day),...u32(crc(d)),...u32(d.length),...u32(d.length),...u16(n.length),0,0];
let loc=Uint8Array.from([80,75,3,4,...attrs,...n]),cen=Uint8Array.from([80,75,1,2,20,0,...attrs,0,0,0,0,0,0,0,0,0,0,...u32(offset),...n]);
parts.push(loc,d);cd.push(cen);offset+=loc.length+d.length;cds+=cen.length;
}
return new Blob([...parts,...cd,Uint8Array.from([80,75,5,6,0,0,0,0,...u16(entries.length),...u16(entries.length),...u32(cds),...u32(offset),0,0])],{type:'application/zip'});
}
const dimensions=(j,b)=>[goods[j].w+2*b,goods[j].h+2*b],pixels=(j,b)=>dimensions(j,b).map(x=>Math.round(x*300/25.4));
async function outputPDF(svg,j,b){
let im=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=UTF-8'}));
let canvas=document.createElement('canvas'),[pw,ph]=pixels(j,b);canvas.width=pw;canvas.height=ph;
try{im.src=url;await im.decode();let ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,pw,ph);ctx.drawImage(im,0,0,pw,ph)}finally{URL.revokeObjectURL(url)}
const jpg=await new Promise((resolve,reject)=>canvas.toBlob(d=>d?resolve(d):reject(Error('绘制失败')),'image/jpeg',.99));
let [W,H]=dimensions(j,b).map(x=>num(x*72/25.4)),bb=num(b*72/25.4),box='[0 0 '+W+' '+H+']';
let data=['%PDF-1.4\n'],len=data[0].length,refs=[];
const obj=(id,s,bin='')=>{refs.push(len);let a=id+' 0 obj\n'+s,z='\nendobj\n';if(bin){a+='\nstream\n';z='\nendstream'+z}data.push(a,bin,z);len+=a.length+(bin.size||bin.length)+z.length};
obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
obj(2,'<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox '+box+' /BleedBox '+box+' /TrimBox ['+[bb,bb,num(W-bb),num(H-bb)].join(' ')+'] /Resources << /XObject << /Image1 4 0 R >> >> /Contents 5 0 R >>');
obj(4,'<< /Type /XObject /Subtype /Image /Width '+pw+' /Height '+ph+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.size+' >>',jpg);
let content='q '+W+' 0 0 '+H+' 0 0 cm /Image1 Do Q';obj(5,'<< /Length '+content.length+' >>',content);
obj(6,'<< /Producer (LANE PRESS - AI Generated) /Subject (300 dpi RGB proof) >>');
data.push('xref\n0 7\n0000000000 65535 f \n'+refs.map(i=>String(i).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Root 1 0 R /Info 6 0 R /Size 7 >>\nstartxref\n'+len+'\n%%EOF');
canvas.width=canvas.height=1;return new Blob(data,{type:'application/pdf'})
}

function sourceRows(t,v,b){
 let rows=[['编号','主题','建筑','风格','产品','成品或印花区 mm','单边出血 mm','构图','建筑特征','补充描述','创作方向','原画 SHA-256','图形来源','来源标识','任务编号','变化参数（若有）','原画像素','有效 PPI','AI 显式标识','使用范围','原貌状态','核对依据','核对参考链接','核对项目','核对说明','核对时间','上版原图 SHA-256','图像识别码']];
 state.batch.items.forEach((a,i)=>goods.forEach((g,j)=>rows.push(['ABC'[i]+(j+1),t,a.building||t,a.style,g.name,g.w+'×'+g.h,b,v?'全图留边':'满版',a.features||a.building||t,state.batch.note||'无补充',a.art||a.style+' · 建筑主题文创图案',a.sha,a.model,originNames[a.origin],a.origin==='model'?a.id:a.origin==='station'?a.id:'非模型任务',a.seed||(a.origin==='model'?'模型未提供':'不适用'),a.width+'×'+a.height,metrics(i,j,v,b).ppi,'右下角 AI生成（路径字形）','商用前复核建筑、图案和来源许可，制作实样签样',reviewNames[a.review.status],a.review.source,reviewProfiles[a.review.profile].link,reviewLabels(a.review).map((s,k)=>(a.review.checks[k]?'已核对 ':'未确认 ')+s).join(' / '),a.review.notes,a.review.when,a.previous?.sha||'',a.code])));
 return rows;
}
function csv(t,v,b){return '\uFEFF'+sourceRows(t,v,b).map(row=>row.map(cell=>{
 let s=String(cell??'');if(/^\s*[-+@=]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}).join(',')).join('\r\n')}
function manual(t,v,b){return ['巷印 / LANE PRESS   ·   #22 老街文创图案设计助手','建筑  '+t+'    构图  '+(v?'全图留边':'满版')+'    '+originText(state.batch.items),'印厂目标 '+state.target+' PPI，'+(v?(state.adapt?'按原画像素自动适配整幅构图。':'留边放大，注意核实像素。'):'满版请核对裁切。')+'图案置入尺寸见制版预检。逐幅来源与人工复核见随附记录。程序绘图为 AI 辅助设计的原创结构示意，未调用图像模型，非实测复原。右下角以矢量路径标注“AI生成”。建筑特征采用艺术化表现，须与实际外观核对。','',...goods.map((g,j)=>g.name+'  正面 '+g.w+' × '+g.h+' mm   含出血 '+dimensions(j,b).join(' × ')+' mm   输出像素 '+pixels(j,b).join(' × ')+' px   '+g.desc),'','按含出血尺寸 100% 导入，居中按净尺寸裁切。关键标识内缩至少 4 mm，导出不含辅助线。','SVG 嵌入原画与路径标识。PDF 为 300 dpi RGB 栅格校样，含 TrimBox / BleedBox。重采样无法补充原画细节，请核对预检表中的实际有效 PPI，先出实样。','袋款尺寸指印花区域，360 × 400 mm 袋体建议居中转印，左右各留 '+num((360-goods[1].w)/2)+' mm，上下各留 '+num((400-goods[1].h)/2)+' mm。','明信片仅含正面，方形冰箱贴直角裁切。请按实际刀模、面料、白墨与印厂 ICC 色彩配置核对，PDF 仅供 RGB 校样。','订单 JSON 仅恢复尺寸、出血、精度与构图，不能复现原画或移植核验结论，请保留整份压缩包。涉及商用须复核模型条款、建筑及图案使用权。'].join('\r\n')}
function safeName(t){return String(t).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/[ .]+$/,'').slice(0,40)||'建筑'}
function fileName(t,i,j,v,b){return ['巷印',safeName(t),'ABC'[i]+(j+1),safeName(state.batch.items[i].style).slice(0,12),goods[j].name,v?'全图留边':'满版',dimensions(j,b).join('x')+'mm',state.batch.items[i].code,state.batch.items[i].review.status==='pass'?'已核对':'待核校样'].join('_')}
async function imagePNG(i,j,blobOnly=false){
 const {t,v,b}=state,svg=plate(t,i,j,v,b,false,true);
 const src=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=UTF-8'}));
 const c=document.createElement('canvas'),im=new Image();
 try{
  im.src=src;await im.decode();
  const {w,h,ppi}=metrics(i,j,v,b),scale=Math.min(300,ppi)/25.4;
  c.width=Math.round(w*scale);c.height=Math.round(h*scale);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const png=await new Promise((ok,fail)=>c.toBlob(x=>x?ok(x):fail(Error('保存 PNG 失败')),'image/png'));
  if(blobOnly)return png;
  save(fileName(t,i,j,v,b)+'_净图.png',png,'image/png');
 }finally{URL.revokeObjectURL(src);c.width=c.height=1}
}

