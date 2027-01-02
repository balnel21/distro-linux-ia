#!/bin/bash
rm -f /etc/skel/Bureau/Applications.desktop /etc/skel/Bureau/Lite-XL.desktop /etc/skel/Bureau/Traitement-de-texte.desktop
chmod 755 /usr/local/bin/az8-launch-panel
sed -i 's/Azatoth 0.1.5 mini/Azatoth 8 version 0.2.0/g' /etc/issue /etc/issue.net 2>/dev/null
ls -l /usr/local/bin/az8-launch-panel; ls /etc/skel/Bureau; df -h /
