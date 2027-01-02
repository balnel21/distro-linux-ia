#!/bin/sh
export LANG=fr_FR.UTF-8
export LC_ALL=fr_FR.UTF-8
export TZ=Europe/Paris
export XDG_CONFIG_HOME="$HOME/.config"
export XDG_DESKTOP_DIR="$HOME/Bureau"
mkdir -p "$HOME/Bureau" "$HOME/Projets/Documents" "$HOME/Projets/Corbeille" "$HOME/Projets/Exports" "$HOME/Téléchargements"
setxkbmap -layout fr,us,es -option grp:alt_shift_toggle
(
  n=0
  while ! pgrep -u ia -x fvwm3 >/dev/null 2>&1 && [ $n -lt 300 ]; do sleep 0.5; n=$((n+1)); done
  sleep 2
  echo "AZ8_READY fvwm95 uptime=$(cut -d' ' -f1 /proc/uptime)" > /tmp/az8-ready
  cat /tmp/az8-ready > /dev/ttyS0 2>/dev/null
) &
# Serveur de l'interface Azatoth (démarre les modèles)
python3 /usr/local/bin/az8-serveur >/tmp/az8-serveur.log 2>&1 &
# Presse-papiers persistant
copyq >/tmp/copyq.log 2>&1 &
# Bureau PCManFM style Windows 95
(sleep 1 && pcmanfm --desktop --profile az8win95) >/tmp/pcmanfm.log 2>&1 &
# Icône réseau
(sleep 3 && (nm-tray || nm-applet)) >/tmp/nm-tray.log 2>&1 &
/usr/local/bin/az8-launch-panel >/tmp/az8-panel.log 2>&1 &
exec dbus-run-session fvwm3 -f /usr/share/azatoth8/fvwm/win95.fvwm
