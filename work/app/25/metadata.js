/* Local metadata reader & append-only writer. GB 45438-2025, Annex E. */
const Marks = (() => {
  const encode = s=>new TextEncoder().encode(s), decode = a=>new TextDecoder().decode(a);
  const table = Array.from({length:256}, (_,i)=>{for(let n=0;n<8;n++) i=(i>>>1)^((i&1)?0xedb88320:0); return i>>>0});
  function crc(bytes){
    let value=0xffffffff;
    for(const byte of bytes) value=(value>>>8)^table[(value^byte)&255];
    return (value^0xffffffff)>>>0;
  }
  const eq=(bytes,offset,s)=>[...s].every((v,i)=>bytes[offset+i]===v.charCodeAt(0));
  const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const keys=['Label','ContentProducer','ProduceID','ReservedCode1','ContentPropagator','PropagateID','ReservedCode2'];
  const build=(provider,uid)=>({
    Label:'1',ContentProducer:provider,ProduceID:uid,ReservedCode1:'',
    ContentPropagator:provider,PropagateID:uid,ReservedCode2:''
  });
  async function digest(file){
    if(!globalThis.crypto?.subtle) return '';
    return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())));
  }
  async function inflate(bytes){
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    const reader=stream.getReader(), chunks=[];
    let n=0;
    try{
      while(true){
        const {done,value}=await reader.read(); if(done)break;
        n+=value.length;
        if(n>1024*1024)throw Error('文本区过大');
        chunks.push(value);
      }
      return await new Blob(chunks).text();
    }finally{await reader.cancel().catch(()=>{})}
  }
  // Read only metadata blocks. A marker in a file name or visible pixels never counts.
  async function inspect(file){
    const bytes = new Uint8Array(await file.arrayBuffer()), dv=new DataView(bytes.buffer);
    const u32=i=>dv.getUint32(i), size=bytes.length, hits=[];
    let width=0,height=0,colour;
    function dimensions(w,h){if(!w||!h||w*h>32e6||Math.max(w,h)>32767)throw Error('图片尺寸或像素数超限');width=w;height=h}
    let type='', insertAt=0, block='', band='', total=0, chunks=0;
    function refuse(msg){if(!block)block=msg}
    function protect(msg){if(!band)band=msg}
    function read(data,origin){
      total+=data.length;
      if(total>8*1024*1024){refuse('元数据超出安全读取上限');return}
      let text=typeof data==='string'?data:decode(data);
      if(/c2pa|jumbf|caBX|contentcredentials/i.test(text))refuse('含内容凭证或完整性记录，请在签发工具中处理');
      if(/digitalSourceType|trainedAlgorithmicMedia|IPTC:AI|aiSystemUsed/i.test(text)) refuse('含其他来源声明，保留原文件');
      if(!/aigc|ContentProducer/i.test(text.replaceAll('\0','')))return;
      refuse('检测到已有标识或相关字段，禁止覆盖');
      text=text.replaceAll('\0','');
      if(!/"ContentProducer"/.test(text))text=text.replace(/&quot;|&#34;|&#x22;/gi,'"').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
      if(text.includes('\\"ContentProducer\\"'))text=text.replaceAll('\\"','"');
      // Inner value also covers the wrapped {"AIGC":{...}} form.
      for(const part of text.match(/\{[^{}]{1,32768}\}/g)||[]){
        try{
          const obj=JSON.parse(part);
          if(!Object.hasOwn(obj,'Label')||!Object.hasOwn(obj,'ContentProducer'))continue;
          const valid=keys.every(k=>typeof obj[k]==='string')&&['1','2','3'].includes(obj.Label)&&
            [obj.ContentProducer,obj.ProduceID,obj.ContentPropagator,obj.PropagateID].every(v=>v.trim().length>0);
          if(hits.length<12)hits.push({origin,obj,valid});
        }catch{}
      }
    }
    if(eq(bytes,0,'\x89PNG\r\n\x1a\n')){
      type='PNG';let pos=8, done=false;
      while(pos+12<=size){
        if(++chunks>10000)throw Error('数据块数量异常');
        const len=u32(pos), end=pos+len+12, tag=decode(bytes.subarray(pos+4,pos+8));
        if(end>size)throw Error('PNG 数据块不完整');
        const data=bytes.subarray(pos+8,end-4);
        if(crc(bytes.subarray(pos+4,end-4))!==u32(end-4))refuse('PNG 校验不一致，禁止写入');
        if(pos===8&&tag!=='IHDR')throw Error('无图像头');
        if(tag==='IHDR'){
          if(pos!==8||len!==13)throw Error('PNG 头部异常');
          dimensions(u32(pos+8),u32(pos+12));colour=data[9];
          if(![2,6].includes(colour)||data[8]!==8||data[12]!==0||!window.CompressionStream||!window.DecompressionStream)protect('此 PNG 不支持逐行无损扩边，仅可写入隐式标识');
        }
        if(tag==='tRNS'||tag==='sBIT')protect('特殊透明色或位深，保留原始数据，仅支持隐式写入');
        if(tag==='IEND'&&len!==0)refuse('PNG 结束块异常');
        if(tag==='IDAT'&&!insertAt)insertAt=pos;
        if(!['IHDR','sRGB','gAMA','cHRM','IDAT','IEND','PLTE','tRNS','sBIT','pHYs'].includes(tag))protect('含附加数据，为保护原始信息，仅可尝试写入隐式标识');
        if(['caBX','acTL','fcTL'].includes(tag))refuse('动态图片或带凭证的图片仅供检查');
        if(['tEXt','iTXt','zTXt','eXIf'].includes(tag)){
          const p=data.indexOf(0);
          if(tag==='zTXt'||(tag==='iTXt'&&data[p+1]===1)){
            try{
              let q=p+2;
              if(tag==='iTXt'){q=data.indexOf(0,p+3)+1;q=data.indexOf(0,q)+1}
              if(!q||p<1)throw Error();
              read(decode(data.subarray(0,p))+' '+await inflate(data.subarray(q)),tag);
            }catch{refuse('压缩元数据未能完整读取')}
          }else read(data,tag);
        }else if(!['IDAT','IHDR','PLTE','IEND'].includes(tag)&&data.length)read(data,tag);
        pos=end;
        if(tag==='IEND'){done=pos===size;break}
      }
      if(!done||!insertAt)refuse('PNG 结构不完整或含额外数据');
    }else if(eq(bytes,0,'\xff\xd8')){
      type='JPEG';let pos=2, started=false,completed=false;
      insertAt=2;
      while(pos+4<=size){
        if(++chunks>10000)throw Error('JPEG 数据块数量异常');
        while(bytes[pos]===255)pos++;
        const tag=bytes[pos++];
        if(!Number.isInteger(tag))break;
        if(tag===0xda){
          started=true;if(pos+2>size)throw Error('JPEG 扫描头不完整');
          const scan=dv.getUint16(pos);if(scan<6||pos+scan>size)throw Error('JPEG 扫描头异常');
          pos+=scan;
          while(pos<size-1){
            let ff=bytes.indexOf(255,pos);if(ff<0){pos=size;break}
            let next=ff+1;while(bytes[next]===255)next++;
            if(bytes[next]===0||(bytes[next]>=208&&bytes[next]<=215)){pos=next+1;continue}
            if(bytes[next]===0xd9){completed=next+1===size;pos=size;break}
            pos=ff;break;
          }
          continue;
        }
        if(tag===0xd9){completed=pos===size;break}
        if(pos+2>size)throw Error('JPEG 标记异常');
        const len=dv.getUint16(pos);
        if(len<2||pos+len>size)throw Error('JPEG 数据块不完整');
        const data=bytes.subarray(pos+2,pos+len);
        if(tag>=0xc0&&tag<=0xcf&&![0xc4,0xc8,0xcc].includes(tag)){
          if(data.length<6)throw Error('JPEG 头部异常');dimensions(dv.getUint16(pos+5),dv.getUint16(pos+3));
        }
        if(tag>=0xe0&&tag<=0xef||tag===0xfe){
          if(started)refuse('JPEG 扫描段间含额外元数据，禁止写入');
          if(tag===0xeb)refuse('JPEG 内含凭证数据块，仅供检查');
          if(tag===0xe1&&eq(data,0,'http://ns.adobe.com/'))refuse('已有 XMP 元数据，禁止重复写入');
          if([0xe0,0xe1].includes(tag))insertAt=pos+len;
          if(!(tag===0xe0&&eq(data,0,'JFIF')&&data.length===14&&data[12]===0&&data[13]===0))protect('含附加元数据，保留原始像素流，仅支持隐式写入');
          read(data,tag===254?'JPEG COM':'APP'+(tag-224));
        }
        pos+=len;
      }
      if(!completed||!width||!started||!eq(bytes,size-2,'\xff\xd9'))refuse('JPEG 结构异常，禁止写入');
    }else if(eq(bytes,0,'RIFF')&&eq(bytes,8,'WEBP')){
      type='WebP';refuse('WebP 可检查和登记，写入请使用 PNG 或 JPEG 源文件');
      for(let pos=12;pos+8<=size;){
        if(++chunks>10000)throw Error('数据块数量异常');
        const tag=decode(bytes.subarray(pos,pos+4)), len=dv.getUint32(pos+4,true);
        if(pos+8+len>size)throw Error('WebP 数据不完整');
        if(tag==='VP8X'&&len>=10)dimensions(1+(dv.getUint32(pos+12,true)&0xffffff),1+(dv.getUint32(pos+14,true)>>>8));
        if(tag==='VP8L'&&len>=5){const n=dv.getUint32(pos+9,true);dimensions((n&16383)+1,((n>>>14)&16383)+1)}
        if(tag==='VP8 '&&len>=10)dimensions(dv.getUint16(pos+14,true)&16383,dv.getUint16(pos+16,true)&16383);
        if(['EXIF','XMP ','C2PA'].includes(tag))read(bytes.subarray(pos+8,pos+8+len),tag);
        pos+=8+len+(len%2);
      }
    }else throw Error('请选择有效的 PNG、JPEG 或 WebP');
    if(hits.length)block='已发现 AIGC 元数据，保留原标识，不重复写入';
    return {type,insertAt,hits,block,band,width,height,colour};
  }
  function xml(s){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
  function pngChunk(tag,body){
    const block=new Uint8Array(12+body.length), dv=new DataView(block.buffer);
    dv.setUint32(0,body.length);block.set(encode(tag),4);block.set(body,8);
    dv.setUint32(block.length-4,crc(block.subarray(4,block.length-4)));
    return block;
  }
  async function write(file,provider,uid){
    const check=await inspect(file);
    if(check.block)throw Error(check.block);
    if(![provider,uid].every(v=>typeof v==='string'&&v.trim()===v&&v.length<=120&&v.length>0&&!/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\uFEFF{}]/u.test(v)&&!(/[\uD800-\uDFFF]/u.test(v))))throw Error('限 1–120 字符，不含控制符、花括号或首尾空格');
    const aigc=build(provider,uid);
    const jsonASCII=value=>JSON.stringify(value).replace(/[^\x20-\x7E&<>]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
    let piece,mime;
    if(check.type==='PNG'){
      piece=pngChunk('tEXt',encode('AIGC\0'+jsonASCII({AIGC:aigc})));mime='image/png';
    }else if(check.type==='JPEG'){
      const packet=encode('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:TC260="http://www.tc260.org.cn/ns/AIGC/1.0/" TC260:AIGC="'+xml(jsonASCII(aigc))+'"/></rdf:RDF></x:xmpmeta>');
      piece=new Uint8Array(packet.length+4);piece.set([255,225]);new DataView(piece.buffer).setUint16(2,packet.length+2);piece.set(packet,4);mime='image/jpeg';
    }else throw Error('仅支持 PNG 与 JPEG');
    const i=check.insertAt;
    return new Blob([file.slice(0,i),piece,file.slice(i)],{type:mime});
  }
  const toPNG=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('图片转换失败')),'image/png'));
  // Only for clean, authorized images. Add outside the frame, never cover original pixels.
  async function addBand(file){
    const original=await inspect(file);
    if(original.block||original.band)throw Error(original.block||original.band);
    if(original.type==='PNG')return appendRows(file,original);
    const image=await createImageBitmap(file);
    const w=image.width,h=image.height,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    if(Math.min(w,h)<80||w*(h+Math.ceil(Math.min(w,h)*.18))>32e6||Math.max(w,h)>12500){image.close();throw Error('尺寸超出可安全加边的范围')}
    let font=Math.ceil(Math.min(w,h)*.085), extent=Math.ceil(font*1.7);
    canvas.width=w;canvas.height=h+extent;ctx.drawImage(image,0,0);image.close();
    ctx.fillStyle='#101c22';ctx.fillRect(0,h,w,extent);
    ctx.fillStyle='white';ctx.font='bold '+font+'px "Microsoft YaHei",sans-serif';ctx.textBaseline='middle';
    ctx.fillText('AI 生成',Math.round(font*.6),h+extent/2);
    return toPNG(canvas);
  }
  // Append unfiltered rows without round-tripping original RGBA through a canvas.
  async function appendRows(file,{width:w,height:h,colour}){
    const channels=colour===6?4:3, font=Math.ceil(Math.min(w,h)*.085),extent=Math.ceil(font*1.7);
    if(![2,6].includes(colour)||Math.min(w,h)<80||w*(h+extent)>32e6||Math.max(w,h)>12500)throw Error('图像尺寸或编码不支持安全扩边');
    const src=new Uint8Array(await file.arrayBuffer()),dv=new DataView(src.buffer);
    const before=[src.slice(0,8)],after=[],data=[];let seen=false;
    for(let pos=8;pos+12<=src.length;){
      const n=dv.getUint32(pos),kind=decode(src.subarray(pos+4,pos+8)),end=pos+12+n;
      if(kind==='IDAT'){data.push(src.subarray(pos+8,end-4));seen=true}
      else if(kind==='IHDR'){const header=src.slice(pos+8,end-4);new DataView(header.buffer).setUint32(4,h+extent);before.push(pngChunk('IHDR',header))}
      else (seen?after:before).push(src.subarray(pos,end));
      pos=end;
    }
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=extent;
    const c=canvas.getContext('2d');c.fillStyle='#101c22';c.fillRect(0,0,w,extent);
    c.fillStyle='#fff';c.font='bold '+font+'px "Microsoft YaHei",sans-serif';c.textBaseline='middle';c.fillText('AI 生成',Math.ceil(.6*font),extent/2);
    const pix=c.getImageData(0,0,w,extent).data,row=w*channels+1,extra=new Uint8Array(extent*row);
    for(let y=0;y<extent;y++){
      const offset=y*row+1,base=y*w*4;
      if(channels===4)extra.set(pix.subarray(base,base+w*4),offset);
      else for(let x=0;x<w;x++)for(let k=0;k<3;k++)extra[offset+3*x+k]=pix[base+4*x+k];
    }
    let count=0;
    const source=new Blob(data).stream().pipeThrough(new DecompressionStream('deflate'));
    const checked=source.pipeThrough(new TransformStream({
      transform(bytes,ctrl){count+=bytes.length;if(count>row*h)throw Error('PNG 图像数据异常');ctrl.enqueue(bytes)},
      flush(ctrl){if(count!==row*h)throw Error('PNG 图像数据不完整');ctrl.enqueue(extra)}
    }));
    const zipped=new Uint8Array(await new Response(checked.pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    return new Blob([...before,pngChunk('IDAT',zipped),...after],{type:'image/png'});
  }
  return {inspect,write,digest,addBand,toPNG};
})();
