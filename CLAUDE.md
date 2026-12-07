# CLAUDE.md — Tourneo

Constitution du projet. À lire en entier avant toute modification.
Les règles marquées **INVARIANT** ne se changent pas sans instruction
explicite de Fred : elles définissent ce qu'est l'application.

---

## 1. Ce qu'est le projet

Une application de pointage pour tournoi maison multidisciplinaire :
jeux vidéo et jeux de table dans la même soirée, chacun noté séparément,
cumul en un classement général.

Sa particularité, et sa raison d'être, est le **mécanisme d'affiliation** :
un joueur qui ne participe pas à un jeu peut se déclarer derrière un
participant et hériter de ses points. C'est ce qui permet à quelqu'un qui
ne touche pas à Mario Kart de rester dans la course, et c'est ce qui
fabrique des noyaux d'équipe au fil de la soirée.

**Tourneo est le nom de l'application. Ce n'est pas le nom de la soirée.**
`E.nom` porte le nom de l'événement — « Tournoi maison » par défaut,
modifiable dans les réglages — et c'est lui qui s'affiche en gros dans
l'en-tête et sur le téléviseur. La marque, elle, vit dans le sigle de
l'en-tête, le titre de l'onglet, le manifeste, le pied de page et le
récapitulatif. Ne pas confondre les deux ni les fusionner.

**Utilisateur unique connu :** Fred, organisateur, qui tient l'appareil.
Les autres joueurs regardent le téléviseur. L'application n'a pas de
compte, pas de serveur, pas de réseau.

---

## 2. Invariants de l'application

**INVARIANT — Un seul fichier.** `dist/tourneo.html` doit rester ouvrable
en double-cliquant dessus, hors ligne, sans serveur. Zéro CDN, zéro
police distante, zéro requête réseau. Le test `Charte visuelle → aucune
dépendance externe` garde cette porte.

**INVARIANT — Aucun visuel sous licence.** Les jaquettes, logos et
personnages de jeux (Nintendo, Blizzard, Bandai Namco, Valve…) sont
protégés. Ne jamais télécharger ni intégrer d'art officiel, même « juste
pour tester ». Les aperçus de `assets/apercus/` n'ont donc que deux
sources permises :

- une **photo libre de droit** — CC0 ou domaine public, rien d'autre :
  ces deux-là n'imposent aucune condition à qui reçoit le fichier, alors
  qu'une CC-BY réclame un crédit qu'un fichier unique porte mal. Gare au
  faux ami : sur un site de photos, « libre de droit » veut souvent dire
  « payé une fois ». La photo va dans `assets/photos/<clé>.jpg`, sa
  provenance dans `assets/photos/SOURCES.md`. Elle montre un **sujet
  générique** : un kart pour Mario Kart, une cible pour les dards, un
  échiquier pour les échecs. Jamais une capture, une boîte, un
  personnage ;
- à défaut, une **illustration originale** composée des tracés de `ICONES`.

`outils/generer-apercus.py` fabrique les deux en impression à une encre —
celle de la famille, sur papier blanc — pictogramme en réserve par-dessus. Pour changer un visuel : remplacer le
JPEG carré dans `assets/photos/` et relancer le script. Si Fred veut ses
propres visuels pour une soirée, le champ `image` de chaque jeu existe
aussi, sans passer par le build.

**Cet invariant protège le dépôt, pas la machine de Fred.** Le dépôt se
partage, donc il ne porte rien qui ne soit pas libre. Le `tourneo.html`
que Fred fabrique chez lui, personne ne le distribue : ce qu'il y met ne
regarde que lui. `assets/photos/perso/` est là pour ça — ignoré par git,
prioritaire sur la photo libre de droit, posé tel quel sans encrage ni
pictogramme. Son aperçu sort dans `assets/apercus/perso/`, ignoré lui
aussi : **un visuel personnel n'écrase jamais un fichier versionné**, et
`build.py` le préfère au moment d'assembler. Il se compose avec Pillow
seul, sans cairosvg, pour qu'une installation Python nue suffise. Mode
d'emploi dans `assets/photos/perso/LISEZMOI.md`. Ne jamais verser le
contenu de ces deux dossiers dans git, ni les contourner en écrivant dans
`assets/photos/` ou `assets/apercus/`.

