"""江岸 · 墨以 | Python 3.9+ | 仅标准库。默认只在本机启动。"""
from __future__ import annotations
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlsplit, unquote
from pathlib import Path
import hashlib, hmac, collections
import archive
import art_service, poster_store, text_service, narration, ai_plan
try:
    import asr_service
except ImportError:
    asr_service=None
from http.cookies import SimpleCookie
from urllib.parse import parse_qs
import os, sys, json, re, sqlite3, socket, secrets, argparse, threading
import datetime as dt, base64, subprocess, webbrowser, mimetypes, unicodedata, ipaddress, time

ROOT = Path(__file__).resolve().parent
CN = dt.timezone(dt.timedelta(hours=8))
def now(): return dt.datetime.now(CN)
def stamp(): return now().isoformat(timespec="seconds")
def digest(eid,raw):
    return 'h:'+hashlib.sha256((eid+'|'+raw).encode()).hexdigest()
def mask_code(eid,code):
    return digest(eid,code)+':'+code[-4:]
def nonce(): return secrets.token_hex(12)
def guard(ok, msg):
    if not ok: raise ValueError(msg)
IDENTITY = ('title', 'start', 'location', 'kind', 'duration', 'audience')
class EventScopeError(ValueError):
    """Changing the subject of registered consent requires a separate event."""
def string(d,k,n=140,required=True):
    value=d.get(k,'')
    guard(isinstance(value,str) and len(value.strip())<=n and (value.strip() or not required),k+' 需要填写，限 '+str(n)+' 字')
    guard(not re.search(r'[\x00-\x08\x0b-\x1f\x7f-\x9f\ud800-\udfff]',value),'字段含不支持的字符')
    return value.strip()
def integer(d,k,low,high,default=0):
    value=d.get(k,default)
    if isinstance(value,str) and value.isdigit():value=int(value)
    guard(type(value) is int and low<=value<=high,k+' 需要为 '+str(low)+' 到 '+str(high)+' 的整数')
    return value
