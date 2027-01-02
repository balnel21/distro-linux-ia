# Azatoth 8 version 0.2.1

Azatoth 8 est une distribution Linux live (base Void Linux d'Azatoth mini) pensée pour un PC avec 8 Go de mémoire. Elle démarre depuis une clé USB sans toucher à Windows.

La version 0.2.1 est une ISO allégée de 1,98 Go.

- ISO : `azatoth8-0.2.1.iso` — 1 978 925 056 octets (1,98 Go)
- SHA-256 : `d1ebee3a028ea61bcd73eac535294c2da396ac6a0dbc277a157b5201ec86dfd0`
- Téléchargement : [télécharger l'ISO sur MEGA](https://mega.nz/file/egAVhYKC#2LuXaazf0WVm_6sR8fV4Dhkhen2s28SlXx_bNyA403s) ou [release GitHub v0.2.1](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1)

## Nouveautés de la 0.2.1

- Seuls GPT-fr small et Gemma 3 270M français sont intégrés. Les autres modèles se téléchargent depuis la liste intégrée « IA approuvées ».
- Barre des tâches corrigée : elle affiche les fenêtres ouvertes, et la zone de notification avec l'horloge se trouve en bas à droite.
- Horloge et système réglés sur Europe/Paris.

![Bureau d'Azatoth 8 0.2.1](captures/0.2.1-bureau.png)
![Sélecteur de modèles](captures/0.2.1-selecteur.png)

## Fonctions

- Bureau FVWM3 style Windows 95 + bureau PCManFM. Aucun logo ni élément graphique Microsoft.
- Panneau IA fixe sur le tiers gauche de l'écran, impossible à fermer (Alt+F4, Ctrl+Q et Ctrl+W sont bloqués, et il est relancé s'il disparaît).
- Mode Discussion par défaut, mode Code, boutons Valider / Refuser, horloge, bouton Éteindre.
- Fenêtre de code en trois blocs empilés HTML, CSS et JS, chacun avec sa couleur de bordure et son bouton « Copier ».
- Testeur intégré : aperçu, console JavaScript (messages et erreurs), bouton plein écran.
- Mini navigateur maison (WebKit2GTK) : adresse, précédent, suivant, recharger. Pas de Firefox.
- Lecteur HTML : un double-clic sur un fichier `.html` dans PCManFM l'ouvre dans le lecteur ; bouton « Ouvrir un fichier ».
- Projets dans `/home/ia/Projets`, exports dans `Projets/Exports` et `Téléchargements`.
- Mémoire de l'IA : « retiens que… » est enregistré dans `Projets/.memoire-ia.txt` (persistance), toujours envoyé au modèle, visible et effaçable dans l'interface.
- Fenêtre glissante d'environ 8 000 tokens de conversation ; consigne système, mémoire et code du projet toujours inclus.
- zram seul : 50 % de la RAM, compression zstd, pas de fichier d'échange.
- Wi-Fi (NetworkManager + nm-tray), Bluetooth (bluez + blueman), son (PipeWire), microprogrammes Intel, Realtek, AMD, Broadcom, Qualcomm.
- CopyQ, xclip, xdotool, xterm, parted, ntfs-3g, dosfstools.
- Installation sur disque reprise d'Azatoth mini : GRUB BIOS + UEFI, shim/MOK, os-prober. Tous les modèles sont copiés.
- Persistance : partition `AZATOTH_DATA` ou fichier `azatoth-persist.img`.
- Secure Boot via MOK, comme Azatoth mini.

## Modèles

Les deux modèles intégrés sont des fichiers séparés, non compressés, dans le dossier `/models` de l'ISO.

| Modèle | Fichier | Source |
|---|---|---|
| GPT-fr small Q8_0 (phrase d'accueil seulement) | `gpt-fr-cased-small-Q8_0.gguf` | converti depuis le modèle GPT-fr small d'origine (la sortie d'accueil étant incohérente, une phrase fixe est affichée) |
| Gemma 3 270M français Q8_0 (discussion au démarrage) | `gemma3-270m-it-french-book-conversation-v1-q8_0.gguf` | https://huggingface.co/Volko76/Gemma3-270m-IT-french-book-conversation-v1-Q8_0-GGUF |

Au démarrage, Gemma 3 270M français est chargé pour la discussion. Aucun changement automatique : on choisit le modèle dans le sélecteur, qui grise ceux trop gros pour la mémoire détectée.

Autres modèles téléchargeables avec Internet depuis la liste intégrée **« IA approuvées »** ([modeles-approuves.json](modeles-approuves.json)) :

- LFM3 1.7B heretic Q4_K_M
- IteraCoder 4B v4 Q6_K
- Qwen3.5 4B Q6_K
- Qwen2.5-Coder 7B Q4_K_M
- Luciole 8B Instruct 1.1 Q4_K_M
- Qwen3.5 9B Q4_K_M (16 Go de RAM)
- IteraCoder 9B v3 Q4_K_M (16 Go de RAM)

Chaque modèle indique s'il est « Testée sur Azatoth » ou « Réputée ». La liste est mise à jour depuis GitHub lorsque le système est en ligne ; sinon, la copie intégrée est utilisée. Le téléchargement nécessite une persistance : les modèles sont enregistrés dans `Projets/Modeles`, puis apparaissent parmi les modèles utilisables.

## Contenu du dossier

- `build021/` : scripts et fichiers système de la version 0.2.1.
- `modeles-approuves.json` : liste « IA approuvées ».
- `overlay020/` : fichiers ajoutés au système live (serveur, pages web, configuration FVWM, scripts, démarrage).
- `src/` : sources du serveur Python et des pages web.
- `scripts/` : `build-azatoth8.sh`, `remaster-grow.sh`, scripts chroot.
- `tests/` : scripts de test QEMU.
- `captures/` : captures d'écran des tests.
- `NOTES.md` : notes de construction.

## Reconstruire l'ISO 0.2.1

1. Construire ou télécharger l'ISO précédente `azatoth8-0.2.0.iso` ([MEGA](https://mega.nz/#!61wxWRSL!JLBm36tXreeWL1yziSoS-PKRqbIRMiKljTPerszcSb4)) et la placer dans `/workspace/azatoth8/livraison/azatoth8-0.2.0.iso`.
2. Copier `build021/` vers `/workspace/azatoth8/build021/` et `scripts/remaster-grow.sh` vers `/workspace/azatoth8/sources/remaster-grow.sh`.
3. Créer un dossier `/workspace/azatoth8/build021/iso-ov` vide : l'ISO 0.2.0 contient déjà les modèles.
4. Installer `xorriso`, `squashfs-tools`, `e2fsprogs` et prévoir environ 25 Go d'espace libre. Lancer `bash /workspace/azatoth8/build021/build021.sh` dans un dossier de travail neuf (les dossiers intermédiaires ne doivent pas déjà exister).
5. Résultat : `/workspace/azatoth8/build021/azatoth8-0.2.1.iso`. Le script retire LFM3 et IteraCoder et réduit le système de fichiers.

## Reconstruire l'ISO 0.2.0 (base)

1. Partir de l'ISO `azatoth-0.1.5-mini.iso` (démarrage BIOS + UEFI + Secure Boot déjà signé). Le script attend `/workspace/livraison/azatoth-0.1.5-mini/azatoth-0.1.5-mini.iso`.
2. Placer les 4 fichiers `.gguf` dans `/workspace/azatoth8/modeles/`.
3. Installer `xorriso`, `squashfs-tools`, `e2fsprogs`. Le script utilise `sudo` pour monter l'image.
4. Lancer `./scripts/build-azatoth8.sh` depuis une copie placée comme `/workspace/azatoth8` (les chemins sont dans le script). Résultat : `/workspace/azatoth8/livraison/azatoth8-0.2.0.iso` et son `.sha256`.

La clé privée MOK n'est pas dans ce dépôt et n'est pas nécessaire pour reconstruire : le démarrage signé de l'ISO de base est conservé.

## Problèmes connus

- Téléchargement complet d'un modèle vers la persistance et apparition du modèle dans la liste non testés de bout en bout.
- Installation sur disque et Secure Boot réel non testés sur cette ISO.
- Temps de démarrage sur une vraie clé USB 2 non mesuré (tests sous QEMU sans KVM).
- Discussion avec Gemma vérifiée seulement en partie (génération très lente sous émulation) ; génération de code avec IteraCoder non testée.

## Version précédente

Azatoth 8 version 0.2.0 intégrait les quatre modèles (6 641 614 848 octets). [ISO 0.2.0 sur MEGA](https://mega.nz/#!61wxWRSL!JLBm36tXreeWL1yziSoS-PKRqbIRMiKljTPerszcSb4) — SHA-256 `5e2734ad1f7f1da83f1dbbc7f4c80a47733975f1784cd3c6f6ef935aaa6c80a6`.