**INVARIANT — Les affiliations se déclarent avant la partie.** Le cycle
d'un jeu est `a_venir → declarations → en_jeu → terminee`. Les
affiliations et les paris ne sont modifiables qu'en `declarations`. Une
fois `en_jeu`, ils sont figés. Pouvoir choisir son porteur après avoir vu
le résultat détruirait le jeu. Ce verrou n'est pas paramétrable.

**INVARIANT — Rien ne sort de l'appareil.** Pas de télémétrie, pas
d'analytique, pas d'appel sortant. Fred construit sous une philosophie
qu'il appelle *anti-enshittification* : local d'abord, souveraineté des
données. Toute suggestion d'abonnement, de compte ou de synchronisation
infonuagique est hors sujet.

**INVARIANT — Aucune transaction, jamais.** Tourneo ne se vend pas, ne
se loue pas et ne rapporte rien à personne. Pas de prix, pas d'achat
intégré, pas de version « pro », pas de publicité, pas de don, pas de
mécénat. C'est une application de salon qu'on ouvre entre amis, et elle
le reste. Toute proposition qui suppose de l'argent quelque part est à
écarter sans discussion — y compris les formulations douces du genre
« payez ce que vous voulez ».

**INVARIANT — L'annulation.** Toute action qui modifie l'état doit rester
annulable. Le mécanisme photographie l'état avant chaque geste et compare
après ; il ne demande aucune déclaration de la part du code appelant.
Ne pas contourner `traiterClic` / `traiterChangement`.

---

## 3. Règles du tournoi

Le moteur est dans `src/js/03-pointage.js`, les règles sociales dans
`05-affiliation.js`, la lecture de course dans `04-course.js`.

### Barème normalisé

```
points = base + étendue × (N − rang) ÷ (N − 1)
```

`N` est le nombre de **participants réellement classés dans la manche**,
pas le nombre de joueurs présents. C'est la clé : l'espérance vaut
`base + étendue/2` quel que soit `N`, donc un jeu à trois ne rapporte pas
plus facilement qu'un jeu à huit. **Ne pas remplacer par un barème fixe
type F1 sans comprendre ce que ça casse.** Le test
`Barème → espérance constante` protège cette propriété.

Défauts : base 2, étendue 8, arrondi à l'entier. Les égalités sont
permises : deux joueurs au même rang touchent la même chose.

### Manches

Un jeu contient une ou plusieurs manches, chacune avec ses rangs.
`cumul` vaut `"somme"` (la durée est récompensée) ou `"moyenne"`
(le poids du jeu reste constant, la chance est lissée).

### Affiliation

- Héritage à 100 % par défaut, paramétrable.
- Capacité d'accueil : 2 affiliés par porteur et par jeu (0 = illimité).
  C'est le **seul frein** quand l'héritage est à 100 %.
- Plafond de coéquipiers : 3 personnes distinctes pour la soirée,
  **bidirectionnel** — porter quelqu'un consomme un lien des deux côtés.
  C'est ce qui fabrique les noyaux d'équipe et empêche la boule de neige.
- Un porteur qui bascule vers une affiliation emporte ses propres
  affiliés, qui retombent « sans camp ». Comportement voulu, signalé.

### Façons de jouer

`PROFILS` dans `02-etat.js` pose trois jeux de règles cohérents —
*Amical*, *Compétitif*, *Chaos* — en tête des réglages. Ils ne touchent
que **l'affiliation, les paris et le suspense** : jamais le barème, le
chronomètre ni les avertissements, que Fred règle séparément. Un profil
ajouté ou modifié doit respecter cette frontière.

