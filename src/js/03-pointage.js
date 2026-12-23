/* ==========================================================================
   3. MOTEUR DE POINTAGE
   ========================================================================== */
// Ce que vaut une place, avant tout arrondi.
function valeurPlace(ep, rang, N){
  if (!rang || rang < 1) return 0;
  if (ep.mode === "manuel"){
    var b = ep.baremeManuel || [];
    if (!b.length) return 0;
    return Number(rang <= b.length ? b[rang-1] : b[b.length-1]) || 0;
  }
  var base = Number(E.reglages.ptsBase) || 0;
  var etendue = Number(E.reglages.ptsEtendue) || 0;
  return (N <= 1) ? base + etendue
                  : base + etendue * (N - Math.min(rang, N)) / (N - 1);
}
function pointsRang(ep, rang, N){
  var v = valeurPlace(ep, rang, N);
  return E.reglages.pointsEntiers && ep.mode !== "manuel" ? Math.round(v) : v;
}

/* Les points d'une manche. Des ex æquo occupent plusieurs places à la fois et
   s'en partagent les points : quatre perdants à Catan se partagent ceux de la
   2e à la 5e. Leur donner à tous ceux de la 2e faisait d'un jeu à un seul
   gagnant une distribution générale, et la somme des points dépendait du
   nombre d'égalités. L'ordre seul compte, pas les numéros saisis : « 1er,
   1er, 2e » et « 1er, 1er, 3e » disent la même chose. */
function pointsManche(ep, m, participants){
  // Une équipe compte pour un : on classe une personne de chacune.
  if (enEquipes(ep)){
    var tete = {}, commun, parts = {};
    participants.forEach(function(j){ var k = equipeDe(ep, j); if (m.rangs[j] > 0 && tete[k] === undefined) tete[k] = j; });
    commun = pointsManche(Object.assign({}, ep, { equipes:0 }), m, Object.keys(tete).map(function(k){ return tete[k]; }));
    participants.forEach(function(j){ if (m.rangs[j] > 0) parts[j] = commun[tete[equipeDe(ep, j)]]; });
    return parts;
  }
  var classes = participants.filter(function(j){ return m.rangs[j] > 0; }), N = classes.length, out = {};
  classes.forEach(function(j){
    var devant = classes.filter(function(k){ return m.rangs[k] < m.rangs[j]; }).length;
    var egaux = classes.filter(function(k){ return m.rangs[k] === m.rangs[j]; }).length, somme = 0;
    if (egaux === 1){ out[j] = pointsRang(ep, devant + 1, N); return; }
    for (var p = 1; p <= egaux; p++) somme += valeurPlace(ep, devant + p, N);
    out[j] = E.reglages.pointsEntiers ? Math.round(somme / egaux) : somme / egaux;
  });
  return out;
}

// Ce que touche le mieux classé. Un barème saisi à la main peut très bien
// récompenser la troisième place : on prend le plus haut, pas le premier.
function meilleurRang(ep, N){
  if (ep.mode !== "manuel") return pointsRang(ep, 1, N);
  return Math.max.apply(null, (ep.baremeManuel || []).map(Number).filter(function(v){ return !isNaN(v); }).concat(0));
}
// Le petit rien évite que 0,1 × 30 = 2,9999… fasse perdre un point.
function moitie(n){ return Math.floor(n / 2 + 1e-9); }

function barmeAutoPour(N){
  var out = [], n = Math.max(N, 1);
  for (var r = 1; r <= n; r++) out.push(pointsRang({mode:"auto"}, r, n));
  return out;
}

function mancheClassee(m){
  return Object.keys(m.rangs || {}).some(function(k){ return m.rangs[k] > 0; });
}
function manchePleine(x, m){ return mancheClassee(m) && x.participants.every(function(p){ return m.rangs[p] > 0 || !trouverJoueur(p); }); }
function manchesSansResultat(x){
  return x.manches.map(function(m, i){ return mancheClassee(m) ? -1 : i; }).filter(function(i){ return i !== -1; });
}
// Remettre un jeu à zéro lui garde son nombre de manches : c'est la moitié de
// ce qu'il vaut. Un petit jeu, lui, en ajoute au fil des parties.
function manchesNeuves(x){ return (x.petit ? [0] : x.manches).map(function(){ return { id:id(), rangs:{} }; }); }

/**
 * Résultats complets d'une épreuve : points de chacun, rôle, pari.
 */
