"""Public 24 poster art. Only compressed canvas output is stored, never prompts or original files."""
import base64
import hashlib
import json
import re
import struct


def require(ok, message):
    if not ok:
        raise ValueError(message)


def field(data, key, limit):
    val = data.get(key)
    require(isinstance(val, str) and 0 < len(val.strip()) <= limit and not re.search(
        r'[\x00-\x1f\x7f-\x9f\ud800-\udfff]', val), '主图资料格式错误，请重新生成')
    return val.strip()


def check_jpeg(blob):
    # Only accept bounded, baseline canvas JPEGs without EXIF, comments, profiles or trailing bytes.
    require(256 <= len(blob) <= 3_000_000 and blob.startswith(b'\xff\xd8')
            and blob.endswith(b'\xff\xd9'), '主图须为 JPEG，最大 3 MB')
    pos, frame, scan, profiles = 2, False, False, 0
    msg = '主图格式错误，请重新生成'
    while pos + 4 < len(blob):
        ff, marker, size = struct.unpack_from('>BBH', blob, pos)
        require(ff == 255 and marker in (224, 226, 219, 192, 196, 218) and
                size >= 2 and pos + 2 + size <= len(blob) - 2, msg)
        if marker == 224:
            require(size == 16 and blob[pos + 4:pos + 9] == b'JFIF\x00', msg)
        elif marker == 226:
            profiles += 1
            require(profiles < 4 and size < 32768 and blob[pos + 4:pos + 16] == b'ICC_PROFILE\x00', msg)
            blob = blob[:pos] + blob[pos + 2 + size:]
            continue
        elif marker == 192:
            require(not frame and size == 17 and blob[pos + 4] == 8, msg)
            h, w = struct.unpack_from('>HH', blob, pos + 5)
            require(128 <= h <= 2400 and 128 <= w <= 2400 and w * h <= 4_500_000, msg)
            frame = True
        elif marker == 218:
            require(frame and size == 12, msg)
            scan = True
            break
        pos += size + 2
    require(scan and not re.search(br'\xff[^\x00]', blob[pos + 2 + size:-2]), msg)

    return blob

def bind(db, eid, event, payload, old):
    """Called within Store.act's existing transaction, so a bad image rolls back the event too."""
    db("""CREATE TABLE IF NOT EXISTS event_posters (
       eid TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
       info TEXT NOT NULL, jpeg BLOB NOT NULL)""")
    if 'poster' in payload:
        require(payload.get('posterVersion', '') == old.get('posterVersion', ''),
                '主图已由其他页面更新，请重新打开活动')
        item = payload['poster']
        if item is not None:
            require(isinstance(item, dict), '主图参数错误')
            info = dict(building=field(item, 'building', 64), style=field(item, 'style', 72),
                        sample=item.get('sample') is True)
            raw = item.get('image')
            require(isinstance(raw, str) and len(raw) <= 4_000_000, '主图过大')
            try:
                blob = base64.b64decode(raw, validate=True)
            except (TypeError, ValueError):
                raise ValueError('主图解码失败')
            blob = check_jpeg(blob)
            data = json.dumps(info, ensure_ascii=False)
            event['posterVersion'] = hashlib.sha256(data.encode() + blob).hexdigest()[:24]
            db('INSERT OR REPLACE INTO event_posters (eid,info,jpeg) VALUES(?,?,?)', (eid, data, blob))
    elif old.get('posterVersion') and all(old.get(k) == event.get(k) for k in ('title', 'location')):
        event['posterVersion'] = old['posterVersion']
    if event.get('posterVersion'):
        db('UPDATE events SET data=? WHERE id=?', (json.dumps(event, ensure_ascii=False), eid))
    elif old.get('posterVersion'):
        db('DELETE FROM event_posters WHERE eid=?', (eid,))


def fetch(db, eid, event, admin):
    if not event.get('posterVersion'):
        return dict(poster=None)
    row = db('SELECT info,jpeg FROM event_posters WHERE eid=?', (eid,)).fetchone()
    if not row:
        return dict(poster=None)
    return dict(poster=dict(json.loads(row[0]), version=event['posterVersion'],
                            url='data:image/jpeg;base64,' + base64.b64encode(row[1]).decode('ascii')))

