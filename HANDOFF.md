# Handoff — Tourneo

État au moment du passage dans Claude Code. Ce document dit **où en est
le projet, pourquoi il est comme ça, et ce qui reste ouvert**. Les règles
à respecter sont dans `CLAUDE.md`, la suite des travaux dans
`DEVELOPMENT_PLAN.md`.

---

## Où en est le projet

L'application est **fonctionnelle et complète pour une première soirée**.
Rien n'est à moitié fait ; tout ce qui est là marche et est couvert par
les tests.

Ce qui existe :

| Domaine | État |
|---|---|
| Barème normalisé, points entiers, barème manuel par jeu | complet |
| Manches multiples, somme ou moyenne | complet |
| Affiliation : héritage, capacité, plafond bidirectionnel | complet |
| Paris de salon | complet |
| Départage explicite des égalités | complet |
| Mode aveugle (classement scellé) | complet |
| Annulation, 12 niveaux, `Ctrl+Z` | complet |
| Ligue multi-soirées, archives locales | complet |
| Récapitulatif PNG partageable | complet |
| Affichage TV, 5 panneaux en rotation, fenêtre miroir | complet |
| Chronomètre par jeu | complet, désactivé par défaut |
| 26 préréglages, chacun sa photo libre de droit | complet |
| 3 pictogrammes restants en illustration originale | complet |
| Charte visuelle propre à Tourneo : papier froid, encre bleue | complet |
| Podium du classement, colonne de navigation sur grand écran | complet |

| Estrades : duels où le salon choisit qui encourager | complet |
| Défis lancés d'un joueur à l'autre, depuis le téléphone ou l'écran | complet |
| Prix de fin de soirée : télé, téléphones, récapitulatif, ligue | complet |
| Page du joueur sur son téléphone, code QR, relais local | complet, à éprouver en vrai |
| En ligne : invitation, inscription à l'avance, auto-deploy | installé sur le VPS |
| Phase préparatoire : proposer, apporter, s'inscrire | complet, à éprouver en vrai |

**Non fait, et assumé :** pas de compte, pas de nuage, pas
d'appariements pour les duels. Voir le plan de développement.

---

## Le renommage en Tourneo

L'application s'appelait « Tournoi maison ». Elle s'appelle **Tourneo**
depuis le passage en dépôt. Le changement touche le titre, le manifeste,
le sigle de l'en-tête, le pied de page, le récapitulatif, le nom du
fichier produit (`dist/tourneo.html`) et les clés de stockage.

**« Tournoi maison » reste le nom par défaut de la soirée**, modifiable
dans les réglages. Marque et événement sont deux champs distincts : ne
pas les refusionner.

`Stockage.lire` reprend une fois les données enregistrées sous les
anciennes clés `tournoi-maison-v1` et `tournoi-maison-archives`, sans
effacer l'original. Ce pont peut être retiré après quelques soirées.

---

## Le passage du monolithe aux sources

L'application vivait dans un `tournoi.html` de 2 850 lignes contenant
126 ko de base64. Ingérable en git : chaque régénération d'image
réécrivait le fichier entier, et les diffs étaient illisibles.

Le dépôt sépare donc **sources** et **produit** :

```
src/          ce qu'on édite       → versionné, diffable
assets/       photos et aperçus    → versionné, binaire, stable
outils/       build et générateur
dist/         le produit           → NON versionné, reconstruit
```

Le build reconstitue exactement le fichier unique : mêmes 115
déclarations de haut niveau, CSS identique au caractère près. Vérifié à
la reprise.

**Conséquence pratique :** ne jamais éditer `dist/`. La boucle est
`src/` → `python3 outils/build.py` → `node tests/moteur.mjs`.

---

## Décisions de conception à ne pas défaire par accident