*Amical* vaut exactement `reglagesDefaut()` : une soirée neuve s'ouvre
sur un profil nommé, pas sur « Personnalisé ». Changer l'un oblige à
changer l'autre. `profilActif()` se tait dès qu'un réglage s'écarte, et
c'est voulu : les profils dépannent, ils n'enferment pas.

### Paris

N'importe qui mise sur le vainqueur d'un jeu, sauf sur soi-même. Bon
pronostic = 3 points, **non pondérés** par le poids du jeu. Le gain
s'ajoute par-dessus le rôle : un affilié qui parie juste touche les deux.

### Départage

Cascade : points → jeux gagnés (en jouant seulement) → meilleure manche →
nombre de jeux disputés → alphabétique. Le motif est **affiché**. Si tout
est identique, l'application l'avoue plutôt que de trancher en silence.

### Classement à la moyenne

Troisième segment de la vue Classement, à côté de *Ce soir* et *La ligue*.
`classementMoyenne()` divise les points par le nombre de jeux où le joueur
a **marqué** — en jouant, en suivant ou en pariant juste. Un jeu où son
porteur n'a pas eu de rang ne compte pas : on ne lui fait pas payer
l'abandon d'un autre.

C'est un **classement d'honneur**. Le vainqueur de la soirée reste celui
du cumul, et le cumul s'affiche à côté de la moyenne pour qu'on ne les
confonde pas. Il existe pour une seule raison : celui qui arrive au
troisième jeu est mathématiquement hors course au cumul, ce qui est exact
et socialement désastreux.

### Mode aveugle

Quand il ne reste plus que N jeux, le classement général disparaît des
écrans. Les faits saillants qui révéleraient le cumul (« Lutte la plus
serrée », « Encore en jeu ») se taisent automatiquement. Les podiums par
jeu et les cercles d'équipe restent, ils ne divulguent aucun total.
**Toute nouvelle statistique doit être auditée contre ce mode.**

---

## 4. Charte visuelle

**La charte est celle de Tourneo, et de personne d'autre.** L'application
a d'abord emprunté l'allure d'une autre ; son auteur a préféré qu'on ne la
réutilise pas, et tout a été refait. Ne rien réintroduire qui en vienne :
ni fond sombre à lueur, ni œillet en petites capitales au-dessus d'un
titre à mot en italique, ni jetons nommés `--color-*`. Le test `Charte
visuelle` garde cette porte.

Direction : *une feuille de pointage* — papier froid, encre bleue. Fond
gris clair, cartes blanches, une seule encre pour tout ce qui compte.

**INVARIANT — Un seul bloc de couleurs.** Tout part du bloc `:root` en
tête de `src/styles.css`. Les jetons portent des noms d'ici : `--fond`,
`--surface`, `--texte`, `--sourdine`, `--encre` et ses variantes, puis
une couleur par rôle, la même partout — `--suit` pour l'affiliation,
`--joue` pour la participation, `--parie` pour les paris — et `--alerte`.
Les fonds teintés dérivent par `color-mix`. Le canvas et le SVG lisent
les jetons via `jetonCSS()` au moment du dessin.

**Aucune couleur codée en dur hors de ce bloc.** `outils/build.py`
refuse de construire si un `#RRGGBB` traîne ailleurs dans le CSS, et le
test `Charte visuelle` le revérifie.

Deux exceptions, en JavaScript et assumées : `PALETTE`, les couleurs des
joueurs, et les six teintes de famille de `PRESETS`. Ce sont des données,
enregistrées avec la soirée, pas de l'habillage. `outils/generer-apercus.py`
reprend les six teintes dans `FAMILLES` : changer l'une oblige à changer
l'autre, puis à régénérer les aperçus.

`--or`, `--argent` et `--bronze` sont des aplats de médaille. Ne jamais
s'en servir comme couleur de texte : sur blanc, ils ne se lisent pas.

