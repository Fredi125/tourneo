/* ==========================================================================
   2. ÉTAT
   ========================================================================== */
// Des encres franches : elles portent des initiales blanches et tiennent
// sur le papier clair, là où les pastels d'avant s'effaçaient.
var PALETTE = ["#E0731A","#2F7FD1","#2E9E68","#DC4E41","#B5830A","#C2418B",
               "#6D5BD0","#0E9AA0","#B8552E","#7A9A1E","#4C6FD9","#9A6B3F"];

// Les couleurs que l'application attribuait d'elle-même avant la feuille
// claire, joueurs et familles de jeux confondus, et l'encre qui les
// remplace : même teinte, plus dense. Une couleur choisie à la main n'est
// pas dans cette table, donc jamais touchée.
var COULEURS_REPRISES = {
  "#F5903C":"#E0731A", "#84B4EA":"#2F7FD1", "#86C39B":"#2E9E68", "#F0705E":"#DC4E41",
  "#E5B34A":"#B5830A", "#E58BB4":"#C2418B", "#9E8CE0":"#6D5BD0", "#6FC6C0":"#0E9AA0",
  "#E0855C":"#B8552E", "#B8C46A":"#7A9A1E", "#7FA8E8":"#4C6FD9", "#D89A6A":"#9A6B3F"
};
function couleurReprise(c){
  return COULEURS_REPRISES[String(c || "").toUpperCase()] || c;
}
function normaliserJoueur(j){
  if (j && j.couleur) j.couleur = couleurReprise(j.couleur);
  if (j){ j.portrait = portraitPropre(j.portrait); j.presence = presencePropre(j.presence); j.pourLe = /^\d{4}-\d\d-\d\d$/.test(j.pourLe) ? j.pourLe : ""; }
  return j;
}

function id(){ return Math.random().toString(36).slice(2,10); }

function reglagesDefaut(){
  return {
    ptsBase: 2, ptsEtendue: 8, pointsEntiers: true, decimales: 0,
    tauxHeritage: 100, bonusPorteur: 0,
    capaciteActive: true, capaciteAffilies: 2,
    plafondActif: false, plafondPartenaires: 3, plafondBidirectionnel: true,
    affiliationObligatoire: true,
    parisActifs: true, gainPari: 3,
    abstentionActive: true,
    photosMax: 30,        // par personne et par soirée ; 0 ferme l'album
    aveugleActif: false, aveugleDernieres: 2,
    chronoActif: false
  };
}

/* Trois façons de jouer, posées d'un geste. Elles ne touchent que
   l'affiliation, les paris et le suspense : le barème, le chrono et les
   avertissements restent où Fred les a laissés.

   « Simple » reprend exactement les valeurs par défaut : une soirée neuve
   s'ouvre sur des règles qui se disent en une phrase. Le cercle d'équipe,
   qu'il faut expliquer, n'arrive qu'avec les autres ou sur demande. */
var PROFILS = [
  { cle:"simple", nom:"Simple", icone:"manette",
    note:"Joue, suis, devine ou passe : tout rapporte.",
    reglages:{ tauxHeritage:100, bonusPorteur:0, decimales:0,
               capaciteActive:true, capaciteAffilies:2,
               plafondActif:false, plafondPartenaires:3, plafondBidirectionnel:true,
               parisActifs:true, gainPari:3, abstentionActive:true,
               aveugleActif:false, aveugleDernieres:2 } },

  { cle:"competitif", nom:"Compétitif", icone:"trophee",
    note:"Suivre rapporte moins, la fin se joue à l'aveugle.",
    reglages:{ tauxHeritage:70, bonusPorteur:0, decimales:1,
               capaciteActive:true, capaciteAffilies:1,
               plafondActif:true, plafondPartenaires:3, plafondBidirectionnel:true,
               parisActifs:true, gainPari:2, abstentionActive:true,
               aveugleActif:true, aveugleDernieres:2 } },

  { cle:"chaos", nom:"Chaos", icone:"impact",
    note:"Aucune limite, gros paris.",
    reglages:{ tauxHeritage:100, bonusPorteur:2, decimales:0,
               capaciteActive:false, capaciteAffilies:2,
               plafondActif:false, plafondPartenaires:3, plafondBidirectionnel:true,
               parisActifs:true, gainPari:5, abstentionActive:true,
               aveugleActif:true, aveugleDernieres:3 } }
];

