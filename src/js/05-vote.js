/* ==========================================================================
   5 sexies. ON JOUE À QUOI ?
   Entre deux parties, trois jeux du programme se présentent et chacun touche le
   sien. Le vote éclaire Fred, il ne décide pas : c'est lui qui choisit, même
   contre la majorité, et sans avoir à attendre tout le monde.
   Une voix ne vaut aucun point et n'inscrit personne à la partie.
   ========================================================================== */
var CHOIX_VOTE = 3;
var votant = null;       // à l'écran principal, celui dont on note le vote

function normaliserVote(v){
  if (!v || !Array.isArray(v.choix)) return null;
  return { choix:v.choix.map(String), voix:v.voix && typeof v.voix === "object" ? Object.assign({}, v.voix) : {} };
}
// Ceux qui tentent le plus de monde d'abord, puis l'ordre du programme. Un
// défi ne se met pas aux voix : deux personnes se le sont déjà promis.
function candidatsVote(){
  return E.epreuves.map(function(x, i){ return { x:x, i:i }; }).filter(function(o){ return o.x.statut === "a_venir" && !o.x.defi; })
    .sort(function(a, b){ return interesses(b.x).length - interesses(a.x).length || a.i - b.i; }).map(function(o){ return o.x; });
}
function entreDeuxJeux(){ return !E.epreuves.some(function(x){ return x.statut === "declarations" || x.statut === "en_jeu"; }); }
function peutVoter(){ return entreDeuxJeux() && presents().length > 1 && candidatsVote().length > 1; }
// Les jeux encore à départager ; vide quand il n'y a pas de vote.
function choixDuVote(){
  if (!E.vote || !entreDeuxJeux()) return [];
  var l = E.vote.choix.map(ep).filter(function(x){ return x && x.statut === "a_venir"; });
  return l.length > 1 ? l : [];
}
function lancerVote(){
  if (!peutVoter()) return "Il faut au moins deux jeux à venir, et aucune partie en cours.";
  E.vote = { choix:candidatsVote().slice(0, CHOIX_VOTE).map(function(x){ return x.id; }), voix:{} };
  return null;
}
function voter(j, k){
  var l = choixDuVote();
  if (!l.length) return "Le vote est terminé.";
  if (!l.some(function(x){ return x.id === k; })) return "Ce jeu n'est plus proposé. Choisis-en un autre.";
  E.vote.voix[j] = k;
  return null;
}
function voixPour(k){ return E.joueurs.filter(function(j){ return E.vote && E.vote.voix[j.id] === k; }).map(function(j){ return j.id; }); }
function sansVoix(){
  var l = choixDuVote();
  return presents().filter(function(j){ return !l.some(function(x){ return x.id === E.vote.voix[j.id]; }); });
}
// En tête, ou rien tant que c'est égal : la télé n'invente pas de gagnant.
function meneurVote(){
  var l = choixDuVote().map(function(x){ return { k:x.id, n:voixPour(x.id).length }; }).sort(function(a, b){ return b.n - a.n; });
  return l.length && l[0].n > l[1].n ? l[0].k : null;
}
// Le prochain qui n'est pas déjà proposé prend sa place, et ses voix tombent.
function remplacerChoix(k){
  var i = E.vote ? E.vote.choix.indexOf(k) : -1, l = candidatsVote().map(function(x){ return x.id; });
  if (i === -1) return;
  for (var n = 1, d = l.indexOf(k); n < l.length; n++){
    var q = l[(d + n) % l.length];
    if (E.vote.choix.indexOf(q) !== -1) continue;
    E.vote.choix[i] = q;
    Object.keys(E.vote.voix).forEach(function(j){ if (E.vote.voix[j] === k) delete E.vote.voix[j]; });
    return;
  }
}
/* C'est décidé : le jeu passe devant les autres et s'ouvre aussitôt, pour que
   le salon enchaîne. Un petit jeu n'a pas de déclarations, on choisit d'abord
   qui joue. */
function retenirVote(x){
  if (!x || x.statut !== "a_venir") return;
  E.epreuves.splice(E.epreuves.indexOf(x), 1);
  for (var i = 0; i < E.epreuves.length && E.epreuves[i].statut !== "a_venir"; i++);
  E.epreuves.splice(i, 0, x);
  E.vote = null;
  if (!x.petit) ouvrirDeclarations(x);
}

