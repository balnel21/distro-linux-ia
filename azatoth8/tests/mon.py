import socket,time,sys
c=socket.socket(socket.AF_UNIX); c.connect('/tmp/az8mon.sock')
for s in sys.argv[1:]:
    c.sendall((s+'\n').encode()); time.sleep(0.4)
time.sleep(0.5); c.close()
