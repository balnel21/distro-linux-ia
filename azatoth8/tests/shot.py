import socket,time,sys
from PIL import Image
c=socket.socket(socket.AF_UNIX); c.connect('/tmp/az8mon.sock'); c.sendall(('screendump /tmp/shot.ppm\n').encode()); time.sleep(2); c.close()
Image.open('/tmp/shot.ppm').save(sys.argv[1]); print('shot', sys.argv[1])
