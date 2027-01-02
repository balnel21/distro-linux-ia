import socket,time,sys
s=socket.socket(socket.AF_UNIX); s.connect('/tmp/az8ser.sock'); s.settimeout(1)
def rd(t):
    b=b''; e=time.time()+t
    while time.time()<e:
        try:
            d=s.recv(65536)
            if d: b+=d
        except Exception: pass
    return b.decode(errors='replace')
for c in sys.argv[1:]:
    s.sendall((c+'\n').encode()); print('###',c); print(rd(float(__import__('os').environ.get('W','4'))))