// La clé du profil en place, ou null dès qu'un réglage s'en écarte. Les
// valeurs relues d'un fichier peuvent être des chaînes : on compare mou.
function profilActif(){
  var trouve = null;
  PROFILS.forEach(function(p){
    if (trouve) return;
    var pareil = Object.keys(p.reglages).every(function(c){
      var a = E.reglages[c], b = p.reglages[c];
      return typeof b === "boolean" ? !!a === b : Number(a) === Number(b);
    });
    if (pareil) trouve = p.cle;
  });
  return trouve;
}

function etatVierge(){
  return { version:6, nom:"Tournoi maison", reglages:reglagesDefaut(),
           joueurs:[], epreuves:[], defis:[], propositions:[], compteurFin:0, aveugleLeve:false, onglet:"tournoi",
           soiree:id(),        // étiquette ce qui se range à côté de la soirée
           quand:"", ou:"",    // annoncé sur l'invitation, voir 05-quand.js
           marqueur:"",        // qui note les résultats de son téléphone, voir 05-resultats.js
           souvenirs:null,     // ceux de la dernière soirée archivée, voir 13-souvenir.js
           vote:null,          // les jeux qu'on départage en ce moment, voir 05-vote.js
           vraie:null,         // pendant une répétition, la vraie soirée qui attend (05-repetition.js)
           prixRemis:false,    // Fred a sonné la fin avant que tout soit joué
           preparation:true }; // chacun peut proposer des jeux, jusqu'à ce que Fred ferme ou qu'on commence
}
// Le seul endroit où un état relu — disque, fichier, téléphone, annulation —
// redevient un état sur lequel le reste du code peut compter.
function etatDepuis(o){
  o = o || {};
  function liste(l){ return Array.isArray(l) ? l : []; }
  var e = Object.assign(etatVierge(), o);
  e.reglages = Object.assign(reglagesDefaut(), o.reglages || {});
  e.joueurs = liste(o.joueurs).map(normaliserJoueur);
  e.epreuves = liste(o.epreuves).map(normaliserEpreuve);
  e.propositions = liste(o.propositions).map(normaliserEpreuve);
  e.defis = liste(o.defis);
  e.vote = normaliserVote(o.vote);
  e.quand = quandPropre(o.quand); e.ou = texteCourt(o.ou, LONGUEUR_OU);
  if (!e.joueurs.some(function(j){ return j.id === e.marqueur; })) e.marqueur = "";
  e.compteurFin = Number(o.compteurFin) || 0;
  // Avant la version 4, les règles par défaut limitaient le cercle d'équipe.
  // Une soirée qui ne les a jamais touchées, et qui n'a pas commencé, passe
  // aux règles simples. Une seule fois : qui remet la limite la garde.
  if ((Number(o.version) || 0) < 4){
    var R = e.reglages, neuf = reglagesDefaut();
    if (R.plafondActif && Number(R.plafondPartenaires) === 3 && !e.epreuves.some(function(x){ return x.statut !== "a_venir"; }) &&
        Object.keys(PROFILS[0].reglages).every(function(k){ return k === "plafondActif" || R[k] === neuf[k]; })) R.plafondActif = false;
    e.version = 4;
  }
  // Avant la version 5, Jenga se comptait comme une course.
  if ((Number(o.version) || 0) < 5){ e.epreuves.concat(e.propositions).forEach(adopterPetit); e.version = 5; }
  // Ni avant la version 6, Pictionary en équipes.
  if ((Number(o.version) || 0) < 6){ e.epreuves.concat(e.propositions).forEach(function(x){ var g = duCatalogue(x.nom);
    if (g && g.equipes && x.statut === "a_venir" && !x.defi && !x.petit && !x.places) x.equipes = g.equipes; }); e.version = 6; }
  rangerImages(e);
  e.souvenirs = normaliserSouvenirs(o.souvenirs);
  e.vraie = o.vraie && typeof o.vraie === "object" ? etatDepuis(o.vraie) : null;
  if (!TELEPHONE){ delete e.ligue; delete e.jaquettes; }   // l'écran principal a les siennes, voir jaquettesPubliques()
  return e;
}