**Le barème normalisé plutôt qu'un barème fixe.** `base + étendue ×
(N−rang)÷(N−1)` avec `N` = participants classés dans la manche. Un barème
fixe type 10/7/5/3 transforme les jeux peu fréquentés en mines d'or : à
trois joueurs, finir troisième rapporterait 5 points pour une performance
médiocre. La formule normalisée donne la même espérance quel que soit le
nombre de participants. C'est testé, et c'est fragile à toute
« simplification ».

**Le plafond de coéquipiers est bidirectionnel.** Porter quelqu'un
consomme un lien chez le porteur aussi. C'est ce qui remplace la règle
d'exclusivité que j'avais d'abord proposée : le meilleur joueur de la
soirée sature son cercle après trois personnes et ne peut plus être
choisi, ce qui casse la boule de neige *et* force les noyaux d'équipe.
Fred a explicitement demandé cette version.

**L'héritage est à 100 %.** Choix de Fred, tournoi amical. Conséquence
assumée : un affilié peut apparaître sur le podium d'un jeu auquel il n'a
pas touché, avec exactement le score de son porteur. Si ça grince en
soirée, le taux descend à 70-80 % dans les réglages. **La capacité
d'accueil (2) est le seul frein réel à 100 %** — ne pas la retirer sans
baisser l'héritage.

**Les points sont entiers.** Sans arrondi, six participants donnent
10 / 8,4 / 6,8 / 5,2 / 3,6 / 2 : illisible sur un téléviseur. L'arrondi
ne casse pas la normalisation, vérifié à N = 2, 3, 4, 6, 8, 12.

**Le rendu est complet à chaque changement.** Pas de diff, pas de
réactivité, pas de framework. `rendre()` réécrit tout et restaure le
focus et le caret. À douze joueurs c'est instantané, et c'est infiniment
plus simple à raisonner qu'un arbre réactif. Ne pas « optimiser » ça sans
un problème mesuré.

**L'annulation photographie l'état plutôt que de déclarer les actions
destructrices.** Elle compare avant/après et n'empile que si quelque
chose a bougé. Résultat : impossible d'oublier de rendre une nouvelle
action annulable. Les archives de ligue sont dans la photo, sinon annuler
un archivage laisserait la soirée versée en double.

**La charte est celle de Tourneo.** L'application a d'abord emprunté
l'allure d'une autre, en vue d'une liaison entre les deux. Son auteur a
préféré qu'on ne réutilise pas son style ; Fred a choisi une direction
propre parmi plusieurs maquettes, et tout a été refait d'un coup : la
palette, le nom des jetons, l'en-tête de section, la mise en page sur
grand écran, tous les aperçus. Rien de l'ancienne allure ne doit revenir
par commodité — `CLAUDE.md`, section 4, dit quoi précisément, et le test
`Charte visuelle` le vérifie.

**Les aperçus sont imprimés à une encre.** Chaque photo est ramenée au
gris, puis encrée à la couleur de sa famille sur papier blanc. C'est ce
qui fait d'une grille de cinquante photos venues de partout une seule
planche. Les sept encres vivent à deux endroits — `PRESETS` côté
application, `FAMILLES` côté générateur — et doivent bouger ensemble.

**Des jaquettes comme RetroArch, sans qu'aucune entre au dépôt.** Fred
voulait les vraies boîtes et un catalogue qui s'habille seul. Le dépôt est
public : il porte donc les titres exacts et l'outil, pas les images. L'outil
imite l'arborescence de RetroArch, si bien que l'application n'apprend à lire
qu'un seul rangement, le sien comme celui d'un vrai RetroArch. L'archive
principale répondait 404 partout le jour où ç'a été écrit ; l'outil se
rabat sur le dépôt GitHub d'où elle se remplit.

**Une illustration par jeu, faite avec Codex.** Les dames, le backgammon et
Puissance 4 partageaient la même photo encrée. Fred a prêté son compte
ChatGPT le temps de générer 78 couvertures peintes, à une consigne commune :
un seul sujet, une palette propre, ni texte ni marque. Rien n'en dépend
ensuite : ce sont des fichiers comme les autres.

**Un relais, pas un serveur d'application.** Fred a demandé que chacun
accède à son profil par un code QR. Le plan prévoyait une application
hébergée avec base de données ; c'était un second produit, avec ses
règles à tenir d'accord avec les premières. Le relais ne fait que passer
les messages : l'écran principal garde l'état, applique les règles,
répond. Les téléphones chargent le même fichier et le même moteur, en
lecture seule. Résultat : aucune règle n'est écrite deux fois, l'annulation
couvre tout, et éteindre le relais ne perd rien.

**Un refus reste entre deux personnes.** La première idée montrait à la
télé tout défi lancé. C'est drôle pour celui qui lance, moins pour la
personne timide qu'on affiche devant dix autres. Seuls les défis relevés
passent à l'écran.

**Dans les estrades, le score est entier.** Même en *Compétitif*, où
suivre coûte le tiers des points. Fred veut que ceux qui ne jouent pas un
duel aient une vraie raison de crier ; un score amputé ferait d'eux des
spectateurs de seconde zone.

---

## Ce qui est incertain

**L'installation sur le VPS.** Essayée de bout en bout avec le même nginx
qu'Ubuntu 24.04, mais avec un faux `systemctl` : les restrictions du
service (`IPAddressDeny`, `ProtectSystem`) n'ont été que validées par
`systemd-analyze`, pas vécues. Certbot non plus. Si le service refuse de
démarrer, regarder d'abord de ce côté : `journalctl -u tourneo -n 30`.

**Le relais chez Fred.** Tout a été vérifié avec de vrais navigateurs sur
une même machine Linux : un écran principal, une fenêtre miroir et cinq
téléphones simulés, entrés en lisant les codes affichés. **Rien n'a encore
tourné sous Windows, ni avec de vrais téléphones sur un vrai Wi-Fi.** Les
points à surveiller : la question du pare-feu au premier lancement, le
choix de la bonne adresse si un VPN ou une machine virtuelle est installé,
et l'isolation que certains routeurs imposent entre appareils.

**La feuille claire sur un téléviseur.** L'affichage TV suit la même
charte que le reste : fond clair, meneur à l'encre. Sur un écran de
bureau c'est net ; dans un salon aux lumières baissées, un 55 pouces
presque blanc peut éblouir. Personne ne l'a encore vu en vrai. Si ça
gêne, le correctif est petit et déjà permis par la charte : redéfinir les
jetons de fond et de texte sous `#tv`, à partir de `--encre-nuit`, sans
toucher au reste. Voir `DEVELOPMENT_PLAN.md`, 2.2.

