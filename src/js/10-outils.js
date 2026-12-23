/* ==========================================================================
   9. OUTILS
   ========================================================================== */
function trouverJoueur(jid){
  for (var i=0;i<E.joueurs.length;i++) if (E.joueurs[i].id === jid) return E.joueurs[i];
  return null;
}
function nomDe(jid){ var j = trouverJoueur(jid); return j ? j.nom : "?"; }
function couleurDe(jid){ var j = trouverJoueur(jid); return j ? j.couleur : "#666"; }
function initiales(nom){
  var m = String(nom||"").trim().split(/\s+/);
  return ((m[0]||"?")[0] + (m[1] ? m[1][0] : "")).toUpperCase();
}
function esc(s){
  return String(s === null || s === undefined ? "" : s)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
// Valeur calculée d'un jeton CSS. Le canvas et les attributs de
// présentation SVG ne comprennent pas var() : on la leur résout.
function jetonCSS(nom, secours){
  try {
    var v = getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
    return v || secours;
  } catch(e){ return secours; }
}

// Une couleur de joueur est-elle assez pâle pour réclamer des initiales
// foncées ? Fred peut choisir n'importe quelle teinte à la main, et les
// soirées d'avant la feuille claire avaient des pastels : on tranche à la
// luminance plutôt que de supposer que le blanc se lira toujours.
function estPale(couleur){
  var m = /^#([0-9a-f]{6})$/i.exec(String(couleur || "").trim());
  if (!m) return false;
  var n = parseInt(m[1], 16);
  function lin(v){ v /= 255; return v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); }
  return 0.2126*lin((n>>16)&255) + 0.7152*lin((n>>8)&255) + 0.0722*lin(n&255) > 0.42;
}

function jeton(jid, gros){ return jetonDe(trouverJoueur(jid), gros); }
function badgeDelta(d){
  if (d === null || d === undefined) return "";
  if (d > 0)  return '<span class="delta monte">&#9650; '+d+'</span>';
  if (d < 0)  return '<span class="delta descend">&#9660; '+Math.abs(d)+'</span>';
  return '<span class="delta stable">&#8212;</span>';
}
// « 1er », « 2e » : le français n'a qu'une exception, autant l'écrire une fois.
function ordinal(n){ return n + (n === 1 ? "er" : "e"); }
function pluriel(n, mot, marque){ return n + " " + mot + (n > 1 ? (marque || "s") : ""); }
// « d'Ariane », « de Bruno ». Le h reste au long : on ne devine pas s'il s'aspire.
function deNom(nom){ return (/^[aeiouyàâäéèêëîïôöùûü]/i.test(nom) ? "d'" : "de ") + nom; }
// La première que personne ne porte. Au-delà de douze, on recommence.
function couleurLibre(){
  var prises = E.joueurs.map(function(j){ return String(j.couleur).toUpperCase(); });
  return PALETTE.filter(function(c){ return prises.indexOf(c.toUpperCase()) === -1; })[0] || PALETTE[E.joueurs.length % PALETTE.length];
}
// Ce qui vient d'un clavier de téléphone : une seule ligne, longueur bornée.
var LONGUEUR_NOM = 24, LONGUEUR_CRI = 48;
function texteCourt(v, max){
  return String(v === null || v === undefined ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);
}
// « ×2 », « ×0,5 » — rien du tout quand le jeu pèse son poids normal.
function fois(x){ return Number(x.poids) === 1 ? "" : "\u00D7" + String(x.poids).replace(".", ","); }
function dureeTexte(ms){
  var s = Math.max(0, Math.floor(ms/1000));
  var h = Math.floor(s/3600), m = Math.floor((s%3600)/60), r = s%60;
  if (h) return h + " h " + (m<10?"0":"") + m;
  return m + ":" + (r<10?"0":"") + r;
}
function nombre(v){
  var n = Number(String(v).replace(",", "."));
  return isNaN(n) ? 0 : n;
}
function ep(epId){
  for (var i=0;i<E.epreuves.length;i++) if (E.epreuves[i].id === epId) return E.epreuves[i];
  return null;
}
/* L'en-tête de section : un repère en pastille, un titre court, et son
   point final à l'encre. Le titre est une phrase — « Qui mène. » — et le
   point se colore tout seul : l'appelant n'a rien à baliser. */
function entete(repere, titre, sous){
  var t = esc(titre).replace(/\.$/, '<span class="point">.</span>');
  return '<div class="entete"><span class="repere">'+esc(repere)+'</span><h2>'+t+'</h2>'+
         (sous ? '<p class="sous">'+sous+'</p>' : '')+'</div>';
}

