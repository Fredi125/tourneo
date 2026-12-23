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

**Qui s'en sert.** Fred, organisateur, tient l'écran principal. Les
autres regardent le téléviseur et, s'ils le veulent, ont leur page sur
leur téléphone. Celui qui n'a pas de téléphone n'est jamais pénalisé :
tout ce que fait un téléphone, l'écran principal le fait aussi. Aucun
joueur n'a de compte ni de mot de passe, et pas de nuage : quand Tourneo
tourne en ligne, c'est sur le serveur de Fred. Lui seul, s'il le veut, se
donne un mot de passe pour entrer.

---

## 2. Invariants de l'application

**INVARIANT — Un seul fichier.** `dist/tourneo.html` doit rester ouvrable
en double-cliquant dessus, hors ligne, sans serveur. Zéro CDN, zéro
police distante, zéro requête réseau. Le test `Charte visuelle → aucune
dépendance externe` garde cette porte. Le relais des téléphones
(`outils/serveur.py`) est un **compagnon facultatif** : il sert ce même
fichier, sans en fabriquer un second. Sans lui, aucune fonction de
pointage ne manque et aucune requête ne part — la page ne se sait reliée
que si le relais l'a signée (`data-serveur`, lu dans `01-stockage.js`).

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

**Les jeux que l'archive RetroArch ne connaît pas ont chacun leur
illustration**, dans `assets/couvertures/`, sous leur nom sans accents ni
espaces. Fred les a fait générer avec Codex, sur son compte : des scènes
originales, sans logo, sans personnage ni habillage d'éditeur, sans texte.
Une nouvelle suit la même règle et la même facture — une couverture de jeu
peinte, un seul sujet, une palette à elle. L'original de 640 px va dans
`assets/couvertures/originaux/`, puis `outils/generer-apercus.py`. L'ordre
d'affichage est dans `apercuDe()` : la jaquette de Fred, l'illustration du
jeu, le visuel de sa famille.

`outils/generer-apercus.py` fabrique les deux en impression à une encre —
celle de la famille, sur papier blanc — pictogramme en réserve par-dessus. Pour changer un visuel : remplacer le
JPEG carré dans `assets/photos/` et relancer le script.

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

**Les vraies jaquettes passent par Fred, comme chez RetroArch.** Il l'a
demandé ainsi. `outils/jaquettes.py` (`jaquettes.bat`) va les chercher dans
l'archive de RetroArch et les range dans `jaquettes/`, ignoré par git ; il
choisit ensuite ce dossier dans *Mes images*. Le dépôt porte l'outil et les
titres exacts (`boite`), jamais une image. Un agent peut lire les listes de
noms de l'archive et essayer l'outil contre une fausse, comme
`tests/relais.py` : **il ne télécharge pas les jaquettes, même pour voir.**
Elles ne paraissent qu'à Fred et à ses invités, jamais sur l'accueil public.

**INVARIANT — Les affiliations se déclarent avant la partie.** Le cycle
d'un jeu est `a_venir → declarations → en_jeu → terminee`. Les
affiliations et les paris ne sont modifiables qu'en `declarations`. Une
fois `en_jeu`, ils sont figés. Pouvoir choisir son porteur après avoir vu
le résultat détruirait le jeu. Ce verrou n'est pas paramétrable. Il vit
dans `refusVerrou()`, donc dans les règles et pas seulement dans les
boutons : un téléphone en retard d'une seconde trouve porte close. Dire
« je veux jouer » avant l'ouverture (`envies`) n'est ni une affiliation
ni un pari, et n'entame pas ce verrou.

**INVARIANT — Rien ne sort de chez Fred.** Pas de télémétrie, pas
d'analytique, aucun appel vers un service extérieur. L'invariant disait
« de l'appareil », puis « de la maison » quand chacun a eu sa page sur son
téléphone ; Fred l'a ouvert à **son propre serveur**, pour qu'on s'inscrive
avant la soirée, et pas un pas plus loin. Deux façons de tourner, le même
code :

L'application, le relais et les téléphones n'appellent donc jamais dehors.
Seul `outils/jaquettes.py` le fait, et c'est Fred qui le lance, à la main,
sur son ordinateur. Ne pas l'appeler depuis la page, le relais ou le build.

- **à la maison** (`tourneo.bat`), le relais ne parle qu'au réseau local et
  ne garde rien sur le disque ;
- **en ligne** (`--en-ligne`), il tourne sur le VPS de Fred et garde la
  soirée dans `/var/lib/tourneo`. Le service n'a pas le droit de parler à
  autre chose qu'à nginx, sur la même machine.

Le relais n'utilise que la bibliothèque standard de Python. Fred
construit sous une philosophie qu'il appelle *anti-enshittification* :
local d'abord, souveraineté des données. Toute suggestion d'abonnement,
de compte ou de synchronisation infonuagique est hors sujet.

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
Ne pas contourner `traiterClic` / `traiterChangement` — ni
`traiterGeste`, leur équivalent pour ce qui arrive des téléphones. Les
gestes consécutifs d'une même personne sur un même jeu n'en font qu'un
dans la pile, et le bouton dit de qui vient ce qu'on va défaire.

**Les copies de sûreté** (`14-sauvegardes.js`) prennent le relais quand la page
a été fermée. Une toutes les dix minutes au plus, et une avant tout ce qui
remplace la soirée d'un coup : ce code-là appelle `copieAvant()`. En ligne, le
serveur copie ce qu'il a avant de l'écraser, dans `copies/` : les 24 dernières,
puis une par jour pendant deux semaines. Il ne lit pas ce qu'il copie ; l'écran
principal lui donne la phrase à afficher (`resume`). Sans lui, huit copies dans le
navigateur. Y revenir se copie et s'annule aussi, et ne fait rien perdre à la
ligue. Le nettoyage des images épargne celles d'une copie.

**INVARIANT — Un seul arbitre.** L'écran principal est le seul à modifier
la soirée. Les téléphones demandent, il applique ou refuse avec le motif,
il publie. Le relais ne connaît aucune règle et ne doit jamais en
apprendre une ; les téléphones chargent le même moteur, en lecture seule.
Une règle écrite à deux endroits finit par dire deux choses. En ligne,
quand l'écran principal est fermé, le serveur **range** les demandes dans
une file sans les comprendre ; elles s'appliquent à l'ouverture. Seul ce
qui ne touche aucune partie peut attendre ainsi (`DIFFERABLES`).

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

