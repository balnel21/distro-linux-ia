> ⚠️ **OBSOLÈTE — Mini IA Code (Debian).** Conservé pour les curieux qui veulent tester les premières versions. Utilisez [Azatoth 8](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1) (base Void). Les anciennes ISO et les correctifs Debian ont été retirés de MEGA ; voir les [releases GitHub](https://github.com/balnel21/distro-linux-ia/releases) pour les fichiers encore disponibles.

> **Édition légère (2 Go de RAM)** : pour **Azatoth mini** (Void Linux + IceWM + llama.cpp), voir le [Guide d'installation Azatoth (FR)](azatoth/GUIDE-INSTALLATION-AZATOTH-FR.md).

# Guide d'installation de Mini IA Code 0.1.6.1

Mini IA Code est une mini distribution Linux (Debian 12) avec une IA de programmation en français, qui fonctionne **hors ligne**. Ce guide explique, pas à pas, comment la mettre sur une clé USB, démarrer dessus, et éventuellement l'installer sur le disque dur.

La version 0.1.6.1 est prévue pour les PC avec **8 Go de RAM**. Elle contient deux IA locales, servies par **llama.cpp** :

- **Qwen3.5 4B** pour le code ;
- **LFM3 1.7B** pour la discussion.

Un seul modèle est chargé à la fois.

## Ce qu'il te faut

Configuration minimale :

- Un PC 64 bits (amd64), en BIOS ou en UEFI.
- Une clé USB d'au moins **8 Go** (16 Go conseillés), car l'ISO fait 4,7 Go. **Tout le contenu de la clé sera effacé.**
- Environ 5 Go d'espace disque pour télécharger l'ISO (4,7 Go).

RAM : **4 Go** en config difficile (Discussion seulement), **6 Go** en config minimale (Code), **8 Go recommandés**. Détails dans la [fiche produit](debian/CONFIG-REQUISE-FR.md).

Configuration recommandée :

- **8 Go de RAM**.
- Une clé USB de 16 Go ou plus, surtout pour utiliser la persistance et garder tes projets.

Mémoire mesurée dans une machine virtuelle de 8 Go :

- Environ **1,2 Go** utilisés au repos, juste après le démarrage.
- **llama-server** : environ **2,9 à 3,0 Go** avec Qwen3.5 4B (Code), et environ **1,2 Go** avec LFM3 1.7B (Discussion). Un seul modèle est chargé à la fois.

**Secure Boot peut rester activé** : Mini IA Code 0.1.6.1 démarre avec la chaîne signée de Debian (shim signé par Microsoft, puis GRUB signé par Debian). Aucune clé n'est à enregistrer.

## 1. Télécharger l'ISO

L'ISO complète de Mini IA Code 0.1.6.1 est disponible **uniquement sur MEGA**, dans le dossier **Linux Azatoth** :

- `mini-ia-code-0.1.6.1.iso`

Sur GitHub (dépôt `balnel21/distro-linux-ia`, rubrique *Releases*, version `v0.1.6.1`), tu trouves seulement :

- `mini-ia-code-0.1.6.1.iso.sha256` : l'empreinte SHA256 de l'ISO ;
- `verifier-mini-ia-code-0.1.6.bat` : un script Windows qui vérifie l'ISO ;
- `mini-ia-code-0.1.6-sources.zip` : les sources et les guides.

**[Télécharger mini-ia-code-0.1.6.1.iso depuis MEGA](https://mega.nz/#!qgAElb6R!fqBqFoSGTmzAj9znpyszBilujbYCEB-9rUrQVYZaZWQ)**

## 2. Vérifier l'ISO

Sous Windows, mets `mini-ia-code-0.1.6.1.iso` et `verifier-mini-ia-code-0.1.6.bat` dans le **même dossier**, puis double-clique sur le .bat. Il affiche l'empreinte attendue et celle du fichier : **OK** si l'ISO est intacte.

Sous Linux ou macOS :

```
sha256sum mini-ia-code-0.1.6.1.iso
```

Compare le résultat avec le contenu de `mini-ia-code-0.1.6.1.iso.sha256`.

SHA256 de `mini-ia-code-0.1.6.1.iso` (4 744 806 400 octets) :

```
dd81b4189d62e76f8b7f90cc8505ff52e4b927e4e5513d76ba302043c0fdc070
```

## 3. Écrire l'ISO sur la clé USB

### Option A : Rufus en mode DD (la plus simple)

1. Télécharge Rufus sur https://rufus.ie et lance-le.
2. Dans **Périphérique**, choisis ta clé USB.
3. Clique sur **SÉLECTION** et choisis `mini-ia-code-0.1.6.1.iso`.
4. Clique sur **DÉMARRER**. Si Rufus demande le mode d'écriture, choisis **Écrire en mode image DD**.
5. Accepte l'effacement de la clé et attends la fin.

Avec cette option, la clé fonctionne, mais **les projets enregistrés sont perdus quand on éteint le PC**.

### Option B : Rufus en mode ISO avec persistance (pour garder ses projets)

1. Dans Rufus, choisis la clé et l'ISO comme ci-dessus.
2. Si un curseur **« Taille de la partition persistante »** est proposé, règle-le (par exemple 4 Go ou plus).
3. Clique sur **DÉMARRER** et choisis **Écrire en mode image ISO** (pas DD), sinon la persistance n'est pas créée.
4. Rufus crée une partition nommée `persistence`. Mini IA Code démarre avec l'option `persistence`, donc les projets enregistrés sont conservés après un redémarrage.

### Option C : Ventoy

1. Installe Ventoy sur la clé (https://www.ventoy.net, `Ventoy2Disk.exe` sous Windows).
2. Copie `mini-ia-code-0.1.6.1.iso` sur la clé, comme un fichier ordinaire.
3. Démarre sur la clé et choisis l'ISO dans le menu Ventoy.

Pour la persistance avec Ventoy, voir la section « Garder ses applications » du README-FR.md.

### Sous Linux

```
sudo dd if=mini-ia-code-0.1.6.1.iso of=/dev/sdX bs=4M status=progress conv=fsync
```

Remplace `/dev/sdX` par ta clé (vérifie bien la lettre : tout son contenu sera effacé).

## 4. Démarrer le PC sur la clé

1. Laisse la clé branchée et redémarre le PC.
2. Juste au démarrage, appuie plusieurs fois sur la touche du **menu de démarrage** : souvent **F12**, **F8**, **F11**, **Échap** ou **Suppr** selon la marque (Dell : F12, HP : F9 ou Échap, Lenovo : F12, Asus : Échap ou F8, Acer : F12).
3. Choisis la clé USB dans la liste. En UEFI, choisis l'entrée **UEFI** de la clé si les deux sont proposées.
4. **Secure Boot** peut rester activé. Il n'y a aucune clé à enregistrer : shim et GRUB sont ceux de Debian, déjà reconnus par les PC Secure Boot.

Pour revenir à Windows : éteins le PC, retire la clé, rallume.

## 5. Premier démarrage

1. Le menu de démarrage de Mini IA Code s'affiche. Laisse **« Live system (amd64) »** sélectionné et appuie sur **Entrée**.
2. Le démarrage peut prendre quelques minutes, surtout sur une clé USB lente.
3. L'**Atelier IA Code** s'ouvre en plein écran : l'IA et l'éditeur de code à gauche, le **Bureau** à droite.
4. Attends que l'état indique **« IA prête »** avant de lui demander une application.

### Enregistrer une application

- Dans la fenêtre du code, clique sur **« 💾 Enregistrer sur le Bureau »**, ou appuie sur **Ctrl+S**.
- Si le projet n'a pas encore de nom, un nom est demandé.
- L'application apparaît alors sous forme d'icône sur le Bureau. Double-clique dessus pour la lancer ; elle s'ouvre dans une fenêtre, avec un bouton **« ✕ Fermer »** (ou la touche Échap).

Sans persistance (option A), les applications enregistrées disparaissent à l'extinction. Avec la persistance (option B), elles sont toujours là après un redémarrage.

## Utilisation

**Modes de l'IA** : dans le panneau de l'IA, trois boutons choisissent le modèle :

- **Code** : Qwen3.5 4B, pour écrire ou corriger du HTML, du CSS et du JavaScript.
- **Discussion** : LFM3 1.7B, pour poser des questions et discuter.
- **Automatique** : le mode par défaut. Une demande de code utilise le modèle de code, une question de discussion utilise le modèle de discussion. Le changement de modèle prend quelques secondes.

**Testeur de code** : l'icône **Testeur de code** est toujours présente sur le Bureau. Elle ouvre l'aperçu du code et les erreurs JavaScript dans une application de bureau à part, que tu peux fermer. Le bouton **« Tester le code »** du panneau de l'IA l'ouvre aussi.

**Presse-papier CopyQ** : CopyQ démarre automatiquement et garde l'historique des 100 derniers éléments copiés. Ouvre le terminal avec **Ctrl+Alt+T** et tape `copyq show` pour afficher cet historique. Choisis un élément pour le remettre dans le presse-papier, puis colle-le avec **Ctrl+V**.

**Icônes toujours présentes sur le Bureau**

- **Traitement de texte** : un petit éditeur de texte avec gras, italique, souligné, titres, listes, alignement et taille du texte.
  - **Nouveau** : commence un document vide.
  - **Ouvrir** : affiche les documents du dossier Documents et en ouvre un.
  - **Enregistrer** (ou **Ctrl+S**) : enregistre le document dans Documents ; un nom est demandé s'il n'en a pas.
  - **Transformer en application** : enregistre le document comme application, avec sa propre icône sur le Bureau.
  - **✕ Fermer** : ferme la fenêtre.
- **Documents** : ouvre une fenêtre qui liste les documents du traitement de texte.
- **Applications** : contient les applications retirées du Bureau.
- **Corbeille** : une application ou un document supprimé y est déplacé. Ouvre-la pour **Restaurer** un élément ou **Vider la corbeille**.

**Épingler une application** : clic droit sur l'icône d'une application, puis **« Retirer du Bureau »** (elle reste dans le dossier Applications) ou **« Épingler au Bureau »**.

**Copier / coller** : **Ctrl+C**, **Ctrl+X** et **Ctrl+V** fonctionnent dans tout le système, d'une application à l'autre : traitement de texte, discussion avec l'IA, éditeur de code, testeur de code et fenêtres des applications. Un clic droit affiche le menu **Couper / Copier / Coller**.

**Fermer les fenêtres** : chaque fenêtre (traitement de texte, dossiers, applications, testeur) a un bouton **« ✕ Fermer »**. Le panneau de l'IA, lui, ne peut jamais être fermé : on peut seulement le réduire avec **« ◀ Réduire »** et le rouvrir avec **« ✦ IA »**.

**Clavier** : en haut du panneau de l'IA, le sélecteur **⌨** permet de choisir **AZERTY (fr)**, **QWERTY (us)** ou **Español (es)**. **Alt+Maj** passe aussi d'une disposition à l'autre. Le choix est conservé après un redémarrage (avec la persistance).

Tout est rangé dans le dossier des projets, donc conservé avec la persistance.

## 6. Installer Mini IA Code sur le disque dur (facultatif)

La clé USB suffit pour utiliser Mini IA Code sans modifier le PC. Si tu veux l'installer sur le disque :

1. Démarre sur la clé et, dans le menu de démarrage, choisis **« Installer Mini IA Code sur ce PC »**.
2. L'installateur demande le mode :
   - **« Utiliser tout le disque »** : **tout le contenu du disque est effacé**, Windows et fichiers compris. Pour un PC dédié.
   - **« Installer à côté de Windows »** : Windows est conservé. Sa partition est réduite pour faire de la place, et au démarrage un menu propose **Mini IA Code** ou **Windows**.
3. Suis les questions à l'écran et confirme seulement quand tu es sûr du disque choisi.
4. À la fin, redémarre et retire la clé.

Tu peux aussi lancer l'installateur depuis le Bureau avec **Ctrl+Alt+I**.

Une fois installé, le compte est : utilisateur `ia`, mot de passe `live`.

En UEFI, l'installation complète écrit le chargeur de démarrage signé et une copie de secours dans `EFI/BOOT`, avec son fichier `grub.cfg`, pour que le disque démarre même si le micrologiciel n'a pas d'entrée de démarrage enregistrée. L'installation à côté de Windows ne touche pas à `EFI/BOOT`, qui peut être utilisé par Windows : elle ajoute seulement l'entrée de démarrage **MiniIACode**.

### Précautions pour installer à côté de Windows

- **Fais une sauvegarde** de tes fichiers importants avant toute installation.
- Si **BitLocker** est activé, récupère ta **clé de récupération BitLocker** (compte Microsoft : https://account.microsoft.com/devices/recoverykey) et désactive BitLocker avant l'installation. Sinon la partition Windows ne pourra pas être réduite, et Windows pourra demander cette clé au démarrage.
- **Désactive le démarrage rapide** de Windows : Panneau de configuration → Options d'alimentation → « Choisir l'action des boutons d'alimentation » → décoche « Activer le démarrage rapide ». Puis **arrête** Windows complètement.
- Laisse au moins **8 Go**, plutôt **20 Go**, de place libre pour Mini IA Code.
- Après la réduction de la partition Windows, Windows peut lancer une vérification du disque (**chkdsk**) à son premier démarrage : c'est normal, laisse-le finir.
- Démarre la clé dans le même mode (UEFI ou BIOS) que Windows.

## Limites connues

- Les démarrages et l'installation ont été testés en machine virtuelle (QEMU) : live en BIOS, live en UEFI avec Secure Boot activé, et installation complète sur un disque vierge en UEFI avec Secure Boot activé, puis démarrage du disque installé sans la clé. L'installation à côté de Windows et l'installation sur un vrai PC n'ont pas été testées.
- Le testeur de code peut afficher une erreur JavaScript venant de son exemple de départ quand on remplace le HTML : c'est seulement cosmétique.
- En cas de doute, utilise la clé USB : elle ne modifie jamais le disque dur.

---

## Reconstruire l'ISO depuis les sources

L'ISO prête à l'emploi est disponible uniquement sur MEGA (dossier « Linux Azatoth » ; l'ancienne ISO 0.1.5 en a été retirée). Si tu souhaites reconstruire l'ISO 0.1.6.1 toi-même de zéro sur Debian 12 (amd64), le dépôt GitHub contient la configuration `live-build` complète et le script autonome :

```bash
./debian/scripts/construire-iso-0.1.6.1.sh --preflight
sudo ./debian/scripts/construire-iso-0.1.6.1.sh
```

Voir [`debian/README.md`](debian/README.md) pour les détails (téléchargement automatique des modèles Hugging Face avec vérification SHA-256 et `llama.cpp` `b13876`).
