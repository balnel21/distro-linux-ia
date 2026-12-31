#!/bin/sh
# Session graphique minimale : Openbox
xset s off -dpms 2>/dev/null
# v0.1.2 : trois dispositions de clavier, Alt+Maj pour passer de l une a l autre
setxkbmap -layout fr,us,es -option grp:alt_shift_toggle 2>/dev/null
exec openbox-session
