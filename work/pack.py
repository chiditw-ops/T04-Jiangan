import sys,os,zipfile,io,hashlib,re,subprocess,json
from pathlib import Path
W=Path(__file__).resolve().parent
A=W/'app'
P=Path(sys.base_prefix)
O=W.parent/'outputs'
O.mkdir(exist_ok=True)
assert sys.version_info[:2]==(3,11) and os.name=='nt'
catalog=json.loads((A/'records.json').read_text(encoding='utf8'))
clips={'unknown.pcm'}
for i,site in enumerate(catalog['sites']):
    clips.add(f'site_{i}.pcm')
    clips.update(f'record_{i}_{j}.pcm' for j in range(len(site['facts'])))
assert len(clips)==catalog['recordCount']+len(catalog['sites'])+1
assert all((A/'english'/fn).stat().st_size>4096 for fn in clips)
files={}
for f in sorted(A.rglob('*')):
    if f.is_file() and '__pycache__' not in f.parts:
        data=f.read_bytes()
        if re.search(rb'sk-[a-zA-Z0-9_-]{28,}',data):raise ValueError('credential in '+f.name)
        files['app/'+f.relative_to(A).as_posix()]=data
for n in ['python.exe','python311.dll','python3.dll','vcruntime140.dll','vcruntime140_1.dll','LICENSE.txt']:
    files['runtime/'+n]=(P/n).read_bytes()
for f in sorted((P/'DLLs').iterdir()):
    if f.suffix in ('.pyd','.dll') and 'test' not in f.name and f.stem not in ('tcl86t','tk86t','_tkinter','_msi','winsound'):
        files['runtime/'+f.name]=f.read_bytes()
files['runtime/python311._pth']=b'python311.zip\r\n.\r\n../app\r\n'
lib=io.BytesIO()
with zipfile.ZipFile(lib,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    L=P/'Lib'
    for f in sorted(L.glob('*.py')):z.write(f,f.name)
    for n in 'collections concurrent ctypes email encodings html http importlib json logging re sqlite3 urllib xml xmlrpc multiprocessing asyncio zoneinfo'.split():
        for f in sorted((L/n).rglob('*.py')):
            if 'test' not in f.parts:z.write(f,f.relative_to(L).as_posix())
files['runtime/python311.zip']=lib.getvalue()
with zipfile.ZipFile(W/'bundle.zip','w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
    for name,data in files.items():
        item=zipfile.ZipInfo(name)
        item.compress_type=zipfile.ZIP_DEFLATED
        z.writestr(item,data)
(W/'manifest').write_text(''.join(hashlib.sha256(data).hexdigest()+'  '+name+'\n' for name,data in files.items()),encoding='utf-8')
exe=O/'江岸手记.exe'
csc=Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
subprocess.run([str(csc),'/nologo','/target:winexe','/optimize+','/platform:x64','/codepage:65001','/win32icon:mark.ico','/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll','/resource:bundle.zip,bundle','/resource:manifest,files','/out:'+str(exe),'Launcher.cs'],cwd=W,check=True)
print(len(files),exe,exe.stat().st_size)