Défauts : base 2, étendue 8, arrondi à l'entier.

**Des ex æquo se partagent les points des places qu'ils occupent**
(`pointsManche`) : à cinq, un gagnant et quatre perdants touchent 10 et 5, pas
10 et 8. C'est ce qui garde l'espérance constante quand il y a des égalités ;
le test la vérifie avec. Seul l'ordre compte, pas les numéros saisis. Un
barème manuel se partage de la même façon.

### Manches

Un jeu contient une ou plusieurs manches, chacune avec ses rangs.
`cumul` vaut `"somme"` (la durée est récompensée) ou `"moyenne"`
(le poids du jeu reste constant, la chance est lissée).

- **Un jeu s'ouvre sur la manche à jouer** (`mancheAFaire`) : celle qu'on a
  commencée, sinon la suivante. Il s'est ouvert sur la dernière, et une soirée
  simulée y a perdu deux courses sur trois sans un mot.
- **Tout résultat de l'écran principal s'écrit par `mancheSaisie()`**, qui retient où l'on est : sinon
  le premier nom touché ferait déjà changer de manche.
- Tant qu'il en reste une vide, *Passer à la manche N* est le geste principal, et
  clôturer se demande. Les petits jeux n'en ont qu'une et en ajoutent.
- Remettre un jeu à zéro passe par `manchesNeuves()` : il garde son nombre de
  manches, donc ce qu'il vaut.

### Affiliation

- Héritage à 100 % par défaut, paramétrable.
- Capacité d'accueil : 2 affiliés par porteur et par jeu (0 = illimité).
  C'est le **seul frein** quand l'héritage est à 100 %.
- Plafond de coéquipiers : **désactivé par défaut**. Allumé, 3 personnes
  distinctes pour la soirée, **bidirectionnel** — porter quelqu'un consomme un lien des deux côtés.
  C'est ce qui fabrique les noyaux d'équipe et empêche la boule de neige.
- Un porteur qui bascule vers une affiliation emporte ses propres
  affiliés, qui retombent « sans camp ». Comportement voulu, signalé.

### Les estrades

Un jeu à **deux ou trois places** (`places`, dans ses réglages) laisse
presque tout le salon debout. Les autres montent alors dans les estrades :
chacun choisit qui il encourage et touche **exactement ses points**.

- Aucune capacité d'accueil, et ces liens **ne comptent pas** dans le
  cercle d'équipe ni dans le réseau d'alliances : un seul duel remplirait
  le plafond de tout le monde. Encourager n'est pas s'allier.
- Ni taux d'héritage, ni bonus au porteur, ni pari séparé : dans un duel,
  le pari et le camp sont la même chose.
- Techniquement, encourager est une affiliation comme une autre dans
  `x.affiliations` ; c'est `aEstrades(x)` qui change les règles autour.
- Échecs, Tekken, Soul Calibur et Billard arrivent à deux places. Pour un
  jeu ouvert où deux ou trois personnes seulement s'inscrivent,
  l'application **propose** les estrades sans les imposer.
- Un jeu enregistré avant cette règle garde `places:0`, donc ses points.

Les **bravos** que tapent les partisans montent à la télé pendant le duel.
Ils ne valent **aucun point**. Ne jamais les faire compter : ce serait
récompenser le pouce le plus rapide. On retient seulement combien chacun
en a tapé, à côté de la soirée (`tourneo-clameur`), pour le prix du
vacarme.

### Les équipes

`05-equipes.js`, et `11-equipes.js` pour l'écran principal. Codenames, 500,
Time's Up !, Tabou, Pictionary et Mimes arrivent en deux équipes ; un bouton dans
les réglages du jeu met n'importe quel autre jeu en 2, 3 ou 4.

- **Une équipe compte pour un joueur au barème**, et chacun de ses membres touche
  ses points au complet : à deux équipes, 10 et 2, qu'on soit deux ou cinq. Ne
  jamais diviser par la taille, ni compter `N` en personnes : une grosse équipe
  rapporterait plus, ou moins, qu'une petite.
- `x.camps` dit dans quelle équipe est chacun ; `x.participants` reste la liste de
  qui joue. Les rangs s'écrivent par personne, pareils pour toute l'équipe, donc
  les manches, les exports et le classement n'ont rien à savoir des équipes.
- **Les autres sont dans les estrades** : ils encouragent une équipe et touchent
  ses points. L'affiliation pointe un de ses membres ; s'il part, elle passe à un
  autre (`laisserPartisans`), et ne tombe que si l'équipe se vide.
- Les équipes se font toutes seules à l'ouverture des inscriptions, en
  alternance. On touche un nom pour le changer de côté.
- Coéquipiers d'un soir ne veut pas dire alliés : rien ne va au cercle d'équipe.
- Un jeu est en équipes, à deux ou trois places, ou un petit jeu : jamais deux à
  la fois.

### On joue à quoi ?

`05-vote.js`. Entre deux parties, trois jeux du programme se présentent, à la
télé et sur les téléphones, et chacun touche le sien.

- **Le vote éclaire Fred, il ne décide pas.** *On joue à ça* se touche sous
  n'importe lequel des trois, à tout moment, sans attendre personne.
- Une voix ne vaut aucun point et n'inscrit à rien. À égalité, on n'annonce
  aucun gagnant.
- Les trois sont ceux qui tentent le plus de monde. Jamais un défi.
- Il se clôt dès qu'un jeu s'ouvre, d'où qu'on l'ouvre. `choixDuVote()` dit s'il y
  en a un : ne pas lire `E.vote` directement.

### Les petits jeux

`05-petits.js`, et `11-petits.js` pour l'écran principal. Jenga n'a qu'un
perdant, UNO n'a qu'un gagnant : au barème, ils donnaient presque dix points à
tout le monde, trois fois de suite. Fred a voulu un bonus ou un malus, sans
pénaliser qui ne joue pas.

- `x.petit` vaut `"gagnant"` (+3, 0 aux autres), `"perdant"` (−2, +1 aux
  autres) ou rien. Trois points d'écart, autant qu'un pari réussi, et **dès
  trois joueurs participer ne fait rien perdre en moyenne** : un test le garde.
- **Qui ne joue pas touche zéro**, dans les deux sens. Ni camp, ni pari, ni tour
  à passer ; le poids, les places et le barème ne s'y appliquent pas.
