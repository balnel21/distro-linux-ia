> **Azatoth 8 version 0.2.1**: lightweight 1.98 GB ISO. Void Linux distribution with a Windows 95-style FVWM3 desktop and a fixed AI panel on the left. The ISO includes only **GPT-fr small** and **Gemma 3 270M French**. Other models can be downloaded from the built-in **"IA approuvées"** (approved AI) list: LFM3-1.7B, IteraCoder-4B v4, Qwen3.5-4B, Qwen2.5-Coder-7B, Luciole 8B, Qwen3.5-9B and IteraCoder-9B v3. The taskbar is fixed and the clock uses Paris time (Europe/Paris). Downloads: [ISO on MEGA](https://mega.nz/file/egAVhYKC#2LuXaazf0WVm_6sR8fV4Dhkhen2s28SlXx_bNyA403s) or [GitHub release v0.2.1](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1). Size: 1,978,925,056 bytes. SHA-256: `d1ebee3a028ea61bcd73eac535294c2da396ac6a0dbc277a157b5201ec86dfd0`. Sources and build instructions: [azatoth8/](azatoth8/). Not yet tested: downloading a model to persistent storage, installation to disk and Secure Boot; boot time from a real USB 2 drive has not been measured. Previous version: [Azatoth 8 0.2.0 on MEGA](https://mega.nz/#!61wxWRSL!JLBm36tXreeWL1yziSoS-PKRqbIRMiKljTPerszcSb4).

# Mini IA Code 0.1.6.1 (Debian 12) — OBSOLETE / OBSOLÈTE

> ⚠️ **OBSOLETE — Mini IA Code (Debian).** Kept for anyone curious who wants to try the early versions. Use [Azatoth 8](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1) (Void based). The old Debian ISOs and patches have been removed from MEGA; see the [GitHub releases](https://github.com/balnel21/distro-linux-ia/releases) for files still available there.

> ⚠️ **OBSOLÈTE — Mini IA Code (Debian).** Conservé pour les curieux qui veulent tester les premières versions. Utilisez [Azatoth 8](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1) (base Void). Les anciennes ISO et les correctifs Debian ont été retirés de MEGA ; voir les [releases GitHub](https://github.com/balnel21/distro-linux-ia/releases) pour les fichiers encore disponibles.

The following early Debian folders are also obsolete: [debian/](debian/), [scripts/](scripts/), [systeme/](systeme/), [ui/](ui/).


Mini IA Code is a bootable, fully offline Linux distribution for a USB stick, with two local AI models served by **llama.cpp**: **Qwen3.5 4B** for code and **LFM3 1.7B** for conversation. Recommended: **8 GB RAM**. It boots in BIOS and in UEFI with **Secure Boot enabled**, and can be installed on the whole disk or alongside Windows.

- [Guide d'installation en français](GUIDE-INSTALLATION-FR.md)
- [Installation guide in English](INSTALL-GUIDE-EN.md)
- [Sources et reconstruction complète Debian 0.1.6.1](debian/)
- [Outil de remastering (remaster.sh)](tools/README-REMASTER.md)
- [Release v0.1.6.1](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.1.6.1)

L'ISO complète de Mini IA Code 0.1.6.1 est disponible **uniquement sur MEGA** (dossier « Linux Azatoth »). / The full Mini IA Code 0.1.6.1 ISO is available **only on MEGA** ("Linux Azatoth" folder).
- [Télécharger l'ISO 0.1.6.1 sur MEGA (4,43 Gio)](https://mega.nz/#!qgAElb6R!fqBqFoSGTmzAj9znpyszBilujbYCEB-9rUrQVYZaZWQ)
- [Télécharger le fichier .sha256 sur MEGA](https://mega.nz/#!Wl4jxIyS!dP6HK7G_KSpJPPvx93sO09Jvg3vRC6JVmpUubxyZFbs) — SHA-256 : `dd81b4189d62e76f8b7f90cc8505ff52e4b927e4e5513d76ba302043c0fdc070`
- *(L'ancienne ISO 0.1.5 a été supprimée de MEGA ; la 0.1.6.1 intègre directement le correctif 01 Bluetooth, le correctif d'extinction et l'accélération du démarrage.)*

**Reconstruire l'ISO 0.1.6.1 depuis zéro** : tout le nécessaire (configuration `live-build`, hooks, listes de paquets, 150 micrologiciels Bluetooth et script autonome `debian/scripts/construire-iso-0.1.6.1.sh`) est dans [`debian/`](debian/).

**Édition légère (2 Go de RAM)** : [Azatoth](azatoth/GUIDE-INSTALLATION-AZATOTH-FR.md) — [Azatoth installation guide (EN)](azatoth/INSTALL-GUIDE-AZATOTH-EN.md).
