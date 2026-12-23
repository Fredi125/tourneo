/* ==========================================================================
   5 undecies. QUI EST LÀ
   On vient, on ne vient pas, on s'en va avant la fin. Retirer quelqu'un de la
   liste efface ses résultats, et ceux de qui le suivait avec : ici, on cesse
   seulement de l'attendre. Un autre toucher le ramène.
   `j.presence` vaut "oui", "non" ou rien. Rien veut dire qu'on ne sait pas, et
   compte comme quelqu'un de présent : personne n'est écarté sans qu'on le dise.
   ========================================================================== */
function presencePropre(v){ return v === "oui" || v === "non" ? v : ""; }
function dateSeule(q){ return String(q || "").slice(0, 10); }
// Une réponse vaut pour le jour annoncé. Si la date change, on la redemande.
function presenceDe(j){ return j.pourLe && E.quand && j.pourLe !== dateSeule(E.quand) ? "" : j.presence || ""; }
function estParti(jid){ var j = trouverJoueur(jid); return !!j && presenceDe(j) === "non"; }
function estLa(jid){ return !!trouverJoueur(jid) && !estParti(jid); }
function presents(){ return E.joueurs.filter(function(j){ return presenceDe(j) !== "non"; }); }

// A-t-on fait quelque chose dans cette soirée, même avant de partir ?
function aLaisseTrace(jid){
  return E.epreuves.some(function(x){
    return (x.statut === "en_jeu" || x.statut === "terminee") && (roleDans(x, jid) !== "absent" || !!x.paris[jid]); });
}
// Ceux dont la soirée se souvient : qui est là, et qui est parti après avoir joué.
function deLaSoiree(){ return E.joueurs.filter(function(j){ return presenceDe(j) !== "non" || aLaisseTrace(j.id); }); }
// Ceux qu'un jeu ouvert concerne. Une partie rouverte garde ses absents.
function autourDe(x){
  return E.joueurs.filter(function(j){ return presenceDe(j) !== "non" || roleDans(x, j.id) !== "absent" || !!x.paris[j.id]; });
}
// L'envie de quelqu'un d'absent reste notée, au cas où il change d'avis ; on ne
// compte simplement pas dessus. Pareil pour le jeu qu'il devait apporter.
function interesses(x){ return x.envies.filter(estLa); }
function quiApporte(x){ return x.apporte.filter(estLa); }

function poserPresence(jid, v){
  var j = trouverJoueur(jid);
  if (!j) return;
  j.presence = presencePropre(v);
  j.pourLe = j.presence && soireeAnnoncee() ? dateSeule(E.quand) : "";
  if (j.presence === "non") laisserPartir(jid);
}
// Ce qui attendait encore cette personne ne l'attend plus. Ce qui est joué, ou
// en train de se jouer, ne bouge pas.
function laisserPartir(jid){
  E.epreuves.forEach(function(x){
    if (x.statut === "declarations") declarerVide(x, jid);
    else if (x.statut === "a_venir"){ delete x.affiliations[jid]; delete x.paris[jid]; }
  });
  function lui(d){ return d.de === jid || d.a === jid; }
  E.defis = E.defis.filter(function(d){ return d.statut !== "lance" || !lui(d); });
  E.epreuves = E.epreuves.filter(function(x){ return !(x.defi && x.statut === "a_venir" && lui(x.defi)); });
  if (E.vote) delete E.vote.voix[jid];
  if (E.marqueur === jid) E.marqueur = "";
}

// Retirer quelqu'un efface tout ce qu'il a fait, et ce que les autres en tenaient.
function retirerJoueur(jid){
  E.joueurs = E.joueurs.filter(function(x){ return x.id !== jid; });
  if (E.marqueur === jid) E.marqueur = "";
  E.defis = E.defis.filter(function(d){ return d.de !== jid && d.a !== jid; });
  // Un défi pas encore joué n'a plus de sens à une seule personne.
  E.epreuves = E.epreuves.filter(function(x){
    return !(x.defi && x.statut === "a_venir" && (x.defi.de === jid || x.defi.a === jid)); });
  E.epreuves.forEach(function(x){
    if (enEquipes(x) && x.participants.indexOf(jid) !== -1) laisserPartisans(x, jid);
    x.participants = x.participants.filter(function(q){ return q !== jid; });
    // Le gagnant d'un petit jeu qui s'en va ne laisse pas sa place aux autres.
    x.manches.forEach(function(mm){ delete mm.rangs[jid]; if (!x.petit) reindexerRangs(mm); });
    x.abstentions = x.abstentions.filter(function(q){ return q !== jid; });
    if (E.vote) delete E.vote.voix[jid];
    delete x.camps[jid];
    delete x.affiliations[jid];
    delete x.paris[jid];
    Object.keys(x.affiliations).forEach(function(q){ if (x.affiliations[q] === jid) delete x.affiliations[q]; });
    Object.keys(x.paris).forEach(function(q){ if (x.paris[q] === jid) delete x.paris[q]; });
  });
  oublierJoueurDesPropositions(jid);
}