- Il passe donc de `a_venir` à `en_jeu` **sans déclarations** : il n'y a rien à
  verrouiller. `refusVerrou()` refuse tout choix, même venu d'un téléphone.
- On touche une personne et c'est noté ; plusieurs, si une équipe gagne. Les
  rangs 1 et 2 servent de marque, pour que manches et exports ne changent pas.
- **Il compte au cumul, jamais dans la moyenne ni dans le départage** : trois
  points feraient chuter la moyenne de qui ose y jouer.
- Le total peut descendre sous zéro. `horsCourse()` compte aussi ce que le
  meneur peut perdre.
- Le récapitulatif ne garde pas le nom des perdants.
- Réservé aux jeux courts. Catan n'a qu'un gagnant aussi, mais il prend la
  soirée : il reste au classement.

### Les défis

`05-defis.js`. Quelqu'un en défie un autre à un jeu de la soirée, ou à un
jeu sans matériel. S'il accepte, un duel entre au programme, juste devant
ce qui n'a pas commencé.

- **Refuser ne coûte rien.** La télé n'annonce que les défis relevés, le
  refus n'est montré qu'à celui qui a lancé, et la même personne ne peut
  pas relancer le même refus. Ne jamais afficher un refus au salon.
- **Demi-poids** (`POIDS_DEFI`) et **deux défis lancés par personne**, un
  à la fois : sinon deux acharnés décident de la soirée.
- **Fermés sous le sceau** et une fois les prix remis. Un jeu ajouté sous
  le sceau repousserait la fin et rouvrirait le classement.
- `E.defis` ne garde que les défis en attente et les refus. Un défi
  relevé devient un jeu marqué `x.defi = { de, a }` ; il disparaît à
  l'archivage au lieu de rester au programme de la fois suivante.

### La phase préparatoire

`05-propositions.js`. Avant la soirée, chacun propose des jeux, dit s'il les
apporte, et s'inscrit à ceux des autres. Fred retient ce qui se joue.

- **Une proposition est un jeu comme un autre**, rangé dans
  `E.propositions` et non dans `E.epreuves`. Elle ne compte ni dans les jeux
  qui restent, ni pour le sceau. La retenir, c'est la changer de liste : ses
  inscrits et ceux qui l'apportent la suivent.
- **Proposer un jeu déjà là, c'est s'y inscrire**, pas une erreur. Deux
  personnes ont souvent la même idée sans se voir.
- **Rien n'entre au programme sans Fred**, et cinq propositions par personne.
- `x.propose` dit de qui vient l'idée ; `null` veut dire que Fred l'a mis
  lui-même, donc que le jeu est chez lui et qu'on ne demande pas qui
  l'apporte. `manqueApport()` signale les autres.
- La phase se ferme **au premier jeu ouvert**, ou quand Fred la ferme. Fermée
  par lui, on ne propose plus mais on s'inscrit encore.
- **En ligne, l'écran principal est éteint pendant toute cette phase.** Le
  serveur envoie donc la file entière à chaque téléphone, qui la pose sur sa
  copie avec le même moteur (`appliquerFile`). La file publique ne porte
  **jamais** le code de quelqu'un : `file_publique()` le remplace.

### Les prix de fin de soirée

`06-prix.js` : remontée, partisan, vacarme, duel, culot. Ils sortent quand
tout est joué, ou quand Fred touche *Remettre les prix maintenant*.

- **Aucun point**, et **jamais sous le sceau** : la remontée dirait où
  chacun en est.
- Au-delà de trois ex æquo, un prix n'est pas remis.
- Un prix récompense autre chose que bien jouer. Pas de prix pour le
  dernier, ni de prix qui se moque : c'est la fin d'une soirée d'amis.
- `x.ordre` garde l'ordre réel des jeux, même après une correction ;
  `x.rangFin`, lui, suit la dernière clôture pour la télé.

### Le souvenir

`13-souvenir.js`. Une fois les prix sortis, chacun reçoit une image à garder : sa
tête, ses chiffres, son meilleur moment, son prix.

- **On n'y met que du bon.** Le rang n'y paraît que sur le podium, et pas s'il est
  aussi le dernier ; un zéro ne s'écrit pas ; perdre à Jenga n'est le meilleur
  moment de personne. Qui n'a rien marqué en a un quand même.
- **Jamais une jaquette de Fred dessus** : cette image part chez les gens. Elle
  montre nos illustrations, ou le visuel de la famille.
- Mêmes conditions que les prix (`prixVisibles`), donc jamais sous le sceau.

### Façons de jouer

`PROFILS` dans `02-etat.js` pose trois jeux de règles cohérents —
*Simple*, *Compétitif*, *Chaos* — en tête des réglages. Ils ne touchent
que **l'affiliation, les paris et le suspense** : jamais le barème, le
chronomètre ni les avertissements, que Fred règle séparément. Un profil
ajouté ou modifié doit respecter cette frontière.

*Simple* vaut exactement `reglagesDefaut()` et doit pouvoir se dire en une
phrase à quelqu'un qui arrive : *joue, suis, devine ou passe, tout rapporte*. Le
plafond de coéquipiers n'en fait donc pas partie ; il vient avec les autres
profils, ou sur demande. Changer l'un oblige à changer l'autre.
`profilActif()` se tait dès qu'un réglage s'écarte, et c'est voulu : les
profils dépannent, ils n'enferment pas.

### Passer son tour

On peut s'abstenir : ni jouer, ni suivre, ni parier. On touche alors **la
moitié de ce que le jeu pouvait rapporter** au meilleur, sur les manches
vraiment jouées et avec son poids, **toujours arrondie vers le bas**
(`moitie()`). Dans un duel aussi.

- Ça se déclare avant la partie, comme le reste (`declarerPasse`,
  `x.abstentions`). Tout autre choix l'annule. Qui ne dit rien a toujours zéro.
- **Passer rapporte, mais ne classe pas** : jamais sur un podium, jamais dans
  un départage. Le jeu compte par contre au diviseur de la moyenne, sinon
  passer gonflerait un score.
- L'interdire en cours de soirée ne reprend les points de personne.
- Sur le téléphone, le bouton vient en dernier : c'est permis, ce n'est pas
  l'invitation. Cinq points sûrs valent mieux que la dernière place ; ne pas
  le rendre plus généreux sans y penser.

### Paris

