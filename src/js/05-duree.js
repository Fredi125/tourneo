/* ==========================================================================
   5 duodecies. COMBIEN DE TEMPS
   Est-ce que ça rentre dans la soirée ? Chaque jeu du catalogue sait combien
   dure une manche (`minutes`) ; on additionne, pauses comprises. C'est une
   estimation, et elle se dit comme telle : au quart d'heure, jamais à la minute.
   Pour Fred seulement : annoncer une heure de fin aux invités serait la promettre.
   ========================================================================== */
var PAUSE = 10, PAUSE_PETIT = 5;       // entre deux jeux : on ouvre, on se lève, on rebranche
var MINUTES_INCONNU = 30;              // un jeu inventé par la gang
var MANCHE_COURTE = 25;                // au-delà, on ne refait pas un tour pour ceux qui attendent

function jeuConnu(nom){
  var f = familleDuNom(String(nom).replace(/^Défi : /, ""));
  return f ? catalogue().filter(function(o){ return o.cle === f.cle; })[0].g : null;
}
function minutesPropres(v){ v = Number(v) || 0; return v > 0 ? Math.min(600, v) : 0; }
/* Une manche de ce jeu-ci. Huit personnes et quatre manettes : elle se joue en
   deux tours. `x.minutes`, posé par Fred, l'emporte sur tout ça. */
function minutesManche(x){
  var g = jeuConnu(x.nom);
  return x.minutes || (g ? g.minutes * toursManche(x, g) : x.defi ? 5 : x.petit ? 15 : MINUTES_INCONNU);
}
function toursManche(x, g){
  var n = x.statut === "a_venir" ? interesses(x).length : x.participants.length, max = g.joueurs[1];
  return !max || n <= max || x.places || enEquipes(x) || g.minutes > MANCHE_COURTE ? 1 : Math.min(3, Math.ceil(n / max));
}
function dureeJeu(x){ return minutesManche(x) * Math.max(1, x.manches.length); }
// Ce qu'il en reste : les manches notées sont faites, celle qui court est entamée.
function resteJeu(x, ici){
  if (x.statut === "terminee") return 0;
  var une = minutesManche(x), aFaire = x.manches.filter(function(m){ return !manchePleine(x, m); }).length;
  if (x.statut !== "en_jeu") return dureeJeu(x);
  var ecoule = x.debutA ? (ici - x.debutA) / 60000 - (x.manches.length - aFaire) * une : 0;
  return aFaire ? aFaire * une - Math.max(0, Math.min(une * .9, ecoule)) : 0;
}

/* { jeux, minutes, debut, fin }, ou rien quand il n'y a plus rien à attendre.
   Les parties en cours se jouent en même temps : c'est la plus longue qui compte. */
function dureeSoiree(ici){
  ici = ici || Date.now();
  var restent = E.epreuves.filter(function(x){ return x.statut !== "terminee"; }), enCours = 0, suite = 0, attend = false;
  if (!restent.length || E.prixRemis) return null;
  restent.forEach(function(x){
    if (x.statut === "en_jeu"){ enCours = Math.max(enCours, resteJeu(x, ici)); attend = true; return; }
    suite += dureeJeu(x) + (attend ? (x.petit ? PAUSE_PETIT : PAUSE) : 0);
    attend = true;
  });
  var minutes = enCours + suite, d = dateDe(E.quand), commence = soireeCommencee(), debut = null;
  if (commence) debut = ici;
  else if (d && joursAvant(E.quand, new Date(ici)) >= 0) debut = Math.max(d.getTime(), ici);
  return { jeux:restent.length, minutes:minutes, debut:debut, commence:commence,
           fin:debut === null ? null : new Date(Math.round((debut + (commence ? minutes : arrondiDuree(minutes)) * 60000) / 900000) * 900000) };
}
function arrondiDuree(m){ return m >= 55 ? Math.round(m / 15) * 15 : Math.max(5, Math.round(m / 5) * 5); }
// « 45 min », « 1 h 15 »
function direDuree(m){
  m = arrondiDuree(m);
  var h = Math.floor(m / 60), r = m % 60;
  return !h ? m+"\u00A0min" : h+"\u00A0h"+(r ? "\u00A0"+("0"+r).slice(-2) : "");
}
function direHeure(d){
  var h = d.getHours(), m = d.getMinutes();
  return !h && !m ? "minuit" : h+"\u00A0h"+(m ? "\u00A0"+("0"+m).slice(-2) : "")+(h && h < 6 ? " du matin" : "");
}
function direSoiree(ici){
  var s = dureeSoiree(ici);
  return !s ? "" : (s.commence ? "Il reste " : "")+pluriel(s.jeux, "jeu", "x")+", environ "+direDuree(s.minutes)+(s.fin ? ". Fin vers "+direHeure(s.fin) : "")+".";
}

