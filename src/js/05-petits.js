/* ==========================================================================
   5 quater. LES PETITS JEUX
   Jenga n'a qu'un perdant, UNO n'a qu'un gagnant. Rangés au barème ordinaire,
   ils distribuent presque dix points à tout le monde pour dix minutes de jeu,
   et la moitié à ceux qui passent leur tour. Un petit jeu est donc un bonus ou
   un malus, à côté de la grande échelle : trois points d'écart, autant qu'un
   pari réussi. Dès trois joueurs, y participer ne fait rien perdre en moyenne.
   Qui ne joue pas n'y gagne ni n'y perd : ni camp, ni pari, ni tour à passer.
   Il saute donc l'étape des déclarations — il n'y a rien à déclarer.
   ========================================================================== */
var PETITS = {
  gagnant:{ nom:"Un gagnant", touche:3,  autres:0, question:"Qui a gagné ?" },
  perdant:{ nom:"Un perdant", touche:-2, autres:1, question:"Qui a perdu ?" }
};
function typePetit(v){ return v === "gagnant" || v === "perdant" ? v : ""; }

/* Les rangs servent aussi ici, pour que tout le reste — manches, corrections,
   exports — n'ait rien à apprendre : premier ou deuxième, rien d'autre. */
function rangTouche(x){ return x.petit === "gagnant" ? 1 : 2; }
function estTouche(x, m, j){ return m.rangs[j] === rangTouche(x); }
function toucherPetit(x, m, j){
  var touches = x.participants.filter(function(p){ return estTouche(x, m, p) !== (p === j); });
  var avant = m.rangs;
  m.rangs = {};
  // Plus personne de désigné : la partie redevient à noter.
  // Qui est parti avant cette partie-ci n'y gagne rien, et n'y perd rien.
  if (touches.length) x.participants.forEach(function(p){ var touche = touches.indexOf(p) !== -1;
    if (touche || avant[p] || !estParti(p)) m.rangs[p] = touche ? rangTouche(x) : 3 - rangTouche(x); });
}

function calculerPetit(x){
  var T = PETITS[x.petit], out = {}, manches = x.manches.filter(mancheClassee), meilleur = 0;
  var joueurs = x.participants.filter(trouverJoueur);
  joueurs.forEach(function(j){
    var pts = 0, n = 0;
    manches.forEach(function(m){ if (m.rangs[j]){ n++; pts += estTouche(x, m, j) ? T.touche : T.autres; } });
    out[j] = { pts:n ? pts : null, brut:pts, bonus:0, manches:n, role:"joue", porteur:null, pariSur:null, pariGagne:false, gainPari:0 };
    if (n && x.petit === "gagnant") meilleur = Math.max(meilleur, pts);
  });
  return { parJoueur:out, classee:manches.length > 0, manches:manches.length,
           vainqueurs:joueurs.filter(function(j){ return meilleur > 0 && out[j].pts === meilleur; }) };
}
// Le plus qu'on puisse y gagner, et l'écart le plus grand entre deux joueurs.
function sommetPetit(x){ var T = PETITS[x.petit]; return Math.max(T.touche, T.autres) * Math.max(1, x.manches.length); }
function ecartPetit(x){ var T = PETITS[x.petit]; return Math.abs(T.touche - T.autres) * Math.max(1, x.manches.length); }

// Ce qu'on retient du jeu : ses gagnants, ou ses perdants. Pas un podium.
function verdictPetit(x){
  var r = calculerPetit(x).parJoueur, l = Object.keys(r).filter(function(j){ return r[j].pts !== null; });
  if (!l.length) return [];
  var pts = l.map(function(j){ return r[j].pts; }), haut = Math.max.apply(null, pts), bas = Math.min.apply(null, pts);
  var vise = x.petit === "gagnant" ? haut : bas;
  if (x.petit === "gagnant" ? haut <= 0 : bas === haut && bas > 0) return [];
  return l.filter(function(j){ return r[j].pts === vise; })
    .sort(function(a, b){ return nomDe(a).localeCompare(nomDe(b), "fr"); })
    .map(function(j){ return { jid:j, v:r[j] }; });
}
function direPetit(x){
  var l = verdictPetit(x), n = l.length;
  return n ? enumerer(l.map(function(o){ return nomDe(o.jid); }))+(x.petit === "gagnant" ? (n > 1 ? " ont gagné" : " a gagné") : (n > 1 ? " ont perdu" : " a perdu")) : "";
}
function signe(n){ return (n > 0 ? "+" : "") + fmt(n); }
function reglePetit(x){
  return x.petit === "gagnant" ? signe(PETITS.gagnant.touche)+" au gagnant"
                               : signe(PETITS.perdant.touche)+" au perdant, "+signe(PETITS.perdant.autres)+" aux autres";
}

/* Lancer : ceux qui voulaient jouer jouent, et c'est tout. */
function lancerPetit(x){
  var qui = quiLance(x);
  if (x.statut !== "a_venir") return "La partie est déjà lancée.";
  if (qui.length < 2) return "Il faut au moins deux joueurs.";
  x.participants = qui; x.envies = [];
  x.affiliations = {}; x.paris = {}; x.abstentions = [];
  x.statut = "en_jeu"; E.vote = null;
  return null;
}
function rouvrirPetit(x){
  x.envies = x.participants.slice(); x.participants = [];
  x.manches = [{ id:id(), rangs:{} }];
  x.statut = "a_venir"; x.ordre = 0; x.debutA = 0; x.finA = 0;
}
/* Changer la façon de compter, d'un doigt, tant que rien n'est joué. */
function changerPetit(x, v){
  v = typePetit(v);
  if (x.statut === "en_jeu" || x.statut === "terminee") return "La partie est lancée : on ne change plus sa façon de compter.";
  if (x.petit === v) return null;
  if (x.statut === "declarations" && v){ x.envies = x.participants.slice(); x.statut = "a_venir"; }
  if (v){
    x.participants = []; x.affiliations = {}; x.paris = {}; x.abstentions = []; x.places = 0; x.equipes = 0; x.camps = {};
    x.manches = [{ id:id(), rangs:{} }];
  }
  x.petit = v;
  return null;
}
/* Un jeu déjà au programme quand cette règle est arrivée la prend, s'il
   n'est pas commencé et que personne n'avait touché à son pointage. */
function adopterPetit(x){
  var g = duCatalogue(x.nom);
  if (!g || !g.petit || x.petit || x.defi || x.statut !== "a_venir" || x.mode === "manuel" || x.places || Number(x.poids) !== g.poids) return;
  x.petit = g.petit;
  x.manches = [{ id:id(), rangs:{} }];
}
