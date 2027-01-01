# Configuration requise — Mini IA Code 0.1.5 (Debian)

| | RAM | Ce qui fonctionne |
|---|---|---|
| **Minimum** | **4 Go** | Mode **Discussion** (LFM3 1.7B) uniquement. Le mode Code peut démarrer mais sera très lent, voire bloqué. |
| **Minimum pour coder** | **6 Go** | Modes **Code** (Qwen3.5 4B), Discussion et Automatique. |
| **Recommandé** | **8 Go** | Tout, avec de la marge pour le navigateur, l'éditeur et l'outil de test. |

## Pourquoi ces chiffres
Mesures dans une machine virtuelle (contexte de 4 096 tokens, un seul modèle chargé à la fois) :

- Système seul au repos : environ **1,2 Go**.
- LFM3 1.7B (Discussion) : environ **1,2 Go**, soit environ **2,4 Go** au total.
- Qwen3.5 4B (Code) : **2,9 à 3,6 Go**, soit environ **4,2 à 4,8 Go** au total.

## Le reste de la configuration
- Processeur : PC 64 bits (amd64), 4 cœurs avec AVX2 conseillés pour une bonne vitesse de l'IA.
- Démarrage : BIOS ou UEFI. Le **Secure Boot peut rester activé**.
- Clé USB : **16 Go minimum** (l'ISO fait 4,7 Go). Une clé USB 3.0 est conseillée.
- Installation sur disque : 20 Go libres conseillés (un SSD, c'est mieux).
