/* ==========================================================================
   10 quater. LES ÉQUIPES, À L'ÉCRAN PRINCIPAL
   ========================================================================== */
function carteEquipes(x){
  var h = teteJeu(x), res = calculerEpreuve(x), pleines = equipesPleines(x);
  if (x.statut === "declarations"){
    var sans = presents().filter(function(j){ return roleDans(x, j.id) === "absent"; });
    h += '<div class="equipes n'+x.equipes+'">'+lesEquipes(x).map(function(q){
        return '<section class="equipe e'+q.k+'"><h3>'+esc(q.titre)+'</h3><div class="envies">'+(q.membres.length ? q.membres.map(function(j){
          return '<button class="puce-envie" data-act="equipe-bouge" data-ep="'+x.id+'" data-j="'+j+'" aria-label="Changer '+esc(nomDe(j))+' d\'équipe">'+jeton(j)+esc(nomDe(j))+'</button>'; }).join("")
          : '<span class="petit sourdine">Personne encore</span>')+'</div></section>'; }).join("")+'</div>'+
      '<p class="petit sourdine" style="margin:9px 0 14px">Touchez quelqu\'un pour le changer d\'équipe. Les autres encouragent une équipe et touchent ses points.</p>'+
      '<div class="pile">'+autourDe(x).map(function(j){ return carteDeclaration(x, j); }).join("")+'</div>'+blocSansCamp(x, sans);
    return h + '<div class="rangee" style="gap:9px;margin-top:14px;flex-wrap:wrap">'+
      '<button class="btn primaire" data-act="lancer" data-ep="'+x.id+'"'+(pleines.length < 2 ? ' disabled' : '')+'>Verrouiller et lancer</button>'+
      '<button class="btn lien" data-act="statut" data-ep="'+x.id+'" data-val="a_venir">Rouvrir la préparation</button></div></div>';
  }

  var iM = indexManche(x), m = x.manches[iM];
  h += ligneMarqueur(x)+blocManches(x, iM)+'<div class="question-petit">'+(pleines.length === 2 ? "Qui a gagné ?" : "Touchez dans l'ordre.")+'</div>'+
    '<div class="equipes n'+pleines.length+'">'+pleines.map(function(q){
      var r = rangEquipe(x, m, q.k), v = res.parJoueur[q.membres[0]];
      return '<button class="equipe tuile e'+q.k+(r === 1 ? ' gagne' : '')+'" data-act="equipe-rang" data-ep="'+x.id+'" data-k="'+q.k+'" aria-pressed="'+(r > 0)+'">'+
        '<span class="badge-rang'+(r ? '' : ' creux')+'">'+(r || "&#8212;")+'</span><span class="t"><b>'+esc(q.titre)+'</b><span class="visages">'+
        q.membres.map(function(j){ return jeton(j); }).join("")+'</span></span>'+(v && v.pts !== null ? '<span class="chiffre">'+fmt(v.pts)+'</span>' : '')+'</button>'; }).join("")+'</div>';
  if (!mancheClassee(m)) h += '<button class="btn mini" style="margin-top:10px" data-act="equipe-egalite" data-ep="'+x.id+'">Match nul</button>';
  return h + blocSuiveurs(x, res) + blocPassent(x, res) + blocCloture(x, res, iM) + '</div>';
}
// Pour les réglages d'un jeu : chacun pour soi, ou combien d'équipes.
function choixEquipes(x){
  var fige = x.statut === "en_jeu" || x.statut === "terminee";
  return '<div class="champ"><span class="nom">En équipes ?</span><div class="puces-cat">'+[0, 2, 3, 4].map(function(n){
    return '<button class="puce-cat'+(Number(x.equipes) === n ? ' actif' : '')+'" data-act="ep-equipes" data-ep="'+x.id+'" data-v="'+n+'" aria-pressed="'+(Number(x.equipes) === n)+'"'+(fige ? ' disabled' : '')+'>'+
      (n ? n+' équipes' : 'Chacun pour soi')+'</button>'; }).join("")+'</div></div>';
}