### Typographie et voix

L'en-tête de section : un repère en pastille, un titre déclaratif court,
et son point final à l'encre.
*Ce qu'on joue. · Qui mène. · Qui suit qui. · Ce qui restera.*
Le helper est `entete(repere, titre, sous)`. Il colore le point tout seul
et échappe le titre : ne pas y passer de HTML.

Toute l'interface est en **français québécois**. Ton direct, phrases
courtes, pas de jargon technique côté utilisateur. Les vide-états sont
des invitations à agir, pas des excuses. Les erreurs disent ce qui s'est
passé et comment le réparer.

Pas de police web : pile système uniquement. Une PWA hors ligne ne
dépend pas d'un CDN.

### Le podium

Dans *Ce soir*, les trois premiers montent sur des marches : le meneur au
centre, à l'encre, les médailles en aplats. Les autres suivent en liste.
Le podium n'apparaît qu'une fois des points marqués — avant, l'ordre
n'est qu'alphabétique — et il disparaît sous le sceau avec le reste.

Sous 560 px, les marches redeviennent des lignes : le motif de départage
doit toujours tenir à l'écran, et une marche de 110 px ne le porte pas.

*À la moyenne* et *La ligue* restent des listes. Un second podium ferait
croire à un second vainqueur.

### Grand écran

Au-delà de 900 px, l'application cesse d'être un téléphone étiré. La
navigation quitte le bas de l'écran pour une colonne à l'encre de nuit, à
gauche (`--colonne`, 236 px), qui porte aussi la marque. Les tuiles de
jeu passent à 214 px pour qu'on voie la photo. Au-delà de 1180 px, la
suite du classement et les alliances se rangent côte à côte
(`.cote-a-cote`). Tout tient dans les requêtes média à la fin de
`styles.css` ; la mise en page téléphone n'est pas touchée.

La marque reste dans `header.appbar` — un seul titre à tenir à jour — et
se pose en haut de la colonne en `position:fixed`. Le `body` réserve la
colonne par sa marge intérieure gauche : l'en-tête ne la recouvre jamais,
et c'est ce qui permet à la marque de passer par-dessus la navigation.

La largeur du contenu est `--mesure` (1180 px sur grand écran). Les
écrans de saisie — *En jeu*, *Joueurs*, *Réglages* — s'arrêtent à 780 px :
un champ de 1 100 px ne se remplit pas mieux qu'un champ de 700.

### Tactile

Cibles à 46 px minimum (`--tap`), `touch-action: manipulation`, retour
visuel à l'appui. L'application se manipule debout, une main, avec un
verre dans l'autre. Toute nouvelle commande respecte ça.

---

## 5. Conventions de code

- **JavaScript simple, sans transpilation.** `var`, `function`, pas de
  modules ES, pas de classes, pas de `async` sauf nécessité. Les fichiers
  de `src/js/` sont concaténés dans l'ordre alphabétique et partagent la
  portée globale. C'est volontaire : zéro outillage, zéro `node_modules`.
- **Aucune dépendance d'exécution.** Ni au build (Python standard +
  `cairosvg` pour les images seulement), ni au runtime.
- **Rendu complet à chaque changement.** `rendre()` réécrit toutes les
  vues et restaure le focus. Pas de diff, pas de réactivité. Suffisant
  pour douze joueurs, et beaucoup plus simple à raisonner.
- **L'état d'interface ne se sauvegarde pas.** `panneauOuvert`,
  `epreuveOuverte`, `choixPreset`, `mancheActive`, `ongletRang`,
  `jeuDeploye` sont des variables de module, jamais sérialisées ni
  exportées.
- **« En jeu » n'ouvre qu'un jeu à la fois.** `jeuActif()` choisit la
  partie lancée, sinon celle qui prend les déclarations, sinon la
  prochaine ; `jeuDeploye` l'emporte quand Fred en touche un autre. Les
  autres se replient en une ligne. Ne pas revenir à six cartes
  complètes : c'est l'écran qu'on tient debout, une main.
