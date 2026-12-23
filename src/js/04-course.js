/* ==========================================================================
   4. LECTURE DE COURSE
   ========================================================================== */
function epreuveVedette(){
  var enJeu = null, best = null;
  E.epreuves.forEach(function(ep){
    if (!enJeu && ep.statut === "en_jeu" && calculerEpreuve(ep).classee) enJeu = ep;
  });
  if (enJeu) return enJeu;
  E.epreuves.forEach(function(ep){
    if (ep.statut !== "terminee" || !calculerEpreuve(ep).classee) return;
    if (!best || (ep.rangFin||0) > (best.rangFin||0)) best = ep;
  });
  return best;
}

function mouvements(){
  var notees = E.epreuves.filter(function(ep){ return calculerEpreuve(ep).classee; });
  if (notees.length < 2) return null;
  var v = epreuveVedette();
  if (!v) return null;
  var rangAvant = {};
  classement(v.id).forEach(function(r,i){ rangAvant[r.joueur.id] = i+1; });
  return { epreuve:v, rangAvant:rangAvant };
}

// Ce que le jeu peut rapporter à qui gagne toutes ses manches, sans extra.
function sommetEpreuve(ep){
  var nbM = ep.cumul === "moyenne" ? 1 : Math.max(1, (ep.manches||[]).length);
  return meilleurRang(ep, 2) * nbM;
}
// Annoncé avant la partie ; le compte final suit les manches vraiment jouées.
function pointsPasse(ep){ return moitie(sommetEpreuve(ep) * (Number(ep.poids) || 1)); }

function maxPointsEpreuve(ep){
  if (ep.petit) return sommetPetit(ep);
  var poids = Number(ep.poids) || 1, base = sommetEpreuve(ep);
  if (aEstrades(ep)) return base * poids;   // ni bonus au porteur, ni pari
  var cap = (E.reglages.capaciteActive && Number(E.reglages.capaciteAffilies) > 0)
    ? Number(E.reglages.capaciteAffilies) : 0;
  var pari = E.reglages.parisActifs ? (Number(E.reglages.gainPari)||0) : 0;
  return (base + (Number(E.reglages.bonusPorteur)||0) * cap) * poids + pari;
}

function pointsRestants(){
  return E.epreuves.filter(function(ep){ return ep.statut !== "terminee"; })
                   .reduce(function(s, ep){ return s + maxPointsEpreuve(ep); }, 0);
}

function horsCourse(cl){
  var out = {};
  // La soirée finie, tout le monde l'est : ce n'est plus une nouvelle.
  if (!cl.length || !epreuvesRestantes() || E.prixRemis) return out;
  // Le meneur peut aussi perdre des points : on compte l'écart qui reste à
  // faire, pas seulement ce qu'on peut gagner.
  var reste = E.epreuves.filter(function(ep){ return ep.statut !== "terminee"; })
    .reduce(function(s, ep){ return s + (ep.petit ? ecartPetit(ep) : maxPointsEpreuve(ep)); }, 0), meneur = cl[0].total;
  // Qui est parti ne marquera plus rien, sauf dans une partie déjà lancée.
  cl.forEach(function(r){ var j = r.joueur.id; out[j] = (r.total + (estLa(j) || E.epreuves.some(function(ep){ return ep.statut === "en_jeu" && roleDans(ep, j) !== "absent"; }) ? reste : 0)) < meneur; });
  return out;
}

function epreuvesRestantes(){
  return E.epreuves.filter(function(ep){ return ep.statut !== "terminee"; }).length;
}

// Le classement général se scelle pour les dernières épreuves.
function estAveugle(){
  var R = E.reglages;
  if (!R.aveugleActif || E.aveugleLeve) return false;
  var finies = E.epreuves.length - epreuvesRestantes();
  if (finies < 1) return false;
  var reste = epreuvesRestantes();
  return reste > 0 && reste <= Number(R.aveugleDernieres);
}
