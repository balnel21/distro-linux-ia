# Azatoth 8 version 0.2.0

Azatoth 8 est une distribution Linux live (base Void Linux d'Azatoth mini) pensée pour un PC avec 8 Go de mémoire. Elle démarre depuis une clé USB sans toucher à Windows.

- ISO : `azatoth8-0.2.0.iso` — 6 641 614 848 octets (6,2 Go)
- SHA-256 : `5e2734ad1f7f1da83f1dbbc7f4c80a47733975f1784cd3c6f6ef935aaa6c80a6`
- Téléchargement : [télécharger l'ISO sur MEGA](https://mega.nz/#!61wxWRSL!JLBm36tXreeWL1yziSoS-PKRqbIRMiKljTPerszcSb4)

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

Les modèles sont des fichiers séparés, non compressés, dans le dossier `/models` de l'ISO.

| Modèle | Fichier | Source |
|---|---|---|
| GPT-fr small Q8_0 (phrase d'accueil seulement) | `gpt-fr-cased-small-Q8_0.gguf` | converti depuis le modèle GPT-fr small d'origine (la sortie d'accueil étant incohérente, une phrase fixe est affichée) |
| Gemma 3 270M français Q8_0 (discussion au démarrage) | `gemma3-270m-it-french-book-conversation-v1-q8_0.gguf` | https://huggingface.co/Volko76/Gemma3-270m-IT-french-book-conversation-v1-Q8_0-GGUF |
| LFM3 1.7B heretic Q4_K_M | `LFM3-1.7B-OPUS55-FRONTEND-CODER-heretic-Q4_K_M.gguf` | repris de l'ISO Azatoth 0.1.5 mini |
| IteraCoder 4B v4 Q6_K | `IteraCoder-4B-v4-Q6_K.gguf` | https://huggingface.co/IteraCompute/IteraCoder-4B-v4-GGUF |

Au démarrage, Gemma 3 270M français est chargé pour la discussion. Aucun changement automatique : on choisit le modèle dans le sélecteur, qui grise ceux trop gros pour la mémoire détectée. « Télécharger d'autres modèles » propose Qwen3.5-4B Q6_K et Qwen2.5-Coder-7B Q4_K_M (Hugging Face), seulement avec une persistance.

## Contenu du dossier

- `overlay020/` : fichiers ajoutés au système live (serveur, pages web, configuration FVWM, scripts, démarrage).
- `src/` : sources du serveur Python et des pages web.
- `scripts/` : `build-azatoth8.sh`, `remaster-grow.sh`, scripts chroot.
- `tests/` : scripts de test QEMU.
- `captures/` : captures d'écran des tests.
- `NOTES.md` : notes de construction.

## Reconstruire l'ISO

1. Partir de l'ISO `azatoth-0.1.5-mini.iso` (démarrage BIOS + UEFI + Secure Boot déjà signé). Le script attend `/workspace/livraison/azatoth-0.1.5-mini/azatoth-0.1.5-mini.iso`.
2. Placer les 4 fichiers `.gguf` dans `/workspace/azatoth8/modeles/`.
3. Installer `xorriso`, `squashfs-tools`, `e2fsprogs`. Le script utilise `sudo` pour monter l'image.
4. Lancer `./scripts/build-azatoth8.sh` depuis une copie placée comme `/workspace/azatoth8` (les chemins sont dans le script). Résultat : `/workspace/azatoth8/livraison/azatoth8-0.2.0.iso` et son `.sha256`.

La clé privée MOK n'est pas dans ce dépôt et n'est pas nécessaire pour reconstruire : le démarrage signé de l'ISO de base est conservé.

## Problèmes connus

- La barre des tâches affiche « AzBar » et « [AzBarTime] » au lieu de la liste des fenêtres et de l'heure.
- L'horloge du panneau est en UTC.
- Temps de démarrage sur une vraie clé USB 2 non mesuré (tests sous QEMU sans KVM : bureau prêt vers 222 s sur l'horloge de la VM).
- Installation sur disque, persistance et Secure Boot réel non retestés sur cette ISO.
- Discussion avec Gemma vérifiée seulement en partie (génération très lente sous émulation) ; génération de code avec IteraCoder non testée.