var LIB_STATUT = { a_venir:"À venir", declarations:"Déclarations ouvertes", en_jeu:"En jeu", terminee:"Terminée" };

/* À points égaux, celui qui a joué passe devant ceux qui le suivaient : sans
   ça, l'ordre alphabétique donnait la victoire à un affilié. */
function parPoints(r){
  return function(a, b){
    var va = r.parJoueur[a], vb = r.parJoueur[b];
    // Passer son tour rapporte, mais ne classe pas : derrière tout le monde.
    return (va.role === "abstient") - (vb.role === "abstient") || vb.pts - va.pts || (vb.role === "joue") - (va.role === "joue") || nomDe(a).localeCompare(nomDe(b),"fr");
  };
}
// Les trois premiers d'un jeu, participants et affiliés confondus. Un duel,
// lui, ne montre que ses joueurs : la foule remplirait le podium à elle seule.
function podium(x, combien){
  if (x.petit) return verdictPetit(x).slice(0, combien || 3);
  if (enEquipes(x)) return podiumEquipes(x, combien);
  var r = calculerEpreuve(x), duel = aEstrades(x);
  return Object.keys(r.parJoueur)
    .filter(function(k){
      var v = r.parJoueur[k];
      return v.pts !== null && (duel ? v.role === "joue" : v.role === "joue" || v.role === "suit");
    })
    .sort(parPoints(r))
    .slice(0, combien || 3)
    .map(function(k){ return { jid:k, v:r.parJoueur[k] }; });
}

// Un petit jeu n'a pas de deuxième place : une étoile, ou la chute.
function marqueRang(x, i){ return x.petit ? (x.petit === "gagnant" ? "&#9733;" : "&#9660;") : String(i + 1); }

function blason(x, taille, classe){
  var im = balise(x);
  if (im) return '<span class="blason '+(classe||'')+'">'+im+'</span>';
  return '<span class="blason '+(classe||'')+'" style="background:'+esc(x.teinte)+'22;color:'+esc(x.teinte)+'">'+
         svgIcone(x.icone, taille)+'</span>';
}

function indexManche(x){
  var i = mancheActive[x.id];
  return i === undefined || i < 0 || i >= x.manches.length ? mancheAFaire(x) : i;
}
// Celle qu'on vient de commencer si elle n'est pas finie, sinon la suivante. Un
// jeu s'ouvre donc sur sa première manche, et un rechargement y ramène.
function mancheAFaire(x){
  var d = -1, vides = manchesSansResultat(x);
  x.manches.forEach(function(m, i){ if (mancheClassee(m)) d = i; });
  if (d >= 0 && !manchePleine(x, x.manches[d])) return d;
  if (d + 1 < x.manches.length) return d + 1;
  return vides.length ? vides[0] : x.manches.length - 1;
}
/* Après cette manche-ci. Tant qu'il en reste une à jouer, c'est elle le geste
   principal, et non clôturer. */
function suiteDesManches(x, iM){
  var vides = x.statut === "en_jeu" && !x.petit ? manchesSansResultat(x) : [], apres = vides.filter(function(i){ return i > iM; })[0];
  if (apres === undefined) apres = vides.filter(function(i){ return i !== iM; })[0];
  if (!mancheClassee(x.manches[iM])) apres = undefined;
  return { vides:vides, apres:apres, pleine:apres !== undefined && manchePleine(x, x.manches[iM]) };
}
/* À appeler pour écrire un résultat. On reste ensuite sur cette manche-là :
   sans ça, le premier nom touché ferait déjà passer à la suivante. */
function mancheSaisie(x){
  var i = indexManche(x);
  mancheActive[x.id] = i;
  return x.manches[i];
}

// Le jeu déployé dans « En jeu ». À défaut de choix explicite, celui qu'on
// est en train de jouer : la partie lancée d'abord, sinon celle qui prend
// les déclarations, sinon la prochaine. Fred ouvre l'onglet et il y est.
function jeuActif(){
  if (jeuDeploye && E.epreuves.some(function(x){ return x.id === jeuDeploye; })) return jeuDeploye;
  var ordre = ["en_jeu", "declarations", "a_venir"], t = null;
  ordre.forEach(function(s){
    if (!t) t = E.epreuves.filter(function(x){ return x.statut === s; })[0] || null;
  });
  if (t) return t.id;
  return E.epreuves.length ? E.epreuves[E.epreuves.length - 1].id : null;
}
