#!/bin/bash
# start.sh MEM TAG [drive-extra]
MEM=$1; TAG=$2
B=/workspace/azatoth8/build020
pkill -f qemu-system-x86_64; sleep 1
rm -f /tmp/az8ser.sock /tmp/az8mon.sock
EXTRA=""
[ -n "$3" ] && EXTRA="-drive file=$3,format=raw,if=virtio"
qemu-system-x86_64 -m $MEM -smp 4 -cpu max -cdrom $B/azatoth8-0.2.0.iso -boot d -vga std -display none $EXTRA \
 -serial unix:/tmp/az8ser.sock,server,nowait -monitor unix:/tmp/az8mon.sock,server,nowait \
 -kernel $B/kx/boot/vmlinuz -initrd $B/kx/boot/initrd \
 -append "root=live:CDLABEL=AZATOTH8 init=/sbin/init ro rd.luks=0 rd.md=0 rd.dm=0 loglevel=4 vconsole.unicode=1 vconsole.keymap=fr locale.LANG=fr_FR.UTF-8 live.user=ia live.autologin console=tty0 console=ttyS0,115200 rd.overlayfs=1" > /tmp/q-$TAG.err 2>&1 &
echo started $TAG