**Les visuels personnels de Fred.** Ses aperçus de
`assets/apercus/perso/` ont été fabriqués pour l'ancien fond sombre, avec
un dégradé noir en bas. Ils s'affichent toujours, mais il faut relancer
`outils/generer-apercus.py` chez lui pour qu'ils perdent ce dégradé.

**Le comportement de `localStorage` en `file://`.** La fenêtre miroir se
synchronise par l'événement `storage`, qui exige la même origine. En
`file://` les navigateurs sont inégaux. En HTTPS depuis le VPS, ça marche.
À tester en vrai avant de compter dessus le soir de la soirée.

**Le poids du fichier.** 2,1 Mo dont environ 1,7 Mo d'images, depuis que
chaque jeu a la sienne. Les photos pèsent un peu plus depuis qu'elles sont imprimées à l'encre : des
aplats saturés se compriment moins bien qu'une image sombre. Acceptable pour
une application locale mise en cache une fois. Les photos sont déjà
lissées, ramenées à 256 px et encodées en JPEG ; le prochain levier
serait de descendre à 224 px (−40 ko environ) avant d'envisager des
fichiers séparés — mais ça, ça coûte l'autonomie du fichier unique, qui
est un invariant de l'application.

---

## Les trois premières choses à faire — toutes faites

Elles étaient détaillées dans `DEVELOPMENT_PLAN.md`, phase 1, qui est
close. La phase 2 — une charte à soi — est faite, à une vérification
près : le téléviseur dans un vrai salon. La suite se trouve en phase 3
(décharger l'organisateur).

1. ~~**Alerter quand un porteur n'a pas de rang.**~~ Fait : la carte du
   jeu le signale et la clôture demande confirmation en nommant les
   affiliés concernés. C'était le dernier trou fonctionnel connu.
2. ~~**Le classement à la moyenne par jeu disputé.**~~ Fait : le segment
   *À la moyenne* remet le retardataire dans la conversation, sans
   toucher au vainqueur officiel, qui reste celui du cumul.
3. ~~**Les profils de règles.**~~ Fait : *Simple*, *Compétitif* et
   *Chaos* posent un jeu de règles cohérent d'un coup, en tête des
   réglages.

---

## Contexte utile

Fred organise la soirée chez lui, à Portneuf. Il tient l'appareil ; les
autres regardent le téléviseur. L'application n'a jamais été testée avec
de vrais joueurs — **c'est le test qui compte**, et celui qu'aucune suite
de régression ne remplace. Les règles vont probablement bouger après la
première soirée : c'est prévu, tout est paramétrable.

Estimations : Fred veut systématiquement une estimation **solo** et une
estimation **assistée par IA** côte à côte pour tout travail chiffré.