N'importe qui mise sur le vainqueur d'un jeu, sauf sur soi-même et sur la
personne qu'on suit (`blocagePari`) : la suivre, c'est déjà miser sur elle. Avec
le pari en plus, suivre toujours la meilleure sans jamais jouer gagnait 67 % des
soirées simulées, et la meilleure 18 % ; sans lui, 0 et 73. **Ne pas le
rétablir.** Suivre quelqu'un sur qui on avait misé efface la mise ; un pari déjà
joué garde ses points. Bon pronostic = 3 points, **non pondérés** par le poids du jeu. Le gain
s'ajoute par-dessus le rôle : un affilié qui parie juste touche les deux.

### Qui a gagné un jeu

À points égaux, celui qui a joué passe devant ceux qui le suivaient
(`parPoints`). Le podium d'un duel ne montre que ses joueurs.

### Départage

Cascade : points → jeux gagnés (en jouant seulement) → meilleure manche →
nombre de jeux disputés → alphabétique. Le motif est **affiché**. Si tout
est identique, l'application l'avoue plutôt que de trancher en silence.

### Classement à la moyenne

Troisième segment de la vue Classement, à côté de *Ce soir* et *La ligue*.
Les petits jeux n'y comptent pas.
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
écrans, téléphones compris : ni total, ni rang, ni écart sur la page du
joueur. Les faits saillants qui révéleraient le cumul (« Lutte la plus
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
joueurs, et les sept teintes de famille de `PRESETS`. Ce sont des données,
enregistrées avec la soirée, pas de l'habillage. `outils/generer-apercus.py`
reprend les sept teintes dans `FAMILLES` : changer l'une oblige à changer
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

### Les réglages

`11-reglages.js`. **Des règles qu'on regarde, pas un formulaire.** Fred a
trouvé l'ancien écran trop bavard : ne pas y remettre de paragraphes ni de
champs numériques.

- Trois façons de jouer, puis des tuiles qui *montrent* ce que ça donne : des
  barres pour les points, 10 → 8 pour suivre, des cartes hachurées pour la fin.
- **Personnaliser** ouvre les boutons dans ces mêmes tuiles. Le dessin bouge
  sous le doigt, et c'est lui qui explique. Un libellé tient en quatre mots.
- Un nombre se règle par crans (`pasReglage`), un oui-non par un
  interrupteur. On y parle comme à table — « le premier touche 10, le dernier
  2 » — et la traduction en base et étendue se fait dans `pasReglage`, nulle
  part ailleurs.
- Un nouveau réglage doit trouver sa tuile et son dessin, ou ne pas exister.
- **Les joueurs lisent les règles sur ces mêmes tuiles** (`telRegles`), fermées.
  Ne jamais en écrire une version à part pour eux : elle finirait par mentir.

### Les portraits

`09-portraits.js`. Chacun prend un personnage, une photo, ou garde ses
initiales, à l'inscription puis quand il veut dans son profil. L'écran
principal peut le faire pour quelqu'un qui n'a pas de téléphone.

- `j.portrait` vaut `:renard`, une référence `@…`, ou rien. **Jamais l'image
  elle-même** : elle voyage avec le geste, le relais la range et n'en rend que
  la référence, et l'écran principal va la chercher une fois (`rapatrierPortraits`).
- **La couleur du joueur reste autour, en anneau.** C'est elle qui l'identifie
  partout où il n'y a pas de place pour une tête. Tout passe par `jeton()`.
- Le selfie ouvre l'appareil photo du téléphone par un simple champ de fichier
  (`capture`). Pas de `getUserMedia` ici : il exige HTTPS et une permission, et
  ne marcherait plus à la maison. Seul l'album s'en sert, avec un repli.
- **Une photo de quelqu'un ne sort jamais de la soirée** : ni sur l'accueil
  public, ni dans le dépôt, même pour un essai. Les tests se servent d'un
  visage dessiné.
- Les personnages sont des dessins originaux, dans `assets/avatars/`, sur fond
  transparent. En ajouter un : le SVG de 96 px, puis une ligne dans `PERSONNAGES`.

### La page du joueur

`14-telephone.js`, dans `#telephone`. Lue debout, à bout de bras, par
quelqu'un qui n'a rien lu avant. **Une décision par bouton, tout visible
d'un coup** : pas de panneau à déplier, pas de « valider », pas de menu.
Boutons de 60 px. La page fait plusieurs écrans de haut : ce qui attend une
réponse passe par `aDecider()`, et un bandeau reste en haut tant que la question
n'est pas à l'écran. Une nouvelle sorte de question s'ajoute là, avec son
`id="decide-…"`. On ne fait jamais défiler la page à la place de quelqu'un.
Un choix impossible reste affiché et dit pourquoi quand
on le touche. Ici on **tutoie** — une page, une personne — alors que
l'écran principal vouvoie le groupe.

### La personne de confiance

`05-resultats.js`, `11-marqueur.js`, `14-marqueur.js`. Noter les résultats est ce
qui occupe le plus Fred. Il peut les confier à une personne (`E.marqueur`), qui
les touche de son téléphone.

- **Elle demande, l'écran principal applique.** Un arbitre, toujours. Ses boutons
  et ceux de Fred passent par les mêmes fonctions, et ceux de Fred restent.
- Elle note, change de manche, termine, corrige **le dernier jeu**, relance une
  partie d'un petit jeu. Ni ouvrir, ni lancer, ni changer qui joue ou le nombre de
  manches : ce qui touche aux camps et au poids reste à Fred.
- **Une demande dit ce qu'elle veut, pas « bascule »**, et nomme sa manche par son
  étiquette : reçue deux fois ou en retard, elle ne défait rien.
- Le rang s'affiche sans attendre la réponse (`notes`, `reposerNotes`), et se
  retire si la demande se perd.
- **Rien ne bouge sous le doigt** : la carte est tout en haut, les noms gardent leur
  ordre, ce qui apparaît vient dessous. Le score, plus haut, glissait de 51 px au
  premier nom touché et faisait classer quelqu'un d'autre.
- Une manche notée se défait d'un seul Annuler, au nom de la personne ; la
  clôture se défait à part. La confiance s'efface quand on archive la soirée.

### Deux tables à la fois

`05-tables.js`. Pendant qu'un Catan occupe quatre personnes, les autres ouvrent
autre chose. `tableDe(j)` dit à quel jeu quelqu'un est assis.

- **On signale, on n'interdit pas.** Qui joue déjà peut suivre, miser, passer, ou
  jouer aux deux s'il y tient. Son téléphone le lui dit, et propose d'abord de suivre.
- **Personne de pris n'est inscrit d'office**, ni dans un jeu qui ouvre, ni dans un
  petit jeu qu'on lance (`quiLance`). Fred touche son nom pour l'y mettre quand
  même. Un défi, lui, garde ses deux joueurs.
- **Une partie où tout est noté ne retient plus personne**, même pas clôturée :
  Fred ouvre souvent la suivante avant de fermer celle d'avant.
- À la télé, `tvTables()` montre qui joue à quoi, et qui est libre. Aucun point.

### Rester éveillé

`14-veille.js`. L'ordinateur de Fred qui s'endort coupe tous les téléphones. La page
demande donc de garder l'écran allumé, à partir du premier jeu ouvert et jusqu'aux
prix, ou tant que la télé est affichée. Jamais avant ni après, et plus du tout quatre
heures après le dernier geste. Un navigateur ne l'accorde qu'à une fenêtre visible ;
s'il refuse, *En jeu* le dit. Ça n'empêche pas la veille d'un portable qu'on ferme.

### Quel écran commande

`14-bandeau.js`. La dernière fenêtre ouverte tient la soirée. L'ancienne avait l'air
normale : trois résultats notés là n'arrivaient nulle part, et l'avis n'était que dans
*Joueurs*.

- **Remplacée, elle se fige** (`estReleve()`, `inert`) et le dit dans tous les onglets,
  avec *Reprendre ici*. Sa télé avoue qu'elle ne suit plus (`direct.releve`).
- **Un lien coupé ne bloque rien** : tout est gardé ici et repart tout seul. On le dit
  après quatre secondes seulement, pour qu'une mise à jour du site passe inaperçue.
- Un nouvel état du lien se dit dans `avisLien()`, jamais dans un seul onglet.

### Quand, et où

`05-quand.js`. `E.quand` est l'heure du mur, sans fuseau ; `E.ou`, un texte libre. Fred
les écrit au-dessus du lien d'invitation. On les lit sur l'invitation et sur la page de
chacun, jusqu'au premier jeu ; jamais sur l'accueil public.

- **Le fichier de calendrier vient du serveur de Fred** (`/api/agenda/<code>.ics`) : un
  iPhone n'ouvre son calendrier que pour un vrai fichier servi, pas pour un fabriqué
  dans la page. L'écran principal l'écrit, le relais le rend sans le lire, et seulement
  à qui a l'invitation ou sa page.
- Le champ de date se garde sans redessiner l'écran : il change à chaque chiffre de
  l'année, et le curseur retournerait au jour.

### Combien de temps

`05-duree.js`. Huit jeux au programme, et personne ne voyait que ça finissait à une heure
du matin. L'estimation se lit là où Fred choisit : dans le catalogue, au-dessus du
programme (`carteDuree`, une bande où chaque jeu est large comme il est long), puis dans
*En jeu*, à partir de maintenant.

- **`minutes`, au catalogue, compte une manche** avec sa remise en place. Un jeu ajouté en
  porte une : un test le demande. Dix minutes de pause entre deux jeux, cinq pour un petit.
- **Une estimation se dit au quart d'heure**, avec « environ » et « vers ». Jamais à la minute.
- Plus de monde que de manettes : une manche courte se joue en plusieurs tours. Une longue
  partie ne se refait pas. Deux tables en même temps ne s'additionnent pas.
- `x.minutes`, posé par Fred dans l'engrenage, l'emporte sur tout ; zéro rend l'estimation.
- **L'heure de fin ne sort pas de l'écran de Fred** : annoncée aux invités, elle deviendrait
  une promesse. La durée d'un jeu, elle, se lit sur sa fiche, au téléphone aussi.
- `debutA` se note toujours au lancement ; seul son affichage dépend du chronomètre.

### Qui est là

`05-presence.js`. `j.presence` vaut `"oui"`, `"non"` ou rien. **Rien compte comme
présent** : personne n'est écarté sans qu'on le dise.

- **S'en aller n'est pas être retiré.** Retirer quelqu'un efface ses résultats et les
  points de qui le suivait : dans une soirée simulée, une personne est tombée de 48 à 0.
  *S'en va* garde tout et cesse seulement de l'attendre. Un autre toucher le ramène.
- Une liste de gens **à attendre, à inscrire ou à défier** passe par `presents()` ; une
  liste de gens **dont la soirée se souvient** — classement, prix, alliances, souvenirs —
  par `deLaSoiree()`. Ne plus lire `E.joueurs` pour ça.
- Les envies et les apports d'un absent restent notés, et se lisent par `interesses()` et
  `quiApporte()` : s'il change d'avis, il retrouve tout.
- On répond de son téléphone, même quand l'écran principal est fermé. Une réponse vaut
  pour le jour annoncé (`pourLe`) : si la date change, on la redemande.
- La soirée commencée, seul Fred note un départ, mais chacun peut dire qu'il est là. Et
  qui fait un choix pour une partie l'est forcément.
- Archiver remet toutes les réponses à neuf.
- Les boutons disent *S'en va* et *De retour*, pas *Parti* : ça va à tout le monde.

### Arriver en retard

`05-retard.js`. Quelqu'un arrive après trois jeux, avec zéro. Sur sa fiche, Fred lui
compte d'un toucher ce qu'il aurait eu en passant son tour (`compterRetard`).

- **Seulement les jeux finis avant son premier vrai choix**, jamais les petits jeux, et
  rien si on ne passe pas son tour ce soir. Qui était là et n'a rien dit garde son zéro.
- **Seulement Fred.** C'est la seule chose qui s'écrit après le résultat, et elle n'entame
  pas le verrou : la moitié du maximum ne dépend d'aucun résultat. Ne jamais l'offrir au
  téléphone, ni l'étendre à un camp ou à un pari.
- Sur sa page, qui n'a encore rien fait lit *À toi de jouer*, pas son rang.

### La répétition

`05-repetition.js`. Essayer la soirée quelques jours avant, avec de vrais téléphones. On ne
pouvait en sortir qu'en archivant, ce qui effaçait la date, les réponses et les idées, et
laissait à chacun le souvenir d'une soirée qui n'avait pas eu lieu.

- **Deux soirées côte à côte.** Pendant l'essai, `E` est l'essai, et la vraie attend,
  intacte, dans `E.vraie`. Elle voyage avec : annulation, disque, serveur, autre appareil.
- **Seuls ceux qui essaient sont dans l'essai.** Les autres, chez eux, voient toujours la
  vraie soirée et y répondent. La publication porte les deux ; chaque page prend la sienne
  (`choisirSoiree`). Ce qui vient d'un absent, et toute inscription, passe par
  `dansLaVraie()`.
- **Terminer remet tout comme avant**, sauf ce qui n'était pas un essai : la tête et le nom
  que chacun s'est choisis, le nom de la soirée, et les règles si Fred dit oui.
- Ni ligue, ni archive, ni « Tout effacer », ni import pendant ce temps
  (`PAS_EN_REPETITION`) : la vraie soirée partirait avec.
- **Un code qui parcourt tous les joueurs, tous les jeux ou toutes les images** pour les
  garder passe par `tousLesJoueurs()` et `tousLesJeux()`. Oublier la vraie soirée effacerait
  les photos de ceux qui ne sont pas là.
- L'écran, les téléphones et la télé disent tous que rien ne compte.

### Un téléphone pour deux

`14-pages.js`. Un couple, un enfant sans téléphone. L'appareil retient les pages ouvertes
(`tourneo-mes-pages`), et leurs têtes restent en haut : on touche la sienne. *À toi !* paraît
sous qui a un choix à faire.

- Chacun garde sa place dans la rangée, et elle ne change jamais de hauteur.
- L'invitation est retenue aussi : sans elle, qui est entré avec le code de quatre
  caractères ne pouvait plus inscrire personne d'autre.
- Une page ouverte par erreur se retire au bas du profil. La personne reste dans la soirée.

### Entre deux soirées

Archiver efface les résultats, donc de quoi refaire l'image. `garderSouvenirs()` retient
ce qu'elle dit — quelques mots par personne, jamais l'image — dans `E.souvenirs`. Chacun
la retrouve sur sa page jusqu'au premier jeu de la soirée suivante, avec la ligue
(`telLigue`), que `etatPublic()` n'envoie qu'à ce moment-là. L'écran principal les montre
dans *La ligue*. La date est celle de la soirée (`dateSoiree`), pas celle de l'archivage.

### La première ouverture

Les images font les trois quarts du fichier. Avant, rien ne s'affichait tant qu'elles
n'étaient pas toutes là : 21 secondes sur un réseau de sous-sol, devant une page vide qui
portait les boutons de Fred. Le même fichier unique s'affiche maintenant en 4.

- **Le code d'abord, les images dans leurs propres blocs, à la fin** (`banques_images()`
  dans `build.py`). Chacun appelle `poserBanque()`, qui redessine. Ne rien remettre de
  lourd dans le premier bloc : un test garde sa taille. Les personnages y restent, ils sont
  légers et se choisissent dès l'inscription.
