"""T04 local workstation. The owning launcher controls re-entry over stdin."""
from server import BoundedServer, Handler, Store, Access, Reader, ROOT, guard
import sys, os, secrets, threading, time, ipaddress, socket, webbrowser
from pathlib import Path
import art_service, text_service

class Owner(Access):
    def __init__(self,port):
        super().__init__(port)
        self.launches={}
    def issue(self):
        with self.lock:
            now=time.monotonic()
            self.launches={k:v for k,v in self.launches.items() if v>now}
            code=secrets.token_urlsafe(32)
            self.launches[code]=now+90
            return code
    def redeem(self,code):
        with self.lock:
            return self.launches.pop(code,0)>time.monotonic()

def private_addresses():
    choices=[]
    try:
        for info in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET):
            ip=info[4][0]
            if ip not in choices and any(ipaddress.ip_address(ip) in ipaddress.ip_network(block) for block in ('192.168.0.0/16','172.16.0.0/12','10.0.0.0/8')):
                choices.append(ip)
    except OSError: pass
    return choices

class Network:
    def __init__(self,server,origin):
        self.lock=threading.Lock()
        self.srv,self.origin=server,origin
        self.mobile=None
        self.ip=''
    def manage(self,change=None):
        with self.lock:
            options=private_addresses()
            if change is not None:
                guard(isinstance(change,str) and (change=='' or change in options),'请选择这台电脑当前的局域网地址。')
                if self.ip!=change:
                    srv=self.srv
                    m=None
                    if change:
                        try:
                            m=BoundedServer((change,srv.server_port),Handler)
                        except OSError:raise ValueError('该地址暂时无法启用，请检查网络连接和端口。')
                        m.hosts={change+':'+str(srv.server_port)}
                        m.access=srv.access
                        m.base='http://'+change+':'+str(srv.server_port)
                        m.data=srv.data
                        m.text_ai=srv.text_ai
                        
                        m.lan=True
                        m.visitors_only=True
                    if self.mobile:
                        self.mobile.shutdown()
                        self.mobile.server_close()
                    self.ip,self.mobile=change,m
                    srv.base=m.base if m else self.origin
                    srv.lan=bool(m)
                    if m:threading.Thread(target=m.serve_forever,args=(0.15,),daemon=True).start()
            return dict(addresses=options,active=self.ip)

def main():
    # The packaged regression suite uses an isolated profile and loopback port.
    trial=Path(os.environ['LOCALAPPDATA']).name.startswith('trial-') and os.getenv('T04_ISOLATED_QA')=='1'
    port=28765 if trial else 18765
    folder=Path(os.environ['LOCALAPPDATA'])/'Moyi-T04'
    origin='http://127.0.0.1:'+str(port)
    try:srv=BoundedServer(('127.0.0.1',port),Handler)
    except OSError:
        print('BUSY',flush=True)
        return 3
    folder.mkdir(exist_ok=True,parents=True)
    srv.hosts={'127.0.0.1:'+str(port)}
    srv.base=origin
    srv.lan=False
    srv.access=Owner(port)
    srv.data=Store(folder/'events.sqlite3')
    srv.reader=Reader()
    srv.studio=art_service.Studio()
    srv.text_ai=text_service.TextService(srv.studio)
    srv.network=Network(srv,origin)
    srv.stop_requested=threading.Event()
    def open_page():
        try:
            if webbrowser.open(origin+'/login.html#unlock='+srv.access.issue()):return
        except (OSError,webbrowser.Error):pass
        print('BROWSER',flush=True)
    def control():
        try:
            for command in sys.stdin:
                if command.strip()=='OPEN':open_page()
                if command.strip()=='STOP':break
        finally:srv.stop_requested.set()
    thread=threading.Thread(target=srv.serve_forever,args=(.15,),daemon=True)
    thread.start()
    try:
        print('READY',flush=True)
        threading.Thread(target=control,daemon=True).start()
        open_page()
        srv.stop_requested.wait()
    finally:
        srv.network.manage('')
        srv.shutdown()
        srv.server_close()
        srv.reader.stop()
        with srv.data.lock:srv.data.conn.close()
    return 0
if __name__=='__main__':
    sys.exit(main())

