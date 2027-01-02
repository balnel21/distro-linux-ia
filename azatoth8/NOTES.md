# Azatoth 8 version 0.2.0

ISO : livraison/azatoth8-0.2.0.iso (isohybride BIOS + UEFI, Secure Boot via shim/MOK hérité d'Azatoth 0.1.5 mini).
SHA-256 : livraison/azatoth8-0.2.0.iso.sha256

## Contenu
- Base Void Linux d'Azatoth mini, bureau FVWM3 style Windows 95 + PCManFM (fond bleu-vert).
- Panneau IA à gauche (tiers de l'écran), sans titre ni bouton fermer, relancé s'il disparaît. Alt+F4 / Ctrl+Q / Ctrl+W ne le ferment pas.
- Interface : sources/overlay/usr/local/bin/az8-serveur (Python 3) + pages sources/overlay/usr/share/azatoth8/web.
- Fenêtre de code : blocs HTML, CSS, JS empilés, bordures orange / bleu / magenta, bouton Copier par bloc.
- Testeur : aperçu, console JavaScript (log + erreurs), plein écran. Lecteur HTML et mini navigateur WebKit2GTK.
- Double-clic .html : association MIME azatoth-html.desktop.
- zram 50 % de la RAM, zstd, pas de fichier d'échange.
- Réseau : NetworkManager + nm-tray, wpa_supplicant. Bluetooth : bluez + blueman. Son : PipeWire + WirePlumber + ALSA.
- Microprogrammes : intel, réseau (dont realtek), amd, broadcom, qualcomm.
- Modèles non compressés dans /models de l'ISO : GPT-fr small Q8, Gemma 3 270M français Q8, LFM3 1.7B Q4_K_M, IteraCoder 4B v4 Q6_K.
- Démarrage : GPT-fr small puis Gemma 3 270M français. Pas de changement automatique.
- Persistance : partition AZATOTH_DATA ou azatoth-persist.img, montée sur /home/ia/Projets.
- Installation disque : ia-installer d'Azatoth mini (GRUB BIOS+UEFI, shim/MOK, os-prober), copie tous les .gguf de /models.

## Limites connues
- GPT-fr small produit un texte sans suite pour l'accueil : phrase fixe utilisée.
- Téléchargement de modèles seulement si la session est persistante.
- Barre des tâches : libellés « AzBar » et « [AzBarTime] » au lieu de la liste des fenêtres et de l'heure.
- Horloge du panneau en UTC.
- nm-tray a installé des bibliothèques KF6.
- Installation sur disque, Secure Boot réel et persistance non retestés sur cette ISO.
- Tests QEMU sans KVM (TCG) : les temps de démarrage sont ceux de la VM émulée.

## Reconstruction
./build-azatoth8.sh