- Tout ce qui montre une image doit vivre sans : `balise()` rend `""`, `blason()` met le
  pictogramme.
- **Les demandes ont leur propre connexion** (`credentials:"omit"` dans `appel`). Sur celle
  de la page, nginx finit d'envoyer les images avant de répondre, et tout le gain disparaît.
  Ça ne se voit qu'à travers un vrai nginx en HTTP/2 : ne pas s'y fier sans l'essayer là.
- `body.attente` cache l'écran de l'organisateur jusqu'au démarrage.

### Lire la télé du divan

Des lettres de 5 mm sur un écran de 55 pouces ne se lisent pas à trois mètres.

- **Une seule unité, `--u`** : un centième de la hauteur de l'écran. Tout ce qui se lit à la
  télé s'en sert, avec `--mini` comme plancher. **Jamais de plafond en `rem`** : un écran
  deux fois plus fin écrirait deux fois plus petit. Un test refuse les deux fautes.
- **Rien ne reste dans le haut de l'écran.** Les cartes passent par `tuilesTV()`, qui choisit
  la disposition la plus grande (`disposer`), et se mesurent à elles-mêmes (`--k`).
- Un jeu sans gagnant montre son image en grand ; un jeu joué, son podium.

### Les listes à la télé

`rangees(n)` donne à chaque ligne la hauteur qui les fait toutes tenir, sur deux
colonnes au-delà de douze. Ne jamais couper une liste de joueurs : le dernier jeu en
perdait dès neuf, toujours ceux du bas.

