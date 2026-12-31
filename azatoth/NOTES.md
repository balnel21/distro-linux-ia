# Azatoth 0.1.4 mini — Notes techniques

## Architecture
- **Base** : Void Linux glibc (`x86_64`), construit avec `void-mklive` (`mklive.sh` + `patch-mklive.py`), noyau `linux-lts`, ISO hybride BIOS (Syslinux) + UEFI (GRUB 2.12).
- **Allègement** : `base-minimal`, aucun stack Wi-Fi/Bluetooth/son/impression, pas de Python 3, pas de docs/man/headers, locales limitées à `fr_FR.UTF-8`, `en_US.UTF-8`, `es_ES.UTF-8`.
- **zram** : activé dans `/etc/rc.local` à 75 % de la RAM (~1,4 Go sur 2 Go) avec compression `zstd` (fallback `lz4`), priorité 100.
- **Bureau** : Xorg minimal + IceWM (thème personnalisé `Azatoth` sombre ardoise, polices `DejaVu Sans`, fond d'écran `/usr/share/azatoth/wallpaper.png`, moniteur CPU/RAM et bouton Alimentation dans la barre des tâches) + **PCManFM en mode bureau** (`pcmanfm --desktop`).
- **Moteur IA** : `llama-server` (backends CPU dynamiques AVX2 + fallback SSE4.2/x64), local uniquement (`127.0.0.1:8080`), `-c 4096 --no-repack --reasoning-format none`.
- **Modèle** : `LFM3-1.7B-OPUS55-FRONTEND-CODER-heretic-Q4_K_M.gguf` (1,05 Gio), 100 % hors ligne, placé dans `/models/` sur l'ISO (`/run/initramfs/live/models/`) et copié dans `/opt/azatoth/models/` lors de l'installation sur disque.
- **Serveur et visionneuse (sans Python, sans Firefox)** :
  - `azatoth-server` (C pur) sur `127.0.0.1:8765` : sert l'UI française (`index.html`, `writer.html`, `about.html`, `power.html`), relaie `/api/chat` en SSE vers `llama-server`, gère `/api/save`, `/api/test`, `/api/clipboard` (GET/POST via `xclip`), `/api/keyboard` (`setxkbmap`), `/api/documents`, `/api/power`.
  - `azatoth-view` (C + GTK+3 + WebKit2GTK 4.1) : panneau IA fixe sur le tiers gauche (`--no-close --dock-left`, règles IceWM `winoptions`) et fenêtres fermables (`window.close()` relié au signal `close`) sur les 2/3 droits.
- **Vérification automatique HTML/JS** : `app.js` vérifie la complétude HTML, l'absence de CSS/JS externes, la syntaxe JS (`new Function()`) et les erreurs d'exécution au chargement dans une `<iframe>` cachée (`sandbox="allow-scripts"`). En cas d'erreur, renvoie automatiquement une demande de correction au modèle (1 tentative) et affiche la version corrigée.
- **Outils** : Lite XL (`/home/ia/Projets`), Traitement de texte (`writer.html` : Nouveau, Ouvrir, Enregistrer, Transformer en application, Copier, Coller, Fermer), dossiers `Documents`, `Applications`, `Corbeille`, Parcellite, fenêtre « À propos » (`about.html` et bouton `?`).
- **Alimentation et mise en veille prolongée** :
  - Menu Démarrer et bouton barre des tâches : **Éteindre**, **Redémarrer** (avec confirmation) et **Mise en veille prolongée** (grisée en mode live avec infobulle « Disponible après installation »).
  - Règles `sudoers.d/azatoth-installer` sans mot de passe pour `poweroff`, `reboot`, `zzz`.
  - Sur système **installé**, `ia-installer` crée un `/swapfile` de 2,5 Go, l'ajoute à `/etc/fstab`, inclut le module dracut `resume` (`/etc/dracut.conf.d/10-resume.conf`) et configure `resume=UUID=... resume_offset=...` dans GRUB pour `zzz -Z`.

## Persistance USB
Au démarrage (`/etc/rc.local`), le système cherche automatiquement :
1. Une partition (ext4 ou FAT32) portant le label **`AZATOTH_DATA`**, ou
2. Un fichier image **`azatoth-persist.img`** à la racine du support live (`/run/initramfs/live/`).

S'il est trouvé, il est monté dans `/mnt/persist`, `/mnt/persist/Projets` est monté en `--bind` sur `/home/ia/Projets` (applications HTML, documents, corbeille, réglage clavier), et les icônes `.desktop` sont régénérées sur `/home/ia/Bureau`.

## Reconstruction
```bash
/workspace/azatoth/build.sh
```
Produit `/workspace/livraison/azatoth-0.1.4-mini/azatoth-0.1.4-mini.iso` et son `.sha256`.
