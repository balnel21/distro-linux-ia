> **New lightweight edition (2 GB RAM)**: for **Azatoth 0.1.4 mini** (Void Linux + IceWM + llama.cpp + persistent discussions & KV cache), see the [Azatoth 0.1.4 mini Installation Guide (EN)](azatoth/INSTALL-GUIDE-AZATOTH-EN.md) and [System Requirements (EN)](azatoth/SYSTEM-REQUIREMENTS-AZATOTH-EN.md).

# Mini IA Code

Mini IA Code est une mini distribution Debian 12 bootable sur clé USB, avec un installateur (disque entier ou à côté de Windows), entièrement hors ligne, avec une IA de code (Ollama + Qwen2.5-Coder 3B) et une interface en français (chat, éditeur, aperçu, bureau d'applications). Le guide complet est dans [README-FR.md](README-FR.md). L'image ISO (≈2,6 Go) n'est pas stockée dans le dépôt ; elle se reconstruit avec `sudo bash scripts/construire-iso.sh` sur Debian.
