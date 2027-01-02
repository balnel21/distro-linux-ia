#!/bin/bash
rm -f /etc/skel/Bureau/Applications.desktop /etc/skel/Bureau/Lite-XL.desktop /etc/skel/Bureau/Traitement-de-texte.desktop
chmod 755 /usr/local/bin/az8-launch-panel /usr/local/bin/az8-horloge
sed -i 's/Azatoth 0.1.5 mini/Azatoth 8 version 0.2.1/g; s/Azatoth 8 version 0.2.0/Azatoth 8 version 0.2.1/g' /etc/issue /etc/issue.net 2>/dev/null
ln -sfn /usr/share/zoneinfo/Europe/Paris /etc/localtime
echo Europe/Paris > /etc/timezone
python3 -m py_compile /usr/local/bin/az8-serveur && echo serveur_ok
echo gtk_check_skipped
ls -l /usr/share/zoneinfo/Europe/Paris /etc/localtime
cat /etc/issue
