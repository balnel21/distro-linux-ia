#!/bin/bash
# Construit l'ISO « Mini IA Code 0.1.5 » (Debian 12 live, amd64) avec live-build.
# Moteur llama.cpp, modèles Qwen3.5 4B (code) + LFM3 1.7B (discussion), CopyQ, Secure Boot (shim/GRUB signés Debian).
# À lancer avec sudo. Résultat : /workspace/livraison/mini-ia-code-0.1.5/mini-ia-code-0.1.5.iso
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)/src"
MODELES="${MODELES:-/workspace/mini-distro-ia/build-cache-models}"
LLAMA="${LLAMA:-/workspace/bench-models/r8g/llama-b13876}"
TRAVAIL="${TRAVAIL:-/workspace/mic015/lb-travail}"
SORTIE="${SORTIE:-/workspace/livraison/mini-ia-code-0.1.5}"
DISTRO="${DISTRO:-bookworm}"
if [ "$(id -u)" -ne 0 ]; then echo "Ce script doit être lancé en root : sudo $0"; exit 1; fi
for f in "$MODELES/Qwen3.5-4B-Q4_K_M.gguf" "$MODELES/LFM3-1.7B-Q4_K_M.gguf" "$LLAMA/llama-server"; do
  [ -f "$f" ] || { echo "Fichier manquant : $f"; exit 1; }
done

echo "== Préparation de live-build ($DISTRO)"
rm -rf "$TRAVAIL"; mkdir -p "$TRAVAIL"; cd "$TRAVAIL"
lb config --distribution "$DISTRO" --architectures amd64 --binary-images iso-hybrid \
  --archive-areas "main contrib non-free-firmware" \
  --debian-installer none --apt-recommends false \
  --bootloaders "syslinux,grub-efi" --uefi-secure-boot enable \
  --bootappend-live "boot=live components username=ia hostname=mini-ia-code locales=fr_FR.UTF-8 keyboard-layouts=fr timezone=Europe/Paris persistence quiet splash" \
  --iso-application "Mini IA Code 0.1.5" --iso-volume "MINI_IA_CODE" \
  --chroot-squashfs-compression-type xz \
  --memtest none --win32-loader false

mkdir -p config/package-lists
cat > config/package-lists/mini-ia.list.chroot <<'EOF'
live-boot
live-config
live-config-systemd
user-setup
systemd-sysv
linux-image-amd64
firmware-linux-free
firmware-amd-graphics
firmware-misc-nonfree
firmware-realtek
firmware-iwlwifi
xserver-xorg-core
xserver-xorg-video-all
xserver-xorg-input-libinput
xserver-xorg-legacy
nodm
curl
openbox
firefox-esr
firefox-esr-l10n-fr
python3
dbus-x11
fonts-dejavu-core
locales
console-setup
keyboard-configuration
x11-xkb-utils
xkb-data
sudo
xterm
parted
ntfs-3g
dosfstools
grub-pc-bin
grub2-common
grub-efi-amd64-bin
grub-efi-amd64-signed
shim-signed
efibootmgr
os-prober
squashfs-tools
libstdc++6
libgomp1
libssl3
pciutils
copyq
xclip
xdotool
EOF

INC=config/includes.chroot
mkdir -p "$INC/opt/llama" "$INC/opt/ia-code" "$INC/opt/modeles" "$INC/etc/ia-code"
# llama.cpp : llama-server et ses bibliothèques (backends CPU dynamiques)
cp -a "$LLAMA"/llama-server "$LLAMA"/lib*.so* "$INC/opt/llama/"
cp -a "$LLAMA/LICENSE" "$INC/opt/llama/LICENSE-llama.cpp" 2>/dev/null || true
cp -a "$SRC/ui/serveur.py" "$SRC/ui/web" "$INC/opt/ia-code/"
rm -rf "$INC/opt/ia-code/web/__pycache__"
echo "0.1.5" > "$INC/etc/ia-code/version"
cp -a "$SRC/systeme/." "$INC/"
chmod 755 "$INC/usr/local/bin/"* "$INC/etc/skel/.config/openbox/autostart"

# Modèles stockés SANS compression à la racine de l'ISO (dossier /modeles), montés sur /opt/modeles
mkdir -p config/includes.binary/modeles
cp "$MODELES/Qwen3.5-4B-Q4_K_M.gguf" "$MODELES/LFM3-1.7B-Q4_K_M.gguf" config/includes.binary/modeles/

mkdir -p config/hooks/normal
cat > config/hooks/normal/0900-mini-ia.hook.chroot <<'EOF'
#!/bin/sh
set -e
sed -i 's/^# *fr_FR.UTF-8 UTF-8/fr_FR.UTF-8 UTF-8/' /etc/locale.gen
locale-gen
chmod -R a+rX /opt/llama /opt/modeles
systemctl enable ia-modeles.service
systemctl enable ia-code.service
systemctl enable ia-diagnostic.service
systemctl enable ia-install-boot.service
systemctl set-default graphical.target || true
systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target || true
EOF
chmod 755 config/hooks/normal/0900-mini-ia.hook.chroot
cp "$SRC/scripts/menu-install.hook.binary" config/hooks/normal/0950-menu-install.hook.binary
chmod 755 config/hooks/normal/0950-menu-install.hook.binary

echo "== Construction de l'ISO"
lb build

ISO=$(ls -1 *.iso 2>/dev/null | head -1)
[ -n "$ISO" ] || { echo "Échec : aucune ISO produite"; exit 1; }
mkdir -p "$SORTIE"
mv "$ISO" "$SORTIE/mini-ia-code-0.1.5.iso"
cd "$SORTIE"
ls -l mini-ia-code-0.1.5.iso
sha256sum mini-ia-code-0.1.5.iso > mini-ia-code-0.1.5.iso.sha256
cat mini-ia-code-0.1.5.iso.sha256
