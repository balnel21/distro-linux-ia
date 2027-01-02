#!/bin/bash
set -euo pipefail
B=/workspace/azatoth8/build021
P=$B/PROGRESS.md
BASE=/workspace/azatoth8/livraison/azatoth8-0.2.0.iso
R=/workspace/azatoth8/sources/remaster-grow.sh
echo "$(date '+%H:%M') remaster 1" >> $P
sudo bash $R $BASE $B/e1.iso --overlay $B/overlay021 --chroot-script $B/chroot021.sh --iso-overlay $B/iso-ov --workdir $B/work > $B/r1.log 2>&1
echo "$(date '+%H:%M') retrait des gros modèles de l'ISO" >> $P
xorriso -indev $B/e1.iso -outdev $B/e2.iso -boot_image any replay -rm /models/LFM3-1.7B-OPUS55-FRONTEND-CODER-heretic-Q4_K_M.gguf -- -rm /models/IteraCoder-4B-v4-Q6_K.gguf -- -commit > $B/xor.log 2>&1
mkdir -p $B/sq; cd $B/sq
xorriso -osirrox on -indev $B/e2.iso -extract /LiveOS/squashfs.img n.img 2>/dev/null
unsquashfs -q -d x n.img >/dev/null
sudo e2fsck -fy x/LiveOS/rootfs.img >/dev/null 2>&1 || true
sudo resize2fs -M x/LiveOS/rootfs.img >/dev/null
truncate -s +1500M x/LiveOS/rootfs.img
sudo e2fsck -fy x/LiveOS/rootfs.img >/dev/null 2>&1 || true
sudo resize2fs x/LiveOS/rootfs.img >/dev/null
mkdir -p m; sudo mount -o loop x/LiveOS/rootfs.img m
sudo sh -c "dd if=/dev/zero of='$B/sq/m/.zero' bs=1M 2>/dev/null || true; rm -f '$B/sq/m/.zero'; sync"
sudo umount m
rm -f x/LiveOS/*.box-store-snap-*
mksquashfs x squashfs.img -comp zstd -b 131072 -noappend -no-progress >/dev/null
cd $B
xorriso -indev e2.iso -outdev azatoth8-0.2.1.iso -boot_image any replay -map $B/sq/squashfs.img /LiveOS/squashfs.img -commit >> $B/xor.log 2>&1
echo "$(date '+%H:%M') ISO construite" >> $P
ls -l $B/azatoth8-0.2.1.iso >> $P
echo BUILD_DONE >> $P
