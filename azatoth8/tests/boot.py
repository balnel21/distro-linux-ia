#!/usr/bin/env python3
# boot.py MEM TAG : démarre l'ISO (BIOS, noyau direct), attend AZ8_READY, capture le bureau
import sys, os, time, socket, subprocess, json
mem, tag = sys.argv[1], sys.argv[2]
B = "/workspace/azatoth8/build020"
iso = sys.argv[3] if len(sys.argv) > 3 else B + "/azatoth8-0.2.0.iso"
out = "/workspace/azatoth8/tests/captures"; os.makedirs(out, exist_ok=True)
ser = f"{out}/{tag}-serial.log"; mon = f"/tmp/az8-{tag}.sock"
for f in (ser, mon):
    if os.path.exists(f): os.remove(f)
APP = "root=live:CDLABEL=AZATOTH8 init=/sbin/init ro rd.luks=0 rd.md=0 rd.dm=0 loglevel=4 vconsole.unicode=1 vconsole.keymap=fr locale.LANG=fr_FR.UTF-8 live.user=ia live.autologin console=tty0 console=ttyS0,115200 rd.overlayfs=1"
cmd = ["qemu-system-x86_64", "-m", mem, "-smp", "4", "-cpu", "max", "-cdrom", iso, "-boot", "d",
       "-vga", "std", "-display", "none", "-serial", "file:" + ser, "-monitor", "unix:" + mon + ",server,nowait",
       "-kernel", B + "/kx/boot/vmlinuz", "-initrd", B + "/kx/boot/initrd", "-append", APP]
extra = os.environ.get("QEMU_EXTRA")
if extra: cmd += extra.split()
t0 = time.time()
p = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
res = {"mem": mem, "tag": tag}
while "AZ8_READY" not in res and "qemu_exited" not in res and time.time() - t0 < 900:
    time.sleep(1)
    txt = open(ser, errors="replace").read() if os.path.exists(ser) else ""
    if "AZ8_READY" in txt:
        for l in txt.splitlines():
            if "AZ8_READY" in l: res["ready"] = l.strip()
        res["host_s"] = round(time.time() - t0, 1); break
    if p.poll() is not None:
        res["qemu_exited"] = p.stderr.read().decode()[-400:]; break
time.sleep(8)
def moncmd(s, w=0.6):
    c = socket.socket(socket.AF_UNIX); c.connect(mon); c.sendall((s + "\n").encode()); time.sleep(w); c.close()
moncmd("screendump %s/%s-bureau.ppm" % (out, tag), 2)
# laisser tourner si demandé
if len(sys.argv) > 4:
    open(f"/tmp/az8-{tag}.pid", "w").write(str(p.pid))
else:
    p.terminate()
print(json.dumps(res))
