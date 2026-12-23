#!/usr/bin/env node
/**
 * Suite de régression du moteur.
 *
 *     node tests/moteur.mjs
 *
 * Charge dist/tourneo.html, évalue son script dans un DOM minimal et
 * vérifie les invariants du tournoi. Aucune dépendance : Node seul.
 * Lancez outils/build.py avant, sinon vous testez la version précédente.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const RACINE = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = path.join(RACINE, "dist", "tourneo.html");

if (!fs.existsSync(HTML)) {
  console.error("dist/tourneo.html absent — lancez d'abord : python3 outils/build.py");
  process.exit(1);
}
const html = fs.readFileSync(HTML, "utf8");
// \r?\n : un dépôt cloné sous Windows peut arriver en fins de ligne CRLF.
const blocs = [...html.matchAll(/<script>\r?\n([\s\S]*?)\r?\n<\/script>/g)].map((m) => m[1]);
if (!blocs.length) {
  console.error("Aucun bloc <script> dans dist/tourneo.html — reconstruisez : python3 outils/build.py");
  process.exit(1);
}
const source = blocs.join("\n");

/* ── DOM minimal : assez pour que le module se charge sans navigateur ── */
const faux = {
  addEventListener() {}, click() {}, focus() {}, setAttribute() {}, getAttribute: () => null, scrollIntoView() {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  style: {}, querySelectorAll: () => [], querySelector: () => null,
  hidden: false, textContent: "", innerHTML: "",
  getContext: () => ({
    fillRect() {}, fillText() {}, beginPath() {}, moveTo() {}, arcTo() {},
    arc() {}, closePath() {}, fill() {}, stroke() {}, drawImage() {},
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop() {} }),
  }),
  toDataURL: () => "data:image/png;base64,TEST",
};
global.window = {
  localStorage: {
    _: {},
    getItem(k) { return this._[k] ?? null; },
    setItem(k, v) { this._[k] = v; },
    removeItem(k) { delete this._[k]; },
  },
  matchMedia: () => ({ matches: false }),
  addEventListener() {}, open() {}, scrollTo() {},
};
global.location = { hash: "", href: "http://local/t.html", protocol: "http:" };
global.document = {
  addEventListener() {}, getElementById: () => faux, querySelector: (s) => (s === "main" ? faux : null), querySelectorAll: () => [],
  documentElement: {}, body: { classList: { add() {}, remove() {}, toggle() {} } },
  activeElement: null, createElement: () => faux,
};
Object.defineProperty(global, "navigator", { value: {}, configurable: true });
global.setTimeout = () => 0;
global.clearTimeout = () => {};
global.setInterval = () => 0;
global.Blob = class {};
global.URL = { createObjectURL: () => "", revokeObjectURL() {} };
global.Image = class {};
global.confirm = () => true;
global.alert = () => {};

const EXPORTS = [
  "getE:()=>E", "reglagesDefaut", "etatVierge", "normaliserEpreuve", "barmeAutoPour",
  "calculerEpreuve", "classement", "criteresTous", "podium", "faitsSaillants",
  "estAveugle", "pointsRestants", "epreuvesRestantes", "maxPointsEpreuve",
  "partenairesDe", "blocageAffiliation", "porteursPossibles", "porteursSansRang",
  "jeuActif", "carteJeuRepliee", "archiverSoiree",
  "ligue", "classementMoyenne", "vueMoyenne", "lireArchives", "traiterClic", "traiterChangement", "instantane", "memoriser", "annuler",
  "historique", "APERCUS", "COUVERTURES", "couvertureDe", "ICONES", "PRESETS", "PALETTE", "PROFILS", "profilActif",
  "apercuDe", "blason", "entete", "jeton", "estPale", "couleurReprise", "normaliserJoueur",
  "aEstrades", "changerPlaces", "ouvrirDeclarations", "declarerEnvie", "declarerJoue", "declarerSuit", "declarerPari", "estradesASuggerer",
  "pairesAlliance", "traiterGeste", "compterBravos", "bravosDe", "codeDe", "etatPublic", "vueTelephone", "tvDuel",
  "qrMatrice", "qrSVG", "reprendreArchives", "lancerDefi", "repondreDefi", "retirerDefi", "jeuxDefiables", "defisLances",
  "lesPrix", "prixVisibles", "placesAuFil", "noterClameur", "nomsPrix", "tvPrix", "tvDefi", "fois", "enumerer", "SERVEUR", "HOTE", "TELEPHONE",
  "recevoirFile", "trancherHomonyme", "file:()=>file", "blocInvitation", "invitationOuverte", "LIGNE",
  "confirmerEnLigne", "declarerPasse", "pointsPasse", "proposer", "retirerProposition", "manqueApport", "enPreparation", "etatDepuis", "appliquerFile",
  "vueTournoi", "vueCeSoir", "vueLigue", "vueJoueurs", "vueReglages", "vueDeroulement",
  "enEquipes", "membres", "lesEquipes", "changerEquipes", "changerDEquipe", "partisansEquipe", "nomCamp", "podiumEquipes", "declarerJoue", "declarerSuit", "tvDuel", "faitsSaillants", "ouvrirDeclarations",
  "copies", "lireCopies", "copieAvant", "reprendreCopie", "archiverSoiree", "ecrireArchives", "momentDe",
  "lancerVote", "choixDuVote", "voter", "voixPour", "sansVoix", "meneurVote", "blocVote", "tvVote",
  "pasReglage", "limitePhotos", "avecAlbum", "album", "jourDe", "parDate", "telPhotos", "tvPhotos", "grillePhotos", "tel", "appareilPossible",
  "manchePleine", "apportTexte", "presenceDe", "poserPresence", "estParti", "presents", "deLaSoiree", "aLaisseTrace", "interesses", "reponses", "direQuiVient", "carteQuiVient", "boutonsPresence", "telReponse", "telAbsent", "sansVoix", "joueursLibres", "garderSouvenirs", "souvenirGarde", "normaliserSouvenirs", "blocSouvenirsGardes", "dateSoiree", "telLigue", "maLigue",
  "souvenirDe", "souvenirPret", "meilleurMoment", "blocSouvenirs", "telSouvenir",
  "indexManche", "mancheAFaire", "manchesSansResultat", "misesPossibles", "couleurLibre", "aDecider", "telAppel", "telChoix", "telNote", "noter", "oublierNote", "reposerNotes", "notes:()=>notes", "estMarqueur", "confierResultats", "tableDe", "joueursLibres", "direPris", "quiLance", "rangerCodes", "tablesOuvertes", "tvTables", "veillerEncore", "quandPropre", "direQuand", "dansCombien", "soireeAnnoncee", "fichierCalendrier", "telQuand", "champsQuand", "tvClassement", 
  "PETITS", "totaux", "horsCourse", "toucherPetit", "lancerPetit", "rouvrirPetit", "changerPetit", "verdictPetit", "direPetit", "tuilesRegles",
  "PERSONNAGES", "AVATARS", "portraitPropre", "choixPortrait", "refsDesJeux", "portraitSVG", "poserInscription",
  "catalogue", "chercherJeux", "ficheJeu", "combienJouent", "suggestionsJeux", "resultatsCatalogue", "appareiller", "associer", "deposerVue", "lireImages", "elaguerImages", "retirerImages", "paquetImages", "imagesRecues",
  "reprendreImages", "CONSOLES", "VEDETTES", "SYNONYMES", "cleNom", "jeuDepuisNom", "retirable", "vueDe", "normaliserDefis:()=>0",
  "catalogueJeux", "panneauEpreuve", "carteJeu", "tvClassement", "tvDerniere",
  "dureeSoiree", "dureeJeu", "resteJeu", "direSoiree", "direDuree", "direHeure", "pasDuree", "carteDuree", "reglageDuree",
  "commencerRepetition", "ligue", "telGererPages", "finirRepetition", "rejoindreRepetition", "dansLaVraie", "carteRepetition", "carteQuiEssaie", "repet:()=>repet", "avisRepetition", "choisirSoiree", "telEssai", "peutRepeter", "annuler",
  "jeuxManques", "pointsRetard", "boutonRetard", "telScore",
  "lirePages", "retenirPage", "oublierPage", "retenirInvitation", "quiEst", "telPages", "telGererPages", "vueInvitation",
  "disposer", "poserBanque", "blason", "jetonDe", "tvJeux", "tvAlliances", "tvSaillants", "panneauxDisponibles", "dessinerRecap", "id",
];
const A = new Function(source + "; return {" + EXPORTS.join(",") + "};")();

/* ── Micro-harnais ──────────────────────────────────────────────────── */
let reussis = 0, echecs = [];
const groupes = [];
function groupe(nom) { groupes.push(nom); console.log("\n" + nom); }
function verifie(quoi, condition, detail) {
  if (condition) { reussis++; console.log("  ok   " + quoi); }
  else { echecs.push(quoi + (detail ? " — " + detail : "")); console.log("  ÉCHEC " + quoi + (detail ? "  (" + detail + ")" : "")); }
}
function egal(quoi, obtenu, attendu) {
  verifie(quoi, JSON.stringify(obtenu) === JSON.stringify(attendu),
          `obtenu ${JSON.stringify(obtenu)}, attendu ${JSON.stringify(attendu)}`);
}

function neuf(joueurs = ["Ariane", "Bruno", "Carmen", "Dorval", "Ema"]) {
  const E = A.getE();
  Object.assign(E, A.etatVierge());
  E.joueurs = joueurs.map((n, i) => ({ id: "j" + i, nom: n, couleur: A.PALETTE[i] }));
  E.epreuves = [];
  return E;
}
const bouton = (a, at = {}) => ({ getAttribute: (k) => (k === "data-act" ? a : at[k] ?? null), tagName: "BUTTON" });
function geste(a, at = {}) {
  const avant = A.instantane();
  A.traiterClic(a, bouton(a, at));
  A.memoriser(avant, a);
}

/* ── 1. Barème ──────────────────────────────────────────────────────── */
groupe("Barème normalisé");
{
  neuf();
  egal("six participants donnent des entiers", A.barmeAutoPour(6), [10, 8, 7, 5, 4, 2]);
  for (const n of [2, 3, 4, 6, 8, 12]) {
    const b = A.barmeAutoPour(n);
    const moy = b.reduce((s, x) => s + x, 0) / n;
    verifie(`espérance constante à N=${n}`, Math.abs(moy - 6) < 0.6, `moyenne ${moy.toFixed(2)}`);
  }
  verifie("le premier touche toujours le maximum", A.barmeAutoPour(9)[0] === 10);
  verifie("le dernier touche toujours la base", A.barmeAutoPour(9)[8] === 2);

  const E = A.getE();
  const pts = (rangs, plus = {}) => { const x = A.normaliserEpreuve({ id: "e", nom: "Catan", statut: "terminee", participants: rangs.map((_, i) => "j" + i), manches: [{ id: "m", rangs: Object.fromEntries(rangs.map((r, i) => ["j" + i, r])) }], ...plus });
    E.epreuves = [x]; const r = A.calculerEpreuve(x).parJoueur; return rangs.map((_, i) => r["j" + i].pts); };
  egal("un gagnant, quatre ex æquo : ils se partagent leurs places", pts([1, 2, 2, 2, 2]), [10, 5, 5, 5, 5]);
  egal("un seul perdant aussi", pts([1, 1, 1, 1, 2]), [7, 7, 7, 7, 2]);
  egal("à poids double, Catan donne 20 et 10", pts([1, 2, 2, 2, 2], { poids: 2 }), [20, 10, 10, 10, 10]);
  egal("le suivant garde sa vraie place", pts([1, 1, 2, 3]), [9, 9, 5, 2]);
  egal("le numéro saisi n'y change rien", pts([1, 1, 3, 5]), pts([1, 1, 2, 3]));
  egal("un duel nul se partage", pts([1, 1]), [6, 6]);
  egal("sans égalité, rien ne change", pts([3, 1, 2, 5, 4]), [6, 10, 8, 2, 4]);
  const essais = [[1, 1, 2], [1, 2, 2, 2], [1, 1, 2, 2, 3], [1, 2, 2, 3, 3], [1, 1, 1, 1, 1]];
  verifie("INVARIANT : l'espérance reste constante avec des égalités", essais.every((r) => Math.abs(pts(r).reduce((s, n) => s + n, 0) / r.length - 6) < 0.6), JSON.stringify(essais.map((r) => pts(r))));
  egal("un barème à la main se partage aussi", pts([1, 2, 2], { mode: "manuel", baremeManuel: [12, 6, 2] }), [12, 4, 4]);

  const x = A.normaliserEpreuve({ id: "e", nom: "Catan", statut: "en_jeu", participants: ["j0", "j1", "j2", "j3"], manches: [{ id: "m", rangs: {} }] }); E.epreuves = [x];
  geste("rang-suivant", { "data-ep": "e", "data-j": "j2" }); geste("rang-autres", { "data-ep": "e" });
  egal("un geste pour le gagnant, un pour tous les autres", x.manches[0].rangs, { j2: 1, j0: 2, j1: 2, j3: 2 });
}

/* ── 2. Manches ─────────────────────────────────────────────────────── */
groupe("Manches multiples");
{
  const E = neuf();
  const x = A.normaliserEpreuve({
    id: "mk", nom: "Kart", statut: "terminee", participants: ["j0", "j1", "j2"],
    manches: [{ id: "a", rangs: { j0: 1, j1: 2, j2: 3 } },
              { id: "b", rangs: { j0: 3, j1: 1, j2: 2 } },
              { id: "c", rangs: { j0: 2, j1: 1, j2: 3 } }],
  });
  E.epreuves = [x];
  const somme = A.calculerEpreuve(x).parJoueur;
  egal("somme des trois manches", [somme.j0.pts, somme.j1.pts, somme.j2.pts], [18, 26, 10]);
  x.cumul = "moyenne";
  const moy = A.calculerEpreuve(x).parJoueur;
  egal("moyenne des trois manches", [moy.j0.pts, moy.j1.pts, moy.j2.pts], [6, 9, 3]);
  verifie("la moyenne ne dépend pas du nombre de manches",
          A.maxPointsEpreuve(x) === A.maxPointsEpreuve(A.normaliserEpreuve({ id: "z", cumul: "moyenne" })));
}

/* ── 3. Affiliation ─────────────────────────────────────────────────── */
groupe("Affiliation");
{
  const E = neuf();
  const x = A.normaliserEpreuve({
    id: "e", nom: "Catan", poids: 2, statut: "terminee", participants: ["j0", "j1", "j2"],
    manches: [{ id: "a", rangs: { j0: 1, j1: 2, j2: 3 } }], affiliations: { j3: "j0" },
  });
  E.epreuves = [x];
  const r = A.calculerEpreuve(x).parJoueur;
  egal("héritage à 100 %, poids appliqué", [r.j0.pts, r.j3.pts], [20, 20]);
  E.reglages.tauxHeritage = 70; E.reglages.decimales = 1;
  egal("héritage à 70 %", A.calculerEpreuve(x).parJoueur.j3.pts, 14);
  E.reglages.tauxHeritage = 100; E.reglages.decimales = 0;

  verifie("on ne peut pas se suivre soi-même", !!A.blocageAffiliation(x, "j1", "j1"));
  verifie("le porteur doit jouer", !!A.blocageAffiliation(x, "j3", "j4"));
  x.affiliations = { j3: "j0", j4: "j0" };
  verifie("capacité d'accueil respectée", A.blocageAffiliation(x, "j2", "j0")?.court === "complet");
}

groupe("Classement à la moyenne");
{
  const E = neuf(["Ariane", "Bruno", "Carmen"]);
  // Ariane et Bruno sont là depuis le début ; Carmen n'arrive qu'au
  // quatrième jeu, et le gagne. Au cumul elle ferme la marche malgré ça.
  const duel = (id, nom, premier, second) =>
    A.normaliserEpreuve({ id, nom, statut: "terminee", participants: [premier, second],
      manches: [{ id: "m", rangs: { [premier]: 1, [second]: 2 } }] });
  E.epreuves = [
    duel("g1", "Kart", "j0", "j1"),
    duel("g2", "Tekken", "j1", "j0"),
    duel("g3", "Échecs", "j0", "j1"),
    A.normaliserEpreuve({ id: "g4", nom: "Dards", statut: "terminee", participants: ["j0", "j1", "j2"],
      manches: [{ id: "m", rangs: { j2: 1, j0: 2, j1: 3 } }] }),
  ];
  const parNom = (l) => l.map((r) => r.joueur.nom);
  egal("au cumul, la retardataire est dernière", parNom(A.classement()).at(-1), "Carmen");
  const m = A.classementMoyenne();
  egal("à la moyenne, elle passe devant", parNom(m)[0], "Carmen");
  egal("seuls les jeux disputés comptent", m.find((r) => r.joueur.nom === "Carmen").jeux, 1);
  egal("et le cumul reste lisible à côté",
    m.find((r) => r.joueur.nom === "Carmen").total, 10);

  // Un joueur qui n'a rien touché n'a pas de moyenne, et ferme la marche.
  E.joueurs.push({ id: "j9", nom: "Zoé", couleur: A.PALETTE[3] });
  const m2 = A.classementMoyenne();
  egal("celui qui n'a rien joué n'a pas de moyenne", m2.at(-1).moyenne, null);
  verifie("la vue le dit", /pas encore entré en jeu/.test(A.vueMoyenne()));

  // Une moyenne est un total déguisé : elle se tait sous le sceau.
  E.reglages.aveugleActif = true; E.reglages.aveugleDernieres = 2;
  E.epreuves.push(A.normaliserEpreuve({ id: "g3", nom: "Catan", statut: "a_venir", participants: [] }));
  verifie("le sceau couvre aussi la moyenne", A.estAveugle() && /Classement scell/.test(A.vueMoyenne()));
  verifie("et aucun total ne fuit", !/au cumul/.test(A.vueMoyenne()));
  E.reglages.aveugleActif = false;
}

groupe("Profils de règles");
{
  // annuler() remplace l'objet E : on le relit à chaque fois, jamais capturé.
  const R = () => A.getE().reglages;
  neuf();
  A.historique.length = 0;
  egal("une soirée neuve s'ouvre sur les règles simples", A.profilActif(), "simple");

  geste("profil", { "data-p": "competitif" });
  egal("le profil choisi devient l'actif", A.profilActif(), "competitif");
  egal("ses valeurs sont posées",
    [R().tauxHeritage, R().capaciteAffilies, R().gainPari, R().aveugleActif, R().decimales],
    [70, 1, 2, true, 1]);

  geste("profil", { "data-p": "chaos" });
  egal("Chaos lève les deux limites d'équipe",
    [R().capaciteActive, R().plafondActif], [false, false]);

  // Un profil ne touche ni le barème, ni le chrono, ni les avertissements.
  R().ptsEtendue = 12; R().chronoActif = true;
  geste("profil", { "data-p": "simple" });
  egal("le barème et le chrono ne bougent pas", [R().ptsEtendue, R().chronoActif], [12, true]);
  egal("et le profil reste reconnu", A.profilActif(), "simple");

  R().gainPari = 4;
  egal("un réglage qui s'en écarte rend la main", A.profilActif(), null);
  verifie("la vue le dit", /à votre goût/.test(A.vueReglages()));

  geste("profil", { "data-p": "simple" });
  egal("le profil écrase bien le réglage isolé", R().gainPari, 3);
  A.annuler();
  egal("poser un profil s'annule", R().gainPari, 4);

  geste("profil", { "data-p": "inconnu" });
  egal("un profil inconnu ne casse rien", R().gainPari, 4);
}

groupe("Porteur sans rang");
{
  const E = neuf();
  const x = A.normaliserEpreuve({
    id: "e", nom: "Tekken", statut: "en_jeu", participants: ["j0", "j1"],
    manches: [{ id: "a", rangs: { j1: 1 } }], affiliations: { j2: "j0", j3: "j0" },
  });
  E.epreuves = [x];
  const o = A.porteursSansRang(x);
  egal("le porteur sans rang est signalé", o.map((v) => v.porteur), ["j0"]);
  egal("ses deux affiliés sont nommés", o[0].affilies, ["j2", "j3"]);
  verifie("la carte le dit avant la clôture", /Un porteur sans rang/.test(A.carteJeu(x)));
  verifie("les affiliés sont nommés dans la carte",
    /Carmen/.test(A.carteJeu(x)) && /Dorval/.test(A.carteJeu(x)));

  x.manches[0].rangs.j0 = 2;
  egal("plus rien à signaler une fois le porteur classé", A.porteursSansRang(x), []);

  // Rien n'est classé : tout le monde est sans rang, ce n'est pas une alerte.
  const y = A.normaliserEpreuve({
    id: "f", statut: "en_jeu", participants: ["j0", "j1"], affiliations: { j2: "j0" },
  });
  egal("aucune alerte tant que rien n'est classé", A.porteursSansRang(y), []);
}

