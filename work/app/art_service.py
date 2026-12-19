"""On-demand SAIG image adapter. Only called from an authenticated loopback session."""
import hashlib,base64,json,time,os,secrets,threading,ipaddress,socket,ssl,urllib.parse,urllib.request,urllib.error,struct,re
from pathlib import Path
from collections import deque
HOST='https://llm.markyin.com'
MODELS=('qwen-image-3.0-pro','wan2.7-image-pro','qwen-image-2.0-pro','qwen-image-2.0','wan2.7-image')
LIMIT=14*1024*1024
def stored():
    if os.name!='nt':return ''
    import ctypes as c
    class Blob(c.Structure):
        _fields_=[('n',c.c_uint32),('p',c.c_void_p)]
    try:
        f=Path(os.environ['LOCALAPPDATA'])/'SAIG-2026'/'key.dpapi'
        if not f.is_file() or f.stat().st_size>16000:return ''
        b=bytes.fromhex(f.read_text(encoding='utf-8-sig').strip())
        raw=c.create_string_buffer(b)
        inp=Blob(len(b),c.addressof(raw));out=Blob()
        if not c.windll.crypt32.CryptUnprotectData(c.byref(inp),None,None,None,None,1,c.byref(out)):return ''
        try:return c.string_at(out.p,out.n).decode('utf-16-le').strip()
        finally:
            c.memset(out.p,0,out.n)
            c.windll.kernel32.LocalFree(c.c_void_p(out.p))
    except (ValueError,KeyError,OSError):return ''
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
def call(req,limit,timeout):
    op=urllib.request.build_opener(NoRedirect())
    with op.open(req,timeout=timeout) as r:
        body=r.read(limit+1)
        if len(body)>limit:raise ValueError('绘图结果过大，请换用其他模型。')
        return body
def api(route,data,key='',timeout=390):
    headers={'Content-Type':'application/json','Accept':'application/json','Origin':HOST,'Referer':HOST+'/saig/'}
    if key:headers['Authorization']='Bearer '+key
    r=urllib.request.Request(HOST+route,json.dumps(data,ensure_ascii=False).encode(),headers)
    try:
        x=json.loads(call(r,2*LIMIT,timeout))
    except urllib.error.HTTPError as e:
        msg={400:'图像参数未被模型接受，请核实建筑描述或更换模型。',401:'密钥无效或已过期。',402:'图片额度不足。',403:'绘图服务拒绝访问，请检查密钥及模型权限。',429:'图片额度或请求频率受限，请稍后重试。'}
        raise ValueError(msg.get(e.code,'上游服务暂不可用（HTTP %s）。'%e.code))
    except (urllib.error.URLError,OSError,TimeoutError):
        raise ValueError('连接绘图服务失败或超时。本次未自动重发，请先核对额度。')
    except ValueError:raise ValueError('服务未返回有效结果，请稍后再试。')
    if not isinstance(x,dict):raise ValueError('绘图服务返回格式异常。')
    return x
def download(url):
    u=urllib.parse.urlsplit(url)
    if u.scheme!='https' or u.port not in (443,None) or not u.hostname or u.username or u.password or not re.fullmatch(r'[a-zA-Z0-9.-]+',u.hostname):
        raise ValueError('模型返回的临时地址不受支持。')
    # The download uses no credentials and follows no redirects.
    for trial in range(3):
        try:
            addrs=socket.getaddrinfo(u.hostname,443,type=socket.SOCK_STREAM)
            # Some Windows proxy clients use the benchmark range for resolved OSS hosts.
            # Only permit this mapping for the signed DashScope download host over verified TLS.
            dash=re.fullmatch(r"dashscope-[a-z0-9-]+\.oss-(?:accelerate|cn-[a-z0-9-]+)\.aliyuncs\.com",u.hostname)
            def permitted(ip):
                return ip.is_global or (dash and ip.version==4 and ip in ipaddress.ip_network('198.18.0.0/15'))
            if not addrs or not all(permitted(ipaddress.ip_address(a[-1][0])) for a in addrs):
                raise ValueError('拒绝非公共图片地址。')
            return call(urllib.request.Request(url,headers={'Accept':'image/*'}),LIMIT,45)
        except (OSError,TimeoutError,urllib.error.URLError):
            if trial<2:time.sleep(trial+1)
    raise ValueError('模型已出图，但临时图片下载失败。请在十分钟内点击重试取图，不重复发起绘图。')
def dimensions(b):
    if len(b)>LIMIT:raise ValueError('图片超过容量限制。')
    if b[:8]==b'\x89PNG\r\n\x1a\n' and b[12:16]==b'IHDR' and len(b)>=25:
        w,h=struct.unpack('>II',b[16:24]);return 'png',w,h
    if b[:2]==b'\xff\xd8':
        i=2
        while i+8<len(b) and b[i]==255:
            if b[i+1]==255:i+=1;continue
            if b[i+1] in [192,193,194,195,197,198,199,201,202,203,205,206,207]:
                h,w=struct.unpack('>HH',b[i+5:i+9]);return 'jpeg',w,h
            n=int.from_bytes(b[i+2:i+4],'big')
            if n<2:break
            i+=2+n
    raise ValueError('模型未返回可用的 PNG 或 JPEG 图片。')
