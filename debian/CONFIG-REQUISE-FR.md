# Mini IA Code 0.1.5 — Fiche produit

Mini distribution Linux (Debian 12) avec une IA de programmation en français, **100 % hors ligne**. Elle démarre depuis une clé USB sans toucher à Windows, et peut aussi s'installer sur le disque.

- **IA de code** : Qwen3.5 4B. **IA de discussion** : LFM3 1.7B. Un seul modèle chargé à la fois, avec les modes Code, Discussion et Automatique.
- Outil de test du code dans sa propre fenêtre, éditeur, copier-coller partout (CopyQ).
- **Secure Boot** : fonctionne en restant activé.
- Téléchargement : ISO de 4,7 Go, disponible sur MEGA.

## Configuration requise

| | Config difficile | Config minimale | Config recommandée |
|---|---|---|---|
| **Usage** | Discussion seulement | Code + discussion | Code + discussion, confortable |
| **RAM** | 4 Go | 6 Go | 8 Go ou plus |
| **Processeur** | 64 bits (amd64), 2 cœurs | 64 bits, 4 cœurs | 64 bits, 4 cœurs ou plus avec AVX2 (Ryzen, Intel Core récent) |
| **Clé USB** | 8 Go | 8 Go | 16 Go ou plus, USB 3.0 |
| **Disque (si installation)** | 15 Go | 15 Go | 20 Go ou plus, SSD |
| **Démarrage** | BIOS ou UEFI | BIOS ou UEFI | UEFI, Secure Boot activé ou non |

**Config difficile** : le mode Discussion fonctionne normalement. Le mode Code peut démarrer mais sera très lent, voire bloqué, faute de mémoire.

**Clé de 8 Go** : l'ISO prend 4,7 Go, il reste environ 2,5 Go pour sauvegarder tes projets, ce qui suffit largement pour des applis web.

## D'où viennent ces chiffres
Mesures dans une machine virtuelle de 8 Go (contexte de 4 096 tokens) :

- système seul au repos : environ 1,2 Go,
- avec LFM3 1.7B (Discussion) : environ 2,4 Go au total,
- avec Qwen3.5 4B (Code) : environ 4,2 à 4,8 Go au total.
