# Plan de développement — Tourneo

Phases ordonnées par risque décroissant, pas par intérêt. Chaque lot est
autonome et livrable seul : build vert, tests verts, application
utilisable à la fin de chaque phase.

Estimations en deux colonnes, **solo** et **assisté par IA**. Le ratio est
meilleur qu'à l'accoutumée sur ce projet parce que le domaine est petit et
entièrement spécifié : une fois la règle écrite, le reste est du rendu et
de la manipulation d'état. Le coût qui ne s'accélère pas, c'est le test
avec de vrais joueurs.

---

## Phase 1 — Boucher les trous connus

Rien de spectaculaire. C'est ce qui évite qu'une soirée réussie se
termine sur une engueulade.

### 1.1 Alerter quand un porteur n'a pas de rang — **fait**

`porteursSansRang()` dans `05-affiliation.js` ; la carte du jeu l'affiche
en avis grave et la clôture demande confirmation en nommant les affiliés
qui ne marqueraient rien. Couvert par le groupe de tests
`Porteur sans rang`.

### 1.2 Classement à la moyenne par jeu disputé — **fait**

`classementMoyenne()` dans `03-pointage.js`, troisième segment *À la
moyenne* dans la vue Classement. Un jeu ne compte que si le joueur y a
marqué — en jouant, en suivant ou en pariant juste ; un jeu où son
porteur a abandonné ne lui est pas reproché. Le cumul reste affiché à
côté de la moyenne, pour que personne ne confonde le classement
d'honneur avec le vrai.

Audité contre le mode aveugle : une moyenne est un total déguisé, elle se
tait sous le sceau comme les faits saillants. Couvert par le groupe de
tests `Classement à la moyenne`.

### 1.3 Profils de règles — **fait**

`PROFILS` dans `02-etat.js`, trois boutons en tête des réglages,
`profilActif()` dit lequel est en place et se tait dès qu'un réglage s'en
écarte. Ils ne touchent que l'affiliation, les paris et le suspense : le
barème, le chronomètre et les avertissements restent où Fred les a mis.

**Depuis, *Amical* est devenu *Simple*** : mêmes valeurs, sans plafond de
coéquipiers, et c'est le réglage par défaut. L'écran montre les règles au lieu
de les expliquer (`11-reglages.js`).

**Un écart assumé par rapport au tableau ci-dessous :** *Amical* garde le
bonus au porteur à 0, c'est-à-dire exactement les valeurs par défaut. Une
soirée neuve s'ouvre ainsi sur un profil nommé plutôt que sur
« Personnalisé ». Passer le bonus à 1 est une ligne dans `PROFILS`, mais
il faudrait alors soit décaler les défauts, soit accepter qu'une
installation neuve n'ait aucun profil actif.

| | Amical | Compétitif | Chaos |
|---|---|---|---|
| Héritage | 100 % | 70 % | 100 % |
| Bonus porteur | 0 | 0 | 2 |
| Décimales | 0 | 1 | 0 |
| Capacité d'accueil | 2 | 1 | illimitée |
| Plafond de coéquipiers | 3 | 3 | aucun |
| Paris | oui, 3 pts | oui, 2 pts | oui, 5 pts |
| Mode aveugle | non | oui, 2 jeux | oui, 3 jeux |

**Règle, toujours valable.** Le prochain travail sur les réglages doit en
**retirer** un, pas en ajouter. Les profils sont un raccourci, pas un
seizième paramètre.

**Phase 1 terminée.** Les trois trous connus sont bouchés.

---

## Phase 2 — Une charte à soi

### 2.1 Remplacer la charte empruntée — **fait**

L'application portait l'allure d'une autre. Son auteur a préféré qu'on ne
la réutilise pas ; Fred a retenu, sur maquettes, une feuille claire à
l'encre bleue, avec une colonne de navigation et un podium.

Ce qui a changé : le bloc `:root` et le nom de tous les jetons, l'en-tête
de section (`entete()`), la mise en page au-delà de 900 px, le podium de
*Ce soir*, la palette des joueurs avec reprise des anciennes couleurs
(`COULEURS_REPRISES`), les 29 aperçus imprimés à une encre, le
récapitulatif, le manifeste. Couvert par les groupes de tests `Podium`,
`Feuille claire` et `Charte visuelle`.

### 2.2 Le téléviseur à l'épreuve du salon

**Le problème, s'il existe.** L'affichage TV est clair comme le reste.
Lumières baissées, un grand écran presque blanc peut éblouir. À vérifier
en vrai avant d'y toucher : c'est peut-être très bien.

**Si ça gêne.** Redéfinir sous `#tv` les jetons `--fond`, `--surface`,
`--texte`, `--sourdine` et les lignes, à partir de `--encre-nuit`. Les
nouvelles valeurs vont dans le bloc `:root` comme les autres — pas
d'hexadécimal ailleurs. Rien d'autre ne bouge : le téléviseur lit déjà
tout par jetons, graphe d'alliances compris.

**Vérifier.** Les cinq panneaux, le sceau, et la fenêtre miroir, qui
partage `#tv`.

| Solo | Assisté |
|---|---|
| 1 h – 1 h 30 | 20 – 30 min |

---

## Phase 3 — Décharger l'organisateur

Le goulot d'étranglement de la soirée, c'est Fred. Dix personnes lui
dictent leurs choix pendant qu'il tapote.

### 3.0 Chacun son téléphone — **fait**

Un code QR à côté de chaque joueur ouvre sa page : score en direct,
choix de ses parties et de qui il encourage, parties jouées et à venir,
nom, couleur et cri de ralliement. Le relais est `outils/serveur.py`,
bibliothèque standard seulement ; `14-reseau.js` tient le côté écran
principal, `14-telephone.js` la page du joueur. Remplace l'« application
par joueur avec serveur » de la phase 5, sans compte ni hébergement.