/* --- À l'écran principal --------------------------------------------------
   Une bande : chaque jeu à sa couleur, large comme il est long. Le joué pâlit. */
function carteDuree(){
  if (!dureeSoiree()) return "";
  var ordre = ["terminee", "en_jeu", "declarations", "a_venir"];
  var l = E.epreuves.map(function(x, i){ return { x:x, i:i }; }).sort(function(a, b){
    return ordre.indexOf(a.x.statut) - ordre.indexOf(b.x.statut) || (a.x.ordre || 0) - (b.x.ordre || 0) || a.i - b.i; });
  return '<div class="carte mince duree"><strong data-duree>'+esc(direSoiree())+'</strong><div class="frise" aria-hidden="true">'+l.map(function(o){
      var x = o.x;
      return '<i class="'+x.statut+'" style="flex-grow:'+Math.round(dureeJeu(x))+';background:'+esc(x.teinte)+(estPale(x.teinte) ? ';color:var(--texte)' : '')+'" title="'+esc(x.nom)+' : '+direDuree(dureeJeu(x))+'">'+svgIcone(x.icone, 16)+'</i>'; }).join("")+'</div>'+
    (soireeCommencee() ? '' : '<span class="petit sourdine">Pauses comprises. La durée d\'un jeu se change dans son engrenage.</span>')+'</div>';
}
// L'heure avance même quand personne ne touche à rien.
function majDuree(){
  Array.prototype.forEach.call(document.querySelectorAll("[data-duree]"), function(el){ el.textContent = direSoiree(); });
}

// Par crans, sur la durée du jeu au complet : c'est comme ça qu'on y pense.
function pasDuree(x, sens){
  var t = arrondiDuree(dureeJeu(x)), pas = t + (sens < 0 ? -1 : 0) < 30 ? 5 : t + (sens < 0 ? -1 : 0) < 120 ? 15 : 30;
  x.minutes = minutesPropres(Math.max(5, Math.min(480, t + sens * pas)) / Math.max(1, x.manches.length));
}
function reglageDuree(x){
  var n = x.manches.length, t = arrondiDuree(dureeJeu(x)), g = jeuConnu(x.nom), tours = g ? toursManche(x, g) : 1;
  function b(sens, signe, mot, bout){ return '<button data-act="ep-duree" data-ep="'+x.id+'" data-s="'+sens+'" data-focus="duree-'+sens+'" aria-label="Durée : '+mot+'"'+(bout ? ' disabled' : '')+'>'+signe+'</button>'; }
  return '<div class="rangee entre reglage-duree"><span><b>Combien de temps ?</b><small>'+(x.minutes ? 'Votre durée. <button class="btn lien" data-act="ep-duree-auto" data-ep="'+x.id+'">Reprendre l\'estimation</button>'
      : !g && !x.defi ? 'Au hasard : Tourneo ne connaît pas ce jeu.' : 'Estimé'+(n > 1 ? ' pour '+n+(x.petit ? ' parties' : ' manches') : '')+(tours > 1 ? ', en '+tours+' tours : on joue à '+g.joueurs[1]+' à la fois' : '')+'.')+'</small></span>'+
    '<div class="pas">'+b(-1, "&#8722;", "moins", t <= 5)+'<output>'+direDuree(t)+'</output>'+b(1, "+", "plus", t >= 480)+'</div></div>';
}