def validate(d):
    e=dict(title=string(d,'title',28),start=string(d,'start',25),location=string(d,'location',42),
           capacity=integer(d,'capacity',1,80),description=string(d,'description',3000,False),
           reminderMinutes=integer(d,'reminderMinutes',1,1440,30),duration=integer(d,'duration',60,180,90),
           audience=string(d,'audience',20,False),style=integer(d,'style',0,2),kind=d.get('kind','walk'))
    guard(e['kind'] in ('walk','print','photography','read','sound','craft'),'请选择活动类型')
    guard(re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?',e["start"]),'请填写北京时间')
    try: start=dt.datetime.fromisoformat(e['start'])
    except ValueError: raise ValueError('日期无效')
    guard(2000<=start.year<=2100 and start.minute+start.hour*60+e['duration']<=1440,'请将起止设在同一天')
    if d.get('aiPlan') is not None:e['aiPlan']=ai_plan.validate(d['aiPlan'],e)
    return e
class Store:
    def __init__(self,file):
        self.conn=sqlite3.connect(file,check_same_thread=False)
        self.conn.row_factory=sqlite3.Row
        archive.init(self.conn)
        self.lock=threading.Lock()
        self.conn.executescript("""PRAGMA foreign_keys=on;
            PRAGMA secure_delete=ON;
            CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, data TEXT, testtime REAL DEFAULT 0);
            CREATE TABLE IF NOT EXISTS event_plans (
                eid TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE, content TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS event_attendance (
                eid TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
                enrolled INTEGER NOT NULL, arrived INTEGER NOT NULL, reminded INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS guests (id TEXT PRIMARY KEY, eid TEXT REFERENCES events(id) ON DELETE CASCADE,
                ticket TEXT UNIQUE, name TEXT, contact TEXT, created TEXT, checked INTEGER DEFAULT 0, reminded INTEGER DEFAULT 0, UNIQUE(eid,contact));""")
        # Migrate legacy test databases without keeping plaintext ticket or check-in code.
        with self.conn:
            self.conn.execute('BEGIN IMMEDIATE')
            for old in self.conn.execute("SELECT id,eid,contact,ticket FROM guests WHERE ticket NOT LIKE 'h:%'").fetchall():
                self.conn.execute("UPDATE guests SET ticket=?,contact=? WHERE id=?",(digest(old['eid'],old['ticket']),mask_code(old['eid'],old['contact']),old['id']))
            # Preserve the event boundary even if all participants later withdraw.
            for row in self.conn.execute('SELECT id,data FROM events WHERE id IN (SELECT eid FROM guests)').fetchall():
                event=json.loads(row['data'])
                if not event.get('scopeLocked'):
                    event['scopeLocked']=True
                    self.conn.execute('UPDATE events SET data=? WHERE id=?',(json.dumps(event,ensure_ascii=False),row['id']))
    def with_plan(self,event):
        # Older workstations using the same DB must never see an organizer's private brief.
        if 'aiPlan' in event:return event
        row=self.conn.execute('SELECT content FROM event_plans WHERE eid=?',(event['id'],)).fetchone()
        if row:
            try:event['aiPlan']=ai_plan.validate(json.loads(row[0]),event)
            except ValueError:pass  # Edited by an older client. Do not reuse stale details.
        return event
    def act(self,method,path,d,admin,base):
        with self.lock, self.conn:
            # The sqlite3 context manager alone does not start a transaction on SELECT.
            # Serialize validation and write across independent database connections.
            writes=method=='POST' or (len(path)==3 and path[1]=='ticket')
            self.conn.execute('BEGIN IMMEDIATE' if writes else 'BEGIN')
            return self.route(method,path,d,admin,base)
    def route(self,method,path,d,admin,base):
        db=self.conn.execute
        post=method=='POST'
        if not path:
            if not admin: raise PermissionError
            if not post:return dict(events=[self.with_plan(json.loads(r[0])) for r in db("SELECT data FROM events ORDER BY rowid DESC")])
            event=validate(d)
            plan=event.pop('aiPlan',None)
            eid=d.get('id') or nonce()
            guard(isinstance(eid,str) and re.fullmatch('[0-9a-f]{24}',eid),'无效活动编号')
            event.update(id=eid,closed=False)
            when=dt.datetime.fromisoformat(event['start']).replace(tzinfo=CN)
            data=json.dumps(event,ensure_ascii=False)
            if d.get('id'):
                prev=db("SELECT data FROM events WHERE id=?",(eid,)).fetchone()
                guard(prev,'找不到此活动，请重新发布')
                old=json.loads(prev[0])
                count=db('SELECT count(*) FROM guests WHERE eid=?',(eid,)).fetchone()[0]
                changed=any(old.get(k)!=event[k] for k in IDENTITY)
                if old.get('scopeLocked') or count:
                    if changed:
                        raise EventScopeError('这场活动已有报名记录，请另建空名单活动。原场次与签到记录保持不变。')
                    event['scopeLocked']=True
                guard(d.get('scopeVersion','')==old.get('scopeVersion',''),'活动设定已变动，请重新打开后核对')
                if changed:
                    event['scopeVersion']=nonce()
                elif old.get('scopeVersion'):
                    event['scopeVersion']=old['scopeVersion']
                guard(old['start']==event['start'] or when>now(),'新场次开始时间需晚于当前时间')
                event['closed']=bool(old.get('closed',False))
                data=json.dumps(event,ensure_ascii=False)
                guard(count<=event['capacity'],'人数上限小于已报名人数')
                if event['capacity']!=old['capacity']:
                    guard(not db('SELECT 1 FROM event_attendance WHERE eid=?',(eid,)).fetchone(),
                          '已保留完结统计，不能更改本场名额')
                db("UPDATE events SET data=?,testtime=0 WHERE id=?",(data,eid))
                if any(old[k]!=event[k] for k in ('start','reminderMinutes')):
                    db("UPDATE guests SET reminded=0 WHERE eid=?",(eid,))
            else:
                guard(when>now(),'新活动开始时间需晚于当前时间')
                db("INSERT INTO events(id,data) VALUES(?,?)",(eid,data))
            poster_store.bind(db,eid,event,d,old if d.get('id') else {})
            if plan:
                db("INSERT OR REPLACE INTO event_plans (eid,content) VALUES (?,?)",(eid,json.dumps(plan,ensure_ascii=False)))
                event['aiPlan']=plan
            else:
                db("DELETE FROM event_plans WHERE eid=?",(eid,))
            return dict(event=event,url=base+'/24/?join='+eid)
        eid=path[0]
        record=db("SELECT * FROM events WHERE id=?",(eid,)).fetchone()
        guard(record,"活动不存在或已结束")
        event=json.loads(record['data'])
        start=dt.datetime.fromisoformat(event['start']).replace(tzinfo=CN)
        tail=path[1:]
        count=db("SELECT COUNT(*) FROM guests WHERE eid=?",(eid,)).fetchone()[0]
        def person(p):return dict(id=p['id'],name=p['name'],contact=p['contact'][-4:],created=p['created'],checked=bool(p['checked']),reminded=bool(p['reminded']))
        if not post:
            if tail==['poster']:return poster_store.fetch(db,eid,event,admin)
            event=self.with_plan(event)
            if not tail:
                if admin:
                    saved=db('SELECT enrolled, arrived, reminded FROM event_attendance WHERE eid=?',(eid,)).fetchone()
                    if saved:event['attendance']=dict(saved)
                reply=dict(event=event if admin else ai_plan.public(event),count=count,admin=admin,url=base+'/24/?join='+eid)
                if admin: reply.update(people=[person(p) for p in db("SELECT * FROM guests WHERE eid=? ORDER BY rowid",(eid,))])
                return reply
            if len(tail)==2 and tail[0]=='ticket':
                row=db("SELECT * FROM guests WHERE eid=? AND ticket=?",(eid,digest(eid,tail[1]))).fetchone()
                guard(row,'报名凭证无效或已撤销')
                start=dt.datetime.fromisoformat(event['start']).replace(tzinfo=CN)
                current=now()
                scheduled=start-dt.timedelta(minutes=event['reminderMinutes'])<=current<start
                testing=current<start and 0<=time.time()-record['testtime']<75 and record['testtime']>=dt.datetime.fromisoformat(row['created']).timestamp()
                due=scheduled or testing
                guest=person(row)
                if scheduled and not guest['reminded']:
                    db("UPDATE guests SET reminded=1 WHERE id=?",(row['id'],))
                    guest['reminded']=True
                return dict(event=ai_plan.public(event),person=guest,due=due,test=testing)
        elif tail==['cancel']:
            key=digest(eid,string(d,'ticket',80))
            guard(now()<start,'活动已开始，请联系主办人')
            guard(db("DELETE FROM guests WHERE eid=? AND ticket=? AND checked=0",(eid,key)).rowcount,'回执已失效或已签到，不能自行取消')
            return dict(count=count-1)
        elif tail==['join']:
            guard(not event.get('closed') and now()<start,'报名已截止')
            guard(d.get('scopeVersion','')==event.get('scopeVersion',''),'场次设定已变动，请刷新后核对活动并重新同意')
            guard(d.get('consent') is True,'请先同意仅用于本活动')
            name=string(d,'name',20)
            code=string(d,'contact',12)
            guard(re.fullmatch('[0-9]{6,12}',code),'请自设 6–12 位数字签到码')
            guard(not any(re.fullmatch(r'1[3-9][0-9]{9}',val) for val in (name,code)),'请勿填写手机号，请使用昵称与本场专用数字码')
            guard(count<event['capacity'],'活动已满员')
            pid=nonce()
            ticket=secrets.token_urlsafe(24)
            try:db("INSERT INTO guests(id,eid,ticket,name,contact,created) VALUES(?,?,?,?,?,?)",(pid,eid,digest(eid,ticket),name,mask_code(eid,code),stamp()))
            except sqlite3.IntegrityError: raise ValueError("签到码已使用，请确认是否重复报名或更换签到码")
            if not event.get('scopeLocked'):
                event['scopeLocked']=True
                db('UPDATE events SET data=? WHERE id=?',(json.dumps(event,ensure_ascii=False),eid))
            return dict(person=person(db("SELECT * FROM guests WHERE id=?",(pid,)).fetchone()),ticket=ticket,count=count+1)
        elif not admin: raise PermissionError
        elif tail==['close']:
            guard(type(d.get('closed')) is bool,'请选择开放或关闭报名')
            guard(d['closed'] or now()<start,'活动已开始，无法恢复报名')
            event['closed']=d['closed']
            db("UPDATE events SET data=? WHERE id=?",(json.dumps(event,ensure_ascii=False),eid))
            return dict(event=self.with_plan(event))
        elif tail==['modify']:
            pid=string(d,'id',50)
            if d.get('remove') is True: row=db("DELETE FROM guests WHERE eid=? AND id=?",(eid,pid))
            else:
                guard(type(d.get('checked')) is bool,'签到状态不正确')
                row=db("UPDATE guests SET checked=? WHERE eid=? AND id=?",(int(d['checked']),eid,pid))
            guard(row.rowcount,'报名记录不存在')
            return {}
        elif tail==['clear']:
            finished=now()>=start+dt.timedelta(minutes=event['duration'])
            if d.get('archive') is True:guard(finished,'主机尚未到结束时间，请待活动结束后再清理归档')
            if finished and count:
                # Save only totals, in the same transaction as erasing the roster.
                # A repeated clear must never overwrite a completed run with zeros.
                db("""INSERT OR IGNORE INTO event_attendance (eid,enrolled,arrived,reminded)
                      SELECT eid,COUNT(*),SUM(checked),SUM(reminded) FROM guests WHERE eid=? GROUP BY eid""",(eid,))
            db("DELETE FROM guests WHERE eid=?",(eid,))
            return {}
        elif tail==['delete']:
            db("DELETE FROM events WHERE id=?",(eid,))
            return {}
        elif tail==['test']:
            guard(now()<start,'活动已开场，行前提醒已结束')
            db("UPDATE events SET testtime=? WHERE id=?",(time.time(),eid))
            return {}
        raise ValueError('请求路径不存在')

# Only the recognized text is used as evidence. No filename or metadata is inspected.
LABEL=re.compile(r'(?i)(?<![a-z])(?:a[i1l|!丨Ⅰ][·. _\-:：]*(?:gc\b|gc(?=[^a-z])|[生±][成戌咸]|合成|创作|制作|绘制|绘画|作图|制图|生成合成|辅助|作画|创绘|虚构|合[成戌]|图像|标识|画作|generated?|generative|created?|made|synthetic|assisted|image\b|rendered)|人工智能(?:生成|合成|创作|绘制|制作)|(?:生成于|来源于|来自|生成自|由)ai(?:创作|生成|合成|绘制)|(?:made|generated|created|designed|drawn|rendered)(?:with|by|using)ai\b|生成合成内容|内容由ai生成)')
# A serif capital I is frequently read as an ideograph or bracket in a small
# CJK caption. Allow this substitution only inside a complete standalone label.
# Keep the original raw OCR line as evidence, and do not correct arbitrary prose.
SMALL_MARK=re.compile(r'^[\W_一〇0]*((?:本?(?:图|图像|图片|作品|内容|视频)由|由)?a[工《〈Ⅰ丄亅]["·.。]*(?:生成|合成|绘制|创作|制作)(?:合成)?(?:图|图片|作品|内容)?)[\W_一〇0]*$')
NEGATED_MARK=re.compile(r'(?:非|不是|并非|不含|没有|未用|未使用|未采用|拒绝|无|no|not|without|never)(?:使用|经过|采用|由|using|useof)?(?:a[i1l|!工《〈]|人工智能)|(?:no|not|never|without)(?:generated|made|created|designed|drawn|rendered)(?:with|by|using)a[i1l]')
EDUCATIONAL=re.compile(
    r'入门|课程|教学|培训|讲座|公开课|教程|工作坊|读书会|研讨|交流会|竞赛|学习班|沙龙|论坛|大会|'
    r'讲堂|课堂|训练营|分享会|体验课|体验营|研修班|实训|实操|峰会|报告会|专题课|公开讲|'
    r'展览|画展|摄影展|作品展|艺术展|展映|赛事|展会|大赛|竞赛|比赛|展览会|征集|研讨会|'
    r'workshop|course|class(?!ic)|tutorial|conference|seminar|lecture|webinar|symposium|summit|masterclass|'
    r'exhibit(?:ion)?|contest|competition|festival|gallery|showcase|artshow|artfair')
TOPIC=re.compile(
    r'(?:ai|人工智能)(?:生成|合成|绘画|创作)(?:式|吗|么|原理|技术|模型|算法|工具|平台|基础|指南|方法|技巧|案例|应用|实践|检测|规范|须知|是什么|如何)|'
    r'(?:如何|怎么|什么是|关于|学习|认识|了解|浅谈|体验)(?:使用|用)?(?:ai|人工智能)(?:生成|合成|绘画|创作)|'
    r'generativeai|ai(?:generation|generated|generative)(?:method|model|tool|technology|guide|tips|detection)')
ATTRIBUTION=re.compile(r'(?:本|该|这张)?(?:图|图片|图像|插图|作品|内容|视频|照片|海报|画面|素材|封面)(?:系|为|由|使用|采用|经)(?:ai|人工智能)(?:生成|合成|创作|制作|绘制)(?!式|技术|模型|方法)')
_DISCOURSE=re.compile(
    r'如何|怎样|什么是|为什么|怎么|是否|是不是|能否|可否|辨别|区分|识别|检测|判断|教程|原理|指南|技巧|'
    r'解析|入门|方法|规范|科普|攻略|讲解|揭秘|讨论|介绍|工(?:作|亻乍)坊|[?？]|[吗呢么]$|'
    r'^(?:isthis|wasthis|can(?:we|you)|howto|what(?:is|are)|howdo|whatis)|'
    r'detect(?:ing|ion)?|recogniz(?:e|ing)|guide(?:to)?|examples?of|introductionto')
_OCR_AI=re.compile(r'a[il1!|工《〈亅丄](?=生|合|绘|创|制|gc|generated?|created?|made|assisted)')
_NEGATION=re.compile(
    r'(?:未|非|韭|无|不是|并非|不曾|绝非|并无|不|没有)(?:用|由|经|使用|采用|借助|经过|借助于)?(?:任何)?(?:ai|人工智能)|'
    r'(?:non|notan?|isnt|no|never|without)(?:made|created|generated|designed|useof)?(?:by|with|using)?ai|'
    r'(?:ai|人工智能)(?:并未|未|没有|不曾)(?:参与|生成|创作|合成)')
def _same_reading(a,b):
    # Overlapping edge crops and alternative OCR passes can lose part of
    # the qualifying text. Compare whole sentences, not the common "AI".
    if a in b:return True
    if min(len(a),len(b))<5 or abs(len(a)-len(b))>3:return False
    if len(a)>120 or len(b)>120:return False
    from difflib import SequenceMatcher
    return SequenceMatcher(None,a,b,autojunk=False).ratio()>=.77

def inspect_lines(lines,excluded=None):
    evidence=[]
    rejected=set()
    for line in lines:
        s=''.join(ch for ch in unicodedata.normalize('NFKD',line).lower() if not unicodedata.combining(ch))
        s=s.replace("丨","i").replace("│","i")
        # Keep Latin word boundaries while also checking CJK OCR with split glyphs.
        variants=[s,re.sub(r'[\s:：.·\-_/]+','',s),re.sub(r'\s+',' ',s)]
        compact=variants[1]
        token=_OCR_AI.sub('ai',compact)
        if 'ai' not in token and '人工智能' not in token and '生成合成内容' not in token and not SMALL_MARK.fullmatch(compact):continue
        question='?' in token or token.endswith(('吗','呢','么')) or re.search(r'如何|怎么|是否|^(?:canwe|isthis|wasthis|howto)',token)
        if NEGATED_MARK.search(compact) or _NEGATION.search(token) or question or (
                (TOPIC.search(token) or EDUCATIONAL.search(token) or _DISCOURSE.search(token))
                and not ATTRIBUTION.search(token)):
            # An edge crop may have lost a leading negation or trailing
            # workshop title. A fuller reading takes precedence in that case.
            if len(rejected)<96:rejected.add(token[:300])
            if excluded is not None:excluded.add(line)
            continue
        short=SMALL_MARK.fullmatch(compact)
        if short or any(LABEL.search(v) for v in variants) or re.search(r'\b(?:generated|made|created|designed|drawn|rendered)\s+(with|by|using)\s+a[i1l]\b',s):
            key=re.sub(r'^[\W_一〇0]+|[\W_一〇0]+$','',token)
            evidence.append((key,line[:140]))
    return [line for key,line in evidence[:128] if not any(_same_reading(key,full) for full in rejected)][:16]
class Reader:
    def __init__(self):
        self.proc=None
        self.lock=threading.Lock()
        self.recent=collections.OrderedDict()
    def stop(self):
        if self.proc is not None:
            try: self.proc.kill(); self.proc.wait(timeout=2)
            except OSError: pass
            self.proc=None
    def _read(self,buf):
        if not self.proc or self.proc.poll() is not None:
            self.proc=subprocess.Popen([str(Path(os.environ['SystemRoot'])/'System32'/'WindowsPowerShell'/'v1.0'/'powershell.exe'),'-NoLogo','-NoProfile','-NonInteractive','-File',str(ROOT/'recognize.ps1')],
                stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW)
        p=self.proc
        timer=threading.Timer(30,p.kill);timer.daemon=True;timer.start()
        try:
            p.stdin.write(base64.b64encode(buf)+b'\n');p.stdin.flush()
            res=json.loads(p.stdout.readline().decode("utf-8-sig"))
            if not isinstance(res,dict) or not res.get('ok') or not isinstance(res.get('lines'),list):
                raise ValueError('识别服务未完成')
            return res
        finally:timer.cancel()
    def run(self,buf):
        guard(buf.startswith((b'\xff\xd8\xff',b'\x89PNG\r\n\x1a\n')),'OCR 支持 JPEG 和 PNG')
        if os.name!='nt': raise ValueError('自动检测需要 Windows 10/11 中文或英文 OCR 语言包')
        fingerprint=hashlib.sha256(buf).digest()
        with self.lock:
            # Collapse duplicate concurrent scans. Keep text only in this session.
            now=time.monotonic()
            cached=self.recent.get(fingerprint)
            if cached and now-cached[0]<120:
                return dict(cached[1],cached=True)
            for attempt in range(2):
                try:
                    res=self._read(buf)
                    result=self._classify(res)
                    break
                except (OSError,ValueError,KeyError,TypeError,subprocess.SubprocessError):
                    self.stop()
                    if attempt:raise ValueError('本机 OCR 自动重试后仍未完成。请检查图片、语言包与脚本权限，稍后重试。') from None
                    time.sleep(.2)
            result.update(retried=bool(attempt),cached=False)
            self.recent[fingerprint]=(time.monotonic(),result)
            while len(self.recent)>24:self.recent.popitem(last=False)
            return result
    def _classify(self,res):
        lines=res['lines']
        excluded=set()
        evidence=inspect_lines(lines,excluded)
        # A clearly negated statement or an educational heading is not an
        # ambiguous watermark merely because it contains the same vocabulary.
        possible=any(re.search(r'(?i)(?:图|内容|作品|片)由[AＡ].{0,4}[成咸]|[aＡ][i1l丨|!][±生合][戌咸城]|[人入]工智[能熊].{1,3}[成戌]',re.sub(r'\s+','',line)) for line in lines if line not in excluded)
        return dict(review=bool(possible and not evidence),text='\n'.join(lines)[:18000],detected=bool(evidence),evidence=evidence,engine='Windows OCR · '+', '.join(res['languages']))

class Access:
    def __init__(self,port):
        self.cookie='moyi'+str(port)
        self.sessions={}
        self.hits={}
        self.lock=threading.Lock()
    def allowed(self,key,limit,window):
        with self.lock:
            t=time.monotonic()
            queue=self.hits.setdefault(key,collections.deque())
            while queue and queue[0]<t-window:queue.popleft()
            if len(queue)>=limit:return False
            queue.append(t)
            if len(self.hits)>2048:
                self.hits={k:v for k,v in self.hits.items() if v and v[-1]>t-300}
            return True
    def register(self):
        with self.lock:
            key=secrets.token_urlsafe(32)
            t=time.monotonic()
            self.sessions={k:v for k,v in self.sessions.items() if v>t}
            if len(self.sessions)>=12:self.sessions.pop(next(iter(self.sessions)))
            self.sessions[key]=t+8*3600
            return key
    def current(self,key):
        with self.lock:return self.sessions.get(key,0)>time.monotonic()
    def logout(self,key):
        with self.lock:self.sessions.pop(key,None)

class BoundedServer(ThreadingHTTPServer):
    request_queue_size=80
    allow_reuse_address=False
    def server_bind(self):
        if hasattr(socket,'SO_EXCLUSIVEADDRUSE'):
            self.socket.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
        # We serve explicit IP addresses. A slow reverse-DNS lookup blocks startup
        # and can make the local listener unusable on a disconnected network.
        self.socket.bind(self.server_address)
        self.server_address=self.socket.getsockname()
        self.server_name,self.server_port=self.server_address[:2]
    def __init__(self,*a):
        self.connections=threading.BoundedSemaphore(40)
        super().__init__(*a)
    def process_request(self,request,address):
        if not self.connections.acquire(timeout=0.15):
            self.shutdown_request(request);return
        try:super().process_request(request,address)
        except Exception:self.connections.release();raise
    def process_request_thread(self,request,address):
        try:super().process_request_thread(request,address)
        finally:self.connections.release()

class Handler(BaseHTTPRequestHandler):
    timeout=15
    def log_message(self,*a):pass
    def send_data(self,body,typ,status=200):
        self.send_response(status)
        self.send_header("Content-Type",typ)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("X-Frame-Options","SAMEORIGIN")
        if getattr(self,'set_session',None) is not None:
            self.send_header("Set-Cookie",self.server.access.cookie+"="+self.set_session+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+("28800" if self.set_session else "0"))
        self.send_header('Permissions-Policy','camera=(), geolocation=(), microphone=(self)')
        self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'")
        try:
            self.end_headers()
            if self.command!="HEAD": self.wfile.write(body)
        except (ConnectionError,TimeoutError):
            self.close_connection=True
    def reply(self,http_code,**items):
        self.send_data(json.dumps(items,ensure_ascii=False).encode(),'application/json; charset=utf-8',http_code)
    def do_GET(self): self.serve()
    def do_POST(self): self.serve()
    def do_HEAD(self): self.serve()
    def serve(self):
        try:
            self.connection.settimeout(25)
            host=self.headers.get('Host','').lower()
            if host not in self.server.hosts: raise PermissionError
            src=ipaddress.ip_address(self.client_address[0])
            if not src.is_loopback and not src.is_private: raise PermissionError
            if getattr(self.server,'lan',False) and not src.is_loopback and self.server.server_address[0]=='127.0.0.1': raise PermissionError
            local=src.is_loopback and host.split(':')[0] in ('localhost','127.0.0.1')
            access=self.server.access
            session=SimpleCookie(self.headers.get('Cookie','')).get(access.cookie)
            key=session.value if session else ''
            if getattr(self.server,'visitors_only',False):local=False
            admin=local and access.current(key)
            if self.headers.get('Sec-Fetch-Site')=='cross-site' and self.command!='GET':raise PermissionError
            if self.headers.get('Origin') not in (None,'http://'+host):raise PermissionError
            path=unquote(urlsplit(self.path).path).lstrip('/')
            if '\\' in path or ':' in path or '..' in path.split('/') or '\x00' in path: raise PermissionError
            if path=='favicon.ico':return self.send_data(b'', 'image/x-icon',204)
            if path in ('api/network','api/stop','api/status') and not admin:raise PermissionError
            if path=='api/network' and self.command=='GET':
                return self.reply(200,ok=True,**self.server.network.manage())
            if path.startswith(('api/archive/','api/art/')) and not admin:raise PermissionError
            if path.startswith(('api/ai/','api/voice')):
                visitor=path in ('api/ai/guide','api/voice','api/voice/status') and getattr(self.server,'visitors_only',False)
                if not (admin or visitor):raise PermissionError
                if path=='api/voice/status' and self.command=='GET':
                    return self.reply(200,ok=True,offline=bool(admin and asr_service and asr_service.available()))
                if self.command!='POST':raise PermissionError
                if path=='api/voice/transcribe':
                    if not admin:raise PermissionError
                    if not asr_service or not asr_service.available():raise ValueError('本机未启用英语听写')
                    if not access.allowed('english_input',12,60):return self.reply(429,ok=False,error='请稍后再试')
                    n=int(self.headers.get('Content-Length','0'))
                    guard(self.headers.get_content_type()=='application/octet-stream' and 12800<=n<=480000 and not n%2,'录音须在 0.4–15 秒之间')
                    return self.reply(200,ok=True,text=asr_service.transcribe(self.rfile.read(n)))
            if path.startswith('api/'):
                d={}
                if self.command=='POST':
                    n=int(self.headers.get('Content-Length','0'))
                    guard(0<=n<=(60*1024*1024 if path=='api/archive/22' and admin else 16*1024*1024 if path=='api/ocr' else 4*1024*1024 if admin and path=='api/events' else 64000),'请求体过大')
                    if path=='api/ocr':
                        if not admin:raise PermissionError
                        return self.reply(200,ok=True,**self.server.reader.run(self.rfile.read(n)))
                    guard(self.headers.get_content_type()=='application/json','仅接受 JSON')
                    d=json.loads(self.rfile.read(n))
                    guard(isinstance(d,dict),'无效数据')
                    if path=='api/voice':
                        if not access.allowed(('voice',str(src)),40,60):return self.reply(429,ok=False,error='请稍后播放')
                        return self.send_data(narration.build(d),'audio/wav')
                    if path.startswith('api/ai/'):
                        action=path[7:]
                        if action!='status' and not access.allowed(('ai',str(src)),32 if admin else 12,60):
                            return self.reply(429,ok=False,error='提问太频繁，请稍等一分钟。')
                        if not admin and not access.allowed('visitors_ai',60,60):
                            return self.reply(429,ok=False,error='导览请求较多，请稍后再试。')
                        return self.reply(200,ok=True,**self.server.text_ai.run(action,d))
                    if path=='api/network':
                        guard(isinstance(d.get('address'),str),'请指定这台电脑的地址')
                        return self.reply(200,ok=True,**self.server.network.manage(d['address']))
                    if path=='api/stop':
                        self.reply(200,ok=True)
                        self.server.stop_requested.set()
                        return
                    if path.startswith('api/art/'):
                        action=path.split('/')[-1]
                        if action=='create' and not access.allowed('create',12,60):
                            return self.reply(429,ok=False,error='请求过快，请稍等一分钟。')
                        return self.reply(200,ok=True,**self.server.studio.handle(action,d))
                    if path=='api/login' and local:
                        if not access.allowed('login',12,60):return self.reply(429,ok=False,error='尝试过多，请在一分钟后重试')
                        supplied=string(d,'code',180)
                        if not access.redeem(supplied):raise PermissionError
                        self.set_session=access.register()
                        return self.reply(200,ok=True)
                    if path=='api/logout' and local:
                        access.logout(key)
                        self.set_session=''
                        return self.reply(200,ok=True)
                    if not admin and path.endswith(('/join','/cancel')) and not access.allowed(('join',str(src)),24,60):
                        return self.reply(429,ok=False,error='操作频繁，请稍后再试')
                if path=='api/status' and admin:
                    return self.reply(200,ok=True,base=self.server.base,lan=self.server.lan,ocr=os.name=='nt',app='moyi-t04')
                parts=path.rstrip('/').split('/')
                if parts[1]=='archive':
                    return self.reply(200,ok=True,**archive.handle(self.server.data,self.command,parts[2:],d))
                if parts[1]=='events':
                    if not admin and len(parts)<3:raise PermissionError
                    if self.command=='HEAD':raise PermissionError
                    return self.reply(200,ok=True,**self.server.data.act(self.command,parts[2:],d,admin,self.server.base))
                return self.reply(404,ok=False,error='接口不存在')
            if self.command=='POST': raise PermissionError
            if not path or path.endswith('/'):path+='index.html'
            if path in ('22','23','24','25'):
                self.send_response(302)
                self.send_header("Location","/"+path+"/"+("?"+urlsplit(self.path).query if urlsplit(self.path).query else ""))
                self.end_headers()
                return
            if not admin:
                guestpath=path in ('appearance.css','appearance.js','24/app.css','24/plan.js','24/app.js','24/qr.js','24/poster.js') or (path=='24/index.html' and 'join' in parse_qs(urlsplit(self.path).query))
                if self.server.lan and (path in ('23/index.html','23/guide.css','23/history.js','23/guide.js','23/answer.js','23/visitor.js','23/建筑与史料索引.html') or re.fullmatch(r'23/audio/(0[1-9]|1[0-9])\.wav',path)):guestpath=True
                if not guestpath:
                    if not local:raise PermissionError
                    if path.endswith('.html'):path='login.html'
                    else:raise PermissionError
            dest=(ROOT/path).resolve()
            if dest.name=='records.json' or dest.suffix.lower()=='.pcm':raise PermissionError
            if ROOT not in dest.parents or dest.suffix.lower() in ('.py','.pyc','.cmd','.cjs','.ps1','.db','.sqlite','.sqlite3','.log','.bat','.moyi','.sqlite3-wal','.sqlite3-shm') or any(x.startswith('.') for x in Path(path).parts):raise PermissionError
            if not dest.is_file():return self.reply(404,ok=False,error='页面不存在')
            kind={'.js':'text/javascript','.svg':'image/svg+xml','.md':'text/plain','.html':'text/html'}.get(dest.suffix.lower()) or mimetypes.guess_type(path)[0] or 'application/octet-stream'
            content=dest.read_bytes()
            if path=='24/index.html' and not admin:
                content=content.replace(b'<script src="../art-client.js"></script>',b'')
            self.send_data(content,kind+('; charset=utf-8' if kind.startswith('text/') else ''))
        except PermissionError: self.reply(403,ok=False,error='管理码错误或会话已失效，请在主机重新登录')
        except text_service.Unavailable as e:self.reply(503,ok=False,error=str(e))
        except EventScopeError as e: self.reply(400,ok=False,code='EVENT_SCOPE_LOCKED',error=str(e))
        except (ValueError,TypeError) as e: self.reply(400,ok=False,error=str(e)[:180])
        except (ConnectionError,TimeoutError):pass
        except Exception as e:
            print('服务错误',type(e).__name__)
            self.reply(500,ok=False,error='本机服务暂时无法处理，请稍后重试')
