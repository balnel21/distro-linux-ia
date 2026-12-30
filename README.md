# Mini IA Code

Mini IA Code est une mini distribution Debian 12 bootable sur clé USB, avec un installateur (disque entier ou à côté de Windows), entièrement hors ligne, avec une IA de code (Ollama + Qwen2.5-Coder 3B) et une interface en français (chat, éditeur, aperçu, bureau d'applications). Le guide complet est dans [README-FR.md](README-FR.md). L'image ISO (≈2,6 Go) n'est pas stockée dans le dépôt ; elle se reconstruit avec `sudo bash scripts/construire-iso.sh` sur Debian.
