#!/bin/bash
set -e
echo nameserver 1.1.1.1 > /etc/resolv.conf
R=https://repo-default.voidlinux.org/current
xbps-install -Sy -R $R fvwm3 stalonetray python3 CopyQ xclip xdotool parted ntfs-3g dosfstools os-prober \
  NetworkManager wpa_supplicant bluez blueman pipewire wireplumber alsa-utils \
  linux-firmware-intel linux-firmware-network linux-firmware-amd linux-firmware-broadcom linux-firmware-qualcomm || true
# applet réseau léger
xbps-install -Sy -R $R nm-tray || xbps-install -Sy -R $R network-manager-applet || true
# azatoth-view
if [ ! -x /usr/local/bin/azatoth-view ]; then
  xbps-install -Sy -R $R gcc pkg-config libwebkit2gtk41-devel gtk+3-devel libX11-devel
  gcc -O2 -o /usr/local/bin/azatoth-view /tmp/azatoth-view.c $(pkg-config --cflags --libs gtk+-3.0 webkit2gtk-4.1 x11)
fi
python3 -m py_compile /usr/local/bin/az8-serveur && echo serveur_compile_ok
# services
for s in dbus NetworkManager bluetoothd; do
  [ -d /etc/sv/$s ] && ln -sfn /etc/sv/$s /etc/runit/runsvdir/default/$s && echo "service $s"
done
# association HTML
mkdir -p /etc/xdg
printf '[Default Applications]\ntext/html=azatoth-html.desktop\napplication/xhtml+xml=azatoth-html.desktop\n' > /etc/xdg/mimeapps.list
update-desktop-database /usr/share/applications 2>/dev/null || true
# installateur : copier tous les modèles
if [ -f /usr/local/bin/ia-installer ]; then
  sed -i 's#cp -f "$MEDIUM/models/LFM3-1.7B-OPUS55-FRONTEND-CODER-heretic-Q4_K_M.gguf" "$T/opt/azatoth/models/"#cp -f "$MEDIUM"/models/*.gguf "$T/opt/azatoth/models/"#' /usr/local/bin/ia-installer
  grep -n 'models/\*.gguf' /usr/local/bin/ia-installer || echo "ATTENTION installateur non modifié"
  sed -i 's/Azatoth 0.1.5 mini/Azatoth 8/g' /usr/local/bin/ia-installer /usr/local/bin/ia-installer-fenetre || true
fi
# version
echo "Azatoth 8 version 0.2.0" > /etc/azatoth-version
# nettoyage
xbps-remove -Oy || true
rm -rf /var/cache/xbps/*
for b in fvwm3 stalonetray python3 copyq xclip xdotool parted mkfs.vfat nmcli bluetoothctl pipewire nm-tray nm-applet os-prober ntfs-3g azatoth-view; do command -v $b >/dev/null && echo "ok $b" || echo "MANQUE $b"; done
ldd /usr/local/bin/azatoth-view | grep 'not found' || echo libs_ok
ls /usr/lib/firmware/iwlwifi* 2>/dev/null | head -2
