/* ==========================================================================
   5 nonies. DEUX TABLES À LA FOIS
   Pendant que quatre personnes jouent à Catan, les autres ouvrent autre chose.
   Il suffit alors de savoir qui est pris. Rien n'est interdit : suivre ou
   miser ailleurs rapporte comme d'habitude, et on joue aux deux si on y tient.
   ========================================================================== */
// Une partie dont tout est noté ne retient plus personne, même pas clôturée :
// Fred ouvre souvent la suivante avant de fermer celle d'avant.
function toutNote(x){ return x.manches.every(function(m){ return manchePleine(x, m); }); }
function tableDe(j, sauf){
  return E.epreuves.filter(function(x){
    return x !== sauf && x.statut === "en_jeu" && x.participants.indexOf(j) !== -1 && !toutNote(x); })[0] || null;
}
function joueursLibres(){ return E.joueurs.filter(function(j){ return !tableDe(j.id); }); }
// « Marie et Luc jouent déjà : Catan »
function direPris(l, sauf){
  var par = {}, ordre = [];
  l.forEach(function(j){
    var x = tableDe(j, sauf);
    if (!x) return;
    if (!par[x.id]){ par[x.id] = []; ordre.push(x); }
    par[x.id].push(nomDe(j));
  });
  return ordre.map(function(x){ return enumerer(par[x.id])+(par[x.id].length > 1 ? " jouent" : " joue")+" déjà : "+x.nom; }).join(" ; ");
}
function marquePris(j, sauf){
  var x = tableDe(j, sauf);
  return x ? '<span class="pastille etat en_jeu pris">joue : '+esc(x.nom)+'</span>' : '';
}

/* Un petit jeu n'a pas d'inscriptions : vouloir y jouer, c'est y être. Qui est
   ailleurs n'y est donc pas, sauf si Fred le touche exprès. */
var quandMeme = {};      // { "jeu|joueur": true } — à l'écran seulement, jamais gardé
function quiLance(x){
  return x.envies.filter(function(j){ return trouverJoueur(j) && (!tableDe(j, x) || quandMeme[x.id+"|"+j]); });
}
function basculerEnvie(x, j){
  var oui = (x.petit ? quiLance(x) : x.envies).indexOf(j) === -1;
  if (oui && x.petit && tableDe(j, x)) quandMeme[x.id+"|"+j] = true; else delete quandMeme[x.id+"|"+j];
  return declarerEnvie(x, j, oui);
}