**Reste à faire en vrai :** une soirée complète sous Windows avec de vrais
téléphones. Voir `HANDOFF.md`, « Ce qui est incertain ».

### 3.0 bis En ligne, avec inscription à l'avance — **fait**

Le relais tourne aussi sur le VPS de Fred (`deploiement/`). Un lien
d'invitation s'envoie des jours avant : chacun s'inscrit et dit ce qui le
tente, que l'écran principal soit ouvert ou non. Un lien secret fait
l'organisateur, qui retrouve sa soirée sur n'importe quel appareil. Un
push sur `dev` met le site à jour si les tests passent. L'accueil montre un
aperçu et prend un code de quatre caractères ; Fred entre par `/admin`.

### 3.0 ter Phase préparatoire — **fait**

Chacun propose des jeux des jours avant, dit s'il les apporte et s'inscrit à
ceux des autres. Fred retient ce qui se joue. Voir `05-propositions.js`.

### 3.1 Mode « passe l'appareil »

Moins urgent depuis 3.0 : ne sert plus qu'à ceux qui n'ont pas leur
téléphone, et l'écran principal les couvre déjà.

Un écran plein cadran qui affiche un joueur à la fois : nom en grand,
trois grandes zones *Joue / Suit / Parie*, puis *Suivant*. Il fait le tour
de la table pendant la phase de déclarations, Fred récupère l'appareil à
la fin. Aucun serveur.

**Points d'attention.** Le sélecteur de porteur doit tenir dans le format
plein écran ; les blocages (cercle plein, porteur complet) doivent rester
lisibles et explicables sans que Fred ait à intervenir.

| Solo | Assisté |
|---|---|
| 3 – 5 h | 1 h – 1 h 30 |

### 3.2 Annonces vocales sur le téléviseur

`SpeechSynthesis`, intégré aux navigateurs, aucun fichier à héberger.
« Marie prend la tête. » au moment où le classement bascule. Déclencher
sur le changement de meneur détecté par `mouvements()`, jamais plus d'une
annonce par épreuve, désactivable.

| Solo | Assisté |
|---|---|
| 1 h – 1 h 30 | 20 – 30 min |

### 3.3 Feuille de secours imprimable

Une feuille de style `@media print` : joueurs en lignes, jeux en
colonnes, cases vides, barème rappelé en bas. Si l'appareil meurt à 23 h,
la soirée continue au crayon.

| Solo | Assisté |
|---|---|
| 1 – 2 h | 20 – 30 min |

---

## Phase 4 — Les duels

### 4.0 Les estrades — **fait**

Un jeu à deux ou trois places : les autres choisissent qui ils
encouragent et touchent ses points. Bravos en direct à la télé.

### 4.0 bis Défis et prix — **fait**

`05-defis.js` et `06-prix.js`. Règles et garde-fous dans `CLAUDE.md`,
section 3. **À observer en vrai :** si deux défis par personne et le
demi-poids sont bien dosés. Les deux tiennent en une constante chacun.

**Idée restante :** tirer au sort quand plus de monde veut jouer qu'il n'y
a de places. Aujourd'hui, les premiers à le dire les prennent.

### 4.1 Appariements

La moitié du catalogue est en 1 contre 1 : Tekken, échecs, billard, Soul
Calibur. L'application laisse Fred seul avec « qui joue contre qui ».

**À faire.** Pour un jeu marqué « duels », générer un calendrier — ronde
suisse ou poules selon le nombre de participants — l'afficher, saisir les
résultats match par match, et convertir le tableau final en rangs pour le
moteur existant. **Ne pas toucher au moteur de pointage :** les
appariements produisent des rangs, rien de plus.

C'est le plus gros morceau du plan et le plus utile si les soirées
penchent vers le versus.

| Solo | Assisté |
|---|---|
| 6 – 9 h | 2 – 3 h |

---

## Phase 5 — Après plusieurs soirées

À n'entreprendre que si l'événement se répète vraiment. Chacun de ces
points est un projet, pas une amélioration.

- **Application par joueur avec serveur.** Faite en 3.0 et 3.0 bis, sans
  base de données ni compte.
- **Liaison avec GameCrawler.** Importer une bibliothèque de jeux pour
  peupler le catalogue. Un échange de données, pas d'allure : Dan a
  demandé qu'on ne reprenne pas son style, et la question des données
  reste à lui poser avant toute ligne de code.
- **Statistiques de long terme.** Elo, profils de joueurs, tendances. La
  ligue par cumul dit déjà l'essentiel ; ne pas se lancer là-dedans sans
  un besoin exprimé.

---

## Déconseillé

- **Un framework.** Le rendu complet suffit largement à douze joueurs et
  le projet n'a aucune dépendance. C'est un atout, pas une dette.
- **Des jeux solo ou coopératifs au catalogue.** Tourneo compare des gens.
- **Des visuels officiels de jeux dans le dépôt.** Fred apporte les siens ;
  voir `CLAUDE.md`, invariant n°2.
- **Un abonnement, un compte, une synchronisation infonuagique.** Hors
  sujet pour cette application.
- **Toute forme de transaction.** Prix, achat intégré, version « pro »,
  publicité, don : rien de tout ça n'entrera. Voir `CLAUDE.md`,
  invariant n°5.

---

## Repères de qualité

Avant chaque livraison :

```bash
python3 outils/build.py && node tests/moteur.mjs && python3 tests/relais.py
```

Et pour tout ce qui touche l'interface, la question qui tranche : **est-ce
que ça se manipule debout, à une main, dans un salon mal éclairé, avec du
bruit ?** Si non, ce n'est pas fini.
