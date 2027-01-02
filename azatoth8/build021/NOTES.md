# Azatoth 8 version 0.2.1

ISO allégée : livraison/azatoth8-0.2.1.iso

Changements par rapport à 0.2.0 :
- Seuls GPT-fr small et Gemma 3 270M français sont dans /models de l'ISO.
- LFM3 1.7B et IteraCoder 4B v4 sont dans la liste « IA approuvées » du sélecteur, avec Qwen3.5-4B Q6_K, Qwen2.5-Coder-7B Q4_K_M, Luciole 8B Instruct 1.1 Q4_K_M, Qwen3.5-9B Q4_K_M et IteraCoder 9B v3 Q4_K_M.
- Liste décrite par /usr/share/azatoth8/modeles-approuves.json ; au démarrage, une version à jour est cherchée sur GitHub, sinon la copie embarquée est utilisée.
- Les téléchargements vont dans Projets/Modeles (persistance) ; un modèle téléchargé apparaît ensuite parmi les modèles utilisables.
- Barre des tâches : liste des fenêtres réelle (az8-taches), horloge (az8-horloge), zone de notification placée à droite.
- Fuseau Europe/Paris.
- Version 0.2.1 dans l'interface, le serveur et la bannière.
