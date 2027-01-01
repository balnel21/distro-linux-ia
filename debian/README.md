# Mini IA Code 0.1.5 (Debian 12) — sources

Sources de la version Debian de Mini IA Code 0.1.5. L'ISO complète n'est disponible que sur MEGA (dossier « Mini IA Code ») : [télécharger l'ISO](https://mega.nz/file/ylIxnTTC#a1wlD3XZqiafPqxoIVyulG9hPm0reYD5zvt6NDB-5m4).

- `scripts/construire-iso-0.1.5.sh` : construit l'ISO avec live-build (à lancer avec `sudo`). Il attend les deux modèles GGUF dans `/workspace/mini-distro-ia/build-cache-models` (`Qwen3.5-4B-Q4_K_M.gguf`, `LFM3-1.7B-Q4_K_M.gguf`) et llama.cpp (`llama-server`) dans `/workspace/bench-models/r8g/llama-b13876`. Les modèles et les binaires llama.cpp ne sont pas inclus ici.
- `config/` : configuration live-build (listes de paquets, hooks, fichiers du système : installateur, services, interface web dans `opt/ia-code`, CopyQ, Openbox).
- `GUIDE-INSTALLATION-FR.md`, `INSTALL-GUIDE-EN.md` : guides d'installation.

Moteur : llama.cpp. Modèles : Qwen3.5 4B (code) et LFM3 1.7B (discussion), un seul chargé à la fois, modes Code / Discussion / Automatique.
Démarrage : BIOS, UEFI et UEFI Secure Boot (shim et GRUB signés par Debian).
