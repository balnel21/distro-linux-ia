# Mini IA Code 0.1.6 (Debian 12) — sources

Sources de la version Debian de Mini IA Code 0.1.6. L'ISO complète n'est disponible que sur MEGA (dossier « Linux Azatoth ») : [télécharger l'ISO](https://mega.nz/#!Ox4g0apI!bWOm5bQ3ubXhF2HPAwiidDuDU2xfGthBaKpI4iv9ilU).

- `scripts/construire-iso-0.1.5.sh` : construit l'ISO avec live-build (à lancer avec `sudo`). Il attend les deux modèles GGUF dans `/workspace/mini-distro-ia/build-cache-models` (`Qwen3.5-4B-Q4_K_M.gguf`, `LFM3-1.7B-Q4_K_M.gguf`) et llama.cpp (`llama-server`) dans `/workspace/bench-models/r8g/llama-b13876`. Les modèles et les binaires llama.cpp ne sont pas inclus ici.
- `config/` : configuration live-build (listes de paquets, hooks, fichiers du système : installateur, services, interface web dans `opt/ia-code`, CopyQ, Openbox).
- `GUIDE-INSTALLATION-FR.md`, `INSTALL-GUIDE-EN.md` : guides d'installation.

Moteur : llama.cpp. Modèles : Qwen3.5 4B (code) et LFM3 1.7B (discussion), un seul chargé à la fois, modes Code / Discussion / Automatique.
Démarrage : BIOS, UEFI et UEFI Secure Boot (shim et GRUB signés par Debian).

- `correctifs/0.1.6/` : correctif 01 Bluetooth (150 micrologiciels Realtek/Intel/MediaTek/Qualcomm, [archive sur MEGA](https://mega.nz/#!LtxhHQbb!f9JOpaGF7TplKI9AA5EfvHcIgQpz6Cfi9ZP42K0Pxww) et en pièce jointe de la release `v0.1.6`).