def field(d,name,limit,required=True):
    x=d.get(name,'')
    if not isinstance(x,str) or len(x)>limit or (required and not x.strip()) or re.search(r'[\x00-\x08\x0b\x0c\x0e-\x1f<>\\\ud800-\udfff]',x):
        raise ValueError('请检查建筑名称及外观描述，删除特殊符号或过长内容。')
    return x.strip()
class Studio:
    def __init__(self):
        self.key=os.getenv('SAIG_API_KEY','').strip()
        self.source='环境变量' if self.key else '当前 Windows 用户的加密配置'
        if not self.key:self.key=stored()
        self.builtin=(self.key,self.source)
        self.model=os.getenv('T04_IMAGE_MODEL',MODELS[0])
        if self.model not in MODELS:self.model=MODELS[0]
        self.active=threading.BoundedSemaphore(3)
        self.mutex=threading.Lock()
        self.seen=deque(maxlen=300)
        self.pending={}
    def status(self):
        return dict(ready=bool(self.key),source=self.source if self.key else '未配置',model=self.model,models=list(MODELS))
    def handle(self,action,d):
        if action=='status':return self.status()
        if not self.active.acquire(False):raise ValueError('绘图服务正忙，请等当前这张完成再操作。')
        try:
            if action=='quota':
                if not self.key:raise ValueError('尚无API 密钥。')
                a=api('/api/v1/saig/quota',{'suffix':self.key[-6:]},timeout=10)
                rem=a.get('remaining',{}).get('images')
                if type(rem)!=int:raise ValueError('暂无额度信息。')
                return dict(left=rem)
            if action=='config':
                m=d.get('model')
                if m not in MODELS:raise ValueError('请选择可用的绘图模型。')
                if d.get('reset'):self.key,self.source=self.builtin
                elif d.get('key'):
                    k=field(d,'key',320)
                    if not re.fullmatch('sk-[a-zA-Z0-9_-]{20,317}',k):raise ValueError('请填写完整的API 密钥。')
                    self.key,self.source=k,'本次服务内存'
                self.model=m
                return self.status()
            if not self.key:raise ValueError('请先在「绘图设置」配置绘图密钥。')
            with self.mutex:
                self.pending={k:v for k,v in self.pending.items() if v[0]>time.monotonic()}
            if action=='recover':
                rid=field(d,'ticket',48)
                if rid not in self.pending:raise ValueError('取图记录已过期，请重新生成。')
                _,item,info=self.pending[rid]
            elif action=='create':
                if len(self.pending)>=6:raise ValueError('已有多张图片下载失败，请先检查网络。')
                building=field(d,'building',70)
                features=field(d,'features',500)
                style=field(d,'style',42)
                art=field(d,'art',550)
                kind=d.get('kind')
                if kind not in ('print','poster'):raise ValueError('请选择用途。')
                rid=secrets.token_hex(16)
                scene='横构图，宽高比3:2，铺满宽幅海报中央画面，建筑请放中间，重要特征不要靠近上下边缘。' if kind=='poster' else '方形1:1满版印花插画，兼顾横版明信片及竖版帆布袋裁切，核心轮廓在画面中央65%范围内。'
                prompt=f'为城市历史建筑文创系列绘制一张原创、可收藏的建筑主题艺术插画。唯一主角是「{building}」。建筑识别依据：{features}。必须优先保留这座建筑真实的屋顶轮廓、楼层比例、门窗布局、材质和标志性细节，宁可简化背景，绝不能用其他建筑、通用欧式街屋替代。{scene}创作方向：{style}。{art}。画面纯净，不出现任何字母、标牌、文字、数字、标题、印章、水印或二维码，后续系统会另行标记。不是产品样机，不含边框或拼图，只画一幅完整作品。'
                model,key=self.model,self.key
                result=api('/v1/images/generations',dict(model=model,prompt=prompt,n=1,stream=False,response_format='url'),key)
                data=result.get('data')
                if not isinstance(data,list) or not data or not isinstance(data[0],dict):raise ValueError('模型未提供图片，原稿已保留。请查阅额度或换用另一模型。')
                item=data[0]
                info=dict(id=rid,model=model,building=building,features=features,style=style,seed=field(d,'seed',64),art=art,kind=kind)
            else:raise ValueError('未知绘图动作。')
            if item.get('url') and isinstance(item['url'],str):
                try:b=download(item['url'])
                except ValueError as ex:
                    if '下载失败' not in str(ex):raise
                    if rid not in self.pending:self.pending[rid]=(time.monotonic()+600,item,info)
                    return dict(recover=rid,message=str(ex))
            elif item.get('b64_json'):
                try:b=base64.b64decode(item['b64_json'],validate=True)
                except Exception:raise ValueError('图片内容异常。')
            else:raise ValueError('模型没有返回可下载的图片。')
            self.pending.pop(rid,None)
            fmt,w,h=dimensions(b)
            if min(w,h)<256 or w*h>26000000:raise ValueError('图片像素异常，已拒绝导入。')
            sha=hashlib.sha256(b).hexdigest()
            with self.mutex:
                if sha in self.seen:raise ValueError('已拦截重复原图，请换一个角度重新出图。')
                self.seen.append(sha)
            return dict(image=dict(info,url='data:image/'+fmt+';base64,'+base64.b64encode(b).decode('ascii'),width=w,height=h,sha256=sha))
        finally:self.active.release()