function calculerEpreuve(ep){
  if (ep.petit) return calculerPetit(ep);
  var poids = Number(ep.poids) || 1;
  var estrades = aEstrades(ep);
  var parJoueur = {};
  var participants = (ep.participants || []).filter(function(j){ return trouverJoueur(j); });
  var manches = (ep.manches || []).filter(mancheClassee);

  var compteAffilies = {};
  Object.keys(ep.affiliations || {}).forEach(function(a){
    var p = ep.affiliations[a];
    compteAffilies[p] = (compteAffilies[p]||0) + 1;
  });

  // Points bruts d'épreuve, avant bonus et pondération.
  var brut = {}, nbManches = {}, sommet = 0;
  participants.forEach(function(j){ brut[j] = 0; nbManches[j] = 0; });

  manches.forEach(function(m){
    var N = participants.filter(function(j){ return m.rangs[j] > 0; }).length;
    sommet += meilleurRang(ep, N);
    var gagnes = pointsManche(ep, m, participants);
    Object.keys(gagnes).forEach(function(j){ brut[j] += gagnes[j]; nbManches[j]++; });
  });
  if (ep.cumul === "moyenne"){
    participants.forEach(function(j){ if (nbManches[j] > 1) brut[j] = brut[j] / nbManches[j]; });
  }

  var classee = manches.length > 0;

  // Vainqueur de l'épreuve — sert aux paris. Égalités admises.
  var meilleur = -Infinity, vainqueurs = [];
  if (classee){
    participants.forEach(function(j){
      if (nbManches[j] === 0) return;
      if (brut[j] > meilleur){ meilleur = brut[j]; vainqueurs = [j]; }
      else if (brut[j] === meilleur) vainqueurs.push(j);
    });
  }

  participants.forEach(function(j){
    // Pas de bonus au porteur dans un duel : huit partisans vaudraient plus
    // que la victoire.
    var bonus = estrades ? 0 : (Number(E.reglages.bonusPorteur)||0) * (compteAffilies[j]||0);
    parJoueur[j] = { pts: nbManches[j] ? arrondir((brut[j] + bonus) * poids) : null,
                     brut: brut[j], bonus: bonus, manches: nbManches[j],
                     role:"joue", porteur:null, pariSur:null, pariGagne:false, gainPari:0 };
  });

  // Encourager, c'est partager le sort de son joueur : le score entier, quel
  // que soit le taux d'héritage réglé pour les affiliations ordinaires.
  var taux = estrades ? 1 : (Number(E.reglages.tauxHeritage)||0) / 100;
  Object.keys(ep.affiliations || {}).forEach(function(aff){
    var port = ep.affiliations[aff];
    if (!trouverJoueur(aff)) return;
    var src = brut[port] || 0;
    var ok = (nbManches[port] || 0) > 0;
    parJoueur[aff] = { pts: ok ? arrondir(src * taux * poids) : null,
                       brut: src, bonus:0, manches:0,
                       role:"suit", porteur:port, pariSur:null, pariGagne:false, gainPari:0 };
  });

  // Passer son tour vaut la moitié de ce que le jeu pouvait rapporter, sur
  // les manches vraiment jouées. Toujours arrondi vers le bas, même quand le
  // reste se compte en dixièmes : c'est la règle, pas un affichage.
  if (ep.cumul === "moyenne" && manches.length) sommet = sommet / manches.length;
  (ep.abstentions || []).forEach(function(j){
    if (!trouverJoueur(j) || parJoueur[j]) return;
    parJoueur[j] = { pts: classee ? moitie(sommet * poids) : null, brut:0, bonus:0, manches:0,
                     role:"abstient", porteur:null, pariSur:null, pariGagne:false, gainPari:0 };
  });

  // Les paris s'ajoutent par-dessus le rôle, quel qu'il soit. Dans un duel,
  // le pari et le camp sont une seule et même chose : rien à ajouter.
  if (E.reglages.parisActifs && !estrades){
    Object.keys(ep.paris || {}).forEach(function(jid){
      if (!trouverJoueur(jid)) return;
      var mise = ep.paris[jid];
      if (!parJoueur[jid])
        parJoueur[jid] = { pts:null, brut:0, bonus:0, manches:0, role:"parie",
                           porteur:null, pariSur:mise, pariGagne:false, gainPari:0 };
      parJoueur[jid].pariSur = mise;
      if (!classee) return;
      var gagne = vainqueurs.indexOf(mise) !== -1;
      parJoueur[jid].pariGagne = gagne;
      parJoueur[jid].gainPari = gagne ? (Number(E.reglages.gainPari)||0) : 0;
      parJoueur[jid].pts = arrondir((parJoueur[jid].pts || 0) + parJoueur[jid].gainPari);
    });
  }

  return { parJoueur: parJoueur, classee: classee, vainqueurs: vainqueurs, manches: manches.length };
}