/* --- À l'écran principal -------------------------------------------------- */
function reponses(){
  var r = { oui:[], non:[], "":[] };
  E.joueurs.forEach(function(j){ r[presenceDe(j)].push(j); });
  return r;
}
function direQuiVient(){
  var r = reponses(), n = r.oui.length, m = r.non.length, q = r[""].length;
  return [n ? n+(n > 1 ? " viennent" : " vient") : "", m ? m+(m > 1 ? " ne viennent pas" : " ne vient pas") : "", q ? q+" sans réponse" : ""].filter(Boolean).join(", ");
}
// Avant la soirée, dès qu'on a posé la question ou que quelqu'un a répondu.
function onSeDemande(){ return !soireeCommencee() && E.joueurs.length > 0 && (soireeAnnoncee() || E.joueurs.some(function(j){ return presenceDe(j); })); }
// Tout le monde y est, dans l'ordre de la liste : la carte garde sa hauteur
// quand une réponse arrive, et rien ne glisse sous le doigt.
function carteQuiVient(){
  return !onSeDemande() ? "" : '<div class="carte mince" id="qui-vient"><div class="etiq" style="margin-bottom:9px">Qui vient ?</div>'+
    '<strong>'+esc(direQuiVient())+'</strong><div class="reponses">'+E.joueurs.map(function(j){
      var v = presenceDe(j);
      return '<span class="reponse '+(v || "attend")+'">'+jeton(j.id)+esc(j.nom)+'<i aria-label="'+(v === "oui" ? "vient" : v ? "ne vient pas" : "sans réponse")+'">'+(v === "oui" ? "&#10003;" : v ? "&#10005;" : "?")+'</i></span>'; }).join("")+'</div></div>';
}
function boutonsPresence(j){
  var v = presenceDe(j);
  function b(val, dit, actif){
    return '<button class="btn mini'+(actif ? ' actif' : '')+'" data-act="presence" data-j="'+j.id+'" data-val="'+(actif === undefined || !actif ? val : '')+'"'+(actif === undefined ? '' : ' aria-pressed="'+actif+'"')+'>'+dit+'</button>';
  }
  if (soireeCommencee()) return v === "non" ? b("oui", aLaisseTrace(j.id) ? "De retour" : "Est là") : b("non", "S'en va");
  return '<span class="deux-reponses" role="group" aria-label="'+esc("Réponse "+deNom(j.nom))+'">'+b("oui", "Vient", v === "oui")+b("non", "Ne vient pas", v === "non")+'</span>';
}
function direPresence(j){ return presenceDe(j) !== "non" ? "" : aLaisseTrace(j.id) ? "a quitté, garde ses points" : soireeCommencee() ? "n'est pas là" : "ne vient pas"; }
function marqueParti(jid){ return estParti(jid) ? '<span class="pastille a-quitte">a quitté</span>' : ''; }

/* --- Sur la page de chacun ------------------------------------------------- */
// Une seule ligne dans tous les cas : les boutons ne descendent pas sous le doigt.
function telReponse(moi){
  var v = presenceDe(moi);
  return '<div class="tel-reponse" id="decide-presence"><p class="tel-dit'+(v ? '' : ' a-faire')+'">'+(v === "oui" ? "C'est noté, on t'attend !" : v ? "C'est noté. Dommage !" : moi.pourLe ? "La date a changé. Tu viens ?" : "Tu viens ?")+'</p><div class="deux">'+
    telBouton({ type:"presence", val:"oui", cle:"presence1", ton:"joue", actif:v === "oui", titre:"Je viens" })+
    telBouton({ type:"presence", val:"non", cle:"presence0", ton:"non", actif:v === "non", titre:"Je ne peux pas" })+'</div></div>';
}
// Quand la question n'est pas déjà posée plus haut, avec la date.
function telAbsent(moi){
  if (!estParti(moi.id) || soireeAnnoncee()) return "";
  return '<section class="carte tel-carte"><p class="tel-dit" style="margin-top:0;color:var(--texte)">'+(aLaisseTrace(moi.id) ? "Tu as quitté la soirée. Tes points restent." : "On ne t'attend pas à cette soirée.")+'</p>'+
    telBouton({ type:"presence", val:"oui", cle:"presence1", ton:"joue", titre:soireeCommencee() ? "Je suis là" : "Finalement, je viens" })+'</section>';
}
