/* ==========================================================================
   5 quinquies. LES ÉQUIPES
   Codenames, Pictionary, baby-foot à quatre : on gagne ensemble. L'équipe se
   classe comme un seul joueur et chacun touche ses points en entier — à deux
   équipes, dix d'un côté, deux de l'autre, qu'on soit deux ou six par camp.
   Ceux qui ne jouent pas encouragent une équipe, comme dans un duel : c'est
   la règle des estrades (aEstrades), rien de neuf à apprendre.
   `x.equipes` dit combien il y en a, `x.camps` dans laquelle est chacun. Les
   rangs restent notés par personne, pour que tout le reste les relise.
   ========================================================================== */
var NOMS_EQUIPES = ["les bleus", "les rouges", "les verts", "les oranges"];
function enEquipes(x){ return Number(x.equipes) >= 2; }
function nomEquipe(k){ return NOMS_EQUIPES[k] || ""; }
function titreEquipe(k){ var n = nomEquipe(k); return n.charAt(0).toUpperCase() + n.slice(1); }
function nbEquipes(v){ v = Math.floor(Number(v) || 0); return v >= 2 && v <= NOMS_EQUIPES.length ? v : 0; }
function equipeDe(x, j){ var k = Number((x.camps || {})[j]); return k >= 0 && k < x.equipes ? k : 0; }
function membres(x, k){ return x.participants.filter(function(j){ return trouverJoueur(j) && equipeDe(x, j) === k; }); }
function lesEquipes(x){
  var out = [];
  for (var k = 0; k < x.equipes; k++) out.push({ k:k, nom:nomEquipe(k), titre:titreEquipe(k), membres:membres(x, k) });
  return out;
}
function equipesPleines(x){ return lesEquipes(x).filter(function(q){ return q.membres.length; }); }
// Encourager une équipe, c'est encourager quelqu'un qui en fait partie.
function partisansEquipe(x, k){
  return Object.keys(x.affiliations).filter(function(a){ var p = x.affiliations[a];
    return trouverJoueur(a) && x.participants.indexOf(p) !== -1 && equipeDe(x, p) === k; });
}
// Qui on suit, dit comme on le dirait : une personne, ou son équipe.
function nomCamp(x, p){ return enEquipes(x) ? nomEquipe(equipeDe(x, p)) : nomDe(p); }

function plusPetiteEquipe(x){
  return lesEquipes(x).sort(function(a, b){ return a.membres.length - b.membres.length || a.k - b.k; })[0].k;
}
/* Ses partisans restent à l'équipe quand il la quitte ; ils ne la perdent que
   si plus personne n'y joue. */
function laisserPartisans(x, j){
  var k = equipeDe(x, j), autre = membres(x, k).filter(function(q){ return q !== j; })[0];
  Object.keys(x.affiliations).forEach(function(a){
    if (x.affiliations[a] !== j) return;
    if (autre) x.affiliations[a] = autre; else delete x.affiliations[a];
  });
}
function changerDEquipe(x, j, k){
  if (x.participants.indexOf(j) === -1 || equipeDe(x, j) === k || k < 0 || k >= x.equipes) return;
  laisserPartisans(x, j);
  x.camps[j] = k;
}
function former(x){
  x.camps = {};
  x.participants.forEach(function(j, i){ x.camps[j] = i % x.equipes; });
}

/* Passer en équipes, ou en revenir. Comme les places : tant que rien n'est lancé. */
function changerEquipes(x, n){
  n = nbEquipes(n);
  if (x.statut === "en_jeu" || x.statut === "terminee") return "La partie est lancée : les équipes ne bougent plus.";
  if (Number(x.equipes) === n) return null;
  if (n && x.petit) changerPetit(x, "");
  var avant = aEstrades(x);
  x.equipes = n;
  if (n){ x.places = 0; former(x); } else x.camps = {};
  suivreEstrades(x, avant);
  return null;
}

/* Le résultat, équipe par équipe. À deux, toucher la gagnante suffit. À trois
   ou quatre, on touche dans l'ordre et la dernière se place toute seule. */
function rangEquipe(x, m, k){ var j = membres(x, k)[0]; return (j && m.rangs[j]) || 0; }
function poserRang(x, m, k, r){ membres(x, k).forEach(function(j){ if (r) m.rangs[j] = r; else delete m.rangs[j]; }); }
function classerEquipe(x, m, k){
  var l = equipesPleines(x), avant = rangEquipe(x, m, k), efface = avant === 1 && !memeRang(x, m);
  if (l.length === 2){
    l.forEach(function(q){ poserRang(x, m, q.k, efface ? 0 : q.k === k ? 1 : 2); });
    return;
  }
  if (avant){ poserRang(x, m, k, 0); reindexerRangs(m); return; }
  poserRang(x, m, k, prochainRangLibre(m));
  var reste = l.filter(function(q){ return !rangEquipe(x, m, q.k); });
  if (reste.length === 1) poserRang(x, m, reste[0].k, prochainRangLibre(m));
}
function memeRang(x, m){
  var r = equipesPleines(x).map(function(q){ return rangEquipe(x, m, q.k); });
  return r.length > 1 && r[0] > 0 && r.every(function(v){ return v === r[0]; });
}

// Le podium d'un jeu en équipes montre des équipes.
function podiumEquipes(x, combien){
  var r = calculerEpreuve(x).parJoueur;
  return equipesPleines(x).map(function(q){ return { jid:q.membres[0], v:r[q.membres[0]], nom:q.titre, membres:q.membres, k:q.k }; })
    .filter(function(o){ return o.v && o.v.pts !== null; })
    .sort(function(a, b){ return b.v.pts - a.v.pts || a.k - b.k; }).slice(0, combien || 3);
}
function nomPodium(o){ return o.nom || nomDe(o.jid); }
