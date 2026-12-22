# Tourneo

Pointage pour tournoi maison multidisciplinaire — jeux vidéo et jeux de
table dans la même soirée, chacun noté séparément, cumul en un classement
général.

Sa particularité : un joueur qui ne participe pas à un jeu peut se
déclarer derrière un participant et **hériter de ses points**. Les équipes
se forment au fil de la soirée, avec un plafond de coéquipiers qui force
les noyaux à se dessiner.

Dans un duel, tout le salon choisit qui encourager et touche les points
de son joueur. Chacun peut avoir sa page sur son téléphone, d'un code QR,
y lancer un défi à quelqu'un, et la soirée finit par une remise de prix.

Une page. Aucune dépendance. Aucun compte. Aucune transaction.
Rien ne quitte la maison.

## Utiliser

**Seul, sans téléphones** : ouvrez `tourneo.html`. C'est tout.

**Avec les téléphones de chacun** : double-cliquez sur `tourneo.bat`
(Windows), ou lancez `python3 outils/serveur.py`. L'écran principal
s'ouvre ; dans l'onglet *Joueurs*, un code apparaît à côté de chaque nom.
On le vise avec l'appareil photo, sans rien installer. Il faut Python 3 et
que tout le monde soit sur le même Wi-Fi.

- **La première fois, Windows demande une permission** : autorisez les
  réseaux privés, sinon les téléphones ne trouveront pas l'ordinateur.
- **Une soirée déjà commencée en ouvrant le fichier** se retrouve par
  *Réglages → Exporter*, puis *Importer* dans la nouvelle fenêtre. La
  ligue suit.
- **Les codes n'ouvrent rien ?** Vérifiez que le téléphone n'est pas sur
  un réseau « invité » ou sur ses données cellulaires. Si l'ordinateur a
  plusieurs adresses, l'onglet *Joueurs* propose d'en changer.

Pour l'installer comme application sur un téléphone, servez les trois
fichiers de `dist/` en HTTPS : le service worker et le manifeste feront
le reste.

## Construire

```bash
python3 outils/build.py     # src/ → dist/tourneo.html
node tests/moteur.mjs       # 324 vérifications de régression
python3 tests/relais.py     # 64 vérifications du relais
```

Python 3 et Node suffisent. `cairosvg` et `Pillow` ne sont nécessaires
que pour régénérer les aperçus.

## Structure

```
src/index.html      squelette, avec marqueurs d'injection
src/styles.css      un seul bloc de jetons de couleur en tête
src/js/*.js         concaténés dans l'ordre alphabétique
assets/photos/      26 photos libres de droit, une par jeu préréglé
assets/photos/perso/  vos visuels à vous, ignorés par git
assets/apercus/     29 aperçus composés, embarqués au build
outils/build.py     assemble le fichier unique
outils/serveur.py   relais local entre l'écran principal et les téléphones
tourneo.bat         le même, d'un double-clic sous Windows
outils/generer-apercus.py   régénère les aperçus
tests/moteur.mjs    suite de régression du tournoi
deploiement/        installation sur un serveur et mise à jour automatique
tests/relais.py     suite de régression du relais
dist/               produit, non versionné
```

## Documents

- **CLAUDE.md** — constitution du projet, invariants, règles du tournoi
- **HANDOFF.md** — état, décisions prises, points ouverts
- **DEVELOPMENT_PLAN.md** — suite des travaux, par phases

## Licence et visuels

Chaque jeu des préréglages a sa photo, toutes **libres de droit** : CC0
ou domaine public, sujets génériques, provenance dans
`assets/photos/SOURCES.md`. Les trois pictogrammes restants sont des
dessins originaux. Aucun visuel de jeu sous licence n'est utilisé — ni
jaquette, ni logo, ni personnage — et il ne faut pas en ajouter. Voir
`CLAUDE.md`, invariant n°2.

Pour vos propres visuels, y compris ceux que le dépôt ne peut pas porter :
`assets/photos/perso/`, ignoré par git. Voir son `LISEZMOI.md`.