### Les codes à la télé

Un code coupé ne se lit pas. `rangerCodes()` choisit le nombre de rangées, et la
feuille de style mesure la vraie place (`cqw`, `cqh`) : ne jamais y remettre de taille
fixe. À six joueurs, la télé en coupait déjà un.

### Le téléviseur pendant un duel

`tvDuel()` passe en tête de la rotation, face à face, partisans et bravos
dessous. Les compteurs bougent sur place (`majBravos`) : redessiner le
panneau à chaque bravo le ferait clignoter. Un défi relevé (`tvDefi`) et
la remise des prix (`tvPrix`, un à la fois) prennent aussi l'écran
d'eux-mêmes en arrivant : voir `estVedette`. `tvCodes()` montre les codes
de ceux qui ne sont pas encore reliés, et disparaît quand tout le monde
l'est.

### L'album

`14-album.js`, `14-appareil.js`, et `Album` dans `outils/serveur.py`. Chacun prend
ou envoie des photos de son téléphone ; toute la gang les voit et les télécharge,
une à une ou d'un coup.

- **Il vit au relais, hors de la soirée.** Ni l'annulation, ni les exports, ni
  les copies n'y touchent, et une photo part même quand l'écran principal est
  fermé. Sans relais, pas d'album. À la maison il reste en mémoire et s'efface
  avec le relais ; l'écran le dit.
- **Retirer une photo ou vider l'album ne s'annule pas** : c'est la seule entorse à
  la règle, et on le demande avant. Une photo retirée doit vraiment disparaître.
  Chacun retire les siennes, Fred n'importe laquelle.
