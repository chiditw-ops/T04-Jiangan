"""Private workstation archives. All entry points require an authenticated host."""
import base64, hashlib, re, json, secrets
from datetime import datetime, timezone, timedelta

def require(ok,msg='档案内容不符合要求'):
    if not ok: raise ValueError(msg)

def init(conn):
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS archives (
            area TEXT NOT NULL CHECK(area IN ('22','23','25')),
            uid TEXT NOT NULL, title TEXT NOT NULL, updated TEXT NOT NULL,
            payload TEXT NOT NULL, PRIMARY KEY(area,uid)
        );
        CREATE INDEX IF NOT EXISTS by_date ON archives(area,updated DESC);
    """)

def line(v,n):
    require(isinstance(v,str) and 0<len(v.strip())<=n and not re.search(r'[\x00-\x1f\ud800-\udfff]',v))
    return v.strip()

def validate(area,record):
    require(type(record) is dict)
    uid=secrets.token_hex(12)
    if area=='22':
        job=record.get('job')
        require(type(job) is dict and job.get('version')=='LP-3')
        title=line(job.get('theme'),60)
        require(job.get('bleed') in (2,3,5) and job.get('layout') in (0,1))
        require(type(job.get('target')) is int and 100<=job['target']<=300 and type(job.get('adapt')) is bool)
        sizes=job.get('sizes')
        require(isinstance(sizes,list) and len(sizes)==3 and all(isinstance(v,list) and len(v)==2 and all(type(x) is int for x in v) for v in sizes))
        (w,h),(u,v),(x,y)=sizes
        require(120<=w<=210 and 85<=h<=150 and 1.25<=w/h<=1.56 and 180<=u<=300 and 200<=v<=340 and 1<=v/u<=1.35 and 55<=x==y<=110)
        require(isinstance(record.get('note'),str) and len(record['note'])<=300)
        images=record.get('images')
        require(type(images) is list and len(images)==3)
        prints=set()
        for image in images:
            require(type(image) is dict)
            url=image.get('url')
            require(isinstance(url,str) and len(url)<=20_000_000)
            head,sep,body=url.partition(',')
            require(head in ('data:image/png;base64','data:image/jpeg;base64','data:image/webp;base64') and sep)
            raw=base64.b64decode(body,validate=True)
            require(0<len(raw)<=14*1024**2 and raw.startswith((b'\x89PNG\r\n\x1a\n',b'\xff\xd8\xff',b'RIFF')))
            digest=hashlib.sha256(raw).hexdigest()
            require(digest==image.get('sha256') and digest not in prints,'原画指纹重复或不匹配')
            prints.add(digest)
    elif area=='23':
        import ai_guide
        sites=ai_guide._DATA['sites']
        count=ai_guide._DATA['recordCount']
        title=line(record.get('q'),140)
        for field in ('current','origin'):
            require(type(record.get(field)) is int and 0<=record[field]<len(sites))
        require(record.get('provider') in ('local','ai') and record.get('en') in (0,1))
        hits=record.get('hits')
        require(type(hits) is list and len(hits)<=count)
        for row in hits:
            require(isinstance(row,list) and len(row)==2 and all(type(x) is int and 0<=x<count for x in row))
            require(row[0]<len(sites) and row[1]<len(sites[row[0]]['facts']))
    else:
        title=line(record.get('作品'),260)
        uid=record.get('原图SHA256')
        require(isinstance(uid,str) and re.fullmatch('[0-9a-f]{64}',uid),'缺少原图指纹')
        line(record.get('作者或提供方'),180)
        line(record.get('出处凭证'),180)
        require(record.get('登记状态')=='已登记')
    return uid,title

def handle(store,method,path,d):
    require(len(path)==1 and path[0] in ('22','23','25'),'没有这个档案库')
    area=path[0]
    with store.lock,store.conn:
        db=store.conn.execute
        if method=='GET':
            fields='uid,title,updated' if area=='22' else 'uid,title,updated,payload'
            limit=' LIMIT 25' if area=='23' else ' LIMIT 500'
            rows=[dict(row) for row in db('SELECT '+fields+' FROM archives WHERE area=? ORDER BY updated DESC'+limit,(area,))]
            for row in rows:
                if 'payload' in row: row['record']=json.loads(row.pop('payload'))
            return dict(rows=rows)
        require(method=='POST')
        action=d.get('action')
        if area=='25' and action=='export':
            # The display is limited to 500. Export every saved registration in
            # bounded batches and reject a stale continuation after edits.
            cursor=d.get('after','')
            require(isinstance(cursor,str) and (not cursor or re.fullmatch('[0-9a-f]{64}',cursor)))
            total,latest=db('SELECT count(*),max(updated) FROM archives WHERE area=?',(area,)).fetchone()
            snapshot=str(total)+'/'+(latest or '')
            require(not cursor or d.get('snapshot')==snapshot,'导出期间登记库已改变，请重新导出')
            batch=db('SELECT uid,payload FROM archives WHERE area=? AND uid>? ORDER BY uid LIMIT 101',(area,cursor)).fetchall()
            return dict(total=total,snapshot=snapshot,after=batch[99][0] if len(batch)>100 else '',
                        records=[json.loads(row[1]) for row in batch[:100]])
        if action=='save':
            record=d.get('record')
            uid,title=validate(area,record)
            payload=json.dumps(record,ensure_ascii=False,separators=(',',':'))
            require(len(payload)<=(60_000_000 if area=='22' else 48_000),'内容过长，请缩短登记信息')
            updated=datetime.now(timezone(timedelta(hours=8))).isoformat(timespec='microseconds')
            db('INSERT OR REPLACE INTO archives VALUES (?,?,?,?,?)',(area,uid,title,updated,payload))
            if area=='23':
                db("DELETE FROM archives WHERE area='23' AND uid NOT IN (SELECT uid FROM archives WHERE area='23' ORDER BY updated DESC LIMIT 25)")
            return dict(uid=uid,updated=updated)
        if action=='clear' and area=='23':
            db("DELETE FROM archives WHERE area='23'")
            return {}
        uid=line(d.get('uid'),64)
        if action=='remove':
            require(db('DELETE FROM archives WHERE area=? AND uid=?',(area,uid)).rowcount,'记录已删除')
            return {}
        require(action=='load')
        row=db('SELECT payload FROM archives WHERE area=? AND uid=?',(area,uid)).fetchone()
        return dict(record=json.loads(row[0]) if row else None)