groupe("Un seul jeu déployé");
{
  const E = neuf();
  E.epreuves = [
    A.normaliserEpreuve({ id: "a", nom: "Catan", statut: "terminee", participants: ["j0"],
                          manches: [{ id: "m", rangs: { j0: 1 } }] }),
    A.normaliserEpreuve({ id: "b", nom: "Tekken", statut: "en_jeu", participants: ["j1"] }),
    A.normaliserEpreuve({ id: "c", nom: "Dards", statut: "a_venir", participants: [] }),
  ];
  egal("la partie lancée s'ouvre d'office", A.jeuActif(), "b");
  const vue = A.vueDeroulement();
  egal("un seul jeu déployé", (vue.match(/class="carte" id="jeu-/g) || []).length, 1);
  egal("les autres sont repliés", (vue.match(/jeu-replie/g) || []).length, 2);
  verifie("un replié se résume en une ligne", /en tête/.test(A.carteJeuRepliee(E.epreuves[0])));

  geste("deployer-jeu", { "data-ep": "c" });
  egal("une touche ouvre le jeu choisi", A.jeuActif(), "c");
  verifie("et le jeu lancé se replie", /jeu-replie[^]*Tekken/.test(A.vueDeroulement()));

  E.epreuves = E.epreuves.filter((x) => x.id !== "c");
  egal("un jeu supprimé rend la main au choix automatique", A.jeuActif(), "b");
}

groupe("Réglages");
{
  neuf(); A.historique.length = 0;
  const R = () => A.getE().reglages, cran = (k, s) => geste("r-pas", { "data-k": k, "data-s": String(s) }), un = (k) => geste("r-inter", { "data-k": k });
  const lu = A.vueReglages();
  verifie("les règles se lisent sans un seul bouton de réglage", !/r-pas|r-inter/.test(lu) && /Jouer/.test(lu) && /Suivre/.test(lu) && /Deviner/.test(lu));
  verifie("et sans pavé de texte", !/<p[^>]*>[^<]{90,}/.test(lu), (lu.match(/<p[^>]*>[^<]{90,}/) || [""])[0]);
  verifie("la limite d'équipe ne se montre que si elle existe", !/coéquipier/.test(lu));
  geste("personnaliser");
  verifie("un geste, et les boutons apparaissent", /data-act="r-pas"/.test(A.vueReglages()) && /role="switch"/.test(A.vueReglages()));
  cran("premier", 1); egal("le premier touche 11, le dernier garde 2", [R().ptsBase, R().ptsEtendue, A.barmeAutoPour(3)[0]], [2, 9, 11]);
  cran("dernier", 1); egal("le dernier monte à 3, le premier garde 11", [R().ptsBase, R().ptsEtendue], [3, 8]);
  for (let i = 0; i < 20; i++) cran("dernier", 1);
  verifie("le dernier ne rattrape jamais le premier", R().ptsEtendue === 1 && R().ptsBase === 10, JSON.stringify([R().ptsBase, R().ptsEtendue]));
  verifie("un bouton au bout de sa course se grise", /data-k="dernier" data-s="1"[^>]*disabled/.test(A.vueReglages()));
  for (let i = 0; i < 9; i++) cran("places", 1);
  egal("au-delà de six places, plus de limite", [R().capaciteActive, /&#8734;/.test(A.vueReglages())], [false, true]);
  cran("places", -1); egal("et on revient à six", [R().capaciteActive, R().capaciteAffilies], [true, 6]);
  cran("taux", -1); egal("suivre rapporte par dixièmes", R().tauxHeritage, 90);
  un("ronds"); egal("sans points ronds, on compte et on affiche les dixièmes", [R().pointsEntiers, R().decimales], [false, 1]);
  un("ronds"); egal("et retour", [R().pointsEntiers, R().decimales], [true, 0]);
  un("parisActifs"); verifie("sans paris, leur réglage se tait", !R().parisActifs && !/data-k="pari"/.test(A.vueReglages()));
  A.annuler(); verifie("chaque cran s'annule", R().parisActifs);
  geste("personnaliser");

  // Les joueurs voient les mêmes tuiles, sans pouvoir y toucher.
  A.getE().epreuves = [A.normaliserEpreuve({ nom: "Dards" })];
  const tel = () => A.vueTelephone(A.getE().joueurs[0]);
  verifie("les règles sont sur la page du joueur", /class="regles/.test(tel()) && !/r-pas|r-inter|data-act/.test(tel()));
  verifie("telles que Fred les a réglées", /90&nbsp;% des points/.test(tel()) && !/coéquipier/.test(tel()));
  un("plafondActif"); verifie("et elles suivent ses changements", /3 coéquipiers au plus/.test(tel())); un("plafondActif");
  const place = (h) => [h.indexOf("Comment ça compte"), h.indexOf("Ton profil")];
  verifie("une seule fois, avant le profil", tel().split("Comment ça compte").length === 2 && place(tel())[0] < place(tel())[1]);
  A.getE().epreuves[0].statut = "en_jeu";
  verifie("pendant la soirée aussi, une seule fois", tel().split("Comment ça compte").length === 2);

  const avant = { version: 3, joueurs: [], epreuves: [{ nom: "Dards" }], reglages: { ...A.reglagesDefaut(), plafondActif: true } };
  const passe = (o) => A.etatDepuis(o).reglages.plafondActif;
  egal("une soirée d'avant, jamais réglée, passe aux règles simples", passe(avant), false);
  egal("une soirée commencée garde les siennes", passe({ ...avant, epreuves: [{ nom: "Dards", statut: "en_jeu" }] }), true);
  egal("des règles choisies aussi", passe({ ...avant, reglages: { ...avant.reglages, gainPari: 5 } }), true);
  egal("et qui remet la limite ensuite la garde", passe({ ...avant, version: 4 }), true);
}

groupe("Passer son tour");
{
  const E = neuf(), jeu = (o) => { const x = A.normaliserEpreuve(Object.assign({ id: "g", nom: "Kart", statut: "declarations", participants: ["j0", "j1", "j2"] }, o)); E.epreuves = [x]; return x; };
  const rangs = (x, ...r) => { x.manches = r.map((m, i) => ({ id: "m" + i, rangs: m })); return A.calculerEpreuve(x).parJoueur; };
  const trois = { j0: 1, j1: 2, j2: 3 };
  let x = jeu(); x.paris.j3 = "j0"; x.affiliations.j4 = "j0";
  egal("on passe, et ses autres choix s'effacent", [A.declarerPasse(x, "j3"), A.declarerPasse(x, "j4"), x.abstentions, x.paris, x.affiliations], [null, null, ["j3", "j4"], {}, {}]);
  egal("la moitié du maximum", [rangs(x, trois).j3.pts, A.pointsPasse(x)], [5, 5]);
  egal("rien tant que le jeu n'est pas noté", rangs(x, {}).j3.pts, null);
  egal("trois manches additionnées : la moitié de trente", rangs(x, trois, trois, trois).j3.pts, 15);
  x.cumul = "moyenne"; egal("à la moyenne : la moitié d'une seule", rangs(x, trois, trois, trois).j3.pts, 5); x.cumul = "somme";
  egal("seules les manches jouées comptent", rangs(x, trois, trois, {}).j3.pts, 10);
  x.poids = 0.5; egal("un défi vaut dix demi-points : 2,5 devient 2", rangs(x, trois).j3.pts, 2);
  x.poids = 1; E.reglages.ptsEtendue = 9; E.reglages.decimales = 1;
  egal("arrondi vers le bas, même quand on compte les dixièmes", rangs(x, trois).j3.pts, 5);
  E.reglages.ptsEtendue = 8; E.reglages.decimales = 0;
  x.mode = "manuel"; x.baremeManuel = [3, 9, 1]; egal("un barème à la main compte aussi", rangs(x, trois).j3.pts, 4); x.mode = "auto";
  rangs(x, trois); x.statut = "terminee";
  egal("passer ne met jamais sur le podium", A.podium(x, 5).map((p) => p.jid), ["j0", "j1", "j2"]);
  egal("les points vont au classement", A.classement().find((r) => r.joueur.id === "j3").total, 5);
  egal("et le jeu compte dans la moyenne", A.classementMoyenne().find((r) => r.joueur.id === "j3").jeux, 1);
  egal("sans servir au départage", A.criteresTous().j3, { victoires: 0, meilleur: 0, joues: 0 });
  verifie("la télé le dit, après les autres", /passé son tour/.test(A.tvDerniere(x)) && A.tvDerniere(x).indexOf("d-j2") < A.tvDerniere(x).indexOf("d-j3"));
  verifie("une fois la partie lancée, c'est trop tard", /figés/.test(A.declarerPasse(Object.assign(x, { statut: "en_jeu" }), "j0")) && x.participants.length === 3);

  x = jeu({ places: 2, participants: ["j0", "j1"], affiliations: { j2: "j0" } });
  A.declarerPasse(x, "j2"); egal("dans un duel aussi", [x.affiliations, rangs(x, { j0: 1, j1: 2 }).j2.pts], [{}, 5]);
  for (const [quoi, geste2] of [["jouer", () => A.declarerJoue(jeu({ abstentions: ["j3"] }), "j3")], ["suivre", () => A.declarerSuit(jeu({ abstentions: ["j3"] }), "j3", "j0")],
    ["parier", () => A.declarerPari(jeu({ abstentions: ["j3"] }), "j3", "j0")]]) { geste2(); egal(quoi + " fait revenir", E.epreuves[0].abstentions, []); }
  x = jeu(); A.declarerPasse(x, "j0"); egal("un joueur inscrit peut se retirer ainsi", [x.participants, x.abstentions], [["j1", "j2"], ["j0"]]);
  x = jeu(); x.paris.j3 = "j0"; A.traiterClic("passer-les-autres", bouton("passer-les-autres", { "data-ep": "g" }));
  egal("Fred fait passer ceux qui n'ont rien dit, et eux seuls", x.abstentions, ["j4"]);
  verifie("la page du joueur l'offre, avec le compte", /Je passe mon tour/.test(A.vueTelephone(E.joueurs[4])) && /5 points quand même/.test(A.vueTelephone(E.joueurs[4])));
  egal("le geste du téléphone passe par la même règle", [A.traiterGeste({ type: "passe", ep: "g", j: "j3" }), x.abstentions, x.paris], [null, ["j4", "j3"], {}]);
  E.reglages.abstentionActive = false;
  verifie("Fred peut l'interdire", !!A.declarerPasse(x, "j1") && !/Je passe mon tour/.test(A.vueTelephone(E.joueurs[1])));
  verifie("sans reprendre les points de qui avait déjà passé", rangs(x, { j0: 1, j1: 2, j2: 3 }).j4.pts === 5);
  A.ouvrirDeclarations(x); egal("rouvrir repart à neuf", x.abstentions, []);
}

groupe("Plafond de coéquipiers (bidirectionnel)");
{
  const E = neuf(); E.reglages.plafondActif = true;
  E.epreuves = [
    A.normaliserEpreuve({ id: "a", participants: ["j0"], affiliations: { j1: "j0" } }),
    A.normaliserEpreuve({ id: "b", participants: ["j0"], affiliations: { j2: "j0" } }),
    A.normaliserEpreuve({ id: "c", participants: ["j0"], affiliations: { j3: "j0" } }),
  ];
  egal("trois liens consommés", A.partenairesDe("j0").sort(), ["j1", "j2", "j3"]);
  const d = A.normaliserEpreuve({ id: "d", participants: ["j0", "j1"] });
  E.epreuves.push(d);
  verifie("quatrième partenaire refusé", A.blocageAffiliation(d, "j4", "j0")?.court === "son cercle est plein");
  verifie("lien déjà consommé réutilisable", A.blocageAffiliation(d, "j2", "j0") === null);
  E.reglages.plafondBidirectionnel = false;
  verifie("porter ne coûte rien en mode unidirectionnel", A.blocageAffiliation(d, "j4", "j0") === null);
  E.reglages.plafondBidirectionnel = true;
}

/* ── 4. Paris ───────────────────────────────────────────────────────── */
groupe("Paris de salon");
{
  const E = neuf();
  const x = A.normaliserEpreuve({
    id: "p", statut: "terminee", participants: ["j0", "j1"],
    manches: [{ id: "a", rangs: { j0: 2, j1: 1 } }], paris: { j3: "j1", j4: "j0" },
  });
  E.epreuves = [x];
  const r = A.calculerEpreuve(x).parJoueur;
  egal("le vainqueur est bien identifié", A.calculerEpreuve(x).vainqueurs, ["j1"]);
  egal("bon pronostic payé", r.j3.pts, 3);
  egal("mauvais pronostic à zéro", r.j4.pts, 0);
  verifie("le pari s'ajoute au rôle", (() => {
    x.affiliations = { j3: "j1" };
    const v = A.calculerEpreuve(x).parJoueur.j3;
    return v.pts === 10 + 3;
  })(), "héritage + pronostic");
}

/* ── 5. Départage ───────────────────────────────────────────────────── */
groupe("Départage des égalités");
{
  const E = neuf(["Ariane", "Zoé", "Marc"]);
  E.epreuves = [
    A.normaliserEpreuve({ id: "g1", statut: "terminee", participants: ["j0", "j1", "j2"],
      manches: [{ id: "m", rangs: { j1: 1, j2: 2, j0: 3 } }] }),
    A.normaliserEpreuve({ id: "g2", statut: "terminee", participants: ["j0", "j1", "j2"],
      manches: [{ id: "m", rangs: { j0: 1, j2: 2, j1: 3 } }] }),
  ];
  const cl = A.classement();
  verifie("égalité parfaite de points", cl.every((r) => r.total === cl[0].total));
  verifie("celui sans victoire tombe dernier", cl[2].crit.victoires === 0);
  verifie("le motif du départage est annoncé", cl.some((r) => r.departage));
  verifie("l'égalité irréductible est avouée",
          cl.some((r) => r.departage && /alphab/.test(r.departage.long)));
}

/* ── 6. Mode aveugle ────────────────────────────────────────────────── */
groupe("Classement scellé");
{
  const E = neuf(["Ariane", "Bruno", "Carmen"]);
  E.reglages.aveugleActif = true;
  E.reglages.aveugleDernieres = 2;
  E.epreuves = [
    A.normaliserEpreuve({ id: "f1", statut: "terminee", participants: ["j0", "j1", "j2"], affiliations: { j3: "j0" },
      manches: [{ id: "m", rangs: { j0: 1, j1: 2, j2: 3 } }] }),
    A.normaliserEpreuve({ id: "f2", statut: "terminee", participants: ["j0", "j1", "j2"],
      manches: [{ id: "m", rangs: { j1: 1, j0: 2, j2: 3 } }] }),
    A.normaliserEpreuve({ id: "r1", statut: "a_venir" }),
  ];
  verifie("le sceau tombe au bon moment", A.estAveugle());
  const vue = A.vueCeSoir();
  verifie("la vue masque les totaux", !/class="total"/.test(vue));
  verifie("la vue affiche le sceau", /scell/i.test(vue));
  verifie("la TV masque aussi", /scell/i.test(A.tvClassement()));
  const etiq = A.faitsSaillants().map((f) => f.etiq).join("|");
  verifie("aucune fuite par les faits saillants", !/Lutte|Encore en jeu/.test(etiq), etiq);
  verifie("les cercles d'équipe restent visibles", /Cercles|Alliances|suit/i.test(vue));
  E.aveugleLeve = true;
  verifie("la révélation rétablit tout", !A.estAveugle() && /class="total"/.test(A.vueCeSoir()));
}

/* ── 7. Annulation ──────────────────────────────────────────────────── */
groupe("Annulation");
{
  neuf(["Ariane", "Bruno", "Carmen"]);
  A.getE().epreuves = [
    A.normaliserEpreuve({ id: "g1", nom: "Kart", statut: "terminee", participants: ["j0", "j1", "j2"],
      manches: [{ id: "m", rangs: { j0: 1, j1: 2, j2: 3 } }] }),
    A.normaliserEpreuve({ id: "g2", nom: "Dards", statut: "terminee", participants: ["j0", "j1"],
      manches: [{ id: "m", rangs: { j0: 1, j1: 2 } }] }),
  ];
  A.historique.length = 0;
  geste("ep-retire", { "data-ep": "g1" });
  egal("suppression effective", A.getE().epreuves.length, 1);
  A.annuler();
  egal("suppression annulée", A.getE().epreuves.map((x) => x.nom), ["Kart", "Dards"]);
  egal("les rangs reviennent", Object.keys(A.getE().epreuves[0].manches[0].rangs).length, 3);

  geste("archiver");
  const apres = A.lireArchives().length;
  A.annuler();
  egal("l'archivage est réversible, archives comprises", A.lireArchives().length, apres - 1);

  geste("reinit");
  egal("réinitialisation effective", A.getE().joueurs.length, 0);
  A.annuler();
  egal("« tout effacer » est annulable", A.getE().joueurs.length, 3);

  const n = A.historique.length;
  geste("action-inexistante");
  egal("un geste sans effet n'empile rien", A.historique.length, n);
}

/* ── 8. Ligue ───────────────────────────────────────────────────────── */
groupe("Ligue");
{
  const E = neuf(["Ariane", "Bruno"]);
  E.nom = "Soirée test";
  E.epreuves = [A.normaliserEpreuve({ id: "g", statut: "terminee", participants: ["j0", "j1"],
    manches: [{ id: "m", rangs: { j0: 1, j1: 2 } }] })];
  const avant = A.lireArchives().length;
  A.archiverSoiree();
  A.archiverSoiree();
  egal("deux soirées archivées", A.lireArchives().length, avant + 2);
  const L = A.ligue(false).filter((r) => ["Ariane", "Bruno"].includes(r.nom));
  verifie("cumul par nom", L[0].soirees >= 2 && L[0].victoires >= 2, JSON.stringify(L[0]));
}

/* ── 8 bis. Catalogue et images ─────────────────────────────────────── */
groupe("Catalogue");
{
  const tous = A.catalogue(), noms = tous.map((o) => o.cle);
  verifie("près de deux cents jeux, aucun en double", tous.length > 170 && new Set(noms).size === noms.length, String(tous.length));
  egal("les vedettes existent toutes", A.VEDETTES.filter((n) => !noms.includes(A.cleNom(n))), []);
  egal("les petits noms mènent quelque part", Object.values(A.SYNONYMES).filter((n) => !noms.includes(A.cleNom(n))), []);
  egal("chaque jeu vidéo a une console connue", tous.filter((o) => o.g.console && !A.CONSOLES[o.g.console]).map((o) => o.g.nom), []);
  egal("une jaquette connue suppose un dossier RetroArch", tous.filter((o) => o.g.boite && !A.CONSOLES[o.g.console].archive).map((o) => o.g.nom), []);
  egal("ni solo ni coopératif", ["Pac-Man", "Duck Hunt", "Overcooked", "Crazy Taxi", "Rock Band"].filter((n) => noms.includes(A.cleNom(n))), []);
  egal("chaque jeu a son résumé, en cent caractères au plus", tous.filter((o) => !o.g.resume || o.g.resume.length > 100 || !/[.!?]$/.test(o.g.resume)).map((o) => o.g.nom), []);
  egal("et son nombre de joueurs, jamais un jeu solo", tous.filter((o) => !(o.g.joueurs?.[0] >= 2 && (o.g.joueurs[1] === 0 || o.g.joueurs[1] >= o.g.joueurs[0]))).map((o) => o.g.nom), []);
  egal("un duel se joue à deux, et le dit", tous.filter((o) => o.g.places === 2 && A.combienJouent(o.g) !== "2 joueurs").map((o) => o.g.nom), []);
  egal("le nombre se lit comme on le dit", ["Love Letter", "Dards", "500", "Guitar Hero", "Échecs"].map((n) => A.ficheJeu(n).joueurs), ["2 à 6 joueurs", "2 joueurs et plus", "4 joueurs", "2 à la fois", "2 joueurs"]);
  verifie("un petit nom mène à la fiche, un jeu inventé n'en a pas", A.ficheJeu("cribbage").nom === "Crible" && A.ficheJeu("Tir à la corde") === null);
  const cherche = (t) => A.chercherJeux(t).map((o) => o.g.nom);
  egal("le nom exact d'abord", cherche("mario kart")[0], "Mario Kart");
  egal("un petit nom suffit", cherche("smash")[0], "Super Smash Bros.");
  verifie("une console se cherche aussi", cherche("n64").includes("GoldenEye 007") && !cherche("n64").includes("Halo"));
  egal("les accents ne comptent pas", cherche("petanque"), ["Pétanque"]);

  neuf();
  verifie("« Poke » propose Poker", A.suggestionsJeux("Poke").includes("Poker"));
  egal("et « Poker » au complet aussi", A.suggestionsJeux("Poker"), ["Poker"]);
  A.proposer("j0", "Poker", false);
  egal("même déjà proposé", A.suggestionsJeux("poker"), ["Poker"]);
  verifie("sans rien écrire, on montre ce qui n'est pas encore pris", A.suggestionsJeux("").length === 7 && !A.suggestionsJeux("").includes("Poker"));
  A.associer("Halo", "b", A.deposerVue("data:image/webp;base64,QUJD"));
  verifie("les téléphones reçoivent les jaquettes du catalogue pendant qu'on propose", /^@/.test(A.etatPublic().jaquettes.halo));
  A.getE().preparation = false;
  verifie("et plus ensuite", !A.etatPublic().jaquettes);
  A.retirerImages();

  const E = neuf();
  geste("ajouter-preset", { "data-nom": "Mario Kart 64" });
  egal("toucher ajoute, avec ses manches", [E.epreuves.length, E.epreuves[0].manches.length, E.epreuves[0].icone], [1, 3, "kart"]);
  geste("ajouter-preset", { "data-nom": "Mario Kart 64" });
  egal("jamais deux fois", E.epreuves.length, 1);
  geste("retirer-preset", { "data-nom": "Mario Kart 64" });
  egal("toucher encore le retire", E.epreuves.length, 0);
  A.annuler();
  egal("et ça s'annule", A.getE().epreuves.length, 1);
  const E2 = A.getE();
  E2.epreuves[0].envies = ["j1"];
  geste("retirer-preset", { "data-nom": "Mario Kart 64" });
  egal("sauf si quelqu'un veut y jouer", E2.epreuves.length, 1);
  A.proposer("j2", "Catan", true);
  geste("ajouter-preset", { "data-nom": "Catan" });
  const c = A.getE().epreuves[1];
  egal("l'idée de quelqu'un garde ses inscrits", [c.nom, c.propose, c.envies, A.getE().propositions.length], ["Catan", "j2", ["j2"], 0]);
  verifie("chaque rayon se dessine", ["", "video", "Table", "Cartes"].every((r) => { geste("cat-rayon", { "data-v": r }); return /jeu-cat/.test(A.catalogueJeux()); }));
  geste("cat-rayon", { "data-v": "" });
}

groupe("Images");
{
  const jeux = [{ nom: "Mario Kart 64", boite: "Mario Kart 64 (USA)", video: true, icone: "kart" }, { nom: "The New Tetris", boite: "New Tetris, The (USA)", video: true },
    { nom: "Soul Calibur", video: true }, { nom: "Tekken", video: true, icone: "poing" }, { nom: "500", icone: "pique" }, { nom: "Catan" }];
  const F = ["N64/Named_Boxarts/Mario Kart 64 (Japan).png", "N64/Named_Boxarts/Mario Kart 64 (USA).png", "N64/Named_Snaps/Mario Kart 64 (USA).png", "N64/Named_Titles/Mario Kart 64 (USA).png",
    "N64/Named_Boxarts/New Tetris, The (USA).png", "DC/Named_Boxarts/Soulcalibur (USA).png", "PS1/Named_Boxarts/Tekken 3 (USA).png", "PS1/Named_Boxarts/Tekken 2 (USA) (Rev 1).png",
    "x/500 GP (USA).png", "x/Catan.jpg", "x/Catan.txt"].map((c) => ({ nom: c.split("/").pop(), chemin: c }));
  const p = A.appareiller(F, jeux);
  egal("le titre exact l'emporte sur une autre région", p.mariokart64.b[0], 1);
  egal("la capture va à part, l'écran titre nulle part", p.mariokart64.e, [2]);
  egal("« New Tetris, The » se retrouve", p.thenewtetris.b[0], 4);
  egal("Soulcalibur, c'est Soul Calibur", p.soulcalibur.b[0], 5);
  egal("une version antérieure à défaut de l'exacte, l'originale d'abord", p.tekken.b, [6, 7]);
  egal("un nom trop court ne se devine pas", p["500"], undefined);
  egal("une image nommée comme le jeu suffit", p.catan.b, [9]);
  egal("ou comme son pictogramme", A.appareiller([{ nom: "poing.jpg", chemin: "poing.jpg" }], jeux).tekken.b, [0]);

  const E = neuf(), D = "data:image/webp;base64,QUJD";
  A.retirerImages();
  A.associer("Mario Kart 64", "b", A.deposerVue(D));
  geste("ajouter-preset", { "data-nom": "Mario Kart 64" });
  const ref = E.epreuves[0].image;
  verifie("un jeu ajouté prend sa jaquette", /^@[A-Za-z0-9]{12}$/.test(ref) && A.apercuDe(E.epreuves[0]) === D, ref);
  verifie("la soirée n'en garde que la référence", !A.instantane().includes("base64"));
  A.associer("Mario Kart 64", "e", A.deposerVue(D + "RA=="));
  verifie("une capture arrivée après coup s'y pose aussi", A.vueDe(A.getE().epreuves[0].ecran) === D + "RA==");
  const vieux = A.etatDepuis({ joueurs: [], epreuves: [{ nom: "Dards", image: "data:image/jpeg;base64,VIEUX" }] });
  egal("une soirée d'avant est rangée, sans perdre son image", [vieux.epreuves[0].image[0], A.vueDe(vieux.epreuves[0].image)], ["@", "data:image/jpeg;base64,VIEUX"]);
  A.elaguerImages();
  egal("ce qui ne sert plus s'en va", Object.keys(A.lireImages().vues).length, 2);
  const pq = A.paquetImages();
  egal("le relais reçoit ce que la soirée montre", [pq.refs.length, Object.keys(pq.images).length], [2, 2]);
  verifie("une seule fois", !A.imagesRecues(pq, []) && A.paquetImages().poids === 0);
  verifie("sauf s'il l'a perdue", A.imagesRecues(pq, [ref]) && Object.keys(A.paquetImages().images).length === 1);
  verifie("sans insister sans fin", [1, 2, 3, 4].map(() => A.imagesRecues(pq, [ref])).pop() === false);
  A.reprendreImages({ noms: { catan: { b: "@AAAAAAAAAAAA" } }, vues: { "@AAAAAAAAAAAA": D, "@BBBBBBBBBBBB": "javascript:alert(1)" } });
  verifie("un import n'apporte que de vraies images", A.vueDe("@AAAAAAAAAAAA") === D && !A.lireImages().vues["@BBBBBBBBBBBB"]);
  A.retirerImages();
  egal("tout retirer rend les visuels de départ", [A.getE().epreuves[0].image, Object.keys(A.lireImages().vues).length], ["", 0]);
}

/* ── 9. Aperçus ─────────────────────────────────────────────────────── */
groupe("Illustrations");
{
  egal("une illustration par pictogramme", Object.keys(A.APERCUS).length, Object.keys(A.ICONES).length);
  const orphelins = [];
  A.PRESETS.forEach((f) => f.jeux.forEach((g) => { if (!A.APERCUS[g.icone]) orphelins.push(g.nom); }));
  egal("aucun préréglage sans illustration", orphelins, []);
  verifie("toutes embarquées, aucune adresse externe",
    Object.values(A.APERCUS).every((v) => /^data:image\/(png|jpeg|webp);base64,/.test(v)));
  // Les aperçus photo sortent en WebP, les dessins en PNG : si une photo
  // libre de droit disparaît d'assets/photos, le jeu retombe au dessin et
  // cette vérification le voit. Ces sept-là sont dessinés, faute de photo.
  const dessines = new Set();
  A.PRESETS.forEach((f) => f.jeux.forEach((g) => { if (/^data:image\/png/.test(A.APERCUS[g.icone])) dessines.add(g.icone); }));
  egal("les autres jeux montrent une photo", [...dessines].sort(), ["coeur", "fer", "loupe", "navire", "petanque", "pion", "pique"]);
  const dessins = Object.values(A.COUVERTURES), sans = A.catalogue().filter((o) => !o.g.boite);
  egal("chaque jeu sans jaquette connue a son illustration à lui", sans.filter((o) => !A.COUVERTURES[o.cle]).map((o) => o.g.nom), []);
  verifie("jamais deux fois la même", new Set(dessins).size === dessins.length && dessins.every((d) => /^data:image\/webp;base64,/.test(d)));
  egal("aucune qui ne serve à rien", Object.keys(A.COUVERTURES).filter((k) => !sans.some((o) => o.cle === k)), []);
  verifie("elles restent légères", dessins.join("").length < 1500000, String(dessins.join("").length));
  const roi = A.jeuDepuisNom("Échecs");
  egal("un jeu montre la sienne", A.apercuDe(roi), A.COUVERTURES.echecs);
  egal("sous son petit nom aussi", A.apercuDe(A.jeuDepuisNom("Chess")), A.COUVERTURES.echecs);
  roi.image = "data:image/jpeg;base64,VRAIE";
  egal("une vraie jaquette passe devant", A.apercuDe(roi), roi.image);
  Object.assign(roi, { image: "", icone: "trophee", blasonManuel: true });
  egal("un pictogramme choisi à la main aussi", A.apercuDe(roi), A.APERCUS.trophee);
  egal("un défi garde celle de son jeu", A.apercuDe({ nom: "Défi : Échecs", defi: { de: "a", a: "b" }, blasonManuel: true, icone: "piece" }), A.COUVERTURES.echecs);
  const x = A.normaliserEpreuve({ id: "a", icone: "kart" });
  verifie("le préréglage fournit son illustration", A.apercuDe(x).startsWith("data:image/"));
  x.image = "data:image/jpeg;base64,PERSO";
  egal("l'image personnalisée l'emporte", A.apercuDe(x), "data:image/jpeg;base64,PERSO");
  x.image = ""; x.icone = "inconnu";
  verifie("repli sur le pictogramme SVG", A.apercuDe(x) === "" && /<svg/.test(A.blason(x, 30)));

  // Reconnaissance par le nom : jeu tapé à la main ou fichier d'avant les
  // pictogrammes, il ne doit pas rester une manette générique.
  egal("un jeu du catalogue tapé à la main", A.normaliserEpreuve({ nom: "Mario Kart" }).icone, "kart");
  egal("un synonyme aussi", A.normaliserEpreuve({ nom: "Fléchettes" }).icone, "cible");
  egal("la teinte suit la famille", A.normaliserEpreuve({ nom: "Fléchettes" }).teinte, "#2E9E68");
  egal("un ancien fichier resté en manette", A.normaliserEpreuve({ nom: "Catan", icone: "manette" }).icone, "hexagone");
  egal("un pictogramme choisi à la main est intouchable",
    A.normaliserEpreuve({ nom: "Catan", icone: "manette", blasonManuel: true }).icone, "manette");
  egal("un jeu inconnu garde la manette", A.normaliserEpreuve({ nom: "Pétanque géante" }).icone, "manette");
}

/* ── Podium ─────────────────────────────────────────────────────────── */
groupe("Podium");
{
  const marches = (h) => ((h.match(/<div class="podium n\d">([\s\S]*?)<\/div>(?=<div class="(?:cote-a-cote|bloc-suite|petit|entete)|$)/) || ["", ""])[1]
    .match(/class="ligne-classement/g) || []).length;
  const kart = (rangs, plus = {}) => A.normaliserEpreuve(Object.assign({ id: "g", nom: "Kart", icone: "kart",
    statut: "terminee", participants: Object.keys(rangs), manches: [{ id: "m", rangs }] }, plus));

  let E = neuf();
  let h = A.vueCeSoir();
  verifie("pas de podium tant que personne n'a marqué", !/class="podium/.test(h));
  verifie("sans podium, la liste garde le titre du classement",
    /class="bloc-suite"><div class="entete"><span class="repere">Ce soir/.test(h) && !/Qui s&#39;accroche/.test(h));

  E.epreuves = [kart({ j0: 1, j1: 2, j2: 3, j3: 4 }, { affiliations: { j4: "j0" } })];
  h = A.vueCeSoir();
  verifie("trois marches dès qu'il y a des points", /class="podium n3"/.test(h));
  egal("exactement trois joueurs sur le podium", marches(h), 3);
  verifie("le meneur occupe la première marche",
    /class="podium n3"><div class="ligne-classement tete">[\s\S]*?<span class="nom">Ariane<\/span>/.test(h));
  verifie("les autres suivent en liste, à côté des alliances",
    /class="cote-a-cote"><div class="bloc-suite apres-podium">[\s\S]*Dorval[\s\S]*<div class="bloc-alliances">/.test(h));
  egal("personne n'est compté deux fois", (h.match(/class="ligne-classement/g) || []).length, 5);

  E = neuf(["Ariane", "Bruno"]);
  E.epreuves = [kart({ j0: 1, j1: 2 })];
  h = A.vueCeSoir();
  verifie("à deux joueurs, deux marches", /class="podium n2"/.test(h) && marches(h) === 2);
  verifie("sans personne derrière, pas de colonne « la suite »", !/bloc-suite/.test(h));

  // Le motif de départage doit rester affiché, podium ou pas.
  E = neuf(["Ariane", "Bruno", "Carmen"]);
  E.epreuves = [kart({ j0: 1, j1: 1, j2: 2 })];
  h = A.vueCeSoir();
  verifie("une égalité sur le podium affiche son motif", /class="podium n3"[\s\S]*motif-departage/.test(h),
          "motif de départage absent du podium");

  // Sous le sceau, le podium est un total : il disparaît avec le reste.
  E = neuf();
  E.reglages.aveugleActif = true; E.reglages.aveugleDernieres = 2;
  E.epreuves = [kart({ j0: 1, j1: 2, j2: 3 }, { affiliations: { j4: "j0" } }), A.normaliserEpreuve({ id: "h", nom: "Dards" })];
  h = A.vueCeSoir();
  verifie("le sceau cache le podium", A.estAveugle() && !/class="podium/.test(h) && /scelle/.test(h));
  verifie("les alliances restent visibles sous le sceau", /Qui suit qui/.test(h));
}

/* ── Feuille claire ─────────────────────────────────────────────────── */
groupe("Feuille claire");
{
  const E = neuf();
  egal("un pastel d'avant devient une encre", A.normaliserJoueur({ nom: "A", couleur: "#84B4EA" }).couleur, "#2F7FD1");
  egal("la casse du fichier n'y change rien", A.couleurReprise("#f0705e"), "#DC4E41");
  egal("une couleur choisie à la main reste intacte", A.couleurReprise("#123456"), "#123456");
  egal("la teinte d'un jeu suit", A.normaliserEpreuve({ nom: "Bingo", teinte: "#E58BB4" }).teinte, "#C2418B");
  egal("sauf si elle a été choisie à la main",
    A.normaliserEpreuve({ nom: "Bingo", teinte: "#E58BB4", blasonManuel: true }).teinte, "#E58BB4");
  verifie("aucune encre de la palette n'est pâle", A.PALETTE.every((c) => !A.estPale(c)),
          A.PALETTE.filter((c) => A.estPale(c)).join(", "));
  verifie("un jaune clair est reconnu pâle", A.estPale("#FFE680") && !A.estPale("#3730A3"));

  E.joueurs[0].couleur = "#FFE680";
  verifie("initiales foncées sur une couleur pâle", /color:var\(--texte\)/.test(A.jeton("j0")));
  verifie("initiales blanches sinon", !/color:var/.test(A.jeton("j1")));

  const t = A.entete("Ce soir", "Qui mène.");
  verifie("le point final est à l'encre", /Qui mène<span class="point">\.<\/span><\/h2>/.test(t));
  verifie("le repère est une pastille", /<span class="repere">Ce soir<\/span>/.test(t));
  verifie("un titre s'échappe comme tout le reste", /&lt;b&gt;/.test(A.entete("x", "<b>y</b>.")));
}

/* ── Estrades ───────────────────────────────────────────────────────── */
groupe("Estrades : les duels et ceux qui encouragent");
{
  const tous = ["Ariane", "Bruno", "Carmen", "Dorval", "Ema", "Fred", "Gina", "Hugo"];
  const duel = (plus = {}) => A.normaliserEpreuve(Object.assign({ id: "d", nom: "Échecs", places: 2,
    statut: "declarations", participants: ["j0", "j1"], manches: [{ id: "m", rangs: {} }] }, plus));

  let E = neuf(tous), x = duel(); E.epreuves = [x];
  verifie("deux ou trois places ouvrent les estrades", A.aEstrades({ places: 2 }) && A.aEstrades({ places: 3 }));
  verifie("ni zéro ni quatre", !A.aEstrades({ places: 0 }) && !A.aEstrades({ places: 4 }) && !A.aEstrades({}));

  // Le cœur de la règle : tout le salon derrière la même personne.
  for (const j of ["j2", "j3", "j4", "j5", "j6"]) A.declarerSuit(x, j, "j0");
  egal("personne n'est refusé faute de place", Object.keys(x.affiliations).length, 5);
  egal("encourager ne remplit pas le cercle d'équipe", A.partenairesDe("j0").concat(A.partenairesDe("j2")), []);
  egal("ni le réseau d'alliances", Object.keys(A.pairesAlliance()), []);
  verifie("la troisième personne ne peut plus s'inscrire", /places sont prises/.test(A.declarerJoue(x, "j7")) && x.participants.length === 2);
  verifie("pas de pari séparé dans un duel", !!A.declarerPari(x, "j7", "j0") && !x.paris.j7);

  A.declarerSuit(x, "j7", "j1");
  x.statut = "terminee"; x.manches[0].rangs = { j0: 1, j1: 2 };
  E.reglages.tauxHeritage = 70; E.reglages.bonusPorteur = 2;
  let p = A.calculerEpreuve(x).parJoueur;
  egal("on touche exactement les points de son joueur", [p.j2.pts, p.j6.pts, p.j7.pts], [p.j0.pts, p.j0.pts, p.j1.pts]);
  egal("sans bonus au porteur, même en Chaos", p.j0.pts, 10);
  egal("le maximum atteignable en tient compte", A.maxPointsEpreuve(x), 10);

  // Le verrou vaut pour les fonctions, pas seulement pour les boutons.
  for (const statut of ["en_jeu", "terminee", "a_venir"]) {
    const y = duel({ statut, participants: ["j0", "j1"], affiliations: { j2: "j0" } });
    verifie("INVARIANT : aucun choix quand le jeu est « " + statut + " »",
      !!A.declarerSuit(y, "j2", "j1") && !!A.declarerJoue(y, "j3") && !!A.declarerPari(y, "j3", "j0") &&
      y.affiliations.j2 === "j0" && y.participants.length === 2);
  }

  // Passer d'une règle à l'autre sans perdre les choix.
  E = neuf(tous); x = duel({ places: 0, paris: { j2: "j0", j3: "j1", j0: "j1" }, affiliations: { j4: "j1" } }); E.epreuves = [x];
  verifie("à deux inscrits, on suggère les estrades", A.estradesASuggerer(x));
  geste("ouvrir-estrades", { "data-ep": "d" });
  x = A.getE().epreuves[0];
  egal("les paris deviennent des encouragements", x.affiliations, { j4: "j1", j2: "j0", j3: "j1" });
  egal("et rien ne reste en double", x.paris, {});
  A.annuler();
  egal("INVARIANT : ça s'annule", [A.getE().epreuves[0].places, A.getE().epreuves[0].paris.j2], [0, "j0"]);

  x = duel({ affiliations: { j2: "j0", j3: "j0", j4: "j0", j5: "j1" } }); A.getE().epreuves = [x];
  A.changerPlaces(x, 0);
  egal("au retour des limites, les premiers arrivés restent", x.affiliations, { j2: "j0", j3: "j0", j5: "j1" });
  verifie("le nombre de places se fige avec la partie", !!A.changerPlaces(duel({ statut: "en_jeu" }), 0));
  verifie("on ne descend pas sous le nombre d'inscrits", !!A.changerPlaces(duel({ places: 0, participants: ["j0", "j1", "j2"] }), 2));

  // Une vieille soirée ne change pas de règle en étant rechargée.
  const vieux = A.normaliserEpreuve({ nom: "Tekken", statut: "terminee", participants: ["j0", "j1"], paris: { j2: "j0" } });
  verifie("un jeu d'avant garde ses règles", vieux.places === 0 && !A.aEstrades(vieux) && vieux.paris.j2 === "j0");
}

/* ── Qui a gagné ────────────────────────────────────────────────────── */
groupe("Le vainqueur d'un jeu est celui qui l'a joué");
{
  const E = neuf(["Zoé", "Yan", "Ariane", "Bruno", "Carmen"]);
  const suivi = { statut: "terminee", participants: ["j0", "j1"], affiliations: { j2: "j0", j3: "j0", j4: "j1" }, manches: [{ id: "m", rangs: { j0: 1, j1: 2 } }] };
  const x = A.normaliserEpreuve(Object.assign({ id: "a", nom: "Kart" }, suivi)); E.epreuves = [x];
  egal("à égalité, le porteur passe devant ses affiliés", A.podium(x, 3).map((o) => o.jid), ["j0", "j2", "j3"]);
  const d = A.normaliserEpreuve(Object.assign({ id: "b", nom: "Échecs", places: 2 }, suivi)); E.epreuves = [d];
  egal("un duel ne montre que ses deux joueurs", A.podium(d, 3).map((o) => o.jid), ["j0", "j1"]);
}

/* ── Envies ─────────────────────────────────────────────────────────── */
groupe("Dire ce qui nous tente avant l'ouverture");
{
  let E = neuf(), x = A.normaliserEpreuve({ id: "g", nom: "Échecs", places: 2 }); E.epreuves = [x];
  for (const j of ["j3", "j1", "j2"]) geste("envie", { "data-ep": "g", "data-j": j });
  egal("les envies gardent leur ordre", A.getE().epreuves[0].envies, ["j3", "j1", "j2"]);
  egal("elles n'inscrivent encore personne", A.getE().epreuves[0].participants, []);
  geste("statut", { "data-ep": "g", "data-val": "declarations" });
  x = A.getE().epreuves[0];
  egal("à l'ouverture, les premiers prennent les places", [x.participants, x.envies, x.statut], [["j3", "j1"], [], "declarations"]);
  geste("statut", { "data-ep": "g", "data-val": "a_venir" });
  egal("revenir en préparation n'oublie personne", A.getE().epreuves[0].envies, ["j3", "j1"]);
  geste("envie", { "data-ep": "g", "data-j": "j3" });
  geste("statut", { "data-ep": "g", "data-val": "declarations" });
  egal("et on peut se retirer entre les deux", A.getE().epreuves[0].participants, ["j1"]);
}

/* ── Gestes des téléphones ──────────────────────────────────────────── */
groupe("Gestes venus des téléphones");
{
  let E = neuf(), x = A.normaliserEpreuve({ id: "g", nom: "Catan", statut: "declarations", participants: ["j0", "j1"] });
  E.epreuves = [x]; A.historique.length = 0;
  const g = (type, j, plus = {}) => A.traiterGeste(Object.assign({ type, j, ep: "g" }, plus));
  egal("suivre", [g("suit", "j2", { p: "j0" }), x.affiliations.j2], [null, "j0"]);
  egal("suivre ailleurs", [g("suit", "j2", { p: "j1" }), x.affiliations.j2], [null, "j1"]);
  egal("hésiter ne remplit pas la pile", A.historique.length, 1);
  egal("la pile sait de qui vient le geste", A.historique[0].auteur, "Carmen");
  g("joue", "j3");
  egal("quelqu'un d'autre, un autre cran", A.historique.length, 2);
  A.annuler(); A.annuler();
  egal("INVARIANT : tout s'annule, jusqu'avant l'hésitation",
    [A.getE().epreuves[0].participants, A.getE().epreuves[0].affiliations], [["j0", "j1"], {}]);

  E = A.getE(); x = E.epreuves[0];
  g("suit", "j2", { p: "j0" }); g("suit", "j3", { p: "j0" });
  verifie("mêmes limites que sur l'écran principal", /accueille déjà/.test(g("suit", "j4", { p: "j0" })) && !x.affiliations.j4);
  verifie("on ne parie pas sur soi-même", !!g("parie", "j0", { p: "j0" }) && !x.paris.j0);
  verifie("ni sur quelqu'un qui ne joue pas", !!g("parie", "j4", { p: "j3" }) && !x.paris.j4);
  x.statut = "en_jeu";
  verifie("INVARIANT : un téléphone en retard trouve porte close", /figés/.test(g("suit", "j2", { p: "j1" })) && x.affiliations.j2 === "j0");
  verifie("un jeu disparu, un joueur parti, un geste inconnu : refusés",
    !!A.traiterGeste({ type: "joue", j: "j0", ep: "zzz" }) && !!g("joue", "zzz") && !!g("reinit", "j0"));
  egal("nom nettoyé et borné", [g("nom", "j2", { val: "  Zo\n é" + "x".repeat(60) }), E.joueurs[2].nom.length, E.joueurs[2].nom.slice(0, 4)], [null, 24, "Zo é"]);
  verifie("nom vide refusé", !!g("nom", "j2", { val: "   " }) && E.joueurs[2].nom.length === 24);
  verifie("couleur vérifiée", !!g("couleur", "j2", { val: "red;background:url(x)" }) && g("couleur", "j2", { val: "#0E9AA0" }) === null);

  A.compterBravos([{ j: "j2", ep: "g", n: 5 }, { j: "j3", ep: "g", n: 2 }, { j: "j1", ep: "g", n: 9 }]);
  egal("les bravos vont au joueur qu'on suit, et à lui seul", [A.bravosDe(x, "j0"), A.bravosDe(x, "j1")], [7, 0]);
  x.statut = "terminee"; A.compterBravos([]);
  egal("ils s'effacent avec la partie, sans valoir un point", A.bravosDe(x, "j0"), 0);

  const code = A.codeDe("j2");
  verifie("un code tient d'une fois à l'autre", code === A.codeDe("j2") && /^[A-HJKMNP-Z2-9]{10}$/.test(code));
  verifie("il ne voyage ni vers les téléphones ni dans la photo d'annulation",
    !JSON.stringify(A.etatPublic()).includes(code) && !A.instantane().includes(code));
}

/* ── Petits jeux ────────────────────────────────────────────────────── */
groupe("Petits jeux");
{
  let E = neuf();
  const pret = (nom, qui = ["j0", "j1", "j2", "j3"]) => { E = neuf(); const x = A.jeuDepuisNom(nom); x.envies = qui.slice(); E.epreuves = [x]; geste("petit-lancer", { "data-ep": x.id }); return x; };
  const pts = (x) => { const r = A.calculerEpreuve(x).parJoueur; return Object.keys(r).map((j) => r[j].pts); };
  let x = pret("Jenga");
  egal("on lance sans déclarations : il n'y a rien à déclarer", [x.petit, x.statut, x.participants.length, x.manches.length], ["perdant", "en_jeu", 4, 1]);
  egal("rien de touché, rien de compté", [A.calculerEpreuve(x).classee, pts(x)], [false, [null, null, null, null]]);
  geste("petit-toucher", { "data-ep": x.id, "data-j": "j2" });
  egal("le perdant perd deux points, les autres en gagnent un", pts(x), [1, 1, -2, 1]);
  egal("qui ne joue pas n'y gagne ni n'y perd", [A.calculerEpreuve(x).parJoueur.j4, A.totaux().j4.total], [undefined, 0]);
  egal("il se dit en trois mots", A.direPetit(x), "Carmen a perdu");
  geste("manche-plus", { "data-ep": x.id }); geste("petit-toucher", { "data-ep": x.id, "data-j": "j0" });
  egal("une deuxième tour s'additionne", pts(x), [-1, 2, -1, 2]);
  geste("petit-toucher", { "data-ep": x.id, "data-j": "j0" });
  egal("toucher encore efface", pts(x), [1, 1, -2, 1]);
  A.annuler(); x = A.getE().epreuves[0];
  egal("INVARIANT : ça s'annule", pts(x), [-1, 2, -1, 2]);

  x = pret("UNO"); geste("petit-toucher", { "data-ep": x.id, "data-j": "j1" });
  egal("un gagnant prend trois points, personne n'en perd", pts(x), [0, 3, 0, 0]);
  geste("petit-toucher", { "data-ep": x.id, "data-j": "j3" });
  egal("ils peuvent être deux, comme au loup-garou", [pts(x), A.direPetit(x)], [[0, 3, 0, 3], "Bruno et Dorval ont gagné"]);
  geste("petit-toucher", { "data-ep": x.id, "data-j": "j3" });
  geste("joueur-retire", { "data-j": "j1" });
  egal("si le gagnant s'en va, personne n'hérite de sa victoire", pts(x), [0, 0, 0]);
  const espere = (t, n) => (A.PETITS[t].touche + (n - 1) * A.PETITS[t].autres) / n;
  verifie("dès trois joueurs, participer ne fait rien perdre en moyenne", [3, 4, 6, 10].every((n) => espere("perdant", n) >= 0 && espere("gagnant", n) >= 0));

  x = pret("Jenga");
  const g = (type, j, plus = {}) => A.traiterGeste({ type, j, ep: x.id, ...plus });
  verifie("ni camp, ni pari, ni tour à passer, même demandés du téléphone", [g("suit", "j4", { p: "j0" }), g("parie", "j4", { p: "j0" }), g("passe", "j4"), g("envie", "j4", { val: true })].every(Boolean) &&
    !Object.keys(x.affiliations).length && !Object.keys(x.paris).length && !x.abstentions.length);
  x.manches[0].rangs = { j0: 1, j1: 1, j2: 1, j3: 2 }; x.statut = "terminee"; x.rangFin = 1;
  const gros = A.normaliserEpreuve({ id: "k", nom: "Catan", statut: "terminee", rangFin: 2, participants: ["j0", "j1"], manches: [{ id: "m", rangs: { j0: 1, j1: 2 } }] });
  E.epreuves.push(gros);
  egal("le bonus compte au cumul, sans plomber la moyenne", [A.totaux().j0.total, A.classementMoyenne()[0].moyenne, A.classementMoyenne()[0].jeux], [11, 10, 1]);
  egal("il ne départage personne", A.classement()[0].crit.victoires, 1);
  E.epreuves = [x, A.normaliserEpreuve({ id: "u", nom: "Jenga", petit: "perdant" })]; x.manches[0].rangs = { j0: 1, j3: 2 }; x.participants = ["j0", "j3"];
  verifie("trois points se rattrapent encore : personne n'est hors course trop tôt", !A.horsCourse(A.classement()).j3);

  E = neuf(); x = A.jeuDepuisNom("Jenga"); E.epreuves = [x];
  geste("ep-petit", { "data-ep": x.id, "data-v": "" });
  egal("un bouton le remet au classement", [x.petit, A.aEstrades(x)], ["", false]);
  x.statut = "declarations"; x.participants = ["j0", "j1"]; x.affiliations = { j2: "j0" }; x.paris = { j3: "j1" };
  geste("ep-petit", { "data-ep": x.id, "data-v": "gagnant" });
  egal("ou le change pendant les déclarations, sans perdre les inscrits", [x.statut, x.envies, x.affiliations, x.paris], ["a_venir", ["j0", "j1"], {}, {}]);
  geste("petit-lancer", { "data-ep": x.id });
  verifie("une fois lancé, ça ne bouge plus", !!A.changerPetit(x, "perdant") && x.petit === "gagnant");

  const avant = (o, version = 4) => A.etatDepuis({ version, joueurs: [], epreuves: [Object.assign({ nom: "Jenga", manches: [{ rangs: {} }, { rangs: {} }, { rangs: {} }] }, o)] }).epreuves[0];
  egal("un Jenga déjà au programme prend la règle", [avant({}).petit, avant({}).manches.length], ["perdant", 1]);
  egal("pas s'il est commencé, réglé à la main ou d'une soirée récente", [avant({ statut: "terminee" }), avant({ poids: 2 }), avant({ mode: "manuel" }), avant({}, 5)].map((e) => e.petit), ["", "", "", ""]);
  egal("un défi reste un duel, même à UNO", A.normaliserEpreuve({ nom: "Défi : UNO", petit: "gagnant", defi: { de: "j0", a: "j1" }, places: 2 }).petit, "");
  verifie("les joueurs lisent la règle avec les autres", /Petits jeux/.test(A.tuilesRegles(false)) && /\u22122/.test(A.tuilesRegles(false)));
  egal("chaque petit jeu du catalogue est d'un type connu, sans poids ni places", A.catalogue().filter((o) => o.g.petit && (!A.PETITS[o.g.petit] || o.g.poids !== 1 || o.g.places)).map((o) => o.g.nom), []);
}

/* ── Équipes ────────────────────────────────────────────────────────── */
groupe("Équipes");
{
  let E, x;
  const pret = (qui = ["j0", "j1", "j2", "j3"]) => { E = neuf(["Ariane", "Bruno", "Carmen", "Dorval", "Ema", "Fée"].slice(0, 6)); E.joueurs.forEach((j, i) => (j.couleur = "#2F7FD1")); x = A.jeuDepuisNom("Codenames"); x.envies = qui.slice(); E.epreuves = [x]; geste("statut", { "data-ep": x.id, "data-val": "declarations" }); };
  const pts = () => { const r = A.calculerEpreuve(x).parJoueur; return Object.fromEntries(Object.keys(r).map((j) => [j, r[j].pts])); };
  pret();
  egal("à l'ouverture, les équipes sont déjà faites", [x.equipes, A.membres(x, 0), A.membres(x, 1)], [2, ["j0", "j2"], ["j1", "j3"]]);
  A.traiterGeste({ type: "suit", j: "j4", ep: x.id, p: "j0" }); A.traiterGeste({ type: "suit", j: "j5", ep: x.id, p: "j1" });
  geste("lancer", { "data-ep": x.id }); geste("equipe-rang", { "data-ep": x.id, "data-k": "0" });
  egal("dix à tous les gagnants, deux aux autres, et les partisans suivent", pts(), { j0: 10, j1: 2, j2: 10, j3: 2, j4: 10, j5: 2 });
  egal("tous ont gagné, mais ce n'est pas un duel", [A.calculerEpreuve(x).vainqueurs, A.podiumEquipes(x).map((o) => o.nom)], [["j0", "j2"], ["Les bleus", "Les rouges"]]);
  geste("equipe-rang", { "data-ep": x.id, "data-k": "0" });
  egal("toucher encore efface", x.manches[0].rangs, {});
  geste("equipe-egalite", { "data-ep": x.id });
  egal("un match nul se partage", [pts().j0, pts().j1], [6, 6]);

  pret(["j0", "j1", "j2", "j3", "j4"]); geste("ep-equipes", { "data-ep": x.id, "data-v": "3" }); geste("lancer", { "data-ep": x.id });
  egal("une grosse équipe ne rapporte pas plus qu'une petite", [0, 1, 2].map((k) => A.membres(x, k).length), [2, 2, 1]);
  geste("equipe-rang", { "data-ep": x.id, "data-k": "2" }); geste("equipe-rang", { "data-ep": x.id, "data-k": "0" });
  egal("à trois, la dernière se place toute seule", [pts().j2, pts().j0, pts().j1], [10, 6, 2]);

  pret(); A.traiterGeste({ type: "suit", j: "j4", ep: x.id, p: "j0" });
  A.traiterGeste({ type: "joue", j: "j0", ep: x.id, p: "1" });
  egal("on change d'équipe du téléphone, ses partisans restent à la leur", [A.membres(x, 1), x.affiliations.j4, A.nomCamp(x, "j2")], [["j0", "j1", "j3"], "j2", "les bleus"]);
  A.traiterGeste({ type: "joue", j: "j5", ep: x.id });
  verifie("sans dire laquelle, on rejoint la plus petite", A.membres(x, 0).includes("j5"));
  verifie("une équipe inventée ne trompe personne", A.traiterGeste({ type: "joue", j: "j0", ep: x.id, p: "9" }) === null && x.camps.j0 === 1);
  verifie("ni pari ni capacité : ce sont des estrades", !!A.traiterGeste({ type: "parie", j: "j4", ep: x.id, p: "j2" }) && A.aEstrades(x));
  A.traiterGeste({ type: "vide", j: "j5", ep: x.id }); A.traiterGeste({ type: "vide", j: "j2", ep: x.id });
  egal("une équipe vidée perd ses partisans", x.affiliations, {});
  geste("ep-equipes", { "data-ep": x.id, "data-v": "0" });
  egal("un bouton revient à chacun pour soi", [A.enEquipes(x), x.camps, A.aEstrades(x)], [false, {}, false]);
  x.statut = "en_jeu"; verifie("une fois lancé, ça ne bouge plus", !!A.changerEquipes(x, 2) && x.equipes === 0);

  egal("Pictionary déjà au programme passe en équipes, Dards non", ["Pictionary", "Dards"].map((nom) => A.etatDepuis({ version: 5, joueurs: [], epreuves: [{ nom }] }).epreuves[0].equipes), [2, 0]);
  egal("pas s'il est commencé, ni dans une soirée récente", [{ version: 5, epreuves: [{ nom: "Tabou", statut: "terminee" }] }, { version: 6, epreuves: [{ nom: "Tabou" }] }].map((o) => A.etatDepuis(o).epreuves[0].equipes), [0, 0]);
  pret(); verifie("la télé montre deux camps", /Les bleus[\s\S]*contre[\s\S]*Les rouges/.test(A.tvDuel(x)));
}

/* ── On joue à quoi ? ───────────────────────────────────────────────── */
groupe("On joue à quoi ?");
{
  let E = neuf(["Ariane", "Bruno", "Carmen"]);
  const noms = () => A.choixDuVote().map((x) => x.nom);
  E.epreuves = ["Dards", "Catan", "Jenga", "Codenames", "Poker"].map((n) => A.jeuDepuisNom(n));
  const [dards, catan, jenga, codenames, poker] = E.epreuves; poker.envies = ["j0", "j1"]; jenga.envies = ["j2"];
  geste("vote-lancer"); egal("les plus attendus d'abord, puis le programme", noms(), ["Poker", "Jenga", "Dards"]);
  const vote = (j, x) => A.traiterGeste({ type: "vote", j, ep: x.id });
  vote("j0", poker); vote("j1", jenga);
  verifie("personne en tête quand c'est égal", A.meneurVote() === null && A.sansVoix().map((j) => j.nom).join() === "Carmen");
  vote("j0", jenga); egal("une personne, une voix, et on peut changer d'idée", [A.voixPour(jenga.id), A.meneurVote() === jenga.id], [["j0", "j1"], true]);
  verifie("pas de voix pour un autre jeu", !!vote("j2", catan) && A.voixPour(catan.id).length === 0);
  geste("vote-qui", { "data-j": "j2" }); geste("vote-pour", { "data-ep": dards.id });
  egal("l'écran principal vote pour qui n'a pas de téléphone", A.voixPour(dards.id), ["j2"]);
  geste("vote-autre", { "data-ep": jenga.id }); egal("un jeu remplacé emporte ses voix", [noms(), A.sansVoix().length], [["Poker", "Catan", "Dards"], 2]);
  verifie("la télé montre les trois, sans aucun total", /Poker[\s\S]*Catan[\s\S]*Dards/.test(A.tvVote()) && !/pts/.test(A.tvVote()));
  geste("vote-retenir", { "data-ep": dards.id });
  egal("Fred choisit, même contre la majorité, et ça s'ouvre", [E.epreuves[0].nom, dards.statut, E.vote], ["Dards", "declarations", null]);
  verifie("pas de vote pendant une partie", !!A.lancerVote() && A.blocVote() === "" && !!vote("j0", poker));
  dards.statut = "terminee"; geste("vote-lancer"); geste("vote-retenir", { "data-ep": jenga.id });
  egal("un petit jeu passe devant sans déclarations", [E.epreuves.map((x) => x.nom).slice(0, 2), jenga.statut], [["Dards", "Jenga"], "a_venir"]);
  geste("vote-lancer"); geste("statut", { "data-ep": catan.id, "data-val": "declarations" }); verifie("ouvrir un jeu clôt le vote", E.vote === null);
  egal("un vote abîmé ne casse rien", [A.etatDepuis({ vote: 3 }).vote, A.etatDepuis({ vote: { choix: ["a", "b"] } }).vote], [null, { choix: ["a", "b"], voix: {} }]);
}

/* ── L'album ────────────────────────────────────────────────────────── */
groupe("L'album");
{
  const E = neuf(["Ariane", "Bruno"]), R = E.reglages, cran = (s) => { A.pasReglage(R, "photos", s); return A.limitePhotos(); };
  egal("trente photos chacun, au départ", A.limitePhotos(), 30);
  egal("Fred change par cinq, jusqu'à fermer l'album", [cran(1), cran(-1), (() => { for (let i = 0; i < 9; i++) cran(-1); return A.limitePhotos(); })(), cran(1)], [35, 30, 0, 5]);
  egal("un réglage abîmé redonne trente", [undefined, "x", -3].map((v) => { R.photosMax = v; return A.limitePhotos(); }), [30, 30, 30]);
  egal("une soirée d'avant l'album en a un", A.etatDepuis({ reglages: { gainPari: 3 } }).reglages.photosMax, 30);
  egal("les façons de jouer n'y touchent pas", A.PROFILS.filter((p) => "photosMax" in p.reglages).length, 0);
  verifie("sans relais, il n'y a pas d'album", !A.avecAlbum() && !/L'album/.test(A.tuilesRegles(true)));
  const t = Date.now(); A.album.liste = [{ r: "A".repeat(24), j: "j0", t: t - 9e7, w: 4, h: 3 }, { r: "B".repeat(24), j: "zz", t, w: 3, h: 4 }];
  egal("les plus récentes d'abord", A.parDate().map((p) => p.r[0]), ["B", "A"]);
  verifie("rangées par jour, même quand l'auteur n'est plus là", (A.grillePhotos().match(/jour-album/g) || []).length === 2 && A.jourDe(t) === "aujourd'hui");
  A.tel.moi = "j0"; A.album.max = 0; A.album.liste = []; verifie("album fermé et vide : rien sur le téléphone", A.telPhotos() === ""); A.album.max = 30; A.tel.moi = null;
  verifie("sans HTTPS, c'est l'appareil du téléphone", !A.appareilPossible());
}

/* ── Le souvenir ────────────────────────────────────────────────────── */
groupe("Le souvenir");
{
  const E = neuf(["Ariane", "Bruno", "Carmen", "Dorval", "Ema"]), jouer = (nom, rangs, plus = {}) => {
    const x = Object.assign(A.jeuDepuisNom(nom), { statut: "terminee", ordre: E.epreuves.length + 1, participants: Object.keys(rangs), manches: [{ id: nom, rangs }] }, plus); E.epreuves.push(x); return x; };
  jouer("Dards", { j0: 1, j1: 2, j2: 3, j3: 4 }, { affiliations: { j4: "j1" }, places: 0 });
  verifie("pas avant la remise des prix", !A.souvenirPret() && A.telSouvenir({ id: "j0" }) === "" && A.blocSouvenirs() === "");
  jouer("Jenga", { j0: 1, j3: 2, j4: 1 }); const c = jouer("Codenames", { j0: 1, j2: 1, j1: 2, j3: 2 }, { camps: { j0: 0, j2: 0, j1: 1, j3: 1 }, affiliations: { j4: "j2" } });
  verifie("tout est joué : il est prêt", A.souvenirPret() && (A.blocSouvenirs().match(/data-act="souvenir"/g) || []).length === 5);
  const s = Object.fromEntries(E.joueurs.map((j) => [j.id, A.souvenirDe(j.id)]));
  egal("le podium porte son rang", [s.j0.place, s.j0.titre], [1, "1re place de la soirée"]);
  verifie("la dernière place ne se dit pas", s.j3.place === 0 && !/5e|derni/i.test(JSON.stringify([s.j3.titre, s.j3.chiffres])));
  egal("chacun son meilleur moment", [s.j0.moment.dit, s.j2.moment.dit, s.j4.moment.dit], ["Victoire", "Victoire avec les bleus", "En encourageant les bleus"].map((d, i) => i === 0 ? s.j0.moment.dit : d));
  verifie("perdre à Jenga n'est le meilleur moment de personne", E.joueurs.every((j) => !(s[j.id].moment && s[j.id].moment.pts <= 0)));
  verifie("aucun zéro parmi les chiffres", E.joueurs.every((j) => s[j.id].chiffres.every((k) => k[0] > 0) && s[j.id].chiffres.length <= 3));
  E.joueurs.push({ id: "j9", nom: "Zed", couleur: "#2F7FD1" }); egal("qui n'a rien joué en a un quand même", [A.souvenirDe("j9").titre, A.souvenirDe("j9").moment], ["Était de la partie", null]);
  E.reglages.aveugleActif = true; E.epreuves.push(A.jeuDepuisNom("Catan")); E.prixRemis = true; verifie("jamais sous le sceau", !A.souvenirPret());
}

/* ── Qui est là ─────────────────────────────────────────────────────── */
groupe("Qui est là");
{
  let E = neuf(["Ariane", "Bruno", "Carmen", "Tom", "Karine"]);
  const joue = (nom, ordre, suivent) => { const x = A.jeuDepuisNom(nom); x.participants = ordre; x.affiliations = suivent; x.manches.forEach((m) => ordre.forEach((j, i) => (m.rangs[j] = i + 1))); x.statut = "terminee"; x.ordre = x.rangFin = ++E.compteurFin; E.epreuves.push(x); return x; };
  joue("Mario Kart", ["j3", "j0", "j1", "j2"], { j4: "j3" }); joue("Dards", ["j0", "j3", "j1"], { j4: "j3" });
  const totaux = () => A.classement().map((r) => [r.joueur.id, r.total]), avant = totaux();
  E.marqueur = "j3"; E.defis = [{ id: "d1", de: "j3", a: "j0", jeu: "Dards", statut: "lance" }, { id: "d2", de: "j1", a: "j3", jeu: "Dards", statut: "refuse" }];
  const duel = Object.assign(A.jeuDepuisNom("Tekken"), { defi: { de: "j3", a: "j2" } }), suite = A.jeuDepuisNom("Catan"); suite.envies = ["j3", "j0", "j1"]; E.epreuves.push(duel, suite);
  A.poserPresence("j3", "non");
  egal("partir ne change aucun point, ni à soi ni aux autres", totaux(), avant);
  egal("ce qui l'attendait encore ne l'attend plus", [E.marqueur, E.defis.map((d) => d.id), E.epreuves.includes(duel)], ["", ["d2"], false]);
  egal("son envie reste notée, sans compter", [suite.envies.length, A.interesses(suite)], [3, ["j0", "j1"]]);
  verifie("on ne le défie plus", /n'est pas là/.test(A.lancerDefi("j0", "j3", "Dards")) && E.defis.length === 1);
  E.vote = { choix: [suite.id, "z"], voix: { j3: suite.id } }; A.poserPresence("j3", "non"); egal("sa voix tombe avec lui", E.vote.voix, {}); E.vote = null;
  A.ouvrirDeclarations(suite);
  egal("à l'ouverture, il n'est pas inscrit d'office", [suite.participants, suite.envies], [["j0", "j1"], ["j3"]]);
  verifie("ni dans la liste des choix à faire", !A.carteJeu(suite).includes('data-j="j3"'));
  A.declarerSuit(suite, "j2", "j0"); A.poserPresence("j0", "non");
  egal("partir pendant les choix libère qui le suivait", [suite.participants, suite.affiliations], [["j1"], {}]);
  A.poserPresence("j0", ""); A.poserPresence("j3", "");
  verifie("un autre toucher le ramène", !A.estParti("j3") && A.carteJeu(suite).includes('data-j="j3"'));

  const jenga = A.jeuDepuisNom("Jenga"); jenga.participants = ["j0", "j1", "j2"]; jenga.statut = "en_jeu"; E.epreuves.push(jenga);
  A.toucherPetit(jenga, jenga.manches[0], "j1"); A.poserPresence("j2", "non"); jenga.manches.push({ id: "p2", rangs: {} }); A.toucherPetit(jenga, jenga.manches[1], "j1");
  egal("parti entre deux parties de Jenga, il garde la première et rien de plus", [A.totaux().j2.detail[jenga.id].pts, A.totaux().j0.detail[jenga.id].pts], [1, 2]);
  A.toucherPetit(jenga, jenga.manches[0], "j0"); egal("corriger celle qu'il a jouée lui laisse ses points", A.totaux().j2.detail[jenga.id].pts, 1);
  const kart = A.jeuDepuisNom("Mario Kart"); Object.assign(kart, { participants: ["j0", "j1", "j2"], statut: "en_jeu" }); kart.manches[0].rangs = { j0: 1, j1: 2 };
  verifie("une course sans lui est complète", A.manchePleine(kart, kart.manches[0]));
  A.poserPresence("j2", "");

  // Avant la soirée
  E = neuf(["Ariane", "Bruno", "Carmen"]); const loin = new Date(Date.now() + 9 * 864e5), iso = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  verifie("sans date et sans réponse, on ne demande rien", A.carteQuiVient() === "" && A.aDecider(E.joueurs[0]).length === 0);
  E.quand = iso(loin); const [a, b] = E.joueurs;
  verifie("une date annoncée pose la question", A.aDecider(a)[0].id === "presence" && /Tu viens \?/.test(A.telReponse(a)));
  A.poserPresence("j0", "oui"); A.poserPresence("j1", "non");
  egal("on compte les réponses", A.direQuiVient(), "1 vient, 1 ne vient pas, 1 sans réponse");
  egal("qui n'a pas répondu compte comme présent", A.presents().map((j) => j.id), ["j0", "j2"]);
  egal("qui ne vient pas n'est pas au classement", A.classement().map((r) => r.joueur.id).sort(), ["j0", "j2"]);
  E.quand = iso(new Date(+loin + 7 * 864e5));
  verifie("la date change : la réponse tombe et la question revient", A.presenceDe(a) === "" && !A.estParti("j1") && /La date a changé/.test(A.telReponse(b)));
  E.quand = iso(loin); egal("remise au même jour, elle vaut encore", [A.presenceDe(a), A.presenceDe(b)], ["oui", "non"]);
  const x = A.jeuDepuisNom("Catan"); x.propose = "j1"; x.apporte = ["j1"]; E.epreuves = [x];
  verifie("le jeu qu'il devait apporter manque", A.manqueApport(x) && /Personne/.test(A.apportTexte(x)));
  egal("un téléphone répond", [A.traiterGeste({ type: "presence", val: "oui", j: "j1" }), A.estParti("j1"), A.manqueApport(x)], [null, false, false]);
  verifie("et ça s'annule", (A.annuler(), A.estParti("j1"))); E = A.getE();
  egal("une réponse inconnue est refusée", A.traiterGeste({ type: "presence", val: "<b>", j: "j1" }), "Réponse inconnue.");
  A.ouvrirDeclarations(E.epreuves[0]);
  verifie("la soirée commencée, partir se dit à l'organisateur", /organisateur/.test(A.traiterGeste({ type: "presence", val: "non", j: "j0" })) && !A.estParti("j0"));
  verifie("mais on dit soi-même qu'on est arrivé", /Je suis là/.test(A.telAbsent(E.joueurs[1])) && A.traiterGeste({ type: "presence", val: "oui", j: "j1" }) === null && !A.estParti("j1"));
  A.poserPresence("j1", "non"); A.traiterGeste({ type: "joue", ep: E.epreuves[0].id, j: "j1" });
  verifie("jouer prouve qu'on est là", !A.estParti("j1") && E.epreuves[0].participants.includes("j1"));
  verifie("les boutons suivent le moment", /S'en va/.test(A.boutonsPresence(E.joueurs[0])) && !/Ne vient pas/.test(A.boutonsPresence(E.joueurs[0])));
  egal("un état relu ne garde que des réponses connues", A.etatDepuis({ joueurs: [{ id: "a", nom: "A", presence: "peut-être", pourLe: "<i>" }] }).joueurs.map((j) => [j.presence, j.pourLe]), [["", ""]]);
}

/* ── Entre deux soirées ─────────────────────────────────────────────── */
groupe("Entre deux soirées");
{
  const L = window.localStorage; L.removeItem("tourneo-archives");
  let E = neuf(["Ariane", "Bruno", "Carmen", "Dorval"]); E.nom = "Le grand soir";
  [["Mario Kart", ["j0", "j1", "j2"]], ["Dards", ["j1", "j0", "j2"]]].forEach(([nom, l]) => { const x = A.jeuDepuisNom(nom); x.participants = l; x.manches.forEach((m) => l.forEach((j, i) => (m.rangs[j] = i + 1))); x.statut = "terminee"; x.ordre = x.rangFin = ++E.compteurFin; E.epreuves.push(x); });
  const hier = new Date(Date.now() - 864e5), jourHier = new Date(hier - hier.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); E.quand = jourHier + "T19:30";
  A.poserPresence("j2", "non"); A.poserPresence("j3", "non");
  const direct = A.souvenirDe("j0");
  geste("archiver"); E = A.getE();
  egal("le souvenir survit à l'archivage, mot pour mot", [A.souvenirGarde("j0").titre, A.souvenirGarde("j0").chiffres, A.souvenirGarde("j0").moment.dit, A.souvenirGarde("j0").moment.x.nom], [direct.titre, direct.chiffres, direct.moment.dit, direct.moment.x.nom]);
  egal("avec le nom et la date de sa soirée, même archivée le lendemain", [E.souvenirs.nom, E.souvenirs.date, A.lireArchives()[0].date], ["Le grand soir", jourHier, jourHier]);
  verifie("parti après avoir joué, on a le sien ; pas venu, non", !!A.souvenirGarde("j2") && A.souvenirGarde("j3") === null);
  egal("la ligue ne compte pas une soirée à qui n'y était pas", A.lireArchives()[0].classement.map((r) => r.nom).sort(), ["Ariane", "Bruno", "Carmen"]);
  egal("chacun répondra à neuf pour la prochaine", E.joueurs.map((j) => A.presenceDe(j)), ["", "", "", ""]);
  verifie("on le retrouve sur sa page et à l'écran principal", /Ton souvenir du/.test(A.telSouvenir(E.joueurs[0])) && A.telSouvenir(E.joueurs[3]) === "" && (A.blocSouvenirsGardes().match(/data-act="souvenir"/g) || []).length === 3);
  const p = A.etatPublic(); egal("les téléphones reçoivent la ligue", p.ligue.map((r) => [r.nom, r.soirees]).slice(0, 2).sort(), [["Ariane", 1], ["Bruno", 1]]);
  E.ligue = p.ligue; verifie("chacun y voit sa place", /class="tel-ligne moi"/.test(A.telLigue(E.joueurs[0])) && A.maLigue(E.joueurs[0]).place <= 2 && A.maLigue(E.joueurs[3]) === null);
  verifie("l'écran principal ne la garde pas dans la soirée", A.etatDepuis(p).ligue === undefined); delete E.ligue;
  A.ouvrirDeclarations(E.epreuves[0]);
  verifie("au premier jeu, la nouvelle soirée prend la place", A.telSouvenir(E.joueurs[0]) === "" && A.blocSouvenirsGardes() === "" && A.etatPublic().ligue === undefined);
  A.annuler(); E = A.getE();
  egal("annuler l'archivage rend la soirée", [E.souvenirs, E.epreuves.every((x) => x.statut === "terminee"), A.estParti("j2")], [null, true, true]);
  geste("archiver"); geste("archiver"); E = A.getE(); verifie("archiver une soirée vide ne fait pas perdre les souvenirs", E.souvenirs && E.souvenirs.par.j0);
  egal("un souvenir abîmé ne casse rien", [A.normaliserSouvenirs("x"), A.normaliserSouvenirs({ par: { a: { place: 9, chiffres: "z", prix: [null], moment: {} } } }).par.a.place], [null, 3]);
  L.removeItem("tourneo-archives");
}

/* ── La bonne manche ────────────────────────────────────────────────── */
groupe("La bonne manche");
{
  const E = neuf(["Ariane", "Bruno", "Carmen"]), x = A.jeuDepuisNom("Mario Kart"); x.envies = ["j0", "j1", "j2"]; E.epreuves = [x, A.jeuDepuisNom("Jenga")];
  const at = { "data-ep": x.id }, touche = (j) => geste("rang-suivant", { ...at, "data-j": j }), course = () => A.indexManche(x) + 1, notes = () => x.manches.map((m) => Object.keys(m.rangs).length);
  A.ouvrirDeclarations(x); geste("lancer", at);
  egal("un jeu s'ouvre sur sa première manche", course(), 1);
  touche("j1"); egal("on y reste en notant", course(), 1); touche("j0");
  verifie("pas encore finie : la suite s'offre sans insister", /class="btn" data-act="manche"[^>]*data-k="1">Passer à la manche 2/.test(A.carteJeu(x)));
  touche("j2"); verifie("finie : la suite devient le geste principal, avant clôturer", /class="btn primaire" data-act="manche"[^>]*data-k="1">Passer à la manche 2/.test(A.carteJeu(x)) && !/primaire" data-act="statut"/.test(A.carteJeu(x)));
  geste("manche", { ...at, "data-k": "1" }); touche("j0"); touche("j1");
  geste("envie", { "data-ep": E.epreuves[1].id, "data-j": "j0" }); A.annuler(); const y = A.getE().epreuves[0];
  egal("après Annuler, on revient à la manche commencée", [A.indexManche(y) + 1, y.manches.map((m) => Object.keys(m.rangs).length)], [2, [3, 2, 0]]);
  geste("rang-suivant", { ...at, "data-j": "j2" });
  const demande = [], ancien = global.confirm; global.confirm = (t) => { demande.push(t); return false; };
  geste("manche", { ...at, "data-k": "0" }); geste("statut", { ...at, "data-val": "terminee" });
  egal("clôturer avec une course oubliée se demande, et y mène", [y.statut, /manche 3 n'a aucun résultat/.test(demande.join()), A.indexManche(y) + 1], ["en_jeu", true, 3]);
  global.confirm = (t) => { demande.push(t); return true; }; geste("statut", { ...at, "data-val": "terminee" }); egal("sans l'interdire", y.statut, "terminee");
  geste("statut", { ...at, "data-val": "en_jeu" }); demande.length = 0; for (const j of ["j0", "j1", "j2"]) geste("rang-suivant", { ...at, "data-j": j }); geste("statut", { ...at, "data-val": "terminee" });
  egal("tout est noté : aucune question", [demande.length, y.manches.map((m) => Object.keys(m.rangs).length)], [0, [3, 3, 3]]);
  geste("statut", { ...at, "data-val": "en_jeu" }); geste("deverrouiller", at); egal("rouvrir les déclarations garde les trois courses", [y.manches.length, A.manchesSansResultat(y).length], [3, 3]);
  y.statut = "terminee"; geste("archiver"); egal("les archiver aussi, un petit jeu repart à une", A.getE().epreuves.map((q) => q.manches.length), [3, 1]); A.ecrireArchives([]); global.confirm = ancien;
}

/* ── Suivre, c'est déjà miser ───────────────────────────────────────── */
groupe("Suivre, c'est déjà miser");
{
  const E = neuf(["Ariane", "Bruno", "Carmen"]), x = A.jeuDepuisNom("Dards"); x.envies = ["j0", "j1"]; E.epreuves = [x]; A.ouvrirDeclarations(x); const dit = (g) => A.traiterGeste({ ep: x.id, ...g });
  dit({ type: "suit", j: "j2", p: "j0" });
  verifie("on ne parie pas sur qui on suit", /déjà miser/.test(dit({ type: "parie", j: "j2", p: "j0" }) || "") && !x.paris.j2);
  egal("mais sur quelqu'un d'autre, oui", [dit({ type: "parie", j: "j2", p: "j1" }), x.paris.j2], [null, "j1"]);
  egal("suivre qui on avait misé efface la mise", [dit({ type: "suit", j: "j2", p: "j1" }), x.paris.j2, x.affiliations.j2], [null, undefined, "j1"]);
  const at = { "data-ep": x.id, "data-j": "j2" }; geste("declare-vide", at); geste("choisir-porteur", { ...at, "data-p": "j0" });
  egal("à l'écran principal, « Suit » suit", [x.affiliations.j2, x.paris.j2], ["j0", undefined]);
  geste("ouvrir-pari", at); verifie("et la mise sur lui s'y refuse", /data-act="pari-refus"[^>]*data-p="j0"/.test(A.carteJeu(x)) && /data-act="choisir-pari"[^>]*data-p="j1"/.test(A.carteJeu(x)));
  geste("pari-refus", { ...at, "data-p": "j0" }); verifie("en disant pourquoi", !x.paris.j2 && /déjà miser/.test(A.carteJeu(x)));
  geste("choisir-pari", { ...at, "data-p": "j1" }); egal("sur un autre, elle passe", x.paris.j2, "j1"); geste("choisir-porteur", { ...at, "data-p": "j1" });
  verifie("le téléphone montre pourquoi", /data-refus="Suivre Bruno[^"]*"/.test(A.telChoix(x, E.joueurs[2])) && /Tu as déjà ses points/.test(A.telChoix(x, E.joueurs[2])));
  x.statut = "terminee"; x.manches[0].rangs = { j0: 2, j1: 1 }; const r = A.calculerEpreuve(x).parJoueur;
  egal("qui suit le gagnant l'égale, sans le dépasser", r.j2.pts, r.j1.pts);
  x.paris.j2 = "j1"; egal("un pari déjà joué garde ses points", A.calculerEpreuve(x).parJoueur.j2.pts, r.j1.pts + 3);
}

/* ── À toi de choisir ───────────────────────────────────────────────── */
groupe("À toi de choisir");
{
  const E = neuf(["Ariane", "Bruno"]), x = A.jeuDepuisNom("Dards"), moi = E.joueurs[0]; E.epreuves = [x, A.jeuDepuisNom("Catan"), A.jeuDepuisNom("Risk")]; A.tel.etat = "ok"; A.tel.moi = "j0";
  egal("rien à décider, rien à dire", A.telAppel(moi), "");
  geste("vote-lancer"); verifie("un vote appelle", /On joue à quoi/.test(A.telAppel(moi))); A.traiterGeste({ type: "vote", j: "j0", ep: x.id }); egal("plus après avoir voté", A.telAppel(moi), "");
  A.ouvrirDeclarations(x); verifie("un jeu qui s'ouvre aussi", /Dards va commencer/.test(A.telAppel(moi))); A.tel.etat = "absent"; egal("pas quand l'écran principal est fermé", A.telAppel(moi), ""); A.tel.etat = "ok";
  A.traiterGeste({ type: "passe", j: "j0", ep: x.id }); egal("passer son tour est une réponse", A.telAppel(moi), "");
  A.tel.etat = "attente"; A.tel.moi = null;
}

/* ── La personne de confiance ───────────────────────────────────────── */
groupe("La personne de confiance");
{
  const E = neuf(["Ariane", "Bruno", "Carmen", "David"]), x = A.jeuDepuisNom("Mario Kart"); Object.assign(x, { statut: "en_jeu", participants: ["j0", "j1", "j2"], affiliations: { j3: "j2" } }); E.epreuves = [x];
  const m = x.manches, dit = (type, plus = {}) => A.traiterGeste({ type, j: "j1", ep: x.id, val: m[0].id, ...plus }), rangs = (k = 0) => A.getE().epreuves[0].manches[k].rangs;
  verifie("sans confiance, on ne note rien", /ne te sont plus confiés/.test(dit("note", { p: "j0" }) || "") && !Object.keys(m[0].rangs).length);
  geste("marqueur", { "data-j": "j1" }); egal("Fred confie les résultats à Bruno", [E.marqueur, A.estMarqueur("j1"), A.estMarqueur("j0")], ["j1", true, false]);
  verifie("aux autres, toujours non", !!A.traiterGeste({ type: "note", j: "j0", ep: x.id, p: "j0", val: m[0].id }) && !!A.traiterGeste({ type: "note-fin", j: "j3", ep: x.id }));
  egal("il touche dans l'ordre", [dit("note", { p: "j2" }), dit("note", { p: "j0" }), rangs()], [null, null, { j2: 1, j0: 2 }]);
  egal("une demande partie deux fois ne défait rien", [dit("note", { p: "j0" }), rangs()], [null, { j2: 1, j0: 2 }]);
  egal("à égalité avec le dernier", [dit("note-egal", { p: "j1" }), rangs()], [null, { j2: 1, j0: 2, j1: 2 }]);
  egal("retirer resserre les rangs", [dit("note-retire", { p: "j2" }), dit("note-retire", { p: "j2" }), rangs()], [null, null, { j0: 1, j1: 1 }]);
  verifie("ni un spectateur, ni une manche disparue", /ne joue pas/.test(dit("note", { p: "j3" })) && /n'existe plus/.test(dit("note", { p: "j2", val: "zzz" })) && !rangs().j3);
  egal("une manche se note même si l'écran principal en regarde une autre", [geste("manche", { "data-ep": x.id, "data-k": "2" }), dit("note", { p: "j2", val: m[1].id }), rangs(1), rangs(2)], [undefined, null, { j2: 1 }, {}]);
  verifie("une manche oubliée se dit avant de terminer", /Il manque/.test(dit("note-fin")) && x.statut === "en_jeu");
  egal("puis il a le dernier mot", [dit("note-fin", { val: "1" }), x.statut, x.ordre, dit("note-fin")], [null, "terminee", 1, null]);
  verifie("fini, plus rien ne bouge", /déjà terminé/.test(dit("note", { p: "j2" })));
  egal("il corrige le dernier jeu, rien de plus ancien", [dit("note-corriger"), x.statut], [null, "en_jeu"]); dit("note-fin", { val: "1" });
  const y = A.jeuDepuisNom("Dards"); Object.assign(y, { statut: "terminee", rangFin: 9 }); E.epreuves.push(y); verifie("un plus ancien se corrige à l'écran principal", /dernier jeu/.test(dit("note-corriger")) && x.statut === "terminee"); E.epreuves.pop();
  dit("note-corriger"); A.annuler(); egal("chaque étape s'annule à part", A.getE().epreuves[0].statut, "terminee"); A.annuler(); A.annuler(); A.annuler(); A.annuler(); egal("jusqu'à la dernière manche notée, d'un coup", rangs(1), {}); egal("sans toucher à celle d'avant", rangs(), { j0: 1, j1: 1 });
  A.confierResultats("personne"); egal("on ne confie rien à un inconnu", A.getE().marqueur, ""); egal("ni à la relecture", A.etatDepuis({ joueurs: [], marqueur: "j9" }).marqueur, "");
}
{
  const E = neuf(["Ariane", "Bruno", "Carmen", "David"]), p = A.jeuDepuisNom("Jenga"), q = A.jeuDepuisNom("Pictionary"); q.manches.length = 1; E.marqueur = "j0"; E.epreuves = [p, q];
  Object.assign(p, { statut: "en_jeu", participants: ["j0", "j1", "j2"] }); Object.assign(q, { statut: "en_jeu", participants: ["j0", "j1", "j2", "j3"], camps: { j0: 0, j1: 1, j2: 0, j3: 1 } });
  const dit = (x, type, plus = {}) => A.traiterGeste({ type, j: "j0", ep: x.id, val: x.manches[x.manches.length - 1].id, ...plus });
  dit(p, "note", { p: "j1" }); egal("Jenga : qui a fait tomber la tour", [p.manches[0].rangs, A.calculerEpreuve(p).parJoueur.j1.pts], [{ j0: 1, j1: 2, j2: 1 }, -2]);
  egal("encore une partie, une seule à la fois", [dit(p, "note-partie"), dit(p, "note-partie"), p.manches.length], [null, null, 2]); verifie("ailleurs, le nombre de manches est à Fred", !!dit(q, "note-partie") && q.manches.length === 1);
  dit(q, "note", { p: "j3" }); egal("Pictionary : l'équipe qui a gagné", q.manches[0].rangs, { j0: 2, j2: 2, j1: 1, j3: 1 }); dit(q, "note", { p: "j1" }); egal("touchée deux fois, elle a gagné quand même", q.manches[0].rangs.j1, 1);
  dit(q, "note", { p: "j0" }); egal("c'était l'autre", [q.manches[0].rangs.j0, q.manches[0].rangs.j1], [1, 2]); dit(q, "note-autres"); egal("ou un match nul", new Set(Object.values(q.manches[0].rangs)).size, 1);
  geste("joueur-retire", { "data-j": "j0" }); egal("qui s'en va ne note plus", A.getE().marqueur, "");
}
{
  const E = neuf(["Ariane", "Bruno", "Carmen"]), x = A.jeuDepuisNom("Dards"); Object.assign(x, { statut: "en_jeu", participants: ["j0", "j1", "j2"] }); E.epreuves = [x]; E.marqueur = "j0"; A.tel.etat = "ok"; A.tel.moi = "j0";
  verifie("le bandeau l'appelle", /Dards<\/b>À toi de noter/.test(A.telAppel(E.joueurs[0])) && A.telAppel(E.joueurs[1]) === ""); verifie("les noms sont sur sa page, pas sur celle des autres", /data-tel="note"[^>]*data-p="j1"/.test(A.vueTelephone(E.joueurs[0])) && !/data-tel="note/.test(A.vueTelephone(E.joueurs[1])));
  A.reposerNotes(); const vus = () => (A.telNote(x).match(/data-p="j\d"/g) || []).join(), avant = vus();
  A.noter("note", x, "j2"); A.noter("note", x, "j0"); egal("le téléphone classe tout de suite", x.manches[0].rangs, { j2: 1, j0: 2 }); egal("sans déplacer les noms sous le doigt", vus(), avant);
  A.oublierNote(A.notes()[0]); egal("une demande perdue se retire, les autres restent", x.manches[0].rangs, { j0: 1 });
  x.manches[0].rangs = { j1: 1 }; A.reposerNotes(); egal("un état qui arrive garde ce qui attend encore", x.manches[0].rangs, { j1: 1, j0: 2 });
  E.marqueur = ""; A.reposerNotes(); egal("plus de confiance, plus rien en attente", A.notes().length, 0);
  E.reglages.aveugleActif = true; E.marqueur = "j0"; verifie("noter ne montre aucun total", !/tel-pts/.test(A.telNote(x)));
  A.tel.etat = "attente"; A.tel.moi = null;
}

/* ── Deux tables à la fois ──────────────────────────────────────────── */
groupe("Deux tables à la fois");
{
  const E = neuf(["Ariane", "Bruno", "Carmen", "David", "Ema"]), [c, d, j] = ["Catan", "Dards", "Jenga"].map((n) => A.jeuDepuisNom(n)); E.epreuves = [c, d, j]; Object.assign(c, { statut: "en_jeu", participants: ["j0", "j1"], affiliations: { j2: "j0" } });
  egal("qui joue est pris, qui suit est libre", [A.tableDe("j0") === c, A.tableDe("j2"), A.joueursLibres().map((q) => q.id)], [true, null, ["j2", "j3", "j4"]]);
  d.envies = ["j1", "j2", "j3"]; A.ouvrirDeclarations(d); egal("à l'ouverture, seuls les libres sont inscrits", d.participants, ["j2", "j3"]);
  egal("la préparation retrouve tout le monde", (geste("statut", { "data-ep": d.id, "data-val": "a_venir" }), d.envies), ["j2", "j3", "j1"]); A.ouvrirDeclarations(d);
  const t = A.telChoix(d, E.joueurs[1]); verifie("son téléphone dit où il est, et propose d'abord de suivre", /Tu joues déjà : Catan\./.test(t) && t.indexOf("Suis quelqu'un") > 0 && t.indexOf("Suis quelqu'un") < t.indexOf("Ou joue aux deux"));
  egal("rien n'est interdit : il joue aux deux s'il y tient", [A.traiterGeste({ type: "joue", j: "j1", ep: d.id }), d.participants], [null, ["j2", "j3", "j1"]]);
  verifie("la télé montre les deux tables, sans un point", /Ça joue/.test(A.tvTables()) && /On s'inscrit/.test(A.tvTables()) && !/pts|chiffre/.test(A.tvTables()) && A.panneauxDisponibles().some((p) => p.id === "tables"));
  geste("lancer", { "data-ep": d.id }); j.envies = ["j0", "j3", "j4"]; egal("un petit jeu ne prend que les libres", A.quiLance(j), ["j4"]); egal("dit comme on le dirait", A.direPris(["j0", "j3"]), "Ariane joue déjà : Catan ; David joue déjà : Dards");
  geste("envie", { "data-ep": j.id, "data-j": "j3" }); egal("sauf qui Fred touche exprès", A.quiLance(j), ["j4", "j3"]); geste("envie", { "data-ep": j.id, "data-j": "j3" }); egal("et qu'il retire de même", A.quiLance(j), ["j4"]);
  d.manches.forEach((m) => ["j1", "j2", "j3"].forEach((q, i) => (m.rangs[q] = i + 1))); egal("tout est noté : libres, même sans clôturer", [A.tableDe("j3"), A.tableDe("j1") === c], [null, true]);
  const f = A.normaliserEpreuve({ nom: "Défi", places: 2, envies: ["j0", "j3"], defi: { de: "j0", a: "j3" } }); E.epreuves.push(f); A.ouvrirDeclarations(f); egal("un défi attend ses deux joueurs", f.participants, ["j0", "j3"]);
}
{
  const E = neuf(["Ariane", "Bruno"]), x = A.jeuDepuisNom("Dards"); E.epreuves = [x, A.jeuDepuisNom("Catan")]; const eveille = A.veillerEncore();
  x.statut = "en_jeu"; const pendant = A.veillerEncore(); E.epreuves.forEach((q) => (q.statut = "terminee")); egal("l'écran reste allumé pendant la soirée seulement", [eveille, pendant, A.veillerEncore()], [false, true, false]);
  global.window.innerWidth = 1920; global.window.innerHeight = 1080; egal("les codes se rangent selon leur nombre", [1, 5, 9, 13].map((n) => A.rangerCodes(n)), ["--c:1;--r:1", "--c:5;--r:1", "--c:5;--r:2", "--c:7;--r:2"]);
}

/* ── Quand, et où ───────────────────────────────────────────────────── */
groupe("Quand, et où");
{
  const E = neuf(["Ariane"]); E.epreuves = [A.jeuDepuisNom("Dards")]; E.nom = "Réveillon; jeux, et rires"; const ici = new Date(2026, 11, 23, 14, 0);
  egal("dit comme on le dirait", ["2027-01-02T19:30", "2027-01-01T18:00", "2026-12-23T09:05"].map(A.direQuand), ["samedi 2 janvier, 19\u00A0h\u00A030", "vendredi 1er janvier, 18\u00A0h", "mercredi 23 décembre, 9\u00A0h\u00A005"]);
  egal("une date impossible ou à moitié tapée ne compte pas", ["2027-02-31T19:00", "0002-01-02T19:30", "demain", "", null].map(A.quandPropre), ["", "", "", "", ""]);
  egal("on compte les jours, pas les heures", ["2026-12-23T19:00", "2026-12-23T13:00", "2026-12-24T00:30", "2027-01-02T19:30", "2026-12-22T19:00"].map((q) => A.dansCombien(q, ici)), ["C'est ce soir !", "C'est aujourd'hui !", "C'est demain !", "Dans 10 jours", ""]);
  const change = (a, value) => { const el = { value, getAttribute: () => null }; const av = A.instantane(); A.traiterChangement(a, el); A.memoriser(av, a); };
  change("r-quand", "2096-06-09T19:30"); change("r-ou", "  12, rue   des Érables "); egal("Fred l'écrit", [E.quand, E.ou], ["2096-06-09T19:30", "12, rue des Érables"]);
  verifie("l'invité le lit", /samedi 9 juin, 19\sh\s30/.test(A.telQuand("K")) && /12, rue des Érables/.test(A.telQuand("K")));
  const f = A.fichierCalendrier(), l = f.split("\r\n"); egal("un calendrier le comprend", [l[0], l.at(-2), l.includes("DTSTART:20960609T193000"), l.includes("SUMMARY:Réveillon\\; jeux\\, et rires"), l.includes("LOCATION:12\\, rue des Érables")], ["BEGIN:VCALENDAR", "END:VCALENDAR", true, true, true]);
  E.ou = "é".repeat(90); verifie("aucune ligne trop longue", A.fichierCalendrier().split("\r\n").every((q) => Buffer.byteLength(q) <= 75)); E.ou = "chez nous";
  E.epreuves[0].statut = "declarations"; egal("la soirée commencée, on n'annonce plus rien", [A.soireeAnnoncee(), A.telQuand("K")], [false, ""]); E.epreuves[0].statut = "a_venir";
  E.quand = "2024-01-02T19:30"; verifie("une date passée se dit à Fred, pas aux invités", A.telQuand("K") === "" && /passée/.test(A.champsQuand())); egal("sans date, pas de fichier", (E.quand = "", A.fichierCalendrier()), "");
  egal("elle se relit, et une vieille soirée n'en a pas", [A.etatDepuis({ quand: "2027-01-02T19:30", ou: "ici" }).quand, A.etatDepuis({}).quand, A.etatDepuis({ quand: "<b>" }).quand], ["2027-01-02T19:30", "", ""]);
  A.annuler(); egal("et ça s'annule", A.getE().ou, ""); A.annuler(); egal("la date aussi", A.getE().quand, "");
}
{
  const E = neuf(Array.from({ length: 15 }, (_, i) => "Joueur " + i)), x = A.jeuDepuisNom("Dards"); E.epreuves = [x]; Object.assign(x, { statut: "terminee", rangFin: 1, participants: E.joueurs.map((j) => j.id) }); x.manches.forEach((m) => E.joueurs.forEach((j, i) => (m.rangs[j.id] = i + 1)));
  egal("à quinze, la télé n'oublie personne", [(A.tvDerniere(x).match(/class="tv-r/g) || []).length, (A.tvClassement().match(/class="tv-l/g) || []).length, /deux" style="--n:8"/.test(A.tvDerniere(x))], [15, 15, true]);
}

/* ── Trois détails ──────────────────────────────────────────────────── */
groupe("Trois détails");
{
  const E = neuf([]); for (const nom of ["Zoé", "Marc", "Ema"]) A.poserInscription({ nom, couleur: "" });
  egal("inscrits ensemble, chacun sa couleur", new Set(E.joueurs.map((j) => j.couleur)).size, 3);
  A.poserInscription({ nom: "Léa", couleur: E.joueurs[0].couleur }); egal("une couleur choisie à la main se respecte", E.joueurs[3].couleur, E.joueurs[0].couleur);
  for (let i = 0; i < 12; i++) A.poserInscription({ nom: "N" + i, couleur: "" }); verifie("au-delà de douze, on recommence", E.joueurs.every((j) => A.PALETTE.includes(j.couleur)));
  const F = neuf(["Ariane", "Bruno", "Carmen"]), x = A.jeuDepuisNom("Dards"); F.epreuves = [x, A.jeuDepuisNom("Jenga")]; Object.assign(x, { statut: "terminee", ordre: 1, participants: ["j0", "j1", "j2"], poids: 3 }); x.manches[0].rangs = { j0: 1, j1: 2, j2: 3 };
  verifie("hors course tant qu'il reste à jouer", A.horsCourse(A.classement()).j2); F.epreuves.pop(); verifie("plus une fois la soirée finie", !Object.values(A.horsCourse(A.classement())).some(Boolean));
}

/* ── Sauvegardes ────────────────────────────────────────────────────── */
groupe("Sauvegardes");
{
  const E = neuf(["Ariane", "Bruno"]);
  E.epreuves = [A.jeuDepuisNom("Dards"), A.jeuDepuisNom("Catan")]; E.epreuves[0].statut = "terminee";
  window.localStorage.removeItem("tourneo-copies"); A.ecrireArchives([]);
  geste("r-nom-faux", {}); egal("un clic qui ne change rien ne copie rien", A.lireCopies().length, 0);
  geste("envie", { "data-ep": E.epreuves[1].id, "data-j": "j0" });
  egal("le premier geste garde la soirée d'avant", A.lireCopies().map((c) => c.resume), ["2 joueurs · 1 jeu sur 2"]);
  geste("envie", { "data-ep": E.epreuves[1].id, "data-j": "j1" });
  egal("pas une autre avant dix minutes", A.lireCopies().length, 1);
  A.archiverSoiree(); const s = A.lireArchives()[0]; verifie("la ligue sait de quelle soirée il s'agit", s.soiree === E.soiree);
  geste("reinit", {});
  egal("tout effacer en garde une de plus", [A.getE().joueurs.length, A.lireCopies().length], [0, 2]);
  A.copies.liste = A.lireCopies(); A.reprendreCopie(A.copies.liste[0].q);
  egal("on y revient", [A.getE().joueurs.length, A.getE().epreuves[1].envies], [2, ["j0", "j1"]]);
  verifie("sans compter deux fois la soirée dans la ligue", A.lireArchives().length === 1 && A.lireArchives()[0].id === s.id);
  A.copies.liste = A.lireCopies(); A.reprendreCopie(A.copies.liste.at(-1).q);
  egal("une soirée archivée puis rouverte quitte la ligue", A.lireArchives().length, 0);
  A.annuler(); egal("et ça s'annule", [A.getE().epreuves[1].envies, A.lireArchives().length], [["j0", "j1"], 1]);
  for (let i = 0; i < 20; i++){ A.getE().nom = "S" + i; A.copieAvant(); }
  egal("huit au plus dans le navigateur", A.lireCopies().length, 8);
  A.ecrireArchives([]); window.localStorage.removeItem("tourneo-copies");
}

/* ── Portraits ──────────────────────────────────────────────────────── */
groupe("Portraits");
{
  let E = neuf();
  const g = (type, j, plus = {}) => A.traiterGeste({ type, j, ...plus });
  egal("chaque personnage a son dessin, et l'inverse", A.PERSONNAGES.map((p) => p[0]).sort(), Object.keys(A.AVATARS).sort());
  verifie("ce sont des dessins sans script", Object.values(A.AVATARS).every((d) => /^data:image\/svg\+xml;base64,/.test(d) && !/script|href|on\w+=/i.test(atob(d.split(",")[1]))));
  verifie("sans portrait, rien ne change", /^<span class="jeton" style="background:[^"]+">A<\/span>$/.test(A.jeton("j0")), A.jeton("j0"));
  egal("un personnage se choisit au téléphone", [g("portrait", "j0", { val: ":renard" }), E.joueurs[0].portrait], [null, ":renard"]);
  verifie("sa tête paraît partout, ses initiales dessous", /class="jeton portrait"[^>]*--j:.*<i>A<\/i><img [^>]*data-portrait/.test(A.jeton("j0")), A.jeton("j0"));
  verifie("n'importe quoi est refusé", ["data:image/png;base64,QQ==", "javascript:alert(1)", "@<x>", ":../x"].every((v) => !!g("portrait", "j0", { val: v })) && E.joueurs[0].portrait === ":renard");
  A.annuler(); E = A.getE();
  egal("INVARIANT : ça s'annule", E.joueurs[0].portrait || "", "");

  const ref = A.deposerVue("data:image/webp;base64,QUJD");
  g("portrait", "j1", { val: ref });
  verifie("une photo compte parmi les images à garder", A.refsDesJeux().includes(ref) && A.paquetImages().refs.includes(ref));
  A.elaguerImages();
  verifie("le ménage ne l'emporte pas", !!A.lireImages().vues[ref]);
  A.retirerImages();
  verifie("retirer les jaquettes non plus", !!A.lireImages().vues[ref] && E.joueurs[1].portrait === ref);
  verifie("la soirée n'en porte que la référence", !A.instantane().includes("QUJD") && !JSON.stringify(A.etatPublic()).includes("QUJD"));
  g("portrait", "j1", { val: "" });
  egal("on peut revenir à ses initiales", E.joueurs[1].portrait, "");
  egal("un état bricolé se nettoie en entrant", A.normaliserJoueur({ nom: "A", portrait: '"><b>' }).portrait, "");

  const z = A.poserInscription({ nom: "Zoé", portrait: ":hibou" }, null, "z");
  A.poserInscription({ nom: "Zoé", portrait: ":lion" }, z, "z");
  egal("on arrive avec sa tête, et une demande relue ne la change plus", z.portrait, ":hibou");
  const choix = A.choixPortrait(z, "data-tel");
  verifie("le choix montre les personnages, le selfie et les photos", (choix.match(/data-tel="portrait"/g) || []).length === A.PERSONNAGES.length + 1 &&
    /portrait-selfie/.test(choix) && /portrait-photo/.test(choix) && (choix.match(/aria-pressed="true"/g) || []).length === 1);
  verifie("le réseau des alliances aussi a des visages", /<image /.test(A.portraitSVG(z, 10, 10, 21)) && A.portraitSVG(E.joueurs[2], 1, 1, 21) === "");
}

/* ── Défis ──────────────────────────────────────────────────────────── */
groupe("Défis");
{
  const jeu = (idj, nom, statut, rangs) => A.normaliserEpreuve({ id: idj, nom, statut, rangFin: rangs ? 1 : 0,
    participants: rangs ? Object.keys(rangs) : [], manches: [{ id: "m", rangs: rangs || {} }] });
  const pret = () => { const E = neuf(); E.epreuves = [jeu("a", "Dards", "terminee", { j0: 1, j1: 2 }), jeu("b", "Catan", "a_venir"), jeu("c", "Tekken", "a_venir")]; return E; };
  const E1 = () => A.getE();

  pret();
  verifie("on ne propose que ce que la maison possède, et deux jeux sans matériel",
    A.jeuxDefiables().map((g) => g.nom).join() === "Dards,Catan,Tekken,Bras de fer,Roche-papier-ciseaux");
  egal("un défi se lance", [A.lancerDefi("j0", "j1", "Tekken"), E1().defis.length], [null, 1]);
  verifie("un à la fois", !!A.lancerDefi("j0", "j2", "Catan"));
  verifie("ni à soi-même, ni à un jeu absent, ni en retour de celui qui attend",
    !!A.lancerDefi("j2", "j2", "Catan") && !!A.lancerDefi("j2", "j3", "Billard") && !!A.lancerDefi("j1", "j0", "Catan"));
  egal("rien n'entre au programme avant la réponse", E1().epreuves.length, 3);
  const d = E1().defis[0].id;
  verifie("personne ne répond à la place d'un autre", /adressé/.test(A.repondreDefi(d, true, "j2")) && E1().epreuves.length === 3);
  egal("accepté", A.repondreDefi(d, true, "j1"), null);
  let x = E1().epreuves[1];
  egal("il passe devant ce qui n'a pas commencé", E1().epreuves.map((e) => e.nom), ["Dards", "Défi : Tekken", "Catan", "Tekken"]);
  egal("un duel, à demi-poids, entre les deux", [x.places, x.poids, x.envies, x.defi], [2, 0.5, ["j0", "j1"], { de: "j0", a: "j1" }]);
  verifie("personne d'autre ne peut s'y inscrire", !!A.declarerEnvie(x, "j3", true) && x.envies.length === 2);
  A.ouvrirDeclarations(x); A.declarerSuit(x, "j2", "j1");
  x.statut = "terminee"; x.manches[0].rangs = { j1: 1, j0: 2 };
  const p = A.calculerEpreuve(x).parJoueur;
  egal("il rapporte la moitié d'un jeu, partisans compris", [p.j1.pts, p.j0.pts, p.j2.pts], [5, 1, 5]);
  egal("un défi ne se propose pas en défi", A.jeuxDefiables().filter((g) => /Défi/.test(g.nom)), []);

  egal("un second défi", A.lancerDefi("j0", "j2", "Bras de fer"), null);
  A.repondreDefi(E1().defis[0].id, false, "j2");
  verifie("un refus n'ajoute rien au programme", E1().epreuves.length === 4 && E1().defis[0].statut === "refuse");
  verifie("non, c'est non : même rangé, on ne relance pas",
    A.retirerDefi(E1().defis[0].id, "j0") === null && /passé son tour/.test(A.lancerDefi("j0", "j2", "Catan")));
  egal("un refus ne compte pas dans les deux défis", A.defisLances("j0"), 1);
  A.lancerDefi("j0", "j3", "Catan"); A.repondreDefi(E1().defis.find((q) => q.statut === "lance").id, true, "j3");
  verifie("mais deux relevés, c'est tout", /déjà lancé ses 2 défis/.test(A.lancerDefi("j0", "j4", "Catan")));
  egal("et on peut encore le défier", A.lancerDefi("j4", "j0", "Catan"), null);

  // Un défi relevé sous le sceau ajouterait un jeu et rouvrirait le classement.
  const E = pret(); A.lancerDefi("j2", "j3", "Catan");
  E.reglages.aveugleActif = true; E.reglages.aveugleDernieres = 2;
  verifie("sous le sceau : ni nouveau défi, ni défi relevé", A.estAveugle() && /scellé/.test(A.lancerDefi("j0", "j1", "Catan")) &&
    /scellé/.test(A.repondreDefi(E.defis[0].id, true)) && A.estAveugle() && E.epreuves.length === 3);

  pret(); A.historique.length = 0;
  A.traiterGeste({ type: "defier", j: "j0", p: "j1", val: "Catan" });
  A.traiterGeste({ type: "defi-oui", j: "j1", val: E1().defis[0].id });
  egal("depuis les téléphones aussi", E1().epreuves.length, 4);
  A.annuler();
  egal("INVARIANT : accepter s'annule", [E1().epreuves.length, E1().defis.length], [3, 1]);
  verifie("la télé ne montre pas un défi en attente", !A.panneauxDisponibles().some((q) => /^defi-/.test(q.id)));
  A.repondreDefi(E1().defis[0].id, true);
  verifie("elle annonce un défi relevé", A.panneauxDisponibles().some((q) => /^defi-/.test(q.id)) && /contre/.test(A.tvDefi(E1().epreuves[1])));
  geste("joueur-retire", { "data-j": "j1" });
  verifie("un joueur parti emporte son défi", !E1().epreuves.some((q) => q.defi));

  const vieux = A.normaliserEpreuve({ nom: "Dards" });
  verifie("un vieux jeu n'est pas un défi", vieux.defi === null);
  egal("les poids s'écrivent à la française", [A.fois({ poids: 0.5 }), A.fois({ poids: 1 }), A.fois({ poids: 2 })], ["×0,5", "", "×2"]);
}

/* ── Prix ───────────────────────────────────────────────────────────── */
groupe("Prix de fin de soirée");
{
  const jeu = (n, rangs, plus = {}) => A.normaliserEpreuve(Object.assign({ id: "g" + n, nom: "Jeu " + n, statut: "terminee", rangFin: n, ordre: n,
    participants: Object.keys(rangs), manches: [{ id: "m" + n, rangs }] }, plus));
  const E = neuf();
  E.epreuves = [
    jeu(1, { j0: 1, j1: 2, j2: 3, j3: 4 }, { affiliations: { j4: "j0" } }),
    jeu(2, { j3: 1, j0: 2 }, { places: 2, defi: { de: "j3", a: "j0" }, affiliations: { j1: "j0", j2: "j0", j4: "j3" } }),
    jeu(3, { j3: 1, j1: 2, j2: 3, j0: 4 }, { poids: 2, affiliations: { j4: "j3" } }),
  ];
  A.noterClameur("j2", 40); A.noterClameur("j4", 12);
  const prix = (c) => A.lesPrix().find((p) => p.cle === c);
  verifie("tout est joué : les prix sortent", A.prixVisibles());
  egal("le partisan qui a le plus gagné en suivant", [prix("partisan").qui, prix("partisan").d], [["j4"], "40 points en suivant les bons"]);
  egal("la remontée, de la pire place à la dernière", [prix("remontee").qui, prix("remontee").d], [["j3"], "de la 5e à la 2e place"]);
  egal("le vacarme", [prix("vacarme").qui, prix("vacarme").d], [["j2"], "40 bravos depuis les estrades"]);
  egal("le duel", prix("duel").qui, ["j3"]);
  egal("le culot se partage entre celui qui ose et celui qui relève", A.nomsPrix(prix("culot")), "Ariane et Dorval");
  verifie("aucun prix ne rapporte un point", A.classement().map((c) => c.total).join() === (A.noterClameur("j0", 999), A.classement().map((c) => c.total).join()));
  verifie("la télé les remet", (A.tvPrix(true).match(/tv-un-prix/g) || []).length === A.lesPrix().length);

  // Jamais sous le sceau, jamais trop tôt.
  E.epreuves.push(A.normaliserEpreuve({ id: "z", nom: "Reste" }));
  verifie("s'il reste un jeu, on attend", !A.prixVisibles());
  geste("prix-remettre");
  verifie("sauf si Fred sonne la fin", A.prixVisibles());
  A.annuler(); verifie("INVARIANT : ça s'annule", !A.prixVisibles());
  const F = A.getE(); F.prixRemis = true; F.reglages.aveugleActif = true; F.reglages.aveugleDernieres = 1;
  verifie("jamais sous le sceau : la remontée dirait où chacun en est", A.estAveugle() && !A.lesPrix().length && !/Qui a fait la soirée/.test(A.vueCeSoir()));
  F.reglages.aveugleActif = false; F.epreuves.pop();

  // Un prix à quatre n'en est plus un.
  const G = neuf(); G.epreuves = [jeu(1, { j0: 1, j1: 2 }), jeu(2, { j1: 1, j0: 2 })];
  for (const j of ["j0", "j1", "j2", "j3"]) A.noterClameur(j, 5);
  verifie("à quatre ex æquo, le prix n'est pas remis", !A.lesPrix().some((p) => p.cle === "vacarme"));

  // Archiver garde les prix, vide le vacarme, et l'annulation rend tout.
  const H = neuf(["Ariane", "Bruno", "Carmen"]); H.epreuves = [jeu(1, { j0: 1, j1: 2 }, { places: 2, affiliations: { j2: "j0" } }), jeu(2, { j1: 1, j0: 2 }, { defi: { de: "j0", a: "j1" } })];
  A.noterClameur("j2", 7);
  geste("archiver");
  const arch = A.lireArchives()[0];
  verifie("l'archive garde les lauréats", arch.prix.some((p) => p.nom === "Prix du vacarme" && p.qui === "Carmen"));
  egal("les défis ne reviennent pas la fois suivante", A.getE().epreuves.map((e) => e.nom), ["Jeu 1"]);
  A.annuler();
  verifie("annuler l'archivage rend le vacarme à la soirée", A.lesPrix().some((p) => p.cle === "vacarme" && p.d.startsWith("7 ")));

  egal("corriger un vieux résultat ne réécrit pas l'histoire", (() => {
    const I = neuf(); I.epreuves = [jeu(1, { j0: 1, j1: 2 }), jeu(2, { j1: 1, j0: 2 })]; I.compteurFin = 2;
    geste("statut", { "data-ep": "g1", "data-val": "en_jeu" }); geste("statut", { "data-ep": "g1", "data-val": "terminee" });
    const g = A.getE().epreuves[0]; return [g.rangFin, g.ordre];
  })(), [3, 1]);
  egal("énumérer", [A.enumerer(["A"]), A.enumerer(["A", "B"]), A.enumerer(["A", "B", "C"])], ["A", "A et B", "A, B et C"]);
}

/* ── Page du joueur ─────────────────────────────────────────────────── */
groupe("Page du joueur");
{
  const E = neuf();
  const fini = A.normaliserEpreuve({ id: "f", nom: "Dards", statut: "terminee", participants: ["j0", "j1", "j2"], manches: [{ id: "m", rangs: { j0: 1, j1: 2, j2: 3 } }] });
  const duel = A.normaliserEpreuve({ id: "d", nom: "Échecs", places: 2, statut: "declarations", participants: ["j0", "j1"] });
  E.epreuves = [fini, duel, A.normaliserEpreuve({ id: "v", nom: "Catan" })];
  let h = A.vueTelephone(E.joueurs[2]);
  verifie("son score, son rang, l'écart", /class="gros chiffre">2</.test(h) && /3e sur 5/.test(h) && /à 8 points d&#39;Ariane/.test(h));
  verifie("ses choix, les parties à venir, les parties jouées", /Qui encourages-tu/.test(h) && /Je veux jouer/.test(h) && /Tu as joué, 3e sur 3/.test(h));
  verifie("les deux camps d'un duel complet, sans « Je joue »",
    (h.match(/data-tel="suit"/g) || []).length === 2 && !/data-tel="joue"/.test(h));
  E.joueurs[0].nom = '<img src=x onerror=1>';
  h = A.vueTelephone(E.joueurs[2]) + A.tvDuel(duel);
  verifie("un nom piégé reste du texte", !/<img src=x/.test(h) && /&lt;img/.test(h));
  E.reglages.aveugleActif = true; E.reglages.aveugleDernieres = 2;
  h = A.vueTelephone(E.joueurs[2]);
  verifie("sous le sceau : ni total, ni rang, ni classement",
    A.estAveugle() && /Classement scellé/.test(h) && !/3e sur 5|Où en est|gros chiffre/.test(h));
  verifie("le duel à la télé ne montre aucun total", !/class="total"/.test(A.tvDuel(duel)));
  verifie("ouvert en double-cliquant, le fichier ne se croit relié à rien", !A.SERVEUR && !A.HOTE && !A.TELEPHONE);
}

/* ── Codes QR ───────────────────────────────────────────────────────── */
groupe("Codes QR");
{
  // Empreinte d'une grille vérifiée module par module contre python-qrcode,
  // puis lue par zxing et OpenCV. Si elle change, le code ne se lit plus.
  const url = "http://192.168.1.23:8765/#j=ABCDEFGHJK";
  const m = A.qrMatrice(url, 3).map((l) => l.join("")).join("");
  let e = 0; for (const c of m) e = (Math.imul(e, 31) + c.charCodeAt(0)) >>> 0;
  egal("la grille de référence n'a pas bougé", [m.length, e], [841, 1796737688]);
  const l = A.qrMatrice(url).length;
  egal("une adresse de joueur tient en version 3", l, 29);
  verifie("marge réglementaire autour du code", A.qrSVG(url, "x").includes('viewBox="0 0 37 37"'));
  let refus = false; try { A.qrMatrice("z".repeat(107)); } catch { refus = true; }
  verifie("un texte trop long est refusé, pas tronqué", refus);
}

/* ── Déménager ──────────────────────────────────────────────────────── */
groupe("Reprendre la ligue à l'import");
{
  neuf(); window.localStorage.setItem("tourneo-archives", JSON.stringify([{ id: "a", nom: "Ici", date: "2026-02-01", classement: [] }]));
  A.reprendreArchives([{ id: "a", nom: "Doublon", date: "2026-02-01", classement: [] }, { id: "b", nom: "Là-bas", date: "2026-03-01", classement: [] }, { bidon: 1 }]);
  egal("les inconnues s'ajoutent, rien n'est remplacé", A.lireArchives().map((a) => a.nom), ["Là-bas", "Ici"]);
  window.localStorage.removeItem("tourneo-archives");
}

/* ── 10. Rendu ──────────────────────────────────────────────────────── */
groupe("Rendu de toutes les vues");
{
  const E = neuf();
  E.epreuves = [A.normaliserEpreuve({ id: "g", nom: "Kart", icone: "kart", statut: "terminee",
    participants: ["j0", "j1", "j2"], manches: [{ id: "m", rangs: { j0: 1, j1: 2, j2: 3 } }],
    affiliations: { j3: "j0" }, paris: { j4: "j0" } })];
  for (const f of ["vueTournoi", "vueCeSoir", "vueLigue", "vueJoueurs", "vueReglages",
                   "vueDeroulement", "catalogueJeux", "tvClassement", "tvJeux", "tvSaillants"]) {
    let sortie = "";
    try { sortie = A[f](); } catch (e) { sortie = "ERREUR:" + e.message; }
    verifie(f, sortie.length > 40 && !sortie.startsWith("ERREUR"), sortie.slice(0, 90));
  }
  verifie("panneauEpreuve", A.panneauEpreuve(E.epreuves[0]).length > 40);
  verifie("carteJeu", A.carteJeu(E.epreuves[0]).length > 40);
  verifie("tvDerniere", A.tvDerniere(E.epreuves[0]).length > 40);
  verifie("tvAlliances", A.tvAlliances().length > 40);
  verifie("récapitulatif", A.dessinerRecap().startsWith("data:image"));
  verifie("panneaux TV disponibles", A.panneauxDisponibles().length >= 3);
}

/* ── 10 bis. En ligne ───────────────────────────────────────────────── */
groupe("Inscriptions à l'avance");
{
  const E = neuf(["Ariane", "Marie"]), f = A.file();
  E.epreuves = [A.normaliserEpreuve({ id: "g", nom: "Catan" }), A.normaliserEpreuve({ id: "h", nom: "Dards", statut: "en_jeu", participants: ["j0"] })];
  const lot = [{ n: 1, type: "inscription", code: "ZZZ", nom: "Zoé", couleur: "#2F7FD1", envies: ["g", "h", "fantome"] },
               { n: 2, type: "inscription", code: "MMM", nom: "MARIÉ", couleur: "", envies: [] },
               { n: 3, type: "envie", code: "MMM", ep: "g", val: true },
               { n: 4, type: "cri", code: "ZZZ", val: "Yé" }, { n: 5, type: "envie", code: "PERDU", ep: "g", val: true }];
  A.recevoirFile(lot, "i1");
  const zoe = E.joueurs[2];
  verifie("on entre dans la soirée avec ses envies", zoe && zoe.nom === "Zoé" && zoe.cri === "Yé" && A.codeDe(zoe.id) === "ZZZ" && E.epreuves[0].envies.includes(zoe.id));
  egal("sans toucher à une partie déjà lancée", E.epreuves[1].participants, ["j0"]);
  egal("un homonyme attend la réponse de l'organisateur", [E.joueurs.length, f.attente.map((g) => g.n)], [3, [2]]);
  verifie("et ses autres demandes attendent derrière", !f.faits.includes(3) && !E.epreuves[0].envies.includes("j1"));
  A.recevoirFile(lot, "i2");
  egal("une demande reçue deux fois ne compte qu'une fois", [E.joueurs.length, E.epreuves[0].envies.length], [3, 1]);
  A.trancherHomonyme(2, "meme");
  verifie("« la même personne » reprend sa place et ses envies", E.joueurs.length === 3 && A.codeDe("j1") === "MMM" && E.epreuves[0].envies.includes("j1") && E.joueurs[1].nom === "Marie");
  A.recevoirFile([{ n: 9, type: "inscription", code: "NNN", nom: "Marie", envies: [] }], "i2"); A.trancherHomonyme(9, "autre");
  egal("« quelqu'un d'autre » reçoit un nom distinct", E.joueurs[3].nom, "Marie 2");
  A.annuler();
  egal("une inscription s'annule", A.getE().joueurs.length, 3);
  const L = window.localStorage; L.setItem("tourneo-v1", "{}"); E.nom = "Confirmée";
  A.confirmerEnLigne(null, "", 7);
  egal("une version confirmée est d'abord posée ici", [JSON.parse(L.getItem("tourneo-v1")).nom, JSON.parse(L.getItem("tourneo-accord"))], [A.getE().nom, { v: 7 }]);
  const vrai = L.setItem; L.setItem = function (k, x) { if (k === "tourneo-v1") throw new Error("plein"); vrai.call(this, k, x); };
  A.confirmerEnLigne(null, "", 8); L.setItem = vrai;
  egal("et si le navigateur est plein, il ne se croit pas à jour", JSON.parse(L.getItem("tourneo-accord")), { v: 7 });
  verifie("rien de tout ça n'existe dans le fichier ouvert seul", !A.LIGNE && A.blocInvitation() === "" && A.invitationOuverte() === "");
}

/* ── 10 ter. Phase préparatoire ─────────────────────────────────────── */
groupe("Phase préparatoire");
{
  let E = neuf(["Ariane", "Bruno", "Carmen"]);
  E.epreuves = [A.normaliserEpreuve({ id: "g", nom: "Dards" })];
  egal("on propose un jeu et on l'apporte", A.proposer("j0", "  catan ", true), null);
  const x = E.propositions[0];
  egal("le catalogue le reconnaît", [x.nom, x.propose, x.envies, x.apporte], ["Catan", "j0", ["j0"], ["j0"]]);
  verifie("avec son image", x.icone !== "manette");
  egal("il ne compte pas au programme", [A.epreuvesRestantes(), E.epreuves.length], [1, 1]);
  A.proposer("j1", "CATAN", false);
  egal("deux fois la même idée, c'est une inscription", [E.propositions.length, x.envies, x.apporte], [1, ["j0", "j1"], ["j0"]]);
  A.proposer("j1", "dards", true);
  egal("même chose si le jeu est déjà au programme", [E.propositions.length, E.epreuves[0].envies, E.epreuves[0].apporte], [1, ["j1"], ["j1"]]);
  verifie("un nom vide est refusé", !!A.proposer("j0", " ! ", true));
  verifie("on ne retire pas l'idée d'un autre", !!A.retirerProposition(x.id, "j1") && E.propositions.length === 1);
  verifie("ni la sienne quand d'autres s'y sont inscrits", !!A.retirerProposition(x.id, "j0"));
  egal("mais bien une idée que personne n'a suivie", [A.proposer("j2", "Pétanque", false), A.retirerProposition(E.propositions[1].id, "j2"), E.propositions.length], [null, null, 1]);
  for (let i = 1; i < 5; i++) A.proposer("j0", "Jeu " + i, false);
  verifie("cinq propositions par personne", !!A.proposer("j0", "Jeu 6", false) && E.propositions.length === 5);
  A.proposer("j2", "Jeu 1", false);
  const y = E.propositions.find((p) => p.nom === "Jeu 1");
  A.traiterClic("prop-retenir", bouton("prop-retenir", { "data-ep": y.id }));
  egal("Fred retient : le jeu passe au programme avec ses inscrits", [E.epreuves[1].nom, E.epreuves[1].envies, E.propositions.length], ["Jeu 1", ["j0", "j2"], 4]);
  verifie("et on voit que personne ne l'apporte", /personne ne l&#39;apporte|personne ne l'apporte/i.test(A.vueTournoi()) && A.manqueApport(E.epreuves[1]) && !A.manqueApport(E.epreuves[0]));
  A.traiterClic("apport", bouton("apport", { "data-ep": y.id, "data-j": "j2" }));
  verifie("l'écran principal coche pour ceux sans téléphone", !A.manqueApport(E.epreuves[1]) && /Carmen<\/strong> : Jeu 1/.test(A.vueTournoi()));
  A.traiterClic("joueur-retire", bouton("joueur-retire", { "data-j": "j0" }));
  egal("un départ emporte ses idées, sauf celles qu'un autre veut", E.propositions.map((p) => [p.nom, p.propose, p.envies]), [["Catan", "", ["j1"]]]);
  A.ouvrirDeclarations(E.epreuves[0]); E.epreuves[0].statut = "declarations";
  verifie("au premier jeu, on ne propose plus", /commencée/.test(A.proposer("j1", "Risk", true)) && !A.enPreparation());
  E = neuf(); E.preparation = false;
  verifie("Fred peut fermer avant", /fermées/.test(A.proposer("j1", "Risk", true)));
  const d = A.etatDepuis({ joueurs: [], epreuves: [{ nom: "Dards" }] });
  egal("une soirée d'avant se relit", [d.propositions, d.preparation, d.epreuves[0].propose, d.epreuves[0].apporte], [[], true, null, []]);
}
{
  const E = neuf(["Marie"]), f = A.file(), g = (n, o) => ({ n, ...o });
  const lot = [g(1, { type: "inscription", code: "K1", nom: "marie" }), g(2, { type: "propose", code: "K1", val: "Risk", p: "1", cle: "pA" }),
               g(3, { type: "inscription", code: "K2", nom: "Luc" }), g(4, { type: "envie", code: "K2", ep: "pA", val: true }), g(5, { type: "apporte", code: "K2", ep: "pA", val: true })];
  A.recevoirFile(lot, "p1");
  egal("l'idée d'un homonyme attend, et ceux qui s'y inscrivent aussi", [E.propositions.length, f.faits], [0, [3]]);
  A.trancherHomonyme(1, "meme");
  const luc = E.joueurs[1].id;
  egal("une fois tranché, personne n'a perdu sa place", [E.propositions[0].id, E.propositions[0].propose, E.propositions[0].envies, E.propositions[0].apporte], ["pA", "j0", ["j0", luc], ["j0", luc]]);
  // Le téléphone pose la même file sur sa copie, avec des noms d'emprunt.
  const T = neuf(["Marie"]);
  A.appliquerFile([{ type: "inscription", nom: "Luc", j: "i3" }, { type: "propose", val: "Risk", p: "1", cle: "pA", j: "j0" }, { type: "envie", ep: "pA", val: true, j: "i3" }]);
  egal("un téléphone voit la même chose avant l'écran principal", [T.joueurs.map((j) => j.nom), T.propositions[0].envies], [["Marie", "Luc"], ["j0", "i3"]]);
}

/* ── 11. Charte visuelle ────────────────────────────────────────────── */
groupe("Charte visuelle");
{
  // Tous les fichiers partagent la portée : le deuxième du même nom gagne en silence.
  const noms = (source.match(/^function [A-Za-z_]\w*/gm) || []), doubles = noms.filter((n, i) => noms.indexOf(n) !== i);
  egal("aucune fonction n'en cache une autre", doubles, []);
  const css = (html.match(/<style>\r?\n([\s\S]*?)\r?\n<\/style>/) || ["", ""])[1];
  const bloc = css.slice(css.indexOf(":root{"), css.indexOf("/* Mesures et polices"));
  const egarees = [...new Set(css.replace(bloc, "").match(/#[0-9A-Fa-f]{6}/g) || [])];
  egal("aucune couleur hors du bloc de jetons", egarees, []);
  verifie("les jetons de Tourneo sont là", /--fond:#/.test(css) && /--encre:#/.test(css) && /--encre-nuit:#/.test(css));
  verifie("plus aucun jeton emprunté", !/--color-|--tint-/.test(html), "un --color-* ou --tint-* subsiste");
  verifie("plus de lueur de braises", !/body::before/.test(css));
  verifie("aucune mention d'une autre application", !/gamecrawler|bonfire/i.test(html));
  verifie("la colonne de navigation a sa largeur", /--colonne:\s*\d+px/.test(css));
  verifie("cibles tactiles déclarées", /--tap:\s*4[4-9]px/.test(css));
  // Le fichier seul ne parle à personne : ses rares requêtes vont au relais,
  // par chemin relatif, et ne partent que si le relais a signé la page.
  egal("aucune requête vers une adresse complète", html.match(/(fetch|appel)\(\s*["'`]\w+:/g) || [], []);
  verifie("la page construite n'est pas signée", /<html lang="fr-CA">/.test(html));
  verifie("aucune dépendance externe",
          !/https?:\/\/[^"']*\.(css|js|woff2?)/.test(html), "CDN ou police distante détectée");
}

/* ── Combien de temps ──────────────────────────────────────────────── */
groupe("La durée de la soirée");
{
  const n = (s) => String(s).replace(/\u00A0/g, " "), jeux = A.catalogue();
  egal("chaque jeu du catalogue sait combien de temps il prend", jeux.filter((o) => !(o.g.minutes >= 3 && o.g.minutes * o.g.manches <= 150)).map((o) => o.g.nom), []);
  egal("une durée se dit comme à table", [4, 12, 45, 58, 67, 68, 240, 250].map((m) => n(A.direDuree(m))), ["5 min", "10 min", "45 min", "1 h", "1 h", "1 h 15", "4 h", "4 h 15"]);
  egal("une heure aussi", [[19, 30], [0, 0], [0, 15], [1, 45], [6, 0]].map(([h, m]) => n(A.direHeure(new Date(2027, 0, 2, h, m)))), ["19 h 30", "minuit", "0 h 15", "1 h 45 du matin", "6 h"]);

  const E = neuf(["Ana", "Ben", "Cam", "Dov", "Eli", "Flo"]), soir = new Date(2027, 0, 2, 14, 0).getTime();
  egal("sans jeu, on n'estime rien", [A.dureeSoiree(soir), A.direSoiree(soir), A.carteDuree()], [null, "", ""]);
  const [kart, catan, jenga] = ["Mario Kart", "Catan", "Jenga"].map((q) => A.jeuDepuisNom(q)); E.epreuves = [kart, catan, jenga];
  egal("les manches et les pauses comptent", A.dureeSoiree(soir).minutes, 3 * 5 + 10 + 75 + 5 + 10);
  egal("sans date, pas d'heure de fin", n(A.direSoiree(soir)), "3 jeux, environ 2 h.");
  E.quand = "2027-01-02T19:30";
  egal("avec la date, l'heure de fin", n(A.direSoiree(soir)), "3 jeux, environ 2 h. Fin vers 21 h 30.");
  egal("en retard sur l'heure dite, on part de maintenant", n(A.direSoiree(new Date(2027, 0, 2, 23, 0).getTime())), "3 jeux, environ 2 h. Fin vers 1 h du matin.");
  kart.envies = ["j0", "j1", "j2", "j3", "j4", "j5"]; egal("six pour quatre manettes : chaque course se joue en deux tours", A.dureeJeu(kart), 30);
  E.joueurs[4].presence = E.joueurs[5].presence = "non"; egal("les absents ne rallongent rien", A.dureeJeu(kart), 15); E.joueurs.forEach((j) => { j.presence = ""; });
  catan.envies = kart.envies.slice(); egal("une longue partie ne se refait pas pour deux personnes", A.dureeJeu(catan), 75);
  const tekken = A.jeuDepuisNom("Tekken"); tekken.envies = kart.envies.slice(); egal("un duel se joue à deux", A.dureeJeu(tekken), 8);
  egal("un petit nom est reconnu, une invention vaut une demi-heure", [A.jeuDepuisNom("Fléchettes"), A.jeuDepuisNom("Le jeu de Gaston")].map(A.dureeJeu), [15, 30]);
  egal("un défi sans matériel est vite réglé", A.dureeJeu({ nom: "Défi : Bras de fer", defi: { de: "j0", a: "j1" }, manches: [{}], envies: [], statut: "a_venir" }), 5);

  // Pendant la soirée
  const h = (x) => new Date(2027, 0, 2, 20, x).getTime(); kart.envies = []; kart.participants = ["j0", "j1", "j2"]; kart.statut = "en_jeu"; kart.debutA = h(0);
  egal("une manche entamée raccourcit", A.resteJeu(kart, h(2)), 13);
  egal("mais une manche qui s'étire ne tombe jamais à zéro", A.resteJeu(kart, h(50)), 10.5);
  kart.manches[0].rangs = { j0: 1, j1: 2, j2: 3 }; egal("une manche notée est faite", A.resteJeu(kart, h(5)), 10);
  egal("on dit ce qui reste, à partir de maintenant", n(A.direSoiree(h(5))), "Il reste 3 jeux, environ 1 h 45. Fin vers 22 h.");
  catan.envies = []; catan.participants = ["j3", "j4", "j5"]; catan.statut = "en_jeu"; catan.debutA = h(5);
  egal("deux tables en même temps ne s'additionnent pas", A.dureeSoiree(h(5)).minutes, 75 + 5 + 10);
  kart.statut = catan.statut = jenga.statut = "terminee"; egal("tout est joué : plus rien à dire", A.direSoiree(h(5)), "");
  jenga.statut = "a_venir"; E.prixRemis = true; egal("les prix sont remis : non plus", A.dureeSoiree(h(5)), null); E.prixRemis = false;

  // Fred en sait plus
  const poker = A.jeuDepuisNom("Poker"); E.epreuves = [poker];
  geste("ep-duree", { "data-ep": poker.id, "data-s": "1" }); egal("il change la durée d'un jeu, par crans", A.dureeJeu(A.getE().epreuves[0]), 105);
  verifie("on peut revenir à l'estimation", /Reprendre/.test(A.reglageDuree(A.getE().epreuves[0])) && (geste("ep-duree-auto", { "data-ep": poker.id }), A.dureeJeu(A.getE().epreuves[0]) === 90));
  const court = A.jeuDepuisNom("Jenga"); for (let i = 0; i < 9; i++) A.pasDuree(court, -1); egal("jamais moins de cinq minutes", Math.round(A.dureeJeu(court)), 5);
  egal("une durée relue reste raisonnable", [-4, "x", 45, 9e9].map((v) => A.normaliserEpreuve({ minutes: v }).minutes), [0, 0, 45, 600]);
  verifie("rien n'en part vers les invités", !/data-duree|Fin vers/.test(A.telQuand ? A.telQuand("x") : "") && !/Fin vers|direSoiree/.test(String(A.panneauxDisponibles)));
}

/* ── La première ouverture, et la télé vue du divan ─────────────────── */
groupe("Première ouverture");
{
  egal("le code, puis deux blocs d'images", blocs.map((b) => /^poserBanque\((APERCUS|COUVERTURES), \{/.exec(b.replace(/^(\s*(\/\*[\s\S]*?\*\/|\/\/.*\n))+\s*/, ""))?.[1] || "code"), ["code", "APERCUS", "COUVERTURES"]);
  verifie("aucune image de jeu ne retarde le code", !/data:image\/(webp|png|jpeg);base64,\w{99}/.test(blocs[0]) && blocs[0].length < 800e3, `${Math.round(blocs[0].length / 1000)} ko`);
  verifie("un mot d'attente, et rien de l'écran de l'organisateur", /<body class="attente">/.test(html) && /id="attente"[^>]*>.*Un instant/.test(html) && /body\.attente > :not\(#attente\)/.test(html) && /classList\.remove\("attente"\)/.test(blocs[0]));
  const nu = new Function(blocs[0] + "; return {blason,jeuDepuisNom,jetonDe,APERCUS,poserBanque};")(), jeu = nu.jeuDepuisNom("Poker");
  verifie("sans ses images, un jeu montre son pictogramme", /<svg/.test(nu.blason(jeu, 20)) && !/<img/.test(nu.blason(jeu, 20)));
  verifie("les personnages, eux, sont déjà là", /<img/.test(nu.jetonDe({ nom: "Ana", couleur: "#2F7FD1", portrait: ":renard" })));
  nu.poserBanque(nu.APERCUS, { [jeu.icone]: "data:image/png;base64,AAAA" });
  verifie("elles arrivent, il montre la sienne", /<img/.test(nu.blason(jeu, 20)));
  // Sur la connexion de la page, nginx répondrait après la dernière image.
  verifie("les demandes ont leur propre connexion", /credentials:"omit"/.test(blocs[0]));
}
groupe("La télé vue du divan");
{
  const vides = [];
  for (let n = 1; n <= 24; n++) for (const f of [1.15, 1.45]) { const [c, r] = A.disposer(n, f).match(/\d+/g).map(Number); if (c * r < n || (r - 1) * c >= n) vides.push(n); }
  egal("les cartes remplissent l'écran, sans rangée vide", vides, []);
  const css = html.slice(html.indexOf("<style>"), html.indexOf("</style>")).replace(/\/\*[\s\S]*?\*\//g, "");
  // Un plafond en rem écrit deux fois plus petit sur un écran deux fois plus fin.
  const fautes = [...css.matchAll(/([^{}]*\.(?:tv-|equipiers|clameur)[^{}]*)\{([^}]*)\}/g)].filter((m) => !/tv-cmd/.test(m[1]) && [...m[2].matchAll(/font-size:([^;]+)/g)].some((t) => !/var\(--(u|k|mini)\)|em$/.test(t[1]) || /clamp/.test(t[1]))).map((m) => m[1].trim());
  egal("tout ce qui se lit suit la taille de l'écran", fautes, []);
}

/* ── La répétition ───────────────────────────────────────────────────── */
groupe("La répétition");
{
  let E = neuf(["Fred", "Maude", "Luc", "Ema"]); A.historique.length = 0; A.ecrireArchives([]);
  const demain = new Date(Date.now() + 3 * 864e5), quand = demain.toISOString().slice(0, 10) + "T19:30";
  E.quand = quand; E.ou = "chez nous";
  E.epreuves = ["Mario Kart", "Échecs", "Jenga"].map((n) => A.jeuDepuisNom(n)); E.epreuves[0].envies = ["j1", "j2"]; E.epreuves[2].propose = "j2";
  const catan = A.jeuDepuisNom("Catan"); catan.propose = "j2"; catan.envies = ["j2", "j3"]; E.propositions = [catan];
  A.poserPresence("j1", "oui"); A.poserPresence("j3", "non"); E.joueurs[2].portrait = "@maudephoto1"; E.epreuves[1].image = "@jaquette001";
  const avant = JSON.stringify(E), sansOnglet = (e) => JSON.stringify(Object.assign(JSON.parse(JSON.stringify(e)), { onglet: "" }));
  verifie("proposée avant la soirée, pas après", /Faire une répétition/.test(A.vueTournoi()) && !A.avisRepetition());
  geste("repet-ouvrir"); geste("repet-commencer");
  verifie("sans personne, on le dit et rien ne bouge", /Touchez au moins un nom/.test(A.carteRepetition()) && !A.getE().vraie);
  geste("repet-qui", { "data-j": "j0" }); geste("repet-qui", { "data-j": "j1" }); geste("repet-commencer"); E = A.getE();
  egal("seuls ceux qui essaient sont dans l'essai", E.joueurs.map((j) => j.nom), ["Fred", "Maude"]);
  egal("la vraie soirée attend, intacte", JSON.stringify(E.vraie), avant);
  egal("les absents n'y laissent rien", [E.epreuves[0].envies, A.manqueApport(E.epreuves[2]), E.quand, A.aDecider(E.joueurs[1])], [["j1"], false, "", []]);
  verifie("le bandeau le dit partout, avec la sortie", A.avisRepetition().act === "repet-finir" && /Répétition/.test(A.avisRepetition().titre));
  verifie("on ne peut pas archiver, effacer ni importer pendant l'essai", !/data-act="archiver"/.test(A.vueCeSoir()) && !/data-act="(reinit|importe)"/.test(A.vueReglages()) && (geste("reinit"), geste("archiver"), !!A.getE().vraie));
  const R = E.epreuves[0]; A.ouvrirDeclarations(R); R.participants = ["j0", "j1"]; R.statut = "terminee"; R.ordre = 1; E.compteurFin = 1; R.manches.forEach((m) => { m.rangs = { j0: 1, j1: 2 }; });
  verifie("on y joue pour vrai", A.classement()[0].total > 0 && A.classement().length === 2);
  verifie("sans toucher à la ligue", !/Fred/.test(A.vueLigue()));

  // Les téléphones : la même publication, chacun la sienne.
  const publie = JSON.parse(JSON.stringify(A.etatPublic())), vue = (moi) => A.choisirSoiree(A.etatDepuis(publie), moi);
  egal("qui essaie voit l'essai", [vue("j1").joueurs.length, vue("j1").quand, A.tel.essai], [2, "", "dedans"]);
  egal("les autres voient la vraie soirée", [vue("j2").joueurs.length, vue("j2").quand, vue("j2").epreuves[0].statut, A.tel.essai], [4, quand, "a_venir", "dehors"]);
  egal("l'invitation aussi", [vue(undefined).propositions.length, A.tel.essai], [1, "dehors"]);
  A.tel.etat = "ok"; A.tel.enFile = false; verifie("ils peuvent s'y joindre", /essaie aussi/.test(A.telEssai(E.vraie.joueurs[2])));
  A.tel.essai = "dedans"; verifie("et en sortir", /Rien ne compte/.test(A.telEssai(E.joueurs[1])) && /Quitter/.test(A.telEssai(E.joueurs[1]))); A.tel.essai = "";
  verifie("les images de la vraie soirée restent réclamées", ["@maudephoto1", "@jaquette001"].every((k) => A.refsDesJeux().includes(k)));

  // Ce que demandent les autres vaut pour la vraie soirée, et s'annule sans perdre l'essai.
  egal("un absent répond pour vrai", [A.traiterGeste({ type: "presence", val: "oui", j: "j2" }), A.getE().vraie.joueurs[2].presence, A.getE().joueurs.length], [null, "oui", 2]);
  A.annuler(); E = A.getE(); egal("l'annuler laisse la répétition en place", [!!E.vraie, E.vraie.joueurs[2].presence || "", E.joueurs.length, E.epreuves[0].statut], [true, "", 2, "terminee"]);
  A.recevoirFile([{ n: 901, type: "inscription", code: "ZOE1234567", nom: "Zoé", envies: [] }], "essai"); E = A.getE();
  egal("s'inscrire vaut pour vrai", [E.vraie.joueurs.map((j) => j.nom).pop(), E.joueurs.length], ["Zoé", 2]); const zoe = E.vraie.joueurs[4].id;
  verifie("son code part avec les autres", JSON.stringify(A.etatPublic().vraie.joueurs).includes(zoe));
  A.recevoirFile([{ n: 902, type: "inscription", code: "FRED999999", nom: "Fred", envies: [] }], "essai"); egal("un homonyme de la vraie soirée attend la réponse", A.file().attente.length, 1);
  A.trancherHomonyme(902, "autre"); egal("et entre dans la vraie", A.getE().vraie.joueurs.map((j) => j.nom).pop(), "Fred 2");
  egal("elle peut se joindre à l'essai", [A.traiterGeste({ type: "essai", val: "1", j: zoe }), A.getE().joueurs.map((j) => j.nom)], [null, ["Fred", "Maude", "Zoé"]]);
  A.traiterGeste({ type: "essai", val: "1", j: zoe }); egal("deux fois ne la double pas", A.getE().joueurs.length, 3);
  egal("et en ressortir", [A.traiterGeste({ type: "essai", val: "", j: zoe }), A.getE().joueurs.length, A.getE().vraie.joueurs.length], [null, 2, 6]);
  verifie("Fred ajoute quelqu'un d'un doigt", /Qui essaie/.test(A.vueJoueurs()) && (geste("repet-joueur", { "data-j": "j3" }), A.getE().joueurs.length === 3) && (geste("repet-joueur", { "data-j": "j3" }), A.getE().joueurs.length === 2));

  // Relue du disque, au milieu.
  const relue = A.etatDepuis(JSON.parse(JSON.stringify(A.getE()))); egal("une page rechargée garde les deux", [relue.joueurs.length, relue.vraie.joueurs.length, relue.vraie.vraie], [2, 6, null]);

  // La fin.
  E = A.getE(); E.joueurs[1].portrait = ":renard"; E.nom = "Soirée des Fêtes"; const attendue = JSON.parse(JSON.stringify(E.vraie));
  const questions = [], ancien = global.confirm; global.confirm = (t) => { questions.push(t); return true; };
  geste("repet-finir"); E = A.getE(); egal("une seule question quand les règles n'ont pas bougé", questions.length, 1);
  attendue.nom = "Soirée des Fêtes"; attendue.joueurs[1].portrait = ":renard"; ["portrait", "cri"].forEach((k) => attendue.joueurs.forEach((j, i) => { if (E.joueurs[i][k] === "" && j[k] === undefined) j[k] = ""; }));
  egal("tout revient, sauf la tête choisie et le nom de la soirée", sansOnglet(E), sansOnglet(attendue));
  egal("rien dans la ligue ni dans les souvenirs", [A.ligue(true).length, E.souvenirs, E.vraie], [0, null, null]);
  A.annuler(); egal("la fin s'annule", !!A.getE().vraie, true);
  geste("r-inter", { "data-k": "parisActifs" }); questions.length = 0; const paris = A.getE().reglages.parisActifs;
  geste("repet-finir"); egal("des règles changées : on demande, et on les garde", [questions.length, A.getE().reglages.parisActifs], [2, paris]);
  A.annuler(); global.confirm = (t) => !/règles/.test(t); geste("repet-finir"); egal("ou on remet celles d'avant", A.getE().reglages.parisActifs, !paris); global.confirm = ancien;
  A.getE().epreuves[0].statut = "terminee"; verifie("la vraie soirée commencée, on ne répète plus", !A.peutRepeter() && A.carteRepetition() === "" && !A.commencerRepetition(["j0"]));
  A.file().attente = []; A.file().nouveaux = [];
}

/* ── Arriver en retard ───────────────────────────────────────────────── */
groupe("Arriver en retard");
{
  const E = neuf(["Fred", "Maude", "Luc", "Ema", "Karine", "Tom", "Zoé"]), z = "j6";
  E.epreuves = ["Mario Kart", "Jenga", "Fléchettes", "Catan", "Uno"].map((n) => A.jeuDepuisNom(n));
  const jouer = (i, qui = ["j0", "j1", "j2", "j3", "j4", "j5"]) => { const x = E.epreuves[i]; x.participants = qui; x.statut = "terminee"; x.ordre = E.compteurFin = i + 1; x.manches.forEach((m) => { m.rangs = {}; qui.forEach((q, k) => { m.rangs[q] = x.petit ? (k ? 1 : 2) : k + 1; }); }); };
  egal("rien de joué, rien à rattraper", [A.jeuxManques(z).length, A.boutonRetard(E.joueurs[6])], [0, ""]);
  jouer(0); jouer(1); jouer(2);
  egal("les jeux manqués, sans le petit jeu", A.jeuxManques(z).map((x) => x.nom), ["Mario Kart", "Fléchettes"]);
  egal("autant qu'en passant son tour", A.pointsRetard(z), Math.floor(E.epreuves[0].manches.length * 10 / 2) + 5);
  verifie("le bouton dit combien, sur sa fiche", /Compter les 2 jeux manqués<b>\+20/.test(A.boutonRetard(E.joueurs[6])) && (A.vueJoueurs().match(/data-act="retard"/g) || []).length === 1);
  verifie("son téléphone ne lui dit pas qu'elle est dernière", /À toi de jouer/.test(A.telScore(E.joueurs[6])) && /Il reste 2 jeux/.test(A.telScore(E.joueurs[6])) && !/7e sur 7/.test(A.telScore(E.joueurs[6])));
  const autres = A.classement().filter((r) => r.joueur.id !== z).map((r) => r.total), crit = A.classement().map((r) => r.crit.joues);
  geste("retard", { "data-j": z }); const r = A.classement().find((q) => q.joueur.id === z);
  egal("les points arrivent, sans rien changer aux autres", [r.total, A.classement().filter((q) => q.joueur.id !== z).map((q) => q.total)], [20, autres]);
  egal("elle n'a gagné ni joué aucun jeu pour autant", [r.crit.victoires, r.crit.joues, r.crit.meilleur], [0, 0, 0]);
  egal("un deuxième toucher ne redonne rien", [(geste("retard", { "data-j": z }), A.totaux()[z].total), A.boutonRetard(E.joueurs[6])], [20, ""]);
  jouer(3); egal("le jeu qui finissait à son arrivée se compte aussi", A.jeuxManques(z).map((x) => x.nom), ["Catan"]);
  A.getE().epreuves[3].participants.push(z); egal("dès son premier vrai choix, plus rien à rattraper", A.jeuxManques(z), []);
  egal("qui a joué au premier jeu et oublié le deuxième garde son zéro", (E.epreuves[2].participants = ["j0", "j1"], E.epreuves[2].manches[0].rangs = { j0: 1, j1: 2 }, A.jeuxManques("j5").length), 0);
  E.epreuves[3].participants.pop(); E.reglages.abstentionActive = false; egal("si on ne passe pas son tour ce soir, on ne le compte pas non plus", A.jeuxManques(z), []); E.reglages.abstentionActive = true;
  A.poserPresence(z, "non"); egal("ni à qui est parti", A.jeuxManques(z), []); A.poserPresence(z, "oui");
  E.epreuves[4].statut = "terminee"; egal("ni une fois tout joué", A.jeuxManques(z), []);
  egal("un téléphone ne peut pas le demander", A.traiterGeste({ type: "retard", j: z }), "Geste inconnu.");
}

/* ── Un téléphone pour deux ──────────────────────────────────────────── */
groupe("Un téléphone pour deux");
{
  const E = neuf(["Fred", "Sophie", "Léo"]), sauf = global.window.localStorage._["tourneo-mes-pages"]; delete global.window.localStorage._["tourneo-mes-pages"];
  A.tel.etat = "ok"; A.tel.moi = "j1"; A.tel.enFile = false;
  A.retenirPage("SOPHIE2345", "j1", "Sophie"); egal("une seule page : aucune rangée", A.telPages(), "");
  A.retenirPage("LEOOOO2345", "i12", "Léo"); A.retenirPage("SOPHIE2345", "j1", "Sophie");
  egal("chacun garde sa place", A.lirePages().l.map((p) => p.n), ["Sophie", "Léo"]);
  egal("pas encore accueilli, on le reconnaît à son nom", A.quiEst(A.lirePages().l[1]).id, "j2");
  verifie("les deux têtes en haut", (A.telPages().match(/data-tel="page"/g) || []).length === 2 && A.vueTelephone(E.joueurs[1]).indexOf("tel-pages") < A.vueTelephone(E.joueurs[1]).indexOf("tel-tete"));
  const x = A.jeuDepuisNom("Mario Kart"); E.epreuves = [x]; A.ouvrirDeclarations(x);
  verifie("on voit que l'autre a un choix à faire", /Léo<i>À toi !<\/i>/.test(A.telPages()));
  A.tel.etat = "absent"; verifie("sauf quand son choix ne passerait pas", !/À toi !/.test(A.telPages())); A.tel.etat = "ok";
  A.declarerJoue(x, "j2"); verifie("ni quand il est fait", !/Léo<i>/.test(A.telPages()));
  A.retenirPage("BALISE2345", "", "<b>Zoé</b>"); verifie("un nom ne devient pas du HTML", !/<b>Zoé/.test(A.telPages())); A.oublierPage("BALISE2345");
  verifie("on retire une page ouverte par erreur", /Retirer la page de Sophie/.test(A.telGererPages(E.joueurs[1]))); A.oublierPage("SOPHIE2345"); egal("l'autre reste", A.lirePages().l.map((p) => p.c), ["LEOOOO2345"]);
  global.window.localStorage._["tourneo-mes-pages"] = '{"i":"<script>","l":[{"c":"a b"},null,{"c":"BON2345678"}]}'; egal("un stockage abîmé ne casse rien", A.lirePages(), { i: "", l: [{ c: "BON2345678" }] });
  if (sauf === undefined) delete global.window.localStorage._["tourneo-mes-pages"]; else global.window.localStorage._["tourneo-mes-pages"] = sauf; A.tel.moi = null; A.tel.etat = "attente";
}

/* ── Bilan ──────────────────────────────────────────────────────────── */
console.log("\n" + "─".repeat(58));
if (echecs.length) {
  console.log(`${reussis} vérifications passées, ${echecs.length} ÉCHEC(S) :`);
  echecs.forEach((e) => console.log("  · " + e));
  process.exit(1);
}
console.log(`${reussis} vérifications passées sur ${groupes.length} groupes. Rien à signaler.`);
