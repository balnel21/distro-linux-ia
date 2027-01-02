> **Azatoth 8 version 0.2.1** : ISO allégée de 1,98 Go. Distribution Void Linux, bureau FVWM3 style Windows 95, panneau IA fixe à gauche. L'ISO contient seulement **GPT-fr small** et **Gemma 3 270M français**. Les autres modèles sont téléchargeables depuis la liste intégrée **« IA approuvées »** : LFM3-1.7B, IteraCoder-4B v4, Qwen3.5-4B, Qwen2.5-Coder-7B, Luciole 8B, Qwen3.5-9B et IteraCoder-9B v3. La barre des tâches est corrigée et l'horloge est à l'heure de Paris (Europe/Paris). Téléchargements : [ISO sur MEGA](https://mega.nz/file/egAVhYKC#2LuXaazf0WVm_6sR8fV4Dhkhen2s28SlXx_bNyA403s) ou [release GitHub v0.2.1](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1). Taille : 1 978 925 056 octets. SHA-256 : `d1ebee3a028ea61bcd73eac535294c2da396ac6a0dbc277a157b5201ec86dfd0`. Sources et reconstruction : [azatoth8/](azatoth8/). Pas encore testés : téléchargement d'un modèle vers la persistance, installation sur disque et Secure Boot ; temps de démarrage sur une vraie clé USB 2 non mesuré. Version précédente : [Azatoth 8 0.2.0 sur MEGA](https://mega.nz/#!61wxWRSL!JLBm36tXreeWL1yziSoS-PKRqbIRMiKljTPerszcSb4).

> **Version obsolète : Mini IA Code 0.1.5 (Debian 12)** — llama.cpp avec Qwen3.5 4B (code) et LFM3 1.7B (discussion). Voir le [guide d'installation en français](GUIDE-INSTALLATION-FR.md), l'[English installation guide](INSTALL-GUIDE-EN.md) et les [sources Debian](debian/). L'ISO complète est disponible **uniquement sur MEGA** : [télécharger l'ISO](https://mega.nz/file/ylIxnTTC#a1wlD3XZqiafPqxoIVyulG9hPm0reYD5zvt6NDB-5m4). Les informations ci-dessous décrivent principalement les versions précédentes.

> **Nouvelle édition légère (2 Go RAM)** : pour **Azatoth 0.1.4 mini** (Void Linux + IceWM + llama.cpp + discussions persistantes et cache KV), voir le [Guide d'installation Azatoth 0.1.4 mini (FR)](azatoth/GUIDE-INSTALLATION-AZATOTH-FR.md) et la [Configuration requise (FR)](azatoth/CONFIG-REQUISE-AZATOTH-FR.md).

# Mini IA Code — une mini distribution Linux pour coder avec une IA, hors ligne — OBSOLÈTE

> ⚠️ **OBSOLÈTE — Mini IA Code (Debian).** Conservé pour les curieux qui veulent tester les premières versions. Utilisez [Azatoth 8](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1) (base Void). Les anciennes ISO et les correctifs Debian ont été retirés de MEGA ; voir les [releases GitHub](https://github.com/balnel21/distro-linux-ia/releases) pour les fichiers encore disponibles.


**Mini IA Code** est une petite distribution Linux (basée sur Debian 12) qui démarre depuis une clé USB directement sur **l'Atelier IA Code** : une IA qui parle français et t'aide à créer des applications en HTML, CSS et JavaScript.

- **Windows n'est jamais modifié** : le PC démarre sur la clé USB, le disque de Windows n'est pas touché.
- **Aucune connexion Internet n'est nécessaire** une fois la clé préparée : le modèle d'IA est déjà dans l'image.
- **Tout est en français** et fonctionne sur un PC AMD Ryzen avec 8 Go de mémoire, sans carte graphique.

## Ce qu'il y a dans l'image

| Élément | Rôle |
|---|---|
| Debian 12 « live » minimal | Le système, léger, qui démarre depuis la clé |
| Ollama (version processeur) | Fait tourner l'IA en local |
| Modèle `qwen2.5-coder:3b` (quantifié en 4 bits, environ 1,9 Go) | L'IA spécialisée dans le code, déjà téléchargée |
| Atelier IA Code | L'interface web locale en français |
| Modèle stocké sans compression | Le fichier du modèle est rangé tel quel dans le dossier `/modeles` de la clé, pour être lu plus vite qu'à l'intérieur du système compressé |
| Openbox + nodm | Un bureau très léger, avec connexion automatique |
| Firefox ESR | Affiche l'interface en plein écran |

Au démarrage, Ollama et le serveur de l'interface se lancent tout seuls, la session s'ouvre automatiquement et Firefox affiche l'Atelier en plein écran.

## L'interface : l'Atelier IA Code

L'écran est partagé en deux.

### À gauche : l'IA
- **Le chat** avec l'assistant. Les réponses s'affichent au fur et à mesure. L'IA répond en français et propose du code.
- Sous chaque bloc de code proposé, le bouton **« Insérer dans l'éditeur »** met le code dans l'éditeur (une page HTML complète est automatiquement répartie entre les onglets HTML, CSS et JS).
- La case **« Joindre mon code actuel »** envoie ton code à l'IA, pour qu'elle le corrige ou l'améliore.
- **L'éditeur** avec trois onglets : HTML, CSS et JS.
- **L'aperçu** en direct, dans un cadre isolé (bac à sable) : le code s'y exécute sans pouvoir toucher au reste de l'interface. Les erreurs JavaScript y sont signalées.
- En haut : le nom de l'application, **Nouveau**, **Enregistrer** (Ctrl+S), **Ouvrir…**, **Exporter** (télécharge l'application en un seul fichier HTML).

### À droite : le Bureau
- Chaque application **enregistrée** apparaît automatiquement sur le Bureau sous forme d'icône, avec son nom.
- **Double-clic** sur une icône : l'application se lance dans sa propre fenêtre, que tu peux **déplacer** (par la barre de titre), **redimensionner** (coin en bas à droite), agrandir, réduire ou fermer. Une barre des tâches en bas du Bureau liste les fenêtres ouvertes.
- **Clic droit** sur une icône (ou touche Menu) : **Lancer**, **Ouvrir dans une fenêtre du navigateur**, **Modifier avec l'IA**, **Renommer…**, **Exporter…**, **Supprimer**. Au clavier : Entrée lance, F2 renomme, Suppr supprime.
- Les applications sont rangées dans le dossier `Projets` du dossier personnel (`/home/ia/Projets`). Chaque application y est enregistrée deux fois : un fichier `.json` (pour la modifier) et un fichier `.html` autonome (utilisable ailleurs).

### Réduire le panneau IA
- Le bouton **« ◀ Réduire »** en haut à gauche cache le panneau IA : le Bureau prend alors tout l'écran.
- Le bouton **« ✦ IA »** en haut à gauche du Bureau rouvre le panneau IA.
- Ce choix est mémorisé dans le navigateur : il est retrouvé au redémarrage **si la persistance est activée**.

## Mettre l'ISO sur une clé USB

Il faut une clé USB d'au moins **8 Go** (16 Go ou plus conseillé pour la persistance), de préférence USB 3. **Tout le contenu de la clé sera effacé** si tu utilises Rufus ; avec Ventoy, seulement lors de l'installation de Ventoy.

### Avec Ventoy (conseillé)
1. Télécharge Ventoy sur https://www.ventoy.net et installe-le sur la clé (sous Windows : `Ventoy2Disk.exe`).
2. Copie simplement le fichier `mini-ia-code.iso` sur la clé, comme un fichier ordinaire. Tu peux garder d'autres ISO à côté.
3. Démarre le PC sur la clé et choisis `mini-ia-code.iso` dans le menu Ventoy.

### Avec Rufus (autre solution)
1. Télécharge Rufus sur https://rufus.ie.
2. Choisis la clé, puis l'ISO `mini-ia-code.iso`.
3. Si Rufus propose « Écrire en mode Image ISO » ou « mode DD », choisis le **mode Image ISO** (le mode DD marche aussi, mais la clé n'affiche alors plus d'espace libre sous Windows).
4. Clique sur Démarrer.

### Sous Linux
```bash
sudo dd if=mini-ia-code.iso of=/dev/sdX bs=4M status=progress conv=fsync
```
(remplace `/dev/sdX` par ta clé, vérifie bien la lettre : tout son contenu sera effacé).

## Démarrer le PC sur la clé

1. Branche la clé, redémarre le PC.
2. Juste au démarrage, appuie sur la touche du **menu de démarrage** : souvent **F12**, **F11**, **F10**, **F8**, **Échap** ou **Suppr** selon la marque (Dell : F12, HP : F9 ou Échap, Lenovo : F12, Asus : Échap ou F8, Acer : F12).
3. Choisis la clé USB. S'il y a deux entrées, préfère celle marquée **UEFI**.
4. Dans le menu, choisis **Live system (amd64)**.

**Secure Boot** : l'image démarre en UEFI grâce à GRUB, mais elle n'est pas signée par Microsoft. Si le PC refuse de démarrer sur la clé, désactive **Secure Boot** dans le BIOS/UEFI (touche Suppr ou F2 au démarrage), puis réactive-le ensuite si tu veux. Le démarrage en mode Legacy/CSM (BIOS) fonctionne aussi.

Pour revenir à Windows : éteins, retire la clé, rallume.

## Garder ses applications : la persistance

Sans persistance, la clé fonctionne en « lecture seule » : les applications enregistrées sont **perdues à l'extinction**. Active la persistance pour les conserver.

### Avec Ventoy
1. Crée un fichier de persistance de 4 Go. Le plus simple est de le faire depuis un Linux (ou WSL sous Windows) avec le script `CreatePersistentImg.sh` fourni dans l'archive Linux de Ventoy :
   ```bash
   sudo sh CreatePersistentImg.sh -s 4096 -l persistence -t ext4 -o persistence.dat
   ```
   Autre méthode, sans ce script :
   ```bash
   dd if=/dev/zero of=persistence.dat bs=1M count=4096
   mkfs.ext4 -L persistence persistence.dat
   ```
2. Prépare le fichier pour Debian (une seule fois) :
   ```bash
   sudo mkdir -p /mnt/p
   sudo mount -o loop persistence.dat /mnt/p
   echo "/ union" | sudo tee /mnt/p/persistence.conf
   sudo umount /mnt/p
   ```
3. Copie `persistence.dat` sur la clé Ventoy.
4. Crée sur la clé le dossier `ventoy` et, dedans, le fichier `ventoy.json` :
   ```json
   {
     "persistence": [
       {
         "image": "/mini-ia-code.iso",
         "backend": "/persistence.dat"
       }
     ]
   }
   ```
5. Au démarrage, Ventoy propose de démarrer **avec persistance** : choisis cette entrée.

### Avec Rufus ou dd (partition de persistance)
La clé écrite en mode image ne laisse pas de place libre facilement. Le plus simple est Ventoy. Sinon, on peut créer la clé avec une partition de persistance grâce à des outils comme `mkusb` (Linux). La partition doit être formatée en ext4, porter le nom (label) `persistence`, et contenir un fichier `persistence.conf` avec la ligne :
```
/ union
```
Au démarrage, ajoute `persistence` aux options si le menu ne le propose pas (touche Tab ou E sur l'entrée de démarrage).

Avec la persistance, sont conservés : les applications du dossier `Projets`, les réglages du navigateur (dont le panneau IA réduit ou non) et les modèles d'IA téléchargés ensuite.

## Première utilisation

1. Démarre sur la clé. Après une à deux minutes (la clé USB est plus lente qu'un disque), l'Atelier IA Code s'affiche.
2. En haut, l'état indique d'abord **« Chargement du modèle… »** pendant que le modèle est chargé en mémoire (il est préchargé automatiquement dès le démarrage), puis **« IA prête · qwen2.5-coder:3b »**. La toute première réponse peut être plus lente si le chargement n'est pas terminé.
3. Écris ta demande, par exemple : « Crée un jeu du pendu en français ».
4. Clique sur **« Insérer dans l'éditeur »** sous le code proposé, regarde l'aperçu.
5. Donne un nom à l'application et clique sur **Enregistrer** : son icône apparaît sur le Bureau.
6. Double-clique sur l'icône pour la lancer.

Pour ouvrir une console texte (par exemple pour changer de modèle) : **Ctrl+Alt+F2**. Identifiant : `ia`, mot de passe : `live`. Le compte a les droits d'administration avec `sudo`. Pour revenir à l'interface graphique : **Ctrl+Alt+F7**.

## Changer de modèle

Le modèle utilisé est écrit dans `/etc/ia-code/modele`.

**Passer au modèle 7B** (meilleur, mais plus lent et plus gourmand) :
1. Branche le PC à Internet (une seule fois), ou prépare le modèle autrement.
2. Ouvre une console (Ctrl+Alt+F2), connecte-toi avec `ia`, puis :
   ```bash
   sudo ia-telecharger-modele qwen2.5-coder:7b
   ```
3. Recharge la page (F5).

Si le modèle est déjà présent :
```bash
OLLAMA_HOST=127.0.0.1:11434 /opt/ollama/bin/ollama list   # voir les modèles installés
sudo ia-choisir-modele qwen2.5-coder:7b  # le sélectionner
sudo ia-choisir-modele qwen2.5-coder:3b  # revenir au 3B
```
Sans persistance, un modèle téléchargé disparaît au redémarrage.

## Limites

- **Vitesse** : sur processeur seul, le modèle 3B écrit lentement, environ quelques mots par seconde selon le Ryzen. Une réponse de code complète prend souvent de 30 secondes à 2 minutes. Sur la machine de test (8 cœurs, sans accélération), environ 11 mots-jetons par seconde.
- **Le 7B avec 8 Go** : le modèle 7B occupe environ 4,7 Go, plus la mémoire du système et du navigateur. Avec 8 Go, c'est très juste : ça peut devenir très lent, voire échouer. Le 3B est le bon choix.
- **Qualité** : un modèle 3B se trompe parfois, surtout sur les applications longues. Demande des modifications par petites étapes.
- **Mémoire du navigateur** : Firefox prend quelques centaines de Mo.
- **Démarrage** : depuis une clé USB lente, le démarrage et le premier chargement du modèle peuvent être longs.
- L'IA ne peut pas utiliser de ressources en ligne (pas d'Internet) : les applications doivent être autonomes.

## Reconstruire l'ISO soi-même

Sur une machine Debian ou Ubuntu, en root, avec Internet :
```bash
sudo apt-get install live-build debootstrap squashfs-tools xorriso curl python3 zstd
cd mini-distro-ia
sudo bash scripts/construire-iso.sh
```
L'ISO est produite dans `iso/mini-ia-code.iso`. Les téléchargements (Ollama, modèle) sont gardés dans `cache/` pour les reconstructions suivantes.

Organisation du dossier :
- `scripts/construire-iso.sh` : script de construction
- `ui/` : l'interface (`serveur.py` et `web/`)
- `systeme/` : les fichiers système ajoutés (services, session graphique, scripts de changement de modèle)
- `iso/` : l'ISO produite

Pour essayer l'interface sans la clé, sur n'importe quel Linux avec Ollama :
```bash
ollama pull qwen2.5-coder:3b
python3 ui/serveur.py
# puis ouvrir http://127.0.0.1:8765/
```

## Installer Mini IA Code sur le disque dur

L'installateur est un programme en mode texte, en français, fourni avec la clé (ce n'est pas Calamares). Il copie tout le système : Ollama, le modèle, l'interface, le Bureau et le démarrage automatique.

La clé USB suffit pour utiliser Mini IA Code sans toucher à Windows. Si tu veux, tu peux aussi **l'installer sur le disque dur** du PC. Le système installé est complet : Ollama, le modèle, l'interface, le Bureau et le démarrage automatique.

Deux choix sont proposés :

- **Installer à côté de Windows** : Windows est conservé. Sa partition est réduite pour faire de la place, et au démarrage un menu (GRUB) propose **Mini IA Code** ou **Windows**.
- **Utiliser tout le disque** : pour un PC dédié. **Tout le contenu du disque est effacé**, Windows et fichiers compris.

### Avant de commencer

1. **Sauvegarde** tes fichiers importants sur un disque externe ou une autre clé.
2. Si **BitLocker** est activé (chiffrement de Windows), récupère ta **clé de récupération BitLocker** (compte Microsoft, https://account.microsoft.com/devices/recoverykey) et désactive BitLocker avant l'installation. Sinon la partition Windows ne pourra pas être réduite, et Windows pourra demander cette clé au démarrage.
3. Désactive le **démarrage rapide** de Windows : Panneau de configuration → Options d'alimentation → « Choisir l'action des boutons d'alimentation » → décoche « Activer le démarrage rapide ». Puis **arrête** Windows complètement (pas de mise en veille prolongée).
4. Pour le double démarrage, tu peux réduire Windows toi-même : clic droit sur le menu Démarrer → **Gestion des disques** → clic droit sur le lecteur C: → **Réduire le volume**. L'installateur sait aussi le faire lui-même ; laisse au moins **8 Go**, plutôt **20 Go**, pour Mini IA Code.
5. Note si Windows démarre en **UEFI** ou en **BIOS** (Legacy) et démarre la clé dans le même mode.

### Lancer l'installateur

- **Depuis le menu de démarrage** de la clé : choisis **« Installer Mini IA Code sur ce PC »**.
- **Depuis le Bureau** : appuie sur **Ctrl+Alt+I** pour ouvrir l'installateur. Tu peux aussi réduire le panneau IA, faire un **clic droit sur le fond du Bureau** (Openbox) puis choisir **« Installer sur ce PC »** ; le navigateur en plein écran cache souvent ce fond, le raccourci est donc plus simple.
- Ou dans une console (Ctrl+Alt+F2) : `sudo ia-installer`.

L'installateur pose les questions en français : le mode, le disque, la place pour Mini IA Code, puis demande de taper **OUI** pour confirmer. À la fin, redémarre et retire la clé.

Sur le système installé, l'utilisateur est `ia` et le mot de passe `live`.

### Limites de l'installateur

- L'installation « tout le disque » et le double démarrage ont été testés en BIOS dans une machine virtuelle (QEMU), avec une fausse partition Windows NTFS. Ils n'ont pas été testés sur un vrai PC Windows. L'installation en UEFI n'a pas été testée. En cas de doute, utilise la clé USB, qui ne modifie jamais le disque.
- Après le double démarrage, le menu GRUB propose « Mini IA Code GNU/Linux » (choix par défaut) puis « Windows ». Windows peut lancer une vérification du disque (chkdsk) à son premier démarrage après la réduction de sa partition : c'est normal.
- Les disques chiffrés (BitLocker) ne sont pas pris en charge.
