"""Assemble approved English guide audio locally. No arbitrary text synthesis or network I/O."""
from pathlib import Path
import io
import wave
import ai_guide
import threading

_ROOT=Path(__file__).with_name('english')
_CAPACITY=threading.BoundedSemaphore(5)
_RATE=22050

def build(d):
    records=d.get('records')
    text=d.get('text','')
    if (d.get('lang')!='en-US' or not isinstance(records,list) or len(records)>12 or
            not isinstance(text,str) or len(text)>2400):
        raise ValueError('无效的讲解请求')
    clips=[]
    previous=None
    duration=0
    for r in records:
        if not isinstance(r,dict):raise ValueError('请选择有效记录')
        i,j=r.get('site'),r.get('index')
        if (type(i)!=int or type(j)!=int or not 0<=i<len(ai_guide._SITES)
                or not 0<=j<len(ai_guide._SITES[i]['facts'])):raise ValueError('无效的讲解编号')
        if i!=previous:
            clips.append(_ROOT/f'site_{i}.pcm')
            previous=i
        clips.append(_ROOT/f'record_{i}_{j}.pcm')
    if not clips:clips=[_ROOT/'unknown.pcm']
    if not _CAPACITY.acquire(False):raise ValueError('讲解服务繁忙')
    try:
        wav=io.BytesIO()
        with wave.open(wav,'wb') as out:
            out.setparams((1,2,_RATE,0,'NONE','not compressed'))
            for item in clips:
                duration+=item.stat().st_size
                if duration>_RATE*2*180:raise ValueError('单次播放时长超出限制')
                out.writeframesraw(item.read_bytes())
        return wav.getvalue()
    except OSError:raise ValueError('缺少录音，请使用系统语音') from None
    finally:_CAPACITY.release()
