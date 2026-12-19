/* Same-origin, one-use artwork hand-off. Only the rendered public PNG is passed.
   The question, guest list, keys and drafts stay on their respective pages. */
(() => {
  'use strict';
  if (location.hostname !== '127.0.0.1' || new URLSearchParams(location.search).has('join')) return;
  const section = location.pathname.split('/')[1];
  const ready = fn => document.readyState === 'loading'
      ? document.addEventListener('DOMContentLoaded', fn, {once:true}) : fn();
  const readable = (s,n) => String(s || '').replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g,' ').trim().slice(0,n);
  const connect = id => new BroadcastChannel('jiang-an-artwork-' + id);

  if (section === '23') ready(() => {
    const end = document.querySelector('.end'), answerEl = document.getElementById('answer');
    if (!end || !answerEl || typeof sites === 'undefined') return;
    const row = document.createElement('nav');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px 18px;margin:8px 0 12px;font-size:13px;align-items:center;line-height:1.7;';
    const title = document.createElement('strong');
    const links = ['22','24'].map(() => {
      const a = document.createElement('a');
      a.target = '_blank'; a.rel = 'noopener';
      a.style.cssText = 'color:inherit;text-underline-offset:4px;text-decoration:underline;font-weight:600';
      return a;
    });
    row.append(title,...links); end.after(row);
    const update = () => {
      const entry = sites[current], eng = document.documentElement.lang.startsWith('en');
      const hide = !entry || !!pending || answer?.unknown;
      row.style.display = hide ? 'none' : 'flex';
      if(hide)return;
      row.setAttribute('aria-label',eng?'Create from this site':'沿用当前地点');
      title.textContent = entry.name[eng ? 1 : 0];
      links.forEach((a,i) => {
        a.textContent = (eng ? ['Design a print','Plan an event'] : ['设计文创','策划活动'])[i]+' ↗';
        a.href = '/' + (i ? '24' : '22') + '/?site=' + encodeURIComponent(entry.name[0]);
      });
    };
    new MutationObserver(update).observe(answerEl,{childList:true});
    update();
  });

  if (section === '22' || section === '24') {
    async function send(blob, name, title){
      if (!(blob instanceof Blob) || !blob.size || blob.size > 24*1024*1024 ||
          !['image/png','image/jpeg'].includes(blob.type)) throw Error('请导出不超过 24 MB 的 PNG 或 JPEG 再自查。');
      if (!window.BroadcastChannel) throw Error('当前浏览器不支持跨页传图，请下载后在墨鉴导入。');
      const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
      const channel=connect(id);
      const url='/25/#from='+id;
      return new Promise((resolve,reject)=>{
        let sent=false, done=false, popup;
        const finish=err=>{
          if(done)return;
          done=true; clearTimeout(timeout); channel.close();
          if(popup)popup.remove();
          if(err)reject(Error(err));else resolve(true);
        };
        const timeout=setTimeout(()=>finish('未收到墨鉴确认，请保留原稿并重新发送，或下载后导入。'),60000);
        channel.onmessage=({data})=>{
          if (data==='ready' && !sent){
            sent=true;
            channel.postMessage({blob,name:readable(name,136),title:readable(title,80),section});
          } else if (data==='received') finish();
          else if (data==='failed') finish('墨鉴未能读取图片，请打开原稿检查。');
        };
        const page=window.open(url,'_blank');
        if(page){try{page.opener=null}catch{}return}
        // Some browsers lose transient activation during the PNG encoding.
        popup=document.createElement('dialog');
        popup.style.cssText='max-width:min(380px,90vw);width:auto;padding:24px;border:1px solid #bbb;border-radius:14px;line-height:1.8';
        const why=document.createElement('p');
        why.textContent='浏览器没有自动打开新页。请在一分钟内打开墨鉴接收此图。';
        const link=document.createElement('a');
        link.href=url;link.target='_blank';link.rel='noopener';link.textContent='打开墨鉴 ↗';
        link.style.cssText='display:inline-block;margin-right:24px;color:inherit;text-decoration:underline';
        const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消';
        cancel.onclick=()=>finish('已取消传图，原稿没有变化。');
        popup.oncancel=cancel.onclick;popup.append(why,link,cancel);
        document.body.append(popup);popup.showModal();
      });
    }
    window.JAReview=Object.freeze({send});
  }
  if (section === '25' && /^#from=[a-f0-9]{32}$/.test(location.hash)) ready(() => {
    const channel=connect(location.hash.slice(6));
    history.replaceState(null,'',location.pathname);
    let accepted=false;
    const timer=setTimeout(()=>{channel.close();toast('未接到原图，请从原页面重新发送。')},20000);
    channel.onmessage=async ({data})=>{
      if(accepted || !(data?.blob instanceof Blob) || !['22','24'].includes(data.section))return;
      accepted=true;
      clearTimeout(timer);
      try{
        const file=new File([data.blob],readable(data.name,140)||'作品.png',{type:data.blob.type});
        await importFiles([file]);
        const row=items.find(r=>r.file===file);
        if(!row)throw Error();
        const from=data.section==='22'?'巷印 · 文创印稿':'岸上手帖 · 活动海报';
        if(!row.saved){
          row.source.proof=from+' / '+readable(data.title,80)+' / 文件指纹 '+row.hash.slice(0,16);
          row.dirty=true;
        }
        showIndex(row);
        toast('已接收'+from+(row.saved?'，已恢复登记。':'。请核对来源和授权后登记。'));
        channel.postMessage('received');
      }catch{
        channel.postMessage('failed');toast('原图未能载入，请从原页面重新发送。');
      }finally{channel.close()}
    };
    channel.postMessage('ready');
  });
})();
