/* ==========================================================================
   5 ter. LA PHASE PRÉPARATOIRE
   Avant la soirée, chacun propose des jeux, dit s'il les apporte, et
   s'inscrit à ceux des autres. Une proposition est un jeu comme un autre,
   rangé dans `E.propositions` au lieu du programme : elle ne compte ni dans
   les jeux qui restent, ni sous le sceau, tant que Fred ne l'a pas retenue.
   Au début du premier jeu, la phase se ferme d'elle-même.
   ========================================================================== */
var PROPOSITIONS_PAR_JOUEUR = 5, LONGUEUR_JEU = 40;

function soireeCommencee(){ return E.epreuves.some(function(x){ return x.statut !== "a_venir"; }); }
function enPreparation(){ return E.preparation !== false && !soireeCommencee(); }
function proposition(pid){ return E.propositions.filter(function(x){ return x.id === pid; })[0] || null; }
// Ce à quoi on peut s'inscrire d'avance, au programme ou seulement proposé.
function jeuOuPropose(k){ return ep(k) || proposition(k); }
function jeuNomme(nom){
  var k = cleNom(nom);
  return E.propositions.concat(E.epreuves.filter(function(x){ return !x.defi; }))
    .filter(function(x){ return cleNom(x.nom) === k; })[0] || null;
}
function propositionsTriees(){
  return E.propositions.map(function(x, i){ return { x:x, i:i }; })
    .sort(function(a, b){ return b.x.envies.length - a.x.envies.length || a.i - b.i; })
    .map(function(o){ return o.x; });
}
function propositionsDe(j){
  return E.propositions.concat(E.epreuves).filter(function(x){ return x.propose === j; }).length;
}

// Le catalogue sait combien de places et de manches prend un jeu connu.
function jeuDepuisNom(nom, identite){
  var k = cleNom(nom), jeu = { id:identite || id(), nom:nom };
  PRESETS.forEach(function(f){
    f.jeux.forEach(function(g){
      if (cleNom(g.nom) !== k) return;
      jeu.nom = g.nom; jeu.icone = g.icone; jeu.teinte = f.teinte; jeu.poids = g.poids; jeu.places = g.places || 0; jeu.petit = g.petit || ""; jeu.equipes = g.equipes || 0;
      jeu.manches = [];
      for (var i=0;i<g.manches;i++) jeu.manches.push({ id:id(), rangs:{} });
    });
  });
  jeu.image = imageDuNom(jeu.nom); jeu.ecran = imageDuNom(jeu.nom, "e");
  return normaliserEpreuve(jeu);
}

function refusProposer(j, nom){
  if (soireeCommencee()) return "La soirée est commencée : on ne propose plus de jeux.";
  if (!enPreparation()) return "Les propositions sont fermées : le programme est fait.";
  if (!cleNom(nom)) return "Écris d'abord le nom d'un jeu.";
  // Déjà là : ce n'est pas un refus, c'est une inscription.
  if (!jeuNomme(nom) && propositionsDe(j) >= PROPOSITIONS_PAR_JOUEUR)
    return PROPOSITIONS_PAR_JOUEUR+" propositions par personne, c'est le maximum. Retires-en une pour faire de la place.";
  return null;
}
/* Proposer un jeu déjà là, c'est vouloir y jouer. Deux personnes ont souvent
   la même idée sans se voir, et une demande peut arriver deux fois. */
function proposer(j, nom, apporte, identite){
  nom = texteCourt(nom, LONGUEUR_JEU);
  var refus = refusProposer(j, nom);
  if (refus) return refus;
  var x = jeuNomme(nom);
  if (!x){
    x = jeuDepuisNom(nom, identite);
    x.propose = j;
    E.propositions.push(x);
  }
  if (x.envies.indexOf(j) === -1) x.envies.push(j);
  if (apporte) declarerApport(x, j, true);
  return null;
}
function declarerApport(x, j, oui){
  if (x.statut !== "a_venir") return "« "+x.nom+" » est déjà commencé.";
  x.apporte = x.apporte.filter(function(q){ return q !== j; });
  if (oui) x.apporte.push(j);
  return null;
}
// `qui` : celui qui retire sa propre idée. Absent quand c'est Fred qui écarte.
function retirerProposition(pid, qui){
  var x = proposition(pid);
  if (!x) return qui ? "Ce jeu est déjà au programme, ou retiré." : null;
  if (qui && x.propose !== qui) return "Ce n'est pas ta proposition.";
  if (qui && x.envies.concat(x.apporte).some(function(q){ return q !== qui; }))
    return "D'autres veulent y jouer : vois avec l'organisateur.";
  E.propositions = E.propositions.filter(function(o){ return o.id !== pid; });
  return null;
}
// Fred retient l'idée : elle entre au programme avec ses inscrits.
function retenirProposition(pid){
  var x = proposition(pid);
  if (!x) return;
  E.propositions = E.propositions.filter(function(o){ return o.id !== pid; });
  E.epreuves.push(x);
}
// Un joueur s'en va : ses idées restent si quelqu'un d'autre y tient.
function oublierJoueurDesPropositions(j){
  E.propositions.concat(E.epreuves).forEach(function(x){
    x.envies = x.envies.filter(function(q){ return q !== j; });
    x.apporte = x.apporte.filter(function(q){ return q !== j; });
    if (x.propose === j) x.propose = "";
  });
  E.propositions = E.propositions.filter(function(x){ return x.propose || x.envies.length || x.apporte.length; });
}

// Un jeu que Fred a choisi lui-même est chez lui. Un jeu proposé doit venir
// de quelque part, et c'est le genre de chose qu'on découvre trop tard.
function vientDailleurs(x){ return x.propose !== null || x.apporte.length > 0; }
function manqueApport(x){ return x.statut === "a_venir" && x.propose !== null && !x.apporte.length; }
function apportTexte(x, moi){
  var qui = x.apporte.filter(trouverJoueur);
  if (!qui.length) return "Personne ne l'apporte encore";
  if (moi && qui.indexOf(moi) !== -1){
    var autres = qui.filter(function(j){ return j !== moi; }).map(nomDe);
    return autres.length ? enumerer(["Toi"].concat(autres))+" l'apportez" : "Tu l'apportes";
  }
  return enumerer(qui.map(nomDe))+(qui.length > 1 ? " l'apportent" : " l'apporte");
}
function apportsDe(j){
  return E.epreuves.concat(E.propositions).filter(function(x){ return x.statut === "a_venir" && x.apporte.indexOf(j) !== -1; });
}

/* Des idées à toucher plutôt qu'à taper : ce qui ressemble à ce qu'on écrit,
   ou une par famille quand on n'a encore rien écrit. Un nom écrit au complet
   reste affiché, et un jeu déjà proposé aussi : une idée qui disparaît se lit
   « on ne connaît pas ce jeu ». */
function suggestionsJeux(debut){
  if (cleNom(debut)) return chercherJeux(debut).slice(0, 7).map(function(o){ return o.g.nom; });
  return PRESETS.map(function(f){ return f.jeux.filter(function(g){ return !jeuNomme(g.nom); })[0]; })
    .filter(Boolean).slice(0, 7).map(function(g){ return g.nom; });
}
