# La Table du Dragon

Site web francophone d'aide au jeu pour **Donjons & Dragons 5e** (règles de l'édition 2014). Il permet de créer et de faire évoluer un personnage, puis de jouer avec sa fiche à la table, le tout dans le navigateur.

> Projet communautaire non officiel. Voir la section [Mentions légales](#mentions-légales).

Version actuelle : **V2.0**

## Fonctionnalités

**Fiche de personnage** (`index.html`)
- Création de personnage et montée de niveau, avec multiclassage (prérequis vérifiés, caractéristiques et compteurs cumulés)
- Un seul personnage par fiche, voulu : les PNJ se créent dans la Forge au monstre
- Classe d'armure, points de vie, sauvegardes, compétences, armes, inventaire et argent
- Compteurs et ressources de classe, de sous-classe, de dons et d'objets, remis à zéro aux repos court et long
- Jets de sauvegarde contre la mort, états (badges cliquables), niveau de fatigue, suivi de concentration
- Emplacements de sorts et préparation des sorts
- Page Familier qui s'adapte au personnage (forme sauvage, compagnon, défenseur d'acier, familier)
- Notes de session sous forme de journal (personnages, lieux, quêtes)
- Export et import en JSON, export PDF du grimoire

**Pages de référence**
- **Grimoire du mage dément** : liste et fiches de sorts
- **Le Bazar d'Adhraal** : objets magiques
- **Élixir du dragon fringant** : potions, drogues et recettes, avec filtres par nom, description, ingrédient et kit (alchimiste, empoisonneur, herboriste)
- **Le matos des pégu** : équipement et poids
- **Forge au monstre** et **Compendium** : liste de monstres (`ListeMonstres.json`)

**Carte interactive** (`carte_interactive.html`)
- Tokens importables depuis le Compendium ou depuis la fiche de personnage
- Initiative des joueurs et des monstres, triée et visible de tous
- Rejoindre une session depuis la fiche

## Principes de conception

- Aucune donnée codée en dur dans le HTML : tout vient de fichiers JSON
- Un fichier JSON par type de donnée pour faciliter les corrections
- Charte graphique commune (parchemin, polices médiévales) et bandeau de navigation partagé configuré dans `Asset/JS/site.json`
- Site statique : pas de compilation, pas de dépendance à installer

## Structure du dépôt

```
index.html
Grimoire.html
Objets_Magique.html
elixirs.html
Compendium.html
carte_interactive.html
Asset/
  DATA/
    creation/     classes, historiques, origines, sous-classes
    dons/
    Inventaire/
    Grimoire/     sorts et objets magiques
  Font/
  JS/
    site.json     configuration du bandeau commun
```

Adapter cette arborescence à l'état réel du projet.

## Utilisation

**En ligne** : le site est publié avec GitHub Pages à l'adresse `https://devine-1.github.io/La-Table-du-Dragon/`.

**En local** : les pages chargent des fichiers JSON, donc l'ouverture directe du fichier (`file://`) est bloquée par le navigateur. Lancer un petit serveur local depuis la racine du projet :

```
python -m http.server 8000
```

Puis ouvrir `http://localhost:8000/index.html`.

## Contribuer

Les corrections de données (JSON) et les signalements d'erreurs sont les bienvenus via les issues. Merci de préciser la page concernée et le nom de l'entrée (sort, objet, monstre, classe...).

## Licence

- **Code** (HTML, CSS, JavaScript) : licence MIT, voir le fichier `LICENSE`.
- **Données de jeu** : voir les mentions ci-dessous.

## Mentions légales

© 2027 Devine - Projet communautaire francophone pour Dungeons & Dragons®

Ce projet n'est ni affilié, ni approuvé, ni sponsorisé par Wizards of the Coast. Dungeons & Dragons® et D&D® sont des marques de Wizards of the Coast LLC. Aucune image officielle n'est utilisée.

Le contenu issu du Document de Référence du Système (SRD 5.1) est utilisé sous licence Creative Commons Attribution 4.0 International (CC-BY-4.0).

Polices utilisées : Cinzel Decorative, Cormorant Garamond, IM Fell English, MedievalSharp, Edu NSW ACT Hand, Top Secret Stamp. Elles restent soumises à leurs licences respectives.
