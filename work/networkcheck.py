# Test the mobile interface on loopback, without advertising a real LAN service.
from pathlib import Path
import sys, tempfile, os, json, http.client, threading, queue, time
sys.path.insert(0,str(Path(__file__).resolve().parent/'app'))
import desktop
with tempfile.TemporaryDirectory(dir=Path(__file__).parent,prefix='trial-') as t:
    os.environ['T04_ISOLATED_QA']='1'
    os.environ['LOCALAPPDATA']=t
    os.environ.pop('SAIG_API_KEY',None)
    ch=queue.Queue()
    desktop.webbrowser.open=lambda url:ch.put(url) or True
    desktop.private_addresses=lambda:['127.0.0.2']
    def control():
        yield ch.get(timeout=45)
    hold=threading.Event()
    def commands():
        hold.wait(timeout=45)
        yield 'STOP'
    sys.stdin=commands()
    thread=threading.Thread(target=desktop.main,daemon=True)
    def request(host,path,data=None,cookie=''):
        c=http.client.HTTPConnection(host,28765,timeout=3)
        c.request('GET' if data is None else 'POST',path,None if data is None else json.dumps(data),{'Content-Type':'application/json','Cookie':cookie})
        res=c.getresponse()
        body=res.read()
        c.close()
        return res.status,body,res.getheader('Set-Cookie','').split(';')[0]
    owner,guest='127.0.0.1','127.0.0.2'
    thread.start()
    try:
        link=ch.get(timeout=8)
        code=link.split('unlock=')[1]
        status,body,session=request(owner,'/api/login',{'code':code})
        assert status==200 and session
        status,body,_=request(owner,'/api/network',{'address':guest},session)
        assert status==200 and json.loads(body)['active']==guest
        event={'title':'test','start':'2035-12-01T15:00','location':'test','capacity':10,'audience':'test'}
        status,body,_=request(owner,'/api/events',event,session)
        assert status==200
        url=json.loads(body)['url']
        assert url.startswith('http://127.0.0.2:28765/24/?join=')
        eid=url.split('=')[1]
        for path in ['/appearance.css','/appearance.js','/23/','/23/visitor.js','/23/history.js','/23/audio/01.wav','/24/?join='+eid,'/api/events/'+eid]:
            assert request(guest,path)[0]==200,path
        for path in ['/','/22/','/24/','/25/','/api/status','/api/network','/api/events','/api/art/status','/api/archive/22','/api/archive/23','/api/archive/25']:
            assert request(guest,path,None,session)[0]==403,path
        for path in ['/api/stop','/api/network','/api/art/status','/api/ai/config','/api/ai/plan','/api/ai/test','/api/voice/transcribe']:
            assert request(guest,path,{},session)[0]==403,path
        assert not json.loads(request(guest,'/api/voice/status')[1])['offline']
        assert request(guest,'/api/ai/guide',{'q':'When was it built?','current':0,'en':True})[0]==503
        assert request(guest,'/api/voice',{'records':[{'site':0,'index':1}],'lang':'en-US'})[1][:4]==b'RIFF'
        assert request(owner,'/api/network',{'address':''},session)[0]==200
        try:request(guest,'/23/')
        except OSError:pass
        else:raise AssertionError('listener still active')
        assert not json.loads(request(owner,'/api/status',None,session)[1])['lan']
        print('OK: visitor guide, audio, event QR origin, admin boundaries and opt-out')
    finally:
        hold.set()
        thread.join(4)
        assert not thread.is_alive()