- **Trente photos par personne et par soirée** (`photosMax`, 0 ferme l'album). Le
  relais fait respecter ce nombre, qu'il reçoit : c'est de la place, pas une règle
  du jeu. Archiver la soirée redonne une pellicule neuve et garde les photos.
- **Le téléphone réduit avant d'envoyer** (`reduirePhoto`). Redessinée au canvas, la
  photo perd l'endroit où elle a été prise. Ne jamais envoyer le fichier d'origine.
- **Le vieil appareil n'existe qu'à l'écran** : la photo est ce que montre la
  fenêtre (`cadrer`), sans cadre ni filtre. Fred l'a demandé ainsi. C'est le seul
  endroit où l'on se sert de `getUserMedia` : il lui faut HTTPS, donc à la
  maison, ou permission refusée, c'est l'appareil du téléphone qui s'ouvre.
- Une photo qui ne passe pas reste dans `album.echecs`, à renvoyer : prise dans
  Tourneo, elle n'existe nulle part ailleurs.
- Les écrans qui s'ouvrent par-dessus la page passent par `empiler` et `depiler`,
  pour que Retour ferme celui du dessus.
- **Jamais sur l'accueil public**, comme les portraits.

### En ligne

`14-enligne.js` et `demarrer_en_ligne()` dans `outils/serveur.py`. Ne sert
que si la page est signée `data-serveur="ligne"`.

- **Un lien secret fait l'organisateur** (`#o=`), rien d'autre. Derrière un
  serveur web, toutes les requêtes ont la même adresse : ne jamais y
  reconnaître Fred à son adresse. La clé quitte la barre d'adresse aussitôt
  lue, ne s'affiche nulle part — cet écran finit sur la télé — et ne
  s'écrit dans aucun journal.
- **Un mot de passe, en plus du lien**, choisi par Fred dans ses réglages, pour
  entrer par `/admin`. Il s'échange contre la clé ; dix essais ratés ferment
  la porte un quart d'heure, le lien secret l'ouvre toujours. Le serveur n'en
  garde qu'une empreinte (`acces.json`). **Le dépôt est public : aucun nom, aucun
  mot de passe, aucune valeur par défaut n'y entre jamais.**
- **Un lien d'invitation pour tout le monde** (`#i=`), que Fred ferme ou
  change quand il veut. On s'inscrit, on reçoit sa page. Rouvrir
  l'invitation ramène à sa page.
- **Un code de quatre caractères** (`court`), à dicter ou à lire sur la télé,
  s'échange contre ce lien. Il est assez court pour être deviné, donc le
  serveur compte les essais ratés (`CODES_MAX`). Changer le lien change le code.
- **L'accueil** (`14-accueil.js`) reçoit qui arrive sans rien : le champ du code,
  et un aperçu. L'aperçu est l'application elle-même, dessinée sur une soirée
  inventée : pas d'image à refaire quand l'interface change. Il est `inert`, et
  ne dit jamais rien de la vraie soirée, pas même son nom.
- **La couleur proposée à l'inscription n'est réservée à personne** : on n'envoie
  que celle qu'on a choisie, et `couleurLibre()` donne les autres à l'arrivée.
- **Un nom déjà pris attend la réponse de Fred** : même personne, ou
  quelqu'un d'autre. Ne jamais relier d'office, n'importe qui pourrait
  prendre la place d'un autre.
- **La file se redonne tant qu'elle n'est pas confirmée**, donc chaque
  demande doit pouvoir s'appliquer deux fois sans dommage.
- **Quel navigateur a raison ?** `ouvrirEnLigne()` compare la dernière
  version confirmée (`tourneo-accord`) à celle du serveur. L'accord ne
  s'écrit qu'**après** la soirée elle-même, jamais avant : l'inverse a déjà
  fait écraser une bonne version par une vieille. Identique : ce
  navigateur est à jour ou en avance. Différente : on reprend celle du
  serveur, et ça s'annule.
- **Une politique de contenu n'autorise que le script du fichier**, par son
  empreinte. Donc aucun `onclick=` dans le HTML, jamais. Les blocs d'images y passent
  aussi, chacun avec la sienne.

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
écrans de saisie — *En jeu*, *Réglages* — s'arrêtent à 780 px : un champ
de 1 100 px ne se remplit pas mieux qu'un champ de 700. *Joueurs* range
ses fiches côte à côte, pour que tous les codes se voient sans défiler.

### Le catalogue

`11-catalogue.js`, près de 180 jeux. **On feuillette des images, on ne lit
pas une liste** : une tuile, un nom, trois mots au plus dessous. Toucher
ajoute, toucher encore retire, et on ne quitte pas l'écran entre les deux.

- **Seulement des jeux où l'on se mesure.** Fred l'a demandé : ni solo, ni
  coopératif. Un jeu à score chacun son tour ne suffit pas.
- Les jeux vidéo portent `console` et se rangent par console ; `boite` est le
  titre exact de l'archive RetroArch, à la lettre. Vérifier un titre neuf
  dans l'arborescence du dépôt `libretro-thumbnails` avant de l'écrire.
- **Toucher un jeu montre sa fiche** (`ficheJeu`) : combien jouent, et une phrase
  de cent caractères au plus qui dit comment on gagne. Au téléphone dans le
  panneau du bas, à l'écran principal dans la barre du bas. Jamais sous les
  tuiles. `joueurs:[min, max]` compte une partie dans le même salon, pas en
  ligne ; vérifier avant d'écrire, l'archive RetroArch se trompe parfois. `minutes`
  compte une manche.
- Retirer un jeu d'un doigt est refusé dès que quelqu'un s'y intéresse
  (`retirable`), et ajouter un jeu déjà proposé retient la proposition avec
  ses inscrits.
- La recherche comprend le nom, la console et les petits noms
  (`SYNONYMES`). Elle ne redessine que `#cat-resultats`, pas la page. **Un nom
  écrit au complet reste affiché**, un jeu déjà pris aussi : une idée qui
  disparaît se lit « on ne connaît pas ce jeu ».
- **Le même catalogue s'ouvre sur le téléphone** (`telCatalogue`), sur toute la
  page, pendant la phase préparatoire. Fred l'a demandé : c'est la seule
  entorse au « tout visible d'un coup ». Les deux boutons habituels se
  présentent en bas quand on touche un jeu, et Retour ramène à sa page.
  `etatPublic()` y joint alors les références de toutes les jaquettes
  (`jaquettes`), et seulement pendant cette phase.

### Tactile

Cibles à 46 px minimum (`--tap`), `touch-action: manipulation`, retour
visuel à l'appui. L'application se manipule debout, une main, avec un
verre dans l'autre. Toute nouvelle commande respecte ça.

---

## 5. Conventions de code

- **JavaScript simple, sans transpilation.** `var`, `function`, pas de
  modules ES, pas de classes, pas de `async` sauf nécessité. Les fichiers
  de `src/js/` sont concaténés dans l'ordre alphabétique et partagent la
  portée globale. C'est volontaire : zéro outillage, zéro `node_modules`. Deux fonctions du même nom ? La
  deuxième gagne en silence : un test le refuse.
- **Aucune dépendance d'exécution.** Ni au build (Python standard +
  `cairosvg` pour les images seulement), ni au runtime.