function totaux(exclureId){
  var t = {};
  E.joueurs.forEach(function(j){ t[j.id] = { total:0, detail:{} }; });
  E.epreuves.forEach(function(ep){
    if (exclureId && ep.id === exclureId) return;
    var r = calculerEpreuve(ep);
    Object.keys(r.parJoueur).forEach(function(jid){
      var v = r.parJoueur[jid];
      if (!t[jid]) return;
      t[jid].detail[ep.id] = v;
      if (typeof v.pts === "number") t[jid].total += v.pts;
    });
  });
  Object.keys(t).forEach(function(k){ t[k].total = arrondir(t[k].total); });
  return t;
}

/* Critères de départage, dans l'ordre où on les applique. */
var DEPARTAGES = [
  { cle:"victoires", long:"aux jeux gagnés",            court:"jeux gagnés" },
  { cle:"meilleur",  long:"à la meilleure manche",      court:"meilleure manche" },
  { cle:"joues",     long:"au nombre de jeux disputés", court:"jeux disputés" }
];

function criteresTous(exclureId){
  var c = {};
  E.joueurs.forEach(function(j){ c[j.id] = { victoires:0, meilleur:0, joues:0 }; });
  E.epreuves.forEach(function(x){
    if (exclureId && x.id === exclureId) return;
    var r = calculerEpreuve(x);
    // Gagner une main de UNO ne départage pas une soirée.
    if (!x.petit) r.vainqueurs.forEach(function(v){ if (c[v]) c[v].victoires++; });
    Object.keys(r.parJoueur).forEach(function(jid){
      if (!c[jid]) return;
      var v = r.parJoueur[jid];
      if (v.pts === null) return;
      if (v.pts > c[jid].meilleur && v.role !== "abstient") c[jid].meilleur = v.pts;
      if (v.role === "joue") c[jid].joues++;
    });
  });
  return c;
}

function classement(exclureId){
  var t = totaux(exclureId);
  var c = criteresTous(exclureId);
  var out = E.joueurs.map(function(j){
    return { joueur:j, total:t[j.id].total, detail:t[j.id].detail, crit:c[j.id], departage:null };
  }).sort(function(a,b){
    if (b.total !== a.total) return b.total - a.total;
    for (var i=0;i<DEPARTAGES.length;i++){
      var k = DEPARTAGES[i].cle;
      if (b.crit[k] !== a.crit[k]) return b.crit[k] - a.crit[k];
    }
    return a.joueur.nom.localeCompare(b.joueur.nom, "fr");
  });
  // On dit pourquoi, sinon le salon croit à un tri au hasard.
  for (var i=0; i<out.length-1; i++){
    if (out[i].total !== out[i+1].total) continue;
    var motif = null;
    for (var k=0; k<DEPARTAGES.length; k++){
      var cle = DEPARTAGES[k].cle;
      if (out[i].crit[cle] !== out[i+1].crit[cle]){ motif = DEPARTAGES[k]; break; }
    }
    out[i].departage = { sur: out[i+1].joueur.nom,
                         long: motif ? motif.long : "par ordre alphabétique, faute de mieux",
                         court: motif ? motif.court : "ex æquo" };
  }
  return out;
}

/* Classement d'honneur, à la moyenne par jeu où le joueur a marqué.
   Celui qui arrive au troisième jeu ne peut plus rattraper le cumul : exact,
   et socialement désastreux. À la moyenne il reste comparable. Le vainqueur
   de la soirée reste celui du cumul — ceci ne décide de rien.
   Un jeu où le joueur n'a rien touché (porteur sans rang, par exemple) ne
   compte pas : on ne lui fait pas payer l'abandon d'un autre. */
function classementMoyenne(){
  return classement().map(function(r){
    var n = 0, somme = 0;
    E.epreuves.forEach(function(ep){
      var d = r.detail[ep.id];
      // Un bonus de trois points n'est pas une performance : il se compte au
      // cumul, mais il ferait chuter la moyenne de qui ose y jouer.
      if (!d || typeof d.pts !== "number" || ep.petit) return;
      n++; somme += d.pts;
    });
    return { joueur:r.joueur, jeux:n, total:r.total,
             moyenne: n ? arrondir(somme / n) : null };
  }).sort(function(a,b){
    var ma = a.moyenne === null ? -1 : a.moyenne, mb = b.moyenne === null ? -1 : b.moyenne;
    if (mb !== ma) return mb - ma;
    if (b.jeux !== a.jeux) return b.jeux - a.jeux;
    return a.joueur.nom.localeCompare(b.joueur.nom, "fr");
  });
}

function arrondir(n){
  var d = Math.max(0, Math.min(3, Number(E.reglages.decimales) || 0));
  var f = Math.pow(10, d);
  return Math.round(n * f) / f;
}
function fmt(n){
  if (n === null || n === undefined) return "—";
  var d = Math.max(0, Math.min(3, Number(E.reglages.decimales) || 0));
  return Number(n).toFixed(d).replace("-", "\u2212");
}
