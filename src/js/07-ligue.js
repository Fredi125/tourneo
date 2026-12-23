/* ==========================================================================
   7. ARCHIVES ET LIGUE
   ========================================================================== */
function lireArchives(){
  try { var a = JSON.parse(Stockage.lire(CLE_ARCHIVES) || "[]"); return Array.isArray(a) ? a : []; }
  catch(e){ return []; }
}
function ecrireArchives(a){ Stockage.ecrire(CLE_ARCHIVES, JSON.stringify(a)); }

// À l'import : on ajoute les soirées inconnues, on ne remplace jamais rien.
function reprendreArchives(venues){
  if (!Array.isArray(venues) || !venues.length) return;
  var a = lireArchives(), vues = {};
  a.forEach(function(s){ vues[s.id] = 1; });
  venues.forEach(function(s){ if (s && s.id && Array.isArray(s.classement) && !vues[s.id]) a.push(s); });
  a.sort(function(x,y){ return String(y.date).localeCompare(String(x.date)); });
  ecrireArchives(a.slice(0, 60));
}

function archiverSoiree(){
  var cl = classement();
  if (!cl.length) return false;
  var a = lireArchives();
  a.unshift({
    id: id(),
    soiree: E.soiree,
    nom: E.nom,
    date: dateSoiree(),
    nbJeux: E.epreuves.filter(function(x){ return calculerEpreuve(x).classee; }).length,
    classement: cl.map(function(r){ return { nom:r.joueur.nom, total:r.total }; }),
    prix: lesPrix().map(function(p){ return { nom:p.nom, qui:nomsPrix(p) }; })
  });
  ecrireArchives(a.slice(0, 60));
  return true;
}

function cleLigue(nom){ return String(nom).trim().toLowerCase(); }
// Cumul par nom : c'est le seul identifiant stable d'une soirée à l'autre.
function ligue(inclureCourante){
  var t = {};
  function ajouter(nom, pts, place){
    var k = cleLigue(nom);
    if (!t[k]) t[k] = { nom:nom.trim(), total:0, soirees:0, victoires:0, podiums:0 };
    t[k].total += pts; t[k].soirees++;
    if (place === 1) t[k].victoires++;
    if (place <= 3) t[k].podiums++;
  }
  lireArchives().forEach(function(s){
    s.classement.forEach(function(r,i){ ajouter(r.nom, Number(r.total)||0, i+1); });
  });
  if (inclureCourante){
    var cl = classement();
    if (cl.length && cl[0].total > 0) cl.forEach(function(r,i){ ajouter(r.joueur.nom, r.total, i+1); });
  }
  return Object.keys(t).map(function(k){ return t[k]; })
    .sort(function(a,b){ return b.total - a.total || b.victoires - a.victoires || a.nom.localeCompare(b.nom,"fr"); });
}
