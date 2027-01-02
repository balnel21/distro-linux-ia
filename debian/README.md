> ⚠️ **OBSOLÈTE — Mini IA Code (Debian).** Conservé pour les curieux qui veulent tester les premières versions. Utilisez [Azatoth 8](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1) (base Void). Les anciennes ISO et les correctifs Debian ont été retirés de MEGA ; voir les [releases GitHub](https://github.com/balnel21/distro-linux-ia/releases) pour les fichiers encore disponibles.

> ⚠️ **OBSOLETE — Mini IA Code (Debian).** Kept for anyone curious who wants to try the early versions. Use [Azatoth 8](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1) (Void based). The old Debian ISOs and patches have been removed from MEGA; see the [GitHub releases](https://github.com/balnel21/distro-linux-ia/releases) for files still available there.

# Mini IA Code 0.1.6.1 (Debian 12) — sources et reconstruction complète

Sources complètes permettant de **reconstruire l'ISO Mini IA Code 0.1.6.1 de zéro** avec `live-build`.

L'ISO prête à l'emploi n'est disponible que sur MEGA (dossier « Linux Azatoth ») :
- [Télécharger mini-ia-code-0.1.6.1.iso sur MEGA (4,43 Gio)](https://mega.nz/#!qgAElb6R!fqBqFoSGTmzAj9znpyszBilujbYCEB-9rUrQVYZaZWQ)
- [mini-ia-code-0.1.6.1.iso.sha256 sur MEGA](https://mega.nz/#!Wl4jxIyS!dP6HK7G_KSpJPPvx93sO09Jvg3vRC6JVmpUubxyZFbs) — SHA-256 : `dd81b4189d62e76f8b7f90cc8505ff52e4b927e4e5513d76ba302043c0fdc070`
- *(Note : l'ISO 0.1.5 a été retirée de MEGA.)*

## Contenu

- `scripts/construire-iso-0.1.6.1.sh` : script autonome de construction de l'ISO 0.1.6.1 avec `live-build`.
  - Télécharge automatiquement depuis Hugging Face (avec vérification SHA-256) les deux modèles GGUF s'ils ne sont pas déjà en cache :
    - `Qwen3.5-4B-Q4_K_M.gguf` (`unsloth/Qwen3.5-4B-GGUF`, SHA-256 `00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4`)
    - `LFM3-1.7B-Q4_K_M.gguf` (`LiquidAI/LFM3-1.7B-GGUF`, SHA-256 `3793e1e6e2266919d6e015287221b41100175a98eddaba92e111aed3b05c93c4`)
  - Télécharge ou compile `llama.cpp` (version épinglée `b13876`) s'il n'est pas déjà présent.
  - Applique toute la configuration 0.1.6.1 (correctif extinction/sudoers, pré-génération locale `fr_FR.UTF-8` / fuseau `Europe/Paris` / clavier `AZERTY fr`, masquage des services inutiles hors ligne, paramètres de boot `noeject noprompt live-config.nocomponents=...`, et 150 micrologiciels Bluetooth `firmware-nonfree 20250410-2`).
- `config/` : configuration `live-build` complète (`package-lists/`, `hooks/normal/0900-mini-ia.hook.chroot`, `hooks/normal/0950-menu-install.hook.binary`, `includes.chroot/` incluant `/opt/ia-code`, `/usr/local/bin`, `/etc`, et `/usr/lib/firmware`).
- `GUIDE-INSTALLATION-FR.md`, `INSTALL-GUIDE-EN.md` : guides d'installation.
- `../tools/remaster.sh` : outil de remastering rapide d'une ISO existante (avec `--no-preserve=ownership`).

## Reconstruire l'ISO 0.1.6.1 de zéro

Sur une machine Debian 12 (amd64) disposant d'au moins 25 Go libres et de `live-build` (`sudo apt install live-build curl coreutils`) :

```bash
# 1. Vérification préalable (outils, config, cache modèles)
./debian/scripts/construire-iso-0.1.6.1.sh --preflight

# 2. Construction complète de l'ISO
sudo ./debian/scripts/construire-iso-0.1.6.1.sh
```

Variables d'environnement optionnelles : `MODELES` (cache GGUF), `LLAMA` (dossier `llama-server`), `TRAVAIL` (dossier temporaire `live-build`), `SORTIE` (dossier de destination de l'ISO).

Moteur : **llama.cpp** (`b13876`). Modèles : **Qwen3.5 4B** (code) et **LFM3 1.7B** (discussion), un seul chargé à la fois, modes Code / Discussion / Automatique.  
Démarrage : BIOS, UEFI et UEFI Secure Boot (shim et GRUB signés par Debian).
