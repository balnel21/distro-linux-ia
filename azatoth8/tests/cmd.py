import socket,time,sys
s=socket.socket(socket.AF_UNIX); s.connect('/tmp/az8ser.sock'); s.settimeout(1)
def cmd(c, t=6):
    s.sendall((c+'\n').encode())
    b=b''; e=time.time()+t
    while time.time()<e:
        try:
            d=s.recv(65536)
            if d: b+=d
        except Exception: pass
    print('###', c); print(b.decode(errors='replace'))
for c in sys.argv[1:]:
    cmd(c)
