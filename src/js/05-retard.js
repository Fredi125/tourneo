/* ==========================================================================
   5 quindecies. ARRIVER EN RETARD
   Trois jeux sont joués, et quelqu'un arrive avec zéro. Fred peut lui compter
   ce qu'il aurait eu en passant son tour : la moitié des points, rien pour les
   petits jeux. Seulement les jeux finis avant son premier vrai choix, et
   seulement par Fred : le résultat est connu, mais cette moitié-là ne dépend
   d'aucun résultat, donc personne n'y gagne à l'avoir attendu.
   ========================================================================== */
function jeuxManques(jid){
  if (!E.reglages.abstentionActive || !estLa(jid) || !epreuvesRestantes() || E.prixRemis) return [];
  var finis = E.epreuves.filter(function(x){ return x.statut === "terminee"; })
    .sort(function(a, b){ return (a.ordre || a.rangFin || 0) - (b.ordre || b.rangFin || 0); }), manques = [];
  for (var i=0; i<finis.length; i++){
    var x = finis[i], role = roleDans(x, jid);
    if (role === "joue" || role === "suit" || x.paris[jid]) break;          // dès là, cette personne y était
    if (role === "absent" && !x.petit && calculerEpreuve(x).classee) manques.push(x);
  }
  return manques;
}
function pointsRetard(jid){
  return arrondir(jeuxManques(jid).reduce(function(s, x){
    return s + calculerEpreuve(Object.assign({}, x, { abstentions:x.abstentions.concat(jid) })).parJoueur[jid].pts; }, 0));
}
function compterRetard(jid){ jeuxManques(jid).forEach(function(x){ x.abstentions.push(jid); }); }
function boutonRetard(j){
  var l = jeuxManques(j.id);
  return !l.length ? "" : '<button class="btn mini retard" data-act="retard" data-j="'+j.id+'">'+
    (l.length > 1 ? "Compter les "+l.length+" jeux manqués" : "Compter le jeu manqué")+'<b>+'+fmt(pointsRetard(j.id))+'</b></button>';
}
