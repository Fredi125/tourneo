/* ==========================================================================
   5. RÈGLES D'AFFILIATION
   ========================================================================== */

/* Les estrades. Quand un jeu n'a que deux ou trois places, presque tout le
   salon regarde : la capacité d'accueil laisserait des gens debout, et le
   plafond de coéquipiers se remplirait en un seul duel. Ces jeux-là suivent
   donc une règle plus simple — on choisit qui on encourage, sans limite, et
   on touche exactement ses points. Ces liens d'un soir ne comptent pas dans
   le cercle d'équipe : encourager n'est pas s'allier. */
var PLACES_ESTRADES = 3;
function aEstrades(x){
  var n = Number(x.places) || 0;
  return !x.petit && (enEquipes(x) || n > 0 && n <= PLACES_ESTRADES);
}
function placesLibres(x){
  var n = Number(x.places) || 0;
  return n ? Math.max(0, n - x.participants.length) : Infinity;
}

function partenairesDe(jid, override){
  var s = {};
  E.epreuves.forEach(function(ep){
    if (aEstrades(ep)) return;
    var aff = (override && override.epreuveId === ep.id) ? override.affiliations : (ep.affiliations || {});
    Object.keys(aff).forEach(function(a){
      var p = aff[a];
      if (a === jid) s[p] = 1;
      else if (p === jid && E.reglages.plafondBidirectionnel) s[a] = 1;
    });
  });
  delete s[jid];
  return Object.keys(s);
}

function blocageAffiliation(ep, affId, portId){
  if (affId === portId) return { texte:"Un joueur ne peut pas se suivre lui-même.", court:"c'est vous" };
  if (ep.participants.indexOf(portId) === -1) return { texte:"Le porteur doit jouer cette épreuve.", court:"ne joue pas" };
  if (aEstrades(ep)) return null;

  var R = E.reglages;
  if (R.capaciteActive && Number(R.capaciteAffilies) > 0){
    var n = 0;
    Object.keys(ep.affiliations).forEach(function(k){ if (ep.affiliations[k] === portId) n++; });
    if (n >= Number(R.capaciteAffilies))
      return { texte:nomDe(portId)+" accueille déjà "+n+" affilié"+(n>1?"s":"")+" sur "+R.capaciteAffilies+" pour ce jeu.",
               court:"complet" };
  }
  if (R.plafondActif && Number(R.plafondPartenaires) > 0){
    var projet = Object.assign({}, ep.affiliations);
    projet[affId] = portId;
    var ov = { epreuveId: ep.id, affiliations: projet };
    var max = Number(R.plafondPartenaires);
    if (partenairesDe(affId, ov).length > max && partenairesDe(affId).indexOf(portId) === -1)
      return { texte:nomDe(affId)+" a déjà "+max+" coéquipier"+(max>1?"s":"")+" pour la soirée : "+
               partenairesDe(affId).map(nomDe).join(", ")+".", court:"cercle plein" };
    if (R.plafondBidirectionnel && partenairesDe(portId, ov).length > max && partenairesDe(portId).indexOf(affId) === -1)
      return { texte:nomDe(portId)+" a déjà "+max+" coéquipier"+(max>1?"s":"")+" pour la soirée : "+
               partenairesDe(portId).map(nomDe).join(", ")+".", court:"son cercle est plein" };
  }
  return null;
}

function porteursPossibles(ep, affId){
  return ep.participants
    .filter(function(p){ return p !== affId; })
    .map(function(p){ return { id:p, nom:nomDe(p), blocage:blocageAffiliation(ep, affId, p) }; })
    .sort(function(a,b){
      var ba = a.blocage ? 1 : 0, bb = b.blocage ? 1 : 0;
      return ba - bb || a.nom.localeCompare(b.nom,"fr");
    });
}

function misesPossibles(ep, jid){
  return ep.participants
    .filter(function(p){ return p !== jid; })
    .map(function(p){ return { id:p, nom:nomDe(p), blocage:blocagePari(ep, jid, p) }; })
    .sort(function(a,b){ return a.nom.localeCompare(b.nom,"fr"); });
}
/* Suivre quelqu'un, c'est déjà miser sur sa victoire. Le pari en plus faisait de
   qui suit la meilleure, sans jamais jouer, le vainqueur de deux soirées sur
   trois : il touchait ses points à elle, et trois de plus à chaque victoire. */
function blocagePari(x, j, p){
  return x.affiliations[j] !== p ? null : { court:"déjà suivi", texte:"Suivre "+nomDe(p)+", c'est déjà miser sur sa victoire. Le pari va à quelqu'un d'autre." };
}

function roleDans(ep, jid){
  if (ep.participants.indexOf(jid) !== -1) return "joue";
  if (ep.affiliations[jid]) return "suit";
  if ((ep.abstentions || []).indexOf(jid) !== -1) return "abstient";
  return "absent";
}

