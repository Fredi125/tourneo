/* ==========================================================================
   5 bis. LES DÉFIS
   « Toi, moi, Tekken. » Quelqu'un en défie un autre ; s'il accepte, le duel
   entre au programme et le salon monte dans les estrades. Trois garde-fous,
   dans cet ordre d'importance :
     - refuser ne coûte rien : la télé n'annonce que les défis relevés, et
       celui qui passe son tour n'est pas relancé par la même personne ;
     - un défi vaut la moitié d'un jeu et chacun en lance deux au plus, sinon
       deux acharnés décideraient de la soirée à eux seuls ;
     - pas de nouveau défi sous le sceau : ajouter un jeu repousserait la fin
       et rouvrirait le classement qu'on vient de cacher.
   ========================================================================== */
var DEFIS_PAR_JOUEUR = 2;
var POIDS_DEFI = 0.5;
// Toujours possibles, même au milieu du salon et sans rien brancher.
var DEFIS_SANS_MATERIEL = [
  { nom:"Bras de fer",             icone:"poing",   teinte:"#E0731A", image:"" },
  { nom:"Roche-papier-ciseaux",    icone:"pion",    teinte:"#2F7FD1", image:"" }
];

// On ne propose que ce que la maison possède : les jeux de la soirée.
function jeuxDefiables(){
  var vus = {}, out = [];
  E.epreuves.filter(function(x){ return !x.defi; }).concat(DEFIS_SANS_MATERIEL).forEach(function(x){
    var k = cleNom(x.nom);
    if (vus[k]) return;
    vus[k] = 1;
    out.push({ nom:x.nom, icone:x.icone, teinte:x.teinte, image:x.image || "", ecran:x.ecran || "" });
  });
  return out;
}
function defi(did){ return E.defis.filter(function(d){ return d.id === did; })[0] || null; }
function defisEnAttente(){ return E.defis.filter(function(d){ return d.statut === "lance"; }); }
function defisLances(j){
  return E.epreuves.filter(function(x){ return x.defi && x.defi.de === j; }).length +
         defisEnAttente().filter(function(d){ return d.de === j; }).length;
}

// Ce qui ferme les défis à tout le monde.
function defisFermes(){
  if (estAveugle()) return "Le classement est scellé : plus de nouveaux défis ce soir.";
  if (prixVisibles()) return "Les prix sont remis : la soirée est jouée.";
  return null;
}
// Ce qui empêche une personne d'en lancer un de plus.
function refusLancer(de){
  var ferme = defisFermes();
  if (ferme) return ferme;
  if (defisEnAttente().some(function(d){ return d.de === de; })) return "Un défi à la fois : le précédent attend sa réponse.";
  if (defisLances(de) >= DEFIS_PAR_JOUEUR) return nomDe(de)+" a déjà lancé ses "+DEFIS_PAR_JOUEUR+" défis de la soirée.";
  return null;
}

function lancerDefi(de, a, nomJeu){
  var refus = refusLancer(de);
  if (refus) return refus;
  if (!trouverJoueur(de) || !trouverJoueur(a)) return "Il faut deux joueurs.";
  if (de === a) return "On ne se défie pas soi-même.";
  if (!estLa(a)) return nomDe(a)+" n'est pas là ce soir.";
  if (E.defis.some(function(d){ return d.de === de && d.a === a && d.statut === "refuse"; }))
    return nomDe(a)+" a déjà passé son tour ce soir.";
  if (defisEnAttente().some(function(d){ return d.de === a && d.a === de; }))
    return nomDe(a)+" a déjà lancé un défi à "+nomDe(de)+" : il attend sa réponse.";
  var jeu = jeuxDefiables().filter(function(g){ return g.nom === nomJeu; })[0];
  if (!jeu) return "Ce jeu n'est pas au programme.";
  E.defis.push({ id:id(), de:de, a:a, jeu:jeu.nom, statut:"lance", vu:false });
  return null;
}

// `qui` : celui qui répond depuis son téléphone. Absent quand c'est l'écran
// principal, qui parle pour les gens sans téléphone.
function repondreDefi(did, oui, qui){
  var d = defi(did);
  if (!d || d.statut !== "lance") return "Ce défi n'est plus en attente.";
  if (qui && d.a !== qui) return "Ce défi ne t'est pas adressé.";
  if (!oui){ d.statut = "refuse"; return null; }
  var ferme = defisFermes();
  if (ferme) return ferme;
  var jeu = jeuxDefiables().filter(function(g){ return g.nom === d.jeu; })[0] ||
            { nom:d.jeu, icone:"trophee", teinte:"#6D5BD0", image:"" };
  var x = normaliserEpreuve({
    id:id(), nom:"Défi : "+jeu.nom, icone:jeu.icone, teinte:jeu.teinte, image:jeu.image, ecran:jeu.ecran || "", blasonManuel:true,
    poids:POIDS_DEFI, places:2, envies:[d.de, d.a], defi:{ de:d.de, a:d.a }
  });
  // À chaud : il passe devant ce qui n'a pas commencé.
  var i = 0;
  while (i < E.epreuves.length && E.epreuves[i].statut !== "a_venir") i++;
  E.epreuves.splice(i, 0, x);
  E.defis = E.defis.filter(function(o){ return o.id !== did; });
  return null;
}
// Celui qui a lancé peut reprendre son défi, ou ranger une réponse négative.
// Le refus reste en mémoire : non, c'est non.
function retirerDefi(did, qui){
  var d = defi(did);
  if (!d) return null;
  if (qui && d.de !== qui) return "Ce défi n'est pas le tien.";
  if (d.statut === "refuse") d.vu = true;
  else E.defis = E.defis.filter(function(o){ return o.id !== did; });
  return null;
}
function affiche(x){ return nomDe(x.defi.de)+" contre "+nomDe(x.defi.a); }