- **Clés de stockage.** `tourneo-v1` et `tourneo-archives`. `Stockage.lire`
  reprend automatiquement les anciennes clés `tournoi-maison-*` la
  première fois, sans effacer l'original. Ce pont pourra disparaître
  après quelques soirées.
- **Migrations.** `normaliserEpreuve()` doit rester capable de lire les
  formats précédents. Elle convertit déjà `rangs` (avant les manches) en
  `manches[0].rangs`. Elle reconnaît aussi un jeu à son nom quand il n'a
  que la manette générique — `familleDuNom()` et sa table `SYNONYMES`
  rendent sa cible à « Fléchettes ». Le drapeau `blasonManuel`, posé dès
  que Fred choisit un pictogramme ou une teinte, coupe cette
  reconnaissance : un choix à la main ne se fait jamais écraser au
  chargement. Toute évolution du modèle passe par là.
- **Couleurs reprises.** Les soirées d'avant la feuille claire portent
  des pastels. `COULEURS_REPRISES` les remplace par l'encre de même
  teinte au chargement et à l'import, joueurs et jeux confondus. Une
  couleur choisie à la main n'est pas dans la table : elle reste.
  `estPale()` décide si les initiales d'un joueur s'écrivent en clair ou
  en foncé — ne pas supposer que le blanc se lit sur tout.
- **Commentaires** : en français, sur le *pourquoi*, pas le *quoi*.
- Français dans le code comme dans l'interface. Ne pas angliciser les
  identifiants existants.

---

## 6. Travailler sur ce dépôt

```bash
python3 outils/build.py          # sources → dist/tourneo.html
node tests/moteur.mjs            # 138 vérifications, sortie non nulle si échec
python3 outils/generer-apercus.py  # régénère les 29 aperçus (cairosvg + Pillow)
```

**Boucle obligatoire : modifier `src/` → build → tests.** Ne jamais
éditer `dist/tourneo.html` directement, il est écrasé au build.

`src/js/08-apercus.js` n'existe pas dans le dépôt : la banque d'images
est fabriquée au build à partir de `assets/apercus/` — les photos en
`.jpg`, les dessins en `.png`, une seule extension par clé. Ne pas la
créer à la main.

Servir en local :

```bash
cd dist && python3 -m http.server 8080
```

Le service worker et l'installation PWA n'existent qu'en HTTP(S) ; en
`file://` tout fonctionne sauf le cache hors ligne, dont l'application
n'a de toute façon pas besoin.

---

## 7. Pièges connus

- **`localStorage` peut être indisponible** (mode privé, iframe, certains
  `file://`). Le module `Stockage` bascule en mémoire vive et l'affiche
  dans un bandeau rouge. Ne jamais supprimer cet avertissement : perdre
  une soirée de points en silence serait pire que ne rien sauvegarder.
- **La fenêtre miroir** (`#tv`) est en lecture seule et se synchronise
  par l'événement `storage`. Elle ne doit jamais écrire.
- **Le récapitulatif** est dessiné au canvas, pas via SVG sérialisé, pour
  éviter les canvas tachés. Il demande confirmation si le classement est
  encore scellé.
- **La ligue cumule par nom**, seul identifiant stable entre deux
  soirées. Une faute de frappe crée un joueur fantôme. Documenté dans
  l'interface, à ne pas « corriger » par des identifiants.
- Le fichier construit pèse ~490 ko dont 237 ko d'images — 26 photos et
  3 dessins. Normal. Les photos sortent en JPEG plutôt qu'en PNG pour
  cette raison ; c'est aussi pour ça qu'elles sont lissées avant
  l'encodage. Ne pas gonfler `COTE` sans regarder ce que ça coûte : les
  aperçus s'affichent à 54 px dans un blason et à ~300 px en fond de tuile.
