# Bord de mer 974

Application de pêche du bord (surfcasting, petite traîne) à La Réunion — vent au bord de l'eau, spots GPS, sorties et prises, communauté.

**Ouvrir l'appli : https://zoogonesnicolas-collab.github.io/Bdm974/** (sur téléphone : menu Partager › « Sur l'écran d'accueil »).

| Dossier | Contenu |
|---|---|
| `app/` | Code de l'application (Expo / React Native : web, iPhone, Android) |
| `web/` | Version web compilée, publiée sur GitHub Pages |
| `pipeline/` | Service horaire : vent Météo-France AROME Outre-mer 2,5 km + stations côtières → `forecast.json` |
| `bathy/` | Génération des isobathes à partir des données Shom (Litto3D, HOMONIM) |
| `supabase/` | Base des membres (tchat, avis, prises partagées, tendances) |

Données : Météo-France (Licence Ouverte), ECMWF via Open-Meteo (CC BY 4.0), Shom (Licence Ouverte), OpenFreeMap/OpenStreetMap, imagerie Esri. Ne pas utiliser pour la navigation.
