/* ==========================================================================
   6 bis. LES PRIX DE FIN DE SOIRÉE
   Le classement dit qui a gagné ; les prix disent qui a fait la soirée. Ils
   ne valent aucun point et récompensent autre chose que jouer bien : suivre,
   remonter, crier, oser. Un prix qu'on partage à quatre n'en est plus un, il
   n'est pas remis.
   ========================================================================== */
var PARTAGE_MAX = 3;

/* Le vacarme de chacun, rangé à côté de la soirée et étiqueté par elle : un
   bravo n'est pas un geste à annuler, mais annuler un archivage doit rendre
   les siens à la soirée. */
var clameurs = null;
function lireClameurs(){
  if (clameurs) return clameurs;
  try { clameurs = JSON.parse(Stockage.lire(CLE_CLAMEUR) || "{}") || {}; } catch(e){ clameurs = {}; }
  return clameurs;
}
function noterClameur(j, n){
  var c = lireClameurs();
  // Trois soirées suffisent pour revenir en arrière.
  if (!c[E.soiree]) Object.keys(c).slice(0, -2).forEach(function(k){ delete c[k]; });
  c[E.soiree] = c[E.soiree] || {};
  c[E.soiree][j] = (c[E.soiree][j] || 0) + n;
  Stockage.ecrire(CLE_CLAMEUR, JSON.stringify(c));
}
// En ligne : la soirée reprise d'un autre appareil arrive avec son vacarme.
function adopterClameur(c){
  if (!c || !c.soiree || !c.n) return;
  lireClameurs()[c.soiree] = c.n;
  Stockage.ecrire(CLE_CLAMEUR, JSON.stringify(clameurs));
}
function clameurSoiree(){
  if (!SPECTATEUR) return lireClameurs()[E.soiree] || {};
  return direct.clameur && direct.clameur.soiree === E.soiree ? direct.clameur.n : {};
}

function jeuxFinis(){
  return E.epreuves.filter(function(x){ return x.statut === "terminee" && calculerEpreuve(x).classee; })
    .sort(function(a,b){ return (a.ordre || a.rangFin || 0) - (b.ordre || b.rangFin || 0); });
}
/* Les prix disent qui a remonté, donc où chacun en est : jamais sous le
   sceau. Ils sortent quand tout est joué, ou quand Fred décide que ça l'est. */
function prixPossibles(){ return jeuxFinis().length >= 2 && !estAveugle(); }
function prixVisibles(){
  return prixPossibles() && (epreuvesRestantes() === 0 || !!E.prixRemis);
}

// La place de chacun après chaque jeu, égalités partagées.
function placesAuFil(){
  var t = {}, fil = [];
  deLaSoiree().forEach(function(j){ t[j.id] = 0; });
  jeuxFinis().forEach(function(x){
    var r = calculerEpreuve(x).parJoueur;
    Object.keys(r).forEach(function(j){ if (t[j] !== undefined && typeof r[j].pts === "number") t[j] = arrondir(t[j] + r[j].pts); });
    var places = {};
    Object.keys(t).forEach(function(j){
      places[j] = 1 + Object.keys(t).filter(function(k){ return t[k] > t[j]; }).length;
    });
    fil.push(places);
  });
  return fil;
}

function lesPrix(){
  if (!prixVisibles()) return [];
  var suivi = {}, duels = {}, culot = {}, remontee = {}, pire = {}, out = [];
  function ajoute(t, j, n){ if (trouverJoueur(j)) t[j] = (t[j] || 0) + n; }

  jeuxFinis().forEach(function(x){
    var r = calculerEpreuve(x);
    Object.keys(r.parJoueur).forEach(function(j){
      var v = r.parJoueur[j];
      if (v.role === "suit" && v.pts > 0) ajoute(suivi, j, v.pts - v.gainPari);
    });
    if (aEstrades(x) && !enEquipes(x) && r.vainqueurs.length === 1) ajoute(duels, r.vainqueurs[0], 1);
    if (x.defi){ ajoute(culot, x.defi.de, 1); ajoute(culot, x.defi.a, 1); }
  });
  var fil = placesAuFil(), fin = fil[fil.length-1];
  deLaSoiree().forEach(function(j){
    pire[j.id] = Math.max.apply(null, fil.map(function(p){ return p[j.id]; }));
    if (pire[j.id] - fin[j.id] >= 2) remontee[j.id] = pire[j.id] - fin[j.id];
  });

  function remettre(cle, nom, table, dire, ton){
    var max = 0, qui;
    Object.keys(table).forEach(function(j){ if (trouverJoueur(j) && table[j] > max) max = table[j]; });
    if (!max) return;
    qui = Object.keys(table).filter(function(j){ return trouverJoueur(j) && table[j] === max; })
      .sort(function(a,b){ return nomDe(a).localeCompare(nomDe(b), "fr"); });
    if (qui.length > PARTAGE_MAX) return;
    out.push({ cle:cle, nom:nom, qui:qui, d:dire(max, qui), ton:ton });
  }
  remettre("remontee", "Prix de la remontée", remontee, function(n, qui){
    return qui.length === 1 ? "de la "+ordinal(pire[qui[0]])+" à la "+(fin[qui[0]]===1 ? "1re" : ordinal(fin[qui[0]]))+" place"
                            : n+" places reprises"; }, "joue");
  remettre("partisan", "Prix du partisan", suivi, function(n){ return fmt(arrondir(n))+" points en suivant les bons"; }, "suit");
  remettre("vacarme", "Prix du vacarme", clameurSoiree(), function(n){ return pluriel(n, "bravo")+" depuis les estrades"; }, "suit");
  remettre("duel", "Prix du duel", duels, function(n){ return pluriel(n, "duel")+" gagné"+(n>1?"s":""); }, "");
  remettre("culot", "Prix du culot", culot, function(n){ return n > 1 ? n+" défis joués, lancés ou relevés" : "un défi joué jusqu'au bout"; }, "parie");
  return out;
}
// « Ariane, Bruno et Carmen »
function enumerer(noms){
  return noms.length < 2 ? (noms[0] || "") : noms.slice(0, -1).join(", ")+" et "+noms[noms.length-1];
}
function nomsPrix(p){ return enumerer(p.qui.map(nomDe)); }
