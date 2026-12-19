"""SAIG text tasks. Only typed, task-specific requests leave the workstation."""
import json
import os
import re
import threading
import urllib.error
import urllib.request
import art_service
import ai_guide
import ai_plan

MODELS=('deepseek-v4.1-flash','qwen3.8-flash')
_ERRORS={400:'模型不接受这次请求，请切换文字模型后重试。',
         401:'API 密钥无效或已过期，请在首页「AI 设置」检查。',
         402:'当前文字模型额度不足。',403:'该密钥没有使用此模型的权限。',
         404:'所选模型已不可用，请在首页切换文字模型。',
         429:'模型请求过于频繁或额度受限，请稍后再试。'}

class Unavailable(Exception):
    pass

def complete(key,model,system,user,*,temperature,max_tokens,timeout):
    body=dict(model=model, messages=[dict(role='system',content=system),dict(role='user',content=user)],
              temperature=temperature, max_tokens=6600 if max_tokens>1024 else 1650,
              stream=False,thinking={'type':'disabled'},reasoning_effort='low')
    if model.startswith('qwen'):body['enable_thinking']=False
    req=urllib.request.Request(art_service.HOST+'/v1/chat/completions',
        json.dumps(body,ensure_ascii=False).encode('utf-8'),
        {'Content-Type':'application/json','Accept':'application/json',
         'Authorization':'Bearer '+key,'Origin':art_service.HOST,'Referer':art_service.HOST+'/saig/'})
    try:
        packet=json.loads(art_service.call(req,384000,timeout))
        choice=packet['choices'][0]
        text=choice['message']['content']
        if choice.get('finish_reason')=='length':
            raise Unavailable('模型回复不完整，请精简要求或切换文字模型。')
        if not isinstance(text,str) or not text.strip():raise ValueError()
        used=packet.get('usage')
        stats=None
        if isinstance(used,dict):
            stats={k:used[k] for k in ('prompt_tokens','completion_tokens','total_tokens')
                   if type(used.get(k)) is int and used[k]>=0} or None
        reported=packet.get('model')
        if not isinstance(reported,str) or not re.fullmatch(r'[a-zA-Z0-9._/-]{2,90}',reported):
            reported=model
        return text.strip(),reported,stats
    except urllib.error.HTTPError as exc:
        raise Unavailable(_ERRORS.get(exc.code,'模型暂时无法服务（HTTP %d），请稍后再试。'%exc.code)) from None
    except (urllib.error.URLError,TimeoutError,OSError):
        raise Unavailable('暂时连不上文字模型。请检查网络后重试。') from None
    except (ValueError,IndexError,TypeError,KeyError,RecursionError):
        raise Unavailable('模型未提供有效回答，请重试或切换模型。') from None

class TextService:
    def __init__(self,studio):
        self.studio=studio
        model=os.getenv('T04_TEXT_MODEL','')
        self.model=model if model in MODELS else MODELS[0]
        self.active=threading.BoundedSemaphore(6)
        self.tours=threading.BoundedSemaphore(4)
        self.lock=threading.Lock()
    def status(self):
        return dict(ready=bool(self.studio.key),source=self.studio.source if self.studio.key else '未配置',
                    model=self.model,models=list(MODELS))
    def run(self,action,d):
        if action=='status':return self.status()
        if action=='config':
            with self.lock:
                model=d.get('model')
                if model not in MODELS:raise ValueError('请选择可用的文字模型。')
                self.studio.handle('config',dict(model=self.studio.model,
                                                key=d.get('key',''),reset=d.get('reset') is True))
                self.model=model
                return self.status()
        if action not in ('guide','plan','test'):raise ValueError('暂不支持此操作。')
        with self.lock:key,model=self.studio.key,self.model
        if not key:raise Unavailable('请在首页「AI 设置」中配置API 密钥。')
        if action=='guide' and re.search(r'sk-[\w-]{18,}|(?<!\d)1[3-9]\d{9}(?!\d)|\S+@\S+\.\S+',str(d.get('q',''))):
            raise ValueError('请勿在提问中填写密钥或联系方式。')
        if not self.active.acquire(False):raise Unavailable('文字模型正在处理其他请求，请稍后再试。')
        took_tour=False
        try:
            if action=='guide':
                took_tour=self.tours.acquire(False)
                if not took_tour:raise Unavailable('当前导览人数较多，请稍后重试。')
            meta={}
            def chat(system,user,**opts):
                text,actual,counts=complete(key,model,system,user,timeout=60 if action=='plan' else 44,**opts)
                meta.update(model=actual,usage=counts)
                return text
            if action=='test':
                raw=chat('只按要求输出一个英文单词。','回复 READY',max_tokens=96,temperature=0)
                if raw.strip().strip('".。').upper()!='READY':raise Unavailable('模型回复异常，请重新测试。')
                data={}
            elif action=='guide':data=ai_guide.generate(d,chat)
            else:
                data=ai_plan.generate(d,chat)
                data['aiPlan']['model']=meta['model']
            return dict(data,**meta)
        finally:
            if took_tour:self.tours.release()
            self.active.release()
