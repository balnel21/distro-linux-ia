> **Nouvelle édition légère (2 Go RAM)** : pour **Azatoth 0.1.3 mini** (Void Linux + IceWM + llama.cpp), voir le [Guide d'installation Azatoth 0.1.3 mini (FR)](azatoth/GUIDE-INSTALLATION-AZATOTH-FR.md).

# Guide d'installation de Mini IA Code (v0.1.2)

Mini IA Code est une mini distribution Linux (Debian 12) avec une IA de programmation en français, qui fonctionne **hors ligne**. Ce guide explique, pas à pas, comment la mettre sur une clé USB, démarrer dessus, et éventuellement l'installer sur le disque dur.

## Ce qu'il te faut

- Un PC Windows (les étapes Rufus sont décrites pour Windows).
- Une clé USB d'au moins **8 Go** (16 Go conseillé si tu veux garder tes projets). **Tout le contenu de la clé sera effacé.**
- Environ 3 Go d'espace disque pour télécharger les fichiers.

## 1. Télécharger les fichiers

Sur la page de la version v0.1.2 de GitHub (dépôt `balnel21/distro-linux-ia`, rubrique *Releases*), télécharge :

- `mini-ia-code-v0.1.2.iso.001`
- `mini-ia-code-v0.1.2.iso.002`
- `assembler-v0.1.2.bat`

Mets les 3 fichiers dans le **même dossier**.

## 2. Assembler l'ISO avec le fichier .bat

1. Double-clique sur `assembler-v0.1.2.bat`.
2. Il recolle les deux morceaux et crée `mini-ia-code-v0.1.2.iso`.
3. Il affiche ensuite l'empreinte **SHA256** de l'ISO et l'empreinte attendue. **Les deux doivent être identiques.** Si elles sont différentes, un téléchargement est incomplet : retélécharge les morceaux et recommence.

Sous Linux ou macOS, sans le .bat :

```
cat mini-ia-code-v0.1.2.iso.001 mini-ia-code-v0.1.2.iso.002 > mini-ia-code-v0.1.2.iso
sha256sum mini-ia-code-v0.1.2.iso
```

## 3. Écrire l'ISO sur la clé USB

### Option A : Rufus en mode DD (la plus simple)

1. Télécharge Rufus sur https://rufus.ie et lance-le.
2. Dans **Périphérique**, choisis ta clé USB.
3. Clique sur **SÉLECTION** et choisis `mini-ia-code-v0.1.2.iso`.
4. Clique sur **DÉMARRER**. Si Rufus demande le mode d'écriture, choisis **Écrire en mode image DD**.
5. Accepte l'effacement de la clé et attends la fin.

Avec cette option, la clé fonctionne, mais **les projets enregistrés sont perdus quand on éteint le PC**.

### Option B : Rufus en mode ISO avec persistance (pour garder ses projets)

1. Dans Rufus, choisis la clé et l'ISO comme ci-dessus.
2. Si un curseur **« Taille de la partition persistante »** est proposé, règle-le (par exemple 4 Go ou plus).
3. Clique sur **DÉMARRER** et choisis **Écrire en mode image ISO** (pas DD), sinon la persistance n'est pas créée.
4. Rufus crée une partition nommée `persistence`. Mini IA Code démarre avec l'option `persistence`, donc les projets enregistrés sont conservés après un redémarrage.

> **Attention :** les clés écrites avec la **v0.1.0** n'utilisaient jamais la partition persistante, même si Rufus l'avait créée. Il faut **réécrire la clé avec la v0.1.2** pour que les projets soient conservés.

### Option C : Ventoy

1. Installe Ventoy sur la clé (https://www.ventoy.net, `Ventoy2Disk.exe` sous Windows).
2. Copie `mini-ia-code-v0.1.2.iso` sur la clé, comme un fichier ordinaire.
3. Démarre sur la clé et choisis l'ISO dans le menu Ventoy.

Pour la persistance avec Ventoy, voir la section « Garder ses applications » du README-FR.md.

### Sous Linux

```
sudo dd if=mini-ia-code-v0.1.2.iso of=/dev/sdX bs=4M status=progress conv=fsync
```

Remplace `/dev/sdX` par ta clé (vérifie bien la lettre : tout son contenu sera effacé).

## 4. Démarrer le PC sur la clé

1. Laisse la clé branchée et redémarre le PC.
2. Juste au démarrage, appuie plusieurs fois sur la touche du **menu de démarrage** : souvent **F12**, **F8**, **F11**, **Échap** ou **Suppr** selon la marque (Dell : F12, HP : F9 ou Échap, Lenovo : F12, Asus : Échap ou F8, Acer : F12).
3. Choisis la clé USB dans la liste.
4. Si le PC refuse de démarrer sur la clé, désactive **Secure Boot** dans le BIOS/UEFI (touche Suppr ou F2 au démarrage).

Pour revenir à Windows : éteins le PC, retire la clé, rallume.

## 5. Premier démarrage

1. Le menu de démarrage de Mini IA Code s'affiche. Laisse **« Live system (amd64) »** sélectionné et appuie sur **Entrée**.
2. Le démarrage peut prendre quelques minutes, surtout sur une clé USB lente.
3. L'**Atelier IA Code** s'ouvre en plein écran : l'IA et l'éditeur de code à gauche, le **Bureau** à droite.
4. Attends que l'état indique que l'IA est prête avant de lui demander une application.

### Enregistrer une application

- Dans la fenêtre du code, clique sur **« 💾 Enregistrer sur le Bureau »**, ou appuie sur **Ctrl+S**.
- Si le projet n'a pas encore de nom, un nom est demandé.
- L'application apparaît alors sous forme d'icône sur le Bureau. Double-clique dessus pour la lancer ; elle s'ouvre dans une fenêtre, avec un bouton **« ✕ Fermer »** (ou la touche Échap).

Sans persistance (option A), les applications enregistrées disparaissent à l'extinction. Avec la persistance (option B), elles sont toujours là après un redémarrage.

## Utilisation (nouveautés de la v0.1.2)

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

**Copier / coller** : **Ctrl+C**, **Ctrl+X** et **Ctrl+V** fonctionnent dans le traitement de texte, la discussion avec l'IA, l'éditeur de code et les fenêtres des applications, et d'une fenêtre à l'autre. Un clic droit dans ces zones affiche le menu **Couper / Copier / Coller**.

**Fermer les fenêtres** : chaque fenêtre (traitement de texte, dossiers, applications) a un bouton **« ✕ Fermer »**. Le panneau de l'IA, lui, ne peut jamais être fermé : on peut seulement le réduire avec **« ◀ Réduire »** et le rouvrir avec **« ✦ IA »**.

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

### Précautions pour installer à côté de Windows

- **Fais une sauvegarde** de tes fichiers importants avant toute installation.
- Si **BitLocker** est activé, récupère ta **clé de récupération BitLocker** (compte Microsoft : https://account.microsoft.com/devices/recoverykey) et désactive BitLocker avant l'installation. Sinon la partition Windows ne pourra pas être réduite, et Windows pourra demander cette clé au démarrage.
- **Désactive le démarrage rapide** de Windows : Panneau de configuration → Options d'alimentation → « Choisir l'action des boutons d'alimentation » → décoche « Activer le démarrage rapide ». Puis **arrête** Windows complètement.
- Laisse au moins **8 Go**, plutôt **20 Go**, de place libre pour Mini IA Code.
- Après la réduction de la partition Windows, Windows peut lancer une vérification du disque (**chkdsk**) à son premier démarrage : c'est normal, laisse-le finir.
- Démarre la clé dans le même mode (UEFI ou BIOS) que Windows.

## Limites connues

- L'installation a été testée uniquement en machine virtuelle (QEMU), en mode **BIOS**. L'installation en **UEFI n'a pas été testée**, ni sur un vrai PC Windows.
- En cas de doute, utilise la clé USB : elle ne modifie jamais le disque dur.
