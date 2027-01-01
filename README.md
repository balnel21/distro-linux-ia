# Mini IA Code 0.1.6.1 (Debian 12)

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