/* Un porteur qui n'a reçu aucun rang — il a abandonné, ou on l'a oublié —
   fait tomber ses affiliés à rien du tout. Sans ce signal, ils l'apprennent
   au classement, une heure plus tard, et c'est là que la soirée tourne.
   Retourne [{ porteur, affilies:[ids] }], vide tant que rien n'est classé. */
function porteursSansRang(ep, res){
  var r = res || calculerEpreuve(ep);
  if (!r.classee) return [];
  var par = {};
  Object.keys(ep.affiliations || {}).forEach(function(aff){
    if (!trouverJoueur(aff)) return;
    var port = ep.affiliations[aff];
    var v = r.parJoueur[port];
    if (v && v.manches > 0) return;
    (par[port] = par[port] || []).push(aff);
  });
  return Object.keys(par)
    .filter(function(p){ return trouverJoueur(p); })
    .map(function(p){ return { porteur:p, affilies:par[p] }; })
    .sort(function(a,b){ return nomDe(a.porteur).localeCompare(nomDe(b.porteur),"fr"); });
}

function pairesAlliance(){
  var m = {};
  E.epreuves.forEach(function(ep){
    if (aEstrades(ep)) return;
    Object.keys(ep.affiliations || {}).forEach(function(a){
      var p = ep.affiliations[a];
      if (!trouverJoueur(a) || !trouverJoueur(p)) return;
      var k = [a,p].sort().join("|");
      m[k] = (m[k]||0) + 1;
    });
  });
  return m;
}

/* --------------------------------------------------------------------------
   Déclarer. Les mêmes fonctions servent l'écran principal et les téléphones :
   une règle écrite deux fois finit toujours par diverger. Chacune modifie le
   jeu et retourne null, ou ne touche à rien et retourne le motif du refus,
   prêt à être lu par la personne qui vient d'appuyer.
   -------------------------------------------------------------------------- */
// Le verrou vit ici, pas seulement dans l'affichage : un téléphone en retard
// d'une seconde ne doit pas pouvoir choisir son camp une fois la partie lancée.
function refusVerrou(x){
  if (x.petit) return "« "+x.nom+" » est un petit jeu : il n'y a rien à choisir.";
  if (x.statut === "declarations") return null;
  if (x.statut === "a_venir") return "Les choix ne sont pas encore ouverts pour « "+x.nom+" ».";
  return "La partie est lancée : les choix sont figés.";
}

// Sort un joueur de la partie et libère ceux qui comptaient sur lui.
function retirerDeLaPartie(x, j){
  if (enEquipes(x) && x.participants.indexOf(j) !== -1){ laisserPartisans(x, j); delete x.camps[j]; }
  x.participants = x.participants.filter(function(q){ return q !== j; });
  x.manches.forEach(function(m){ delete m.rangs[j]; reindexerRangs(m); });
  Object.keys(x.affiliations).forEach(function(q){ if (x.affiliations[q] === j) delete x.affiliations[q]; });
  Object.keys(x.paris).forEach(function(q){ if (x.paris[q] === j) delete x.paris[q]; });
}

// Tout autre choix annule l'abstention : on ne peut pas passer et jouer.
function revenir(x, j){ x.abstentions = x.abstentions.filter(function(q){ return q !== j; }); }

/* Passer son tour : ni jouer, ni suivre, ni parier, et la moitié des points
   quand même. Ça se dit avant la partie, comme le reste. */
function declarerPasse(x, j){
  var refus = refusVerrou(x);
  if (refus) return refus;
  if (!E.reglages.abstentionActive) return "On ne passe pas son tour ce soir.";
  retirerDeLaPartie(x, j);
  delete x.affiliations[j];
  delete x.paris[j];
  revenir(x, j);
  x.abstentions.push(j);
  return null;
}

// `k` : l'équipe voulue, quand le jeu se joue en équipes. Sans elle, la plus petite.
function declarerJoue(x, j, k){
  var refus = refusVerrou(x);
  if (refus) return refus;
  k = enEquipes(x) && /^[0-3]$/.test(String(k)) && Number(k) < x.equipes ? Number(k) : null;
  if (x.participants.indexOf(j) !== -1){ if (k !== null) changerDEquipe(x, j, k); return null; }
  if (!placesLibres(x))
    return "Les "+x.places+" places sont prises : "+x.participants.map(nomDe).join(", ")+".";
  delete x.affiliations[j];
  revenir(x, j);
  if (enEquipes(x)) x.camps[j] = k !== null ? k : plusPetiteEquipe(x);
  x.participants.push(j);
  if (x.paris[j] === j) delete x.paris[j];
  return null;
}
function declarerSuit(x, j, p){
  var refus = refusVerrou(x);
  if (refus) return refus;
  if (x.affiliations[j] === p) return null;
  var blocage = blocageAffiliation(x, j, p);
  if (blocage) return blocage.texte;
  retirerDeLaPartie(x, j);
  revenir(x, j);
  x.affiliations[j] = p;
  if (x.paris[j] === p) delete x.paris[j];      // le dernier choix l'emporte, voir blocagePari()
  return null;
}
// p vide : on retire la mise.
function declarerPari(x, j, p){
  var refus = refusVerrou(x);
  if (refus) return refus;
  if (!p){ delete x.paris[j]; return null; }
  if (!E.reglages.parisActifs || aEstrades(x)) return "Pas de pari sur ce jeu.";
  if (p === j) return "On ne parie pas sur soi-même.";
  if (x.participants.indexOf(p) === -1) return nomDe(p)+" ne joue pas à ce jeu.";
  var blocage = blocagePari(x, j, p);
  if (blocage) return blocage.texte;
  revenir(x, j);
  x.paris[j] = p;
  return null;
}
function declarerVide(x, j){
  var refus = refusVerrou(x);
  if (refus) return refus;
  retirerDeLaPartie(x, j);
  delete x.affiliations[j];
  delete x.paris[j];
  revenir(x, j);
  return null;
}