var E = etatVierge();

// État d'interface pur — jamais sauvegardé, jamais exporté.
var panneauOuvert  = null;  // { type:"porteur"|"pari", ep, j }
var motifRefus     = null;  // { ep, j, texte }
var epreuveOuverte = null;  // id de l'épreuve dont les réglages sont affichés
var choixPreset    = false;
var rayonVu = "", consoleVue = "", chercheJeu = "", jeuTouche = "", imagesOuvertes = false;   // où l'on en est dans le catalogue
var mancheActive   = {};    // { epId: index }
var ongletRang     = "soir";// "soir" | "ligue"
var brouillonDefi  = null;  // { de, a, jeu } pendant qu'on compose un défi à l'écran principal
var motifDefi      = "";
var brouillonJeu   = null;  // { j } pendant qu'on note la proposition de quelqu'un
var motifJeu       = "";
var portraitOuvert = null;  // id du joueur dont on change la tête, à l'écran principal
var propOuverte    = null;  // id de la proposition dont on coche les inscrits
var jeuDeploye     = null;  // id du jeu ouvert dans « En jeu » ; null = au choix de jeuActif()

/* --- Pile d'annulation ---------------------------------------------------
   On photographie l'état AVANT chaque geste, puis on compare : si rien n'a
   bougé, rien n'est empilé. Les archives de ligue entrent dans la photo,
   sinon annuler un archivage laisserait la soirée versée deux fois.        */
