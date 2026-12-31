# Azatoth 0.1.5 mini — Notes techniques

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
Produit `/workspace/livraison/azatoth-0.1.5-mini/azatoth-0.1.5-mini.iso` et son `.sha256`.

## Secure Boot (UEFI)
- **Chaîne de confiance** : `shimx64.efi.signed` (Debian 16.1, signé Microsoft UEFI CA 2011 + 2023) → `grubx64.efi` (GRUB 2.12 autonome avec section `.sbat` niveau `grub,7` et modules intégrés, signé par la clé MOK Azatoth) → `vmlinuz` (noyau Void `linux-lts` signé par la clé MOK Azatoth).
- **Clés MOK** : stockées hors du dépôt Git dans `/workspace/azatoth-keys/` (`azatoth-mok.key` privée en 0600, `azatoth-mok.crt`, `ENROLL_THIS_KEY_IN_MOKMANAGER.cer`). Seul le certificat public `ENROLL_THIS_KEY_IN_MOKMANAGER.cer` est inclus dans le dépôt, l'ISO et la partition EFI.
- **Premier démarrage Secure Boot** : `shim` lance `mmx64.efi` (MokManager, signé Debian). L'utilisateur sélectionne *Enroll key from disk* → `ENROLL_THIS_KEY_IN_MOKMANAGER.cer` → *Continue* → *Yes* → *Reboot*. Une fois enregistrée en NVRAM, la clé est valable pour la clé USB et pour l'installation sur disque.
- **Modules noyau** : le noyau Void `linux-lts` n'active pas `CONFIG_MODULE_SIG_FORCE` ni le lockdown forcé en Secure Boot ; les modules noyau se chargent normalement sans re-signature individuelle.
- **Système installé** : `ia-installer` déploie `shimx64.efi`, `mmx64.efi`, `grubx64.efi` autonome signé et `ENROLL_THIS_KEY_IN_MOKMANAGER.cer` dans `/boot/efi/EFI/azatoth/` (et `/boot/efi/EFI/BOOT/` en mode complet), et enregistre l'entrée NVRAM `Azatoth` via `efibootmgr`. Le système étant 100 % hors ligne, le noyau signé n'est pas remplacé.