/* Avant l'ouverture, on peut seulement dire « ça me tente ». Ce n'est ni une
   affiliation ni un pari : le verrou des déclarations reste entier. */
function declarerEnvie(x, j, veut){
  if (x.statut !== "a_venir" && x.petit) return "« "+x.nom+" » est déjà commencé.";
  if (x.statut !== "a_venir") return "« "+x.nom+" » est déjà ouvert : le choix se fait directement dans la partie.";
  if (x.defi) return "C'est un défi : "+affiche(x)+". Tu pourras choisir ton camp.";
  x.envies = x.envies.filter(function(q){ return q !== j; });
  if (veut) x.envies.push(j);
  return null;
}
// À l'ouverture, ceux qui voulaient jouer sont inscrits d'office, dans l'ordre
// où ils l'ont dit et dans la limite des places. Ils peuvent changer d'avis.
function ouvrirDeclarations(x){
  var veulent = interesses(x), absents = x.envies.filter(estParti);
  // Qui joue déjà à une autre table choisira lui-même. Un défi, lui, attend ses
  // deux joueurs, et personne d'autre.
  var pris = x.defi ? [] : veulent.filter(function(j){ return tableDe(j, x); });
  var voulus = veulent.filter(function(j){ return pris.indexOf(j) === -1; });
  if (Number(x.places) > 0) voulus = voulus.slice(0, Number(x.places));
  x.participants = voulus;
  x.envies = pris.concat(absents); x.abstentions = [];    // son envie tient encore si Fred revient à la préparation
  if (enEquipes(x)) former(x);
  var joue = function(j){ return voulus.indexOf(j) !== -1; };
  Object.keys(x.affiliations).forEach(function(a){ if (joue(a) || !joue(x.affiliations[a])) delete x.affiliations[a]; });
  Object.keys(x.paris).forEach(function(a){ if (!joue(x.paris[a]) || x.paris[a] === a) delete x.paris[a]; });
  x.statut = "declarations";
  E.vote = null;             // on ne se demande plus à quoi jouer
}

/* Changer le nombre de places peut faire entrer un jeu dans les estrades ou
   l'en sortir. Les choix déjà faits suivent quand ils ont un équivalent. */
function changerPlaces(x, n){
  if (x.statut === "en_jeu" || x.statut === "terminee")
    return "La partie est lancée : le nombre de places ne bouge plus.";
  n = Math.max(0, Math.floor(Number(n) || 0));
  if (n && x.statut === "declarations" && x.participants.length > n)
    return "Ils sont déjà "+x.participants.length+" inscrits. Retirez quelqu'un d'abord.";
  var avant = aEstrades(x);
  x.places = n;
  if (n){ x.equipes = 0; x.camps = {}; }
  suivreEstrades(x, avant);
  return null;
}
// Les choix déjà faits suivent quand un jeu entre dans les estrades ou en sort.
function suivreEstrades(x, avant){
  if (!avant && aEstrades(x)){
    // Une mise sur Ariane devient un encouragement pour Ariane.
    Object.keys(x.paris).forEach(function(j){
      if (roleDans(x, j) === "absent" && x.participants.indexOf(x.paris[j]) !== -1) x.affiliations[j] = x.paris[j];
    });
    x.paris = {};
  } else if (avant && !aEstrades(x)){
    // Les limites reviennent : les premiers arrivés gardent leur place.
    var anciennes = x.affiliations;
    x.affiliations = {};
    Object.keys(anciennes).forEach(function(a){
      if (!blocageAffiliation(x, a, anciennes[a])) x.affiliations[a] = anciennes[a];
    });
  }
}
// Deux ou trois inscrits, et du monde qui regarde : c'est un duel qui
// s'ignore. On propose, on n'impose pas.
function estradesASuggerer(x){
  var n = x.participants.length;
  return x.statut === "declarations" && !aEstrades(x) &&
         n >= 2 && n <= PLACES_ESTRADES && presents().length - n >= 2;
}
function partisansDe(x, p){
  return Object.keys(x.affiliations || {}).filter(function(a){ return x.affiliations[a] === p && trouverJoueur(a); });
}
