/* ==========================================================================
   5 octies. NOTER LES RÉSULTATS
   À l'écran principal, ou au téléphone de la personne à qui Fred les confie
   (`E.marqueur`). Les deux passent par ici : une seule façon de classer. Le
   téléphone demande, l'écran principal applique ; il n'écrit jamais lui-même.
   ========================================================================== */
function reindexerRangs(m){
  var cl = Object.keys(m.rangs).filter(function(j){ return m.rangs[j] > 0; })
                 .sort(function(a,b){ return m.rangs[a] - m.rangs[b]; });
  var neuf = {}, precedent = null, courant = 0;
  cl.forEach(function(j){
    if (m.rangs[j] !== precedent){ courant++; precedent = m.rangs[j]; }
    neuf[j] = courant;
  });
  m.rangs = neuf;
}
function prochainRangLibre(m){
  var pris = Object.keys(m.rangs).map(function(k){ return m.rangs[k]; }).filter(function(r){ return r>0; });
  return pris.length ? Math.max.apply(null, pris) + 1 : 1;
}
function classerLesAutres(x, m){
  var k = prochainRangLibre(m);
  x.participants.forEach(function(q){ if (!m.rangs[q] && !estParti(q)) m.rangs[q] = k; });
}
function matchNul(x, m){ x.participants.forEach(function(q){ m.rangs[q] = 1; }); }

/* Quelqu'un est-il déjà noté dans cette manche ? À deux équipes, seule la
   gagnante l'est : l'autre porte un 2 que personne n'a touché. */
function estNote(x, m, p){
  if (x.petit) return estTouche(x, m, p);
  if (!enEquipes(x)) return m.rangs[p] > 0;
  var r = rangEquipe(x, m, equipeDe(x, p));
  return equipesPleines(x).length === 2 ? r === 1 && !memeRang(x, m) : r > 0;
}
// Comme un bouton : noter qui ne l'est pas, ou effacer qui l'est.
function basculerNote(x, m, p, egal){
  if (x.petit) toucherPetit(x, m, p);
  else if (enEquipes(x)) classerEquipe(x, m, equipeDe(x, p));
  else if (m.rangs[p]){ delete m.rangs[p]; reindexerRangs(m); }
  else m.rangs[p] = Math.max(1, prochainRangLibre(m) - (egal ? 1 : 0));
}

/* --- Clôturer -------------------------------------------------------------- */
// Une course oubliée ne se voit plus une fois le jeu replié.
function direManchesVides(x){
  var l = x.petit ? [] : manchesSansResultat(x), n = l.length;
  return !n ? "" : (n > 1 ? "Les manches "+enumerer(l.map(function(q){ return q + 1; }))+" n'ont aucun résultat" : "La manche "+(l[0] + 1)+" n'a aucun résultat")+
    ".\n\nClôturer quand même ? Rien ne sera compté pour "+(n > 1 ? "elles" : "elle")+".";
}
// Clôturer avec un porteur sans rang condamne ses affiliés à zéro, sans que
// personne le voie passer.
function direOrphelins(x){
  var l = porteursSansRang(x);
  return !l.length ? "" : "Ces porteurs n'ont aucun rang : leurs affiliés ne marqueront rien.\n\n"+
    l.map(function(o){ return nomDe(o.porteur)+" porte "+o.affilies.map(nomDe).join(", "); }).join("\n")+"\n\nClôturer quand même ?";
}
function cloturer(x){
  x.statut = "terminee";
  E.compteurFin = (E.compteurFin||0) + 1;
  x.rangFin = E.compteurFin;
  // Corriger un vieux résultat le refait passer en dernier pour la
  // télé, mais ne réécrit pas l'histoire de la soirée.
  if (!x.ordre) x.ordre = E.compteurFin;
  if (E.reglages.chronoActif && x.debutA && !x.finA) x.finA = Date.now();
}
function rouvrirResultats(x){ x.statut = "en_jeu"; if (E.reglages.chronoActif) x.finA = 0; }
function dernierClos(){
  return E.epreuves.filter(function(x){ return x.statut === "terminee"; }).sort(function(a, b){ return (b.rangFin||0) - (a.rangFin||0); })[0] || null;
}

/* --- La personne de confiance ----------------------------------------------- */
function marqueur(){ return trouverJoueur(E.marqueur) || null; }
function estMarqueur(j){ return !!j && E.marqueur === j && !!trouverJoueur(j); }
function confierResultats(j){ E.marqueur = j && estLa(j) ? j : ""; }

/* Une demande du téléphone qui note. Elle dit ce qu'elle veut — noté, ou pas —
   et sur quelle manche, par son étiquette : partie deux fois ou en retard d'un
   geste, elle ne défait rien et ne se trompe pas de manche. C'est aussi ce que
   le téléphone pose sur sa propre copie en attendant la réponse.
   Retourne null, ou le motif du refus. */
var NOTES = ["note", "note-egal", "note-retire", "note-autres", "note-vider", "note-partie", "note-fin", "note-corriger"];
function noterResultat(x, quoi, p, val){
  var k, m;
  if (quoi === "note-corriger"){
    if (x.statut === "en_jeu") return null;
    if (x !== dernierClos()) return "Seul le dernier jeu terminé se corrige d'ici. Vois avec l'organisateur.";
    rouvrirResultats(x);
    return null;
  }
  if (x.statut === "terminee") return quoi === "note-fin" ? null : "Ce jeu est déjà terminé.";
  if (x.statut !== "en_jeu") return "Cette partie n'est pas commencée.";
  if (quoi === "note-fin"){
    if (!calculerEpreuve(x).classee) return "Note d'abord un résultat.";
    // Le téléphone a déjà demandé, sauf si quelque chose a changé entre-temps.
    if (val !== "1" && (direManchesVides(x) || direOrphelins(x))) return "Il manque un résultat. Regarde, puis réessaie.";
    cloturer(x);
    return null;
  }
  if (quoi === "note-partie"){
    if (!x.petit) return "Ce jeu a un nombre de manches fixe.";
    if (!mancheClassee(x.manches[x.manches.length - 1])) return null;    // elle attend déjà
    x.manches.push({ id:id(), rangs:{} });
    return null;
  }
  k = x.manches.map(function(q){ return q.id; }).indexOf(val);
  if (k === -1) return "Cette manche n'existe plus.";
  m = x.manches[k];
  if (quoi === "note-vider"){ m.rangs = {}; return null; }
  if (quoi === "note-autres"){
    if (x.petit) return "Touche plutôt "+(x.petit === "gagnant" ? "qui a gagné." : "qui a perdu.");
    if (enEquipes(x)) matchNul(x, m); else classerLesAutres(x, m);
    return null;
  }
  if (x.participants.indexOf(p) === -1 || !trouverJoueur(p)) return "Cette personne ne joue pas cette partie.";
  if (estNote(x, m, p) !== (quoi === "note-retire")) return null;
  basculerNote(x, m, p, quoi === "note-egal");
  return null;
}