var historique = [];
var LIB_ACTION = {
  "joueur-ajoute":"l'ajout d'un joueur", "joueur-retire":"le retrait d'un joueur",
  "joueur-nom":"le changement de nom", "joueur-couleur":"le changement de couleur",
  "epreuve-ajoute":"l'ajout d'un jeu", "ajouter-preset":"l'ajout d'un jeu",
  "ep-retire":"la suppression d'un jeu", "ep-monte":"le déplacement du jeu",
  "ep-descend":"le déplacement du jeu", "ep-nom":"le changement de nom du jeu",
  "ep-poids":"le changement de poids", "ep-mode":"le changement de barème",
  "ep-cumul":"le changement de cumul des manches", "ep-bareme":"la modification du barème",
  "bareme-auto":"le remplissage du barème", "bareme-plus":"l'ajout d'une position",
  "bareme-moins":"le retrait d'une position", "ep-icone":"le changement de pictogramme",
  "ep-teinte":"le changement de teinte", "ep-image":"le changement d'image",
  "ep-image-vider":"le retrait de l'image", "ep-couverture":"le changement d'image", "images":"l'ajout des images", "images-retirer":"le retrait des images",
  "retirer-preset":"le retrait d'un jeu",
  "declare-joue":"la déclaration", "declare-vide":"l'effacement des choix",
  "declare-passe":"l'abstention", "passer-les-autres":"les abstentions",
  "choisir-porteur":"le choix du porteur", "choisir-pari":"le pari",
  "annuler-pari":"le retrait du pari",
  "statut":"le changement d'état du jeu", "lancer":"le lancement du jeu",
  "deverrouiller":"la réouverture des déclarations",
  "manche-plus":"l'ajout d'une manche", "manche-moins":"le retrait d'une manche",
  "manche-vider":"l'effacement de la manche",
  "rang-suivant":"la saisie du rang", "rang-select":"la saisie du rang",
  "reveler":"la révélation du classement", "resceller":"la remise du sceau",
  "archiver":"l'archivage de la soirée", "archive-retire":"le retrait d'une soirée",
  "reinit":"l'effacement du tournoi", "exemple":"le chargement de la soirée d'exemple",
  "importe":"l'import du fichier",
  "r-nom":"le changement de nom du tournoi", "r-quand":"le changement de date", "r-ou":"le changement d'endroit", "r-pas":"le changement de réglage",
  "r-inter":"le changement de réglage", "profil":"le changement de règles",
  "ep-places":"le changement du nombre de places", "ep-duree":"le changement de durée", "ep-duree-auto":"le retour à l'estimation", "ouvrir-estrades":"l'ouverture des estrades",
  "fermer-estrades":"la fermeture des estrades", "envie":"l'envie de jouer",
  "joueur-cri":"le changement de cri de ralliement", "presence":"le changement de présence", "retard":"les jeux comptés",
  "repet-commencer":"le début de la répétition", "repet-finir":"la fin de la répétition", "repet-joueur":"le changement de qui essaie", "portrait":"le changement de photo",
  "equipe-bouge":"le changement d'équipe", "equipe-rang":"le résultat", "equipe-egalite":"le match nul", "ep-equipes":"le changement d'équipes",
  "rang-autres":"le classement des autres", "petit-toucher":"le résultat", "petit-lancer":"le lancement du jeu", "petit-rouvrir":"le retour à la préparation", "ep-petit":"la façon de compter",
  "defi-lancer":"le défi", "defi-oui":"l'acceptation du défi", "defi-non":"la réponse au défi",
  "defi-retirer":"le retrait du défi", "prix-remettre":"la remise des prix",
  "proposer":"la proposition d'un jeu", "apport":"le changement de qui l'apporte",
  "prop-retenir":"l'ajout d'un jeu", "prop-ecarter":"le retrait d'une proposition",
  "prop-bascule":"l'ouverture des propositions", "inscription":"l'inscription", "reprise":"la reprise de la soirée gardée en ligne", "copie":"le retour à une copie",
  "note":"la saisie", "note-partie":"l'ajout d'une partie", "note-fin":"la clôture", "note-corriger":"la réouverture du jeu", "marqueur":"le choix de qui note",
  "vote-lancer":"le vote", "vote-pour":"le vote", "vote-retenir":"le choix du jeu", "vote-autre":"le changement de jeu", "vote-fermer":"la fin du vote"
};
// Douze gestes suffisaient quand Fred était seul à toucher l'écran. Avec dix
// téléphones, sa propre erreur disparaîtrait sous les choix des autres.
var PROFONDEUR_HISTORIQUE = 40;

function instantane(){
  try { return JSON.stringify({ e:enCoulisse || E, a:lireArchives() }); } catch(err){ return null; }
}
/* `auteur` et `serie` ne servent qu'aux gestes venus d'un téléphone. Une
   personne qui hésite entre deux camps ne doit pas remplir la pile à elle
   seule : ses gestes consécutifs sur le même jeu n'en font qu'un, et
   annuler ramène à ce qu'il y avait avant qu'elle commence. */
function memoriser(avant, action, auteur, serie){
  if (avant === null || SPECTATEUR) return;
  if (instantane() === avant) return;
  copierIci(avant);
  var haut = historique[historique.length-1];
  if (auteur && haut && haut.auteur === auteur && haut.serie === serie){ majAnnuler(); return; }
  historique.push({ etat:avant, libelle: LIB_ACTION[action] || "la dernière modification",
                    auteur:auteur || null, serie:serie || null });
  if (historique.length > PROFONDEUR_HISTORIQUE) historique.shift();
  majAnnuler();
}
function majAnnuler(){
  var b = document.getElementById("btn-annuler");
  if (!b) return;
  var h = historique[historique.length-1];
  b.hidden = !h;
  // Le nom sur le bouton : Fred doit savoir qu'il va défaire le geste de
  // quelqu'un d'autre avant d'appuyer, pas après.
  b.textContent = "\u21B6 Annuler" + (h && h.auteur ? " \u00B7 " + h.auteur : "");
  if (h) b.title = "Annuler " + h.libelle + (h.auteur ? " " + deNom(h.auteur) : "");
}
function annuler(){
  if (estReleve()) return;
  var h = historique.pop();
  if (!h) return;
  var o;
  try { o = JSON.parse(h.etat); } catch(err){ majAnnuler(); return; }
  E = etatDepuis(o.e);
  ecrireArchives(o.a || []);
  fermerPanneaux(); epreuveOuverte = null; choixPreset = false; mancheActive = {};
  rendre();
  majAnnuler();
}