- **Rendu complet à chaque changement.** `rendre()` réécrit toutes les
  vues et restaure le focus. Pas de diff, pas de réactivité. Suffisant
  pour douze joueurs, et beaucoup plus simple à raisonner.
- **L'état d'interface ne se sauvegarde pas.** `panneauOuvert`,
  `epreuveOuverte`, `choixPreset`, `mancheActive`, `ongletRang`,
  `jeuDeploye` sont des variables de module, jamais sérialisées ni
  exportées.
- **Les images vivent à part de la soirée** (`09-images.js`,
  `tourneo-images`). Un jeu n'en porte qu'une référence, `@` et douze
  caractères : `image` pour la jaquette, `ecran` pour la capture. Ne jamais
  remettre une image entière dans `E` : elle partirait dans chaque
  annulation et vers chaque téléphone, à chaque point. Le relais les reçoit
  à part (`refs`, `images`), dit lesquelles lui manquent, et les sert sous
  `/api/image/`. `vueDe()` et `balise()` sont les seuls à savoir où les
  prendre.
- **« En jeu » n'ouvre qu'un jeu à la fois.** `jeuActif()` choisit la
  partie lancée, sinon celle qui prend les déclarations, sinon la
  prochaine ; `jeuDeploye` l'emporte quand Fred en touche un autre. Les
  autres se replient en une ligne. Ne pas revenir à six cartes
  complètes : c'est l'écran qu'on tient debout, une main.
- **Relire un état passe par `etatDepuis(o)`** — disque, import, annulation
  et téléphones. Un champ ajouté à `etatVierge()` se normalise là, une fois.
- **Clés de stockage.** `tourneo-v1` et `tourneo-archives`. `Stockage.lire`
  reprend automatiquement les anciennes clés `tournoi-maison-*` la
  première fois, sans effacer l'original. Ce pont pourra disparaître
  après quelques soirées.
- **Codes des téléphones.** Rangés à part, sous `tourneo-codes`, jamais
  dans `E` : ils survivent ainsi à une annulation, ne partent pas dans un
  export et n'arrivent jamais sur un autre téléphone.
- **Déclarer passe par `declarerJoue`, `declarerSuit`, `declarerPari`,
  `declarerVide`** (`05-affiliation.js`), pour les boutons comme pour les
  téléphones. Elles retournent `null` ou le motif du refus.
- **Un rendu venu d'ailleurs passe par `rendreDoux()`**, jamais par
  `rendre()` : il attend que Fred ait fini de taper ou levé le doigt.
- **Pas de minuterie dans le lien avec le relais**, sauf pour réessayer
  après une panne : le navigateur endort celles d'une fenêtre cachée, et
  l'écran principal l'est souvent, derrière la télé.
- **Codes QR.** `13-qr.js`, écrit pour ne dépendre de personne, vérifié
  module par module contre python-qrcode. Toujours foncé sur blanc.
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
node tests/moteur.mjs            # 718 vérifications, sortie non nulle si échec
python3 tests/relais.py          # 118 vérifications du relais, à la maison et en ligne
python3 outils/serveur.py        # assemble, sert, ouvre l'écran principal
python3 outils/generer-apercus.py  # régénère aperçus et illustrations (cairosvg + Pillow)
python3 outils/jaquettes.py --essai  # la liste des jaquettes connues, sans rien télécharger
```

**Boucle obligatoire : modifier `src/` → build → tests.** Ne jamais
éditer `dist/tourneo.html` directement, il est écrasé au build.

Aucune image dans `src/js/` : la banque
est fabriquée au build à partir de `assets/apercus/` — les photos en
`.webp`, les dessins en `.png`, une seule extension par clé — et de
`assets/couvertures/`. Ne pas la
créer à la main.

**Pousser sur `dev` met le site en ligne.** Le VPS regarde chaque minute,
assemble, lance les deux suites et ne remplace la version en place que si
tout passe et que la nouvelle répond. Ne pas pousser pendant une soirée :
ça se remet tout seul, mais un redémarrage coupe les téléphones quelques
secondes. Tout est dans `deploiement/`, mode d'emploi compris. Le script
`deploiement/tourneo` tourne en administrateur et ne se met pas à jour
tout seul, exprès : ce qui vient du dépôt ne s'exécute que sous
l'utilisateur `tourneo`.

Sous Windows, `tourneo.bat` lance le relais d'un double-clic. Pour servir
le fichier sans relais, comme sur un hébergement :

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
- **Le navigateur range les soirées par adresse.** Ce qui a été saisi en
  double-cliquant (`file://`) n'apparaît pas sur `http://127.0.0.1:8765`,
  et l'inverse. On passe de l'un à l'autre par *Exporter* puis *Importer*
  — la ligue voyage avec. C'est aussi pourquoi le port est fixe et que
  `localhost` est renvoyé vers `127.0.0.1`.
- **À la maison, le relais fait confiance à l'ordinateur qui le porte**, et
  à lui seul, pour tenir la soirée. Ne jamais mettre ce mode-là derrière un
  serveur web : tout visiteur deviendrait l'organisateur. Un autre appareil reçoit la page d'invité. Ne pas
  assouplir ça sans penser à qui d'autre est sur le Wi-Fi.
- **La fenêtre miroir** (`#tv`) est en lecture seule et se synchronise
  par l'événement `storage`. Elle ne doit jamais écrire.
- **Le récapitulatif** est dessiné au canvas, pas via SVG sérialisé, pour
  éviter les canvas tachés. Il demande confirmation si le classement est
  encore scellé.
- **La ligue cumule par nom**, seul identifiant stable entre deux
  soirées. Une faute de frappe crée un joueur fantôme. Documenté dans
  l'interface, à ne pas « corriger » par des identifiants.
- Le fichier construit pèse ~2,1 Mo dont ~1,7 Mo d'images : 78 illustrations
  de jeux, 51 photos et des dessins. Normal, et chargé une seule fois. Tout
  sort en WebP pour cette raison ; c'est aussi pour ça qu'elles sont lissées avant
  l'encodage. Ne pas gonfler `COTE` sans regarder ce que ça coûte : les
  aperçus s'affichent à 54 px dans un blason et à ~214 px sur une tuile.
