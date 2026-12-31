# Guide d'installation — Azatoth 0.1.4 mini

**Azatoth 0.1.4 mini** est un système Linux minimaliste (Void Linux + IceWM) avec une IA de programmation web en français (**LFM3 1.7B Frontend Coder heretic**, moteur `llama.cpp`), fonctionnant **100 % hors ligne** et conçu pour tourner sur un PC équipé de **2 Go de RAM** (avec zram).

## Ce qu'il te faut

> Voir aussi la [Configuration matérielle requise (FR)](CONFIG-REQUISE-AZATOTH-FR.md) détaillée avec les vitesses IA mesurées.

- Un PC **64 bits (x86_64)** avec au moins **2 Go de RAM** (BIOS ou UEFI).
- Une clé USB d'au moins **4 Go** (8 Go ou 16 Go conseillé avec persistance). **Tout le contenu de la clé sera effacé.**
- Environ **2 Go** d'espace disque pour télécharger l'ISO.

## 1. Télécharger et vérifier l'ISO

Sur la page de la release [azatoth-0.1.4-mini](https://github.com/balnel21/distro-linux-ia/releases/tag/azatoth-0.1.4-mini) (ou sur MEGA), télécharge :

- `azatoth-0.1.4-mini.iso` (~1,7 Go — fichier unique, pas besoin de réassemblage)
- `azatoth-0.1.4-mini.iso.sha256`
- (Optionnel sous Windows) `verifier-azatoth-0.1.4-mini.bat`

Pour vérifier l'intégrité avant d'écrire la clé :
- **Sous Windows** : mets `azatoth-0.1.4-mini.iso` et `verifier-azatoth-0.1.4-mini.bat` dans le même dossier, puis double-clique sur le `.bat`.
- **Sous Linux / macOS** :
  ```bash
  sha256sum -c azatoth-0.1.4-mini.iso.sha256
  ```

## 2. Écrire l'ISO sur une clé USB avec Rufus

### Option A : Mode simple (sans persistance)

1. Télécharge **Rufus** sur https://rufus.ie et lance-le.
2. Choisis ta clé USB dans **Périphérique**.
3. Clique sur **SÉLECTION** et choisis `azatoth-0.1.4-mini.iso`.
4. Clique sur **DÉMARRER** et choisis **Écrire en mode image DD** (ou ISO).
5. Attends la fin. En mode simple, tes projets sont effacés à l'arrêt du PC.

### Option B : Avec persistance USB (label `AZATOTH_DATA`)

Pour conserver tes applications, documents, corbeille et choix de clavier après redémarrage depuis la clé USB :

1. Écris d'abord `azatoth-0.1.4-mini.iso` sur la clé USB avec Rufus (en mode DD).
2. Dans l'espace non alloué restant sur la clé USB (via *Gestion des disques* sous Windows ou *GParted* sous Linux), crée une nouvelle partition **FAT32** ou **ext4** portant le nom de volume (label) exact : **`AZATOTH_DATA`**.
   - *Alternative sans partitionnement (en mode ISO)* : crée un fichier image ext4 nommé `azatoth-persist.img` à la racine de la clé USB.
3. Au démarrage, Azatoth détecte automatiquement `AZATOTH_DATA` (ou `azatoth-persist.img`) et y enregistre tout le dossier `Projets` (applications, `Documents`, `Corbeille`, clavier).

## 3. Démarrer sur la clé USB

1. Redémarre le PC et ouvre le menu de démarrage (souvent **F12**, **F8**, **F11**, **Échap** ou **F2** selon le constructeur).
2. Sélectionne ta clé USB (compatible **BIOS** et **UEFI** ; désactive *Secure Boot* si nécessaire).
3. Au menu de démarrage :
   - **Azatoth 0.1.4 mini** : démarre directement sur le bureau IceWM avec l'IA prête sur le tiers gauche de l'écran.
   - **Installer Azatoth 0.1.4 mini sur ce PC** : lance directement l'installateur sur disque.

## 4. Installer Azatoth sur le disque dur (deux modes)

Tu peux lancer l'installateur depuis le menu de démarrage ou en double-cliquant sur **« Installer sur le disque »** sur le Bureau. Deux modes sont proposés :

1. **Installer à côté de Windows (double démarrage)** :
   - Réduit automatiquement la partition Windows (NTFS) pour faire de la place à Azatoth (minimum 8 Go, conseillé 20 Go).
   - Installe GRUB avec une entrée **Azatoth 0.1.4 mini** et une entrée **Windows**.
   - *Important* : avant d'installer à côté de Windows, fais une sauvegarde et arrête Windows complètement (désactive le *Démarrage rapide* et BitLocker). Au premier redémarrage sur Windows, Windows peut lancer un contrôle de disque (`chkdsk`) : c'est normal, tes fichiers sont intacts.
2. **Utiliser tout le disque** :
   - Efface tout le disque cible et installe Azatoth seul (compatible BIOS et UEFI).

Identifiant par défaut après installation : utilisateur `ia`, mot de passe `live` (connexion automatique sur le bureau).

## 5. Utilisation quotidienne

- **Panneau IA (tiers gauche fixe)** : décris une application web en français, clique sur **Tester** pour l'ouvrir dans une fenêtre à droite, **Enregistrer** (ou `Ctrl+S`) pour créer son icône sur le Bureau, ou **Copier** vers **Lite XL**. Le code HTML/JS est vérifié automatiquement (syntaxe + exécution) avec une correction automatique en cas d'erreur.
- **Clavier** : boutons **FR / US / ES** en haut du panneau IA ou raccourci **Alt+Maj** (mémorisé).
- **Traitement de texte** : boutons **Nouveau**, **Ouvrir**, **Enregistrer** (`Ctrl+S`), **Transformer en application**, **Copier**, **Coller**, **Fermer**.
- **Dossiers du Bureau** : `Applications`, `Documents`, `Corbeille`.
- **Alimentation et mise en veille prolongée** :
  - Accessible depuis le menu Démarrer ou l'icône **Alimentation** de la barre des tâches : **Éteindre**, **Redémarrer** (avec confirmation) et **Mise en veille prolongée**.
  - En **mode live USB**, la mise en veille prolongée est désactivée (*« Disponible après installation »*).
  - Sur **système installé**, l'installateur crée automatiquement un fichier d'échange (`/swapfile`) de **2,5 Go** et configure `dracut` (`resume`) + GRUB (`resume=` / `resume_offset=`) pour `zzz -Z`.

## Limites connues

- Testé uniquement en machine virtuelle (QEMU, 2 Go RAM, BIOS et UEFI), pas encore testé sur matériel réel.
- La reprise après mise en veille prolongée (`zzz -Z`) sur système installé est configurée automatiquement par l'installateur, mais n'a pas encore été testée de bout en bout dans QEMU.
- Après une installation à côté de Windows, Windows peut lancer `chkdsk` au premier démarrage.


## Nouveautés d'Azatoth 0.1.4 mini

- **Historique des discussions** : chaque discussion est enregistrée automatiquement dans `/home/ia/Projets/.discussions/` (persistant sur clé USB `AZATOTH_DATA` ou disque installé). Tiroir **Discussions** dans la fenêtre IA : Nouvelle, Ouvrir, Renommer, Archiver, Supprimer (vers la Corbeille).
- **Mémoire de contexte** : bouton **+ Ajouter à la mémoire** sur chaque message et panneau **Mémoire** (`/home/ia/Projets/.memoire.txt`, plafonné à ~300 jetons). Mémoire de contexte uniquement (pas de réentraînement).
- **Recherche locale BM25 & Bibliothèque de code** : retrouve en moins d'1 ms les 1 à 2 extraits utiles des anciennes discussions ou applis enregistrées (ex. *« refais une appli comme Compteur »*) sans surcoût de latence.
- **Cache KV de préfixe & résumés en arrière-plan** : réutilisation du cache KV (`cache_prompt` + `--slot-save-path`) et résumés automatiques des discussions archivées quand l'IA est inactive (annulés dès que tu tapes).