function charger(){
  var brut = Stockage.lire(CLE);
  if (!brut) return false;
  try {
    var o = JSON.parse(brut);
    if (!o || typeof o !== "object") return false;
    E = etatDepuis(o);
    return true;
  } catch(e){ return false; }
}

var minuterieSauvegarde = null;
function sauvegarder(){
  if (SPECTATEUR) return;
  if (HOTE) publier();
  clearTimeout(minuterieSauvegarde);
  minuterieSauvegarde = setTimeout(function(){
    Stockage.ecrire(CLE, JSON.stringify(E));
  }, 160);
}

function normaliserEpreuve(ep){
  var x = Object.assign({
    id:id(), nom:"Épreuve", poids:1, mode:"auto", baremeManuel:[],
    icone:"manette", teinte:"#2F7FD1", image:"", ecran:"", blasonManuel:false,
    statut:"a_venir", participants:[], affiliations:{}, paris:{},
    places:0,     // 0 = joue qui veut ; 2 ou 3 = les autres montent dans les estrades
    equipes:0, camps:{}, // combien d'équipes, et { joueur: laquelle } (05-equipes.js)
    petit:"",     // "gagnant" ou "perdant" : un bonus ou un malus, hors barème (05-petits.js)
    defi:null,    // { de, a } quand le jeu vient d'un défi
    envies:null,  // ceux qui ont dit vouloir jouer avant l'ouverture des déclarations
    propose:null, // qui en a eu l'idée ; null = Fred l'a mis lui-même
    apporte:[],   // ceux qui l'apportent
    abstentions:[], // ceux qui passent leur tour
    manches:[], cumul:"somme", debutA:0, finA:0, rangFin:0,
    minutes:0     // une manche, si Fred en sait plus que le catalogue (05-duree.js)
  }, ep || {});
  x.petit = x.defi ? "" : typePetit(x.petit);
  x.minutes = minutesPropres(x.minutes);
  x.equipes = x.defi || x.petit ? 0 : nbEquipes(x.equipes);
  x.camps = x.camps && typeof x.camps === "object" ? Object.assign({}, x.camps) : {};
  x.apporte = Array.isArray(x.apporte) ? x.apporte.slice() : [];
  x.abstentions = Array.isArray(x.abstentions) ? x.abstentions.slice() : [];
  if (!Array.isArray(x.envies)) x.envies = x.statut === "a_venir" ? x.participants.slice() : [];
  // Un jeu tapé à la main, ou repris d'un fichier d'avant les pictogrammes,
  // n'a que la manette générique. On le reconnaît alors à son nom : le
  // catalogue sait à quoi ressemble « Fléchettes ». Un blason choisi à la
  // main, lui, n'est jamais écrasé.
  if (!x.blasonManuel && (!ep || !ep.icone || ep.icone === "manette")){
    var famille = familleDuNom(x.nom);
    if (famille){ x.icone = famille.icone; x.teinte = famille.teinte; }
  }
  // Reprise des teintes d'avant la feuille claire — sauf choix à la main.
  if (!x.blasonManuel) x.teinte = couleurReprise(x.teinte);
  // Reprise des fichiers d'avant les manches multiples.
  if ((!x.manches || !x.manches.length)){
    x.manches = [{ id:id(), rangs: (ep && ep.rangs) ? ep.rangs : {} }];
  }
  x.manches = x.manches.map(function(m){ return { id:m.id||id(), rangs:m.rangs||{} }; });
  delete x.rangs;
  return x;
}