/* --- À l'écran principal --------------------------------------------------- */
function blocVote(){
  var l = choixDuVote();
  if (!l.length) return !peutVoter() ? "" :
    '<button class="carte appel-vote" data-act="vote-lancer"><span class="trio-images">'+candidatsVote().slice(0, CHOIX_VOTE).map(function(x){ return balise(x); }).join("")+'</span>'+
      '<span class="t"><b>On joue à quoi ?</b><span class="petit sourdine">Faites voter tout le monde</span></span></button>';
  var tete = meneurVote(), attend = sansVoix(), autres = candidatsVote().length > l.length;
  if (votant && !trouverJoueur(votant)) votant = null;
  return '<div class="carte vote"><div class="rangee entre"><h3>On joue à quoi ?</h3><button class="btn mini lien" data-act="vote-fermer">Annuler le vote</button></div>'+
    '<div class="choix-vote">'+l.map(function(x){ return '<div class="un-choix'+(tete === x.id ? ' tete' : '')+'">'+
      tuileVote(x, votant ? 'data-act="vote-pour" data-ep="'+x.id+'"' : '')+
      '<button class="btn'+(tete === x.id ? ' primaire' : '')+'" data-act="vote-retenir" data-ep="'+x.id+'">On joue à ça</button>'+
      (autres ? '<button class="btn mini lien" data-act="vote-autre" data-ep="'+x.id+'">Un autre jeu</button>' : '')+'</div>'; }).join("")+'</div>'+
    '<div class="etiq" style="margin:14px 0 8px">'+(votant ? 'Touchez le jeu '+esc(deNom(nomDe(votant))) : attend.length ? 'On attend' : 'Tout le monde a voté')+'</div>'+
    '<div class="puces">'+(votant ? [trouverJoueur(votant)] : attend).map(function(j){
      return '<button class="puce-envie'+(votant === j.id ? ' actif' : '')+'" data-act="vote-qui" data-j="'+j.id+'" aria-pressed="'+(votant === j.id)+'">'+jeton(j.id)+esc(j.nom)+'</button>'; }).join("")+'</div></div>';
}
function tuileVote(x, attributs){
  var v = voixPour(x.id), b = attributs ? 'button' : 'div';
  return '<'+b+' class="tuile-vote" '+attributs+'><span class="v">'+balise(x)+(v.length ? '<b class="compte-voix">'+v.length+'</b>' : '')+'</span><b class="nm">'+esc(x.nom)+'</b>'+
    '<span class="visages">'+v.map(function(j){ return jeton(j); }).join("")+'</span></'+b+'>';
}

/* --- Sur le téléphone et à la télé ------------------------------------------ */
function telVote(moi){
  var l = choixDuVote();
  if (!l.length || tel.enFile || tel.etat === "absent") return "";
  var mien = E.vote.voix[moi.id];
  return entete("À toi", "On joue à quoi ?")+'<div class="tel-grille" id="decide-vote">'+l.map(function(x){
    var n = voixPour(x.id).length, cle = "vote"+x.id;
    return '<button class="tel-choix voter'+(mien === x.id ? ' actif' : '')+(tel.envoi === cle ? ' envoi' : '')+'" data-tel="vote" data-ep="'+esc(x.id)+'" data-cle="'+esc(cle)+'" aria-pressed="'+(mien === x.id)+'">'+
      balise(x)+'<span class="t"><b>'+esc(x.nom)+'</b><span>'+(n ? pluriel(n, "vote") : "Pas encore de vote")+'</span></span>'+(mien === x.id ? '<span class="coche" aria-hidden="true">&#10003;</span>' : '')+'</button>'; }).join("")+'</div>';
}
function tvVote(){
  var tete = meneurVote(), attend = sansVoix();
  return '<div class="tv-duel trois tv-vote">'+choixDuVote().map(function(x){
      return '<div class="tv-camp'+(tete === x.id ? ' devant' : '')+'">'+tuileVote(x, '')+'</div>'; }).join("")+'</div>'+
    '<div class="tv-consigne"><b>Votez'+(SERVEUR ? ' sur votre téléphone' : '')+'.</b> <span class="sourdine">'+
      (attend.length ? 'On attend '+esc(enumerer(attend.map(function(j){ return j.nom; })))+'.' : 'Tout le monde a voté.')+'</span></div>';
}
