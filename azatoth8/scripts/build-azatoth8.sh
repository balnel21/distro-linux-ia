#!/bin/bash
# Construit azatoth8-0.2.0.iso à partir de l'ISO Azatoth 0.1.5 mini (Secure Boot shim/MOK conservé).
# La clé privée MOK n'est ni lue ni copiée : le démarrage signé d'origine est rejoué.
set -euo pipefail
A=/workspace/azatoth8
BASE=/workspace/livraison/azatoth-0.1.5-mini/azatoth-0.1.5-mini.iso
OUT=$A/livraison/azatoth8-0.2.0.iso
W=$A/build-tmp
rm -rf "$W"; mkdir -p "$W/iso-ov/models" "$A/livraison"
for f in "$A"/modeles/*.gguf; do ln "$f" "$W/iso-ov/models/" 2>/dev/null || cp "$f" "$W/iso-ov/models/"; done
sudo bash "$A/sources/remaster-grow.sh" "$BASE" "$W/etape1.iso" \
  --overlay "$A/sources/overlay" --chroot-script "$A/sources/chroot-paquets.sh" \
  --iso-overlay "$W/iso-ov" --label AZATOTH8 --workdir "$W/work"
# squashfs zstd + rootfs avec de l'espace libre pour la session live
mkdir -p "$W/sq"
xorriso -osirrox on -indev "$W/etape1.iso" -extract /LiveOS/squashfs.img "$W/sq/n.img" 2>/dev/null
unsquashfs -q -d "$W/sq/x" "$W/sq/n.img" >/dev/null
sudo e2fsck -fy "$W/sq/x/LiveOS/rootfs.img" >/dev/null 2>&1 || true
sudo resize2fs -M "$W/sq/x/LiveOS/rootfs.img" >/dev/null
truncate -s +1500M "$W/sq/x/LiveOS/rootfs.img"
sudo e2fsck -fy "$W/sq/x/LiveOS/rootfs.img" >/dev/null 2>&1 || true
sudo resize2fs "$W/sq/x/LiveOS/rootfs.img" >/dev/null
sudo mount -o loop "$W/sq/x/LiveOS/rootfs.img" "$W/sq/m" 2>/dev/null || { mkdir -p "$W/sq/m"; sudo mount -o loop "$W/sq/x/LiveOS/rootfs.img" "$W/sq/m"; }
sudo sh -c "dd if=/dev/zero of='$W/sq/m/.zero' bs=1M 2>/dev/null || true; rm -f '$W/sq/m/.zero'; sync"
sudo umount "$W/sq/m"
rm -f "$W/sq/x/LiveOS/"*.box-store-snap-*
mksquashfs "$W/sq/x" "$W/sq/squashfs.img" -comp zstd -b 131072 -noappend -no-progress >/dev/null
xorriso -indev "$W/etape1.iso" -outdev "$W/etape2.iso" -boot_image any replay -map "$W/sq/squashfs.img" /LiveOS/squashfs.img -commit >/dev/null 2>&1
# finition : panneau exécutable, icônes, barre des tâches, testeur
sudo bash "$A/sources/remaster-grow.sh" "$W/etape2.iso" "$OUT" \
  --overlay "$A/sources/overlay" --chroot-script "$A/sources/chroot-finition.sh" --workdir "$W/work2"
( cd "$A/livraison" && sha256sum azatoth8-0.2.0.iso > azatoth8-0.2.0.iso.sha256 )
rm -rf "$W"
echo "ISO : $OUT"; cat "$A/livraison/azatoth8-0.2.0.iso.sha256"
