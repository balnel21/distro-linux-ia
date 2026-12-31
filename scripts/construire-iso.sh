#!/bin/bash
# Construit l'ISO « Mini IA Code » (Debian 12 live, amd64) avec live-build.
# À lancer en root (ou avec sudo) sur une machine Debian/Ubuntu connectée à Internet.
# Résultat : ../iso/mini-ia-code.iso
set -euo pipefail
ICI="$(cd "$(dirname "$0")/.." && pwd)"
TRAVAIL="$ICI/lb-travail"
CACHE="$ICI/cache"
DISTRO="${DISTRO:-bookworm}"
OLLAMA_VERSION="${OLLAMA_VERSION:-v0.40.26}"
MODELE="${MODELE:-qwen2.5-coder:3b}"

if [ "$(id -u)" -ne 0 ]; then echo "Ce script doit être lancé en root : sudo $0"; exit 1; fi
for c in lb debootstrap mksquashfs xorriso curl python3 zstd; do
  command -v "$c" >/dev/null || { echo "Outil manquant : $c. Installe : apt-get install live-build debootstrap squashfs-tools xorriso curl python3 zstd"; exit 1; }
done

mkdir -p "$CACHE" "$ICI/iso"

# 1) Ollama (binaires CPU seulement : les bibliothèques CUDA/Vulkan sont retirées pour alléger)
if [ ! -x "$CACHE/ollama/bin/ollama" ]; then
  echo "== Téléchargement d'Ollama $OLLAMA_VERSION"
  curl -fL -o "$CACHE/ollama-linux-amd64.tar.zst" "https://github.com/ollama/ollama/releases/download/$OLLAMA_VERSION/ollama-linux-amd64.tar.zst"
  rm -rf "$CACHE/ollama"; mkdir -p "$CACHE/ollama"
  tar --zstd -xf "$CACHE/ollama-linux-amd64.tar.zst" -C "$CACHE/ollama"
  rm -rf "$CACHE/ollama/lib/ollama/cuda_v12" "$CACHE/ollama/lib/ollama/cuda_v13" "$CACHE/ollama/lib/ollama/vulkan"
fi

# 2) Modèle, téléchargé directement depuis le registre (sans passer par « ollama pull »,
#    qui échoue sur certains réseaux où la redirection va vers une adresse 198.18.x.x)
MODELES="$CACHE/modeles"
NOM="${MODELE%%:*}"; TAG="${MODELE##*:}"; [ "$NOM" = "$TAG" ] && TAG=latest
MAN="$MODELES/manifests/registry.ollama.ai/library/$NOM/$TAG"
if [ ! -f "$MAN" ]; then
  echo "== Téléchargement du modèle $MODELE"
  mkdir -p "$(dirname "$MAN")" "$MODELES/blobs"
  curl -fsSL "https://registry.ollama.ai/v2/library/$NOM/manifests/$TAG" -o "$MAN"
  python3 - "$MAN" <<'PY' | while read -r d; do
import json, sys
m = json.load(open(sys.argv[1]))
print(m["config"]["digest"])
for l in m["layers"]:
    print(l["digest"])
PY
    f="$MODELES/blobs/${d/:/-}"
    [ -f "$f" ] && continue
    curl -fL --retry 3 -o "$f" "https://registry.ollama.ai/v2/library/$NOM/blobs/$d"
    echo "${d#sha256:}  $f" | sha256sum -c - >/dev/null || { echo "Somme de contrôle incorrecte pour $d"; rm -f "$f"; exit 1; }
  done
fi

# 3) Configuration live-build
echo "== Préparation de live-build ($DISTRO)"
rm -rf "$TRAVAIL"; mkdir -p "$TRAVAIL"; cd "$TRAVAIL"
lb config --distribution "$DISTRO" --architectures amd64 --binary-images iso-hybrid \
  --archive-areas "main contrib non-free-firmware" \
  --debian-installer none --apt-recommends false \
  --bootappend-live "boot=live components username=ia hostname=mini-ia-code locales=fr_FR.UTF-8 keyboard-layouts=fr timezone=Europe/Paris persistence quiet splash" \
  --iso-application "Mini IA Code" --iso-volume "MINI_IA_CODE" \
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
efibootmgr
os-prober
squashfs-tools
libstdc++6
libgomp1
pciutils
EOF

# 4) Fichiers inclus dans le système
INC=config/includes.chroot
mkdir -p "$INC/opt/ollama" "$INC/opt/ia-code" "$INC/etc/ia-code"
cp -a "$CACHE/ollama/." "$INC/opt/ollama/"
mkdir -p "$INC/opt/ollama/models"
# Les modèles sont placés SANS compression à la racine de l'ISO (dossier /modeles)
# et montés au démarrage sur /opt/ollama/models (voir ia-monter-modeles).
mkdir -p config/includes.binary/modeles
cp -a "$MODELES/." config/includes.binary/modeles/
cp -a "$ICI/ui/serveur.py" "$ICI/ui/web" "$INC/opt/ia-code/"
echo "$MODELE" > "$INC/etc/ia-code/modele"
cp -a "$ICI/systeme/." "$INC/"
chmod 755 "$INC/usr/local/bin/"* "$INC/etc/skel/.config/openbox/autostart" 2>/dev/null || true

# 5) Hook : utilisateur de service, activation des services
mkdir -p config/hooks/normal
cat > config/hooks/normal/0900-mini-ia.hook.chroot <<'EOF'
#!/bin/sh
set -e
sed -i 's/^# *fr_FR.UTF-8 UTF-8/fr_FR.UTF-8 UTF-8/' /etc/locale.gen
locale-gen
useradd --system --home /opt/ollama --shell /usr/sbin/nologin ollama || true
chown -R ollama:ollama /opt/ollama
systemctl enable ia-modeles.service
systemctl enable ollama.service
systemctl enable ia-prechauffage.service
systemctl enable ia-code.service
systemctl enable ia-diagnostic.service
systemctl enable ia-install-boot.service
systemctl set-default graphical.target || true
# pas de mise en veille automatique
systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target || true
EOF
chmod 755 config/hooks/normal/0900-mini-ia.hook.chroot
mkdir -p config/hooks/normal
cp "$ICI/scripts/menu-install.hook.binary" config/hooks/normal/0950-menu-install.hook.binary
chmod 755 config/hooks/normal/0950-menu-install.hook.binary

# 6) Construction
echo "== Construction de l'ISO (peut durer longtemps)"
lb build

ISO=$(ls -1 *.iso 2>/dev/null | head -1)
[ -n "$ISO" ] || { echo "Échec : aucune ISO produite"; exit 1; }
mv "$ISO" "$ICI/iso/mini-ia-code.iso"
cd "$ICI"
echo "(dossier de travail lb-travail conservé)"
ls -lh "$ICI/iso/mini-ia-code.iso"
sha256sum "$ICI/iso/mini-ia-code.iso" | tee "$ICI/iso/mini-ia-code.iso.sha256"
