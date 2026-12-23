/* ==========================================================================
   11. AFFICHAGE TV
   ========================================================================== */
var DUREE_PANNEAU = 13000;
var DUREE_DUEL = 30000;   // un duel en cours est le spectacle : il reste plus longtemps
var iPanneau = 0, tvPause = false, minuterieTV = null;
var panneauMontre = null, vedettesVues = {};
function estVedette(id){ return /^(duel-|defi-|prix$|vote$)/.test(id); }

// Un jeu à estrades qui prend les déclarations ou qui se joue.
function duelsEnCours(){
  return E.epreuves.filter(function(x){
    return aEstrades(x) && x.participants.length && (x.statut === "declarations" || x.statut === "en_jeu");
  });
}
// Ceux dont le téléphone n'est pas encore relié. Vide sans relais.
function aRelier(){
  if (!RELIE || !direct.adresse) return [];
  return presents().filter(function(j){ return !estConnecte(j.id); });
}

function panneauxDisponibles(){
  var p = duelsEnCours().map(function(x){ return { id:"duel-"+x.id, lib:x.nom, ep:x }; });
  E.epreuves.forEach(function(x){
    if (x.defi && x.statut === "a_venir") p.push({ id:"defi-"+x.id, lib:"Défi relevé", ep:x });
  });
  // Un duel a son panneau à lui ; deux tables, c'est ici qu'on s'y retrouve.
  var tables = tablesOuvertes();
  if (tables.length > 1 || tables.some(function(x){ return !aEstrades(x); })) p.push({ id:"tables", lib:"En ce moment" });
  if (choixDuVote().length) p.unshift({ id:"vote", lib:"On joue à quoi ?" });
  if (prixVisibles() && lesPrix().length) p.unshift({ id:"prix", lib:"Les prix de la soirée" });
  var codes = aRelier().length || invitationOuverte() && !E.epreuves.some(function(x){ return x.statut !== "a_venir"; }) ? [{ id:"codes", lib:"Scanne ton code" }] : [];
  // Avant le premier résultat, relier tout le monde passe devant un
  // classement où chacun est à zéro. Ensuite, les codes ferment la marche.
  var debut = !E.epreuves.some(function(x){ return calculerEpreuve(x).classee; });
  if (debut) p = p.concat(codes);
  p.push({ id:"classement", lib: estAveugle() ? "Classement scellé" : "Classement général" });
  var v = epreuveVedette();
  if (v) p.push({ id:"derniere", lib:v.nom, ep:v });
  if (dernieresPhotos(1).length) p.push({ id:"photos", lib:"Nos photos" });
  if (E.epreuves.length) p.push({ id:"jeux", lib:"Le tableau des jeux" });
  if (Object.keys(pairesAlliance()).length) p.push({ id:"alliances", lib:"Le réseau d'alliances" });
  if (faitsSaillants().length) p.push({ id:"saillants", lib:"Faits saillants" });
  return debut ? p : p.concat(codes);
}

/* `choisi` : quelqu'un vient de changer de panneau. Sinon c'est l'état qui a
   bougé, et on garde le panneau affiché et son compte à rebours — dix
   téléphones qui choisissent leur camp gèleraient la rotation. */
function rendreTV(choisi){
  var dispo = panneauxDisponibles();
  if (!choisi && panneauMontre){
    for (var k=0; k<dispo.length; k++) if (dispo[k].id === panneauMontre) iPanneau = k;
    // Un duel s'ouvre, un défi est relevé, les prix sortent : on y va.
    for (k=dispo.length-1; k>=0; k--) if (estVedette(dispo[k].id) && !vedettesVues[dispo[k].id]) iPanneau = k;
  }
  vedettesVues = {};
  dispo.forEach(function(d){ if (estVedette(d.id)) vedettesVues[d.id] = 1; });
  if (iPanneau >= dispo.length) iPanneau = 0;
  var p = dispo[iPanneau] || dispo[0];
  var corps = document.getElementById("tv-corps");

  var finies = E.epreuves.length - epreuvesRestantes();
  var aVenir = null;
  E.epreuves.forEach(function(e){ if (!aVenir && e.statut === "declarations") aVenir = e; });
  // Pendant un vote, c'est justement ce qu'on ne sait pas encore.
  if (!aVenir && !choixDuVote().length) E.epreuves.forEach(function(e){ if (!aVenir && e.statut === "a_venir") aVenir = e; });

  document.getElementById("tv-titre").textContent = p ? p.lib : (E.nom || "Classement");
  document.getElementById("tv-sous").textContent =
    (E.vraie ? "RÉPÉTITION, RIEN NE COMPTE · " : E.nom ? E.nom.toUpperCase() + " · " : "") + finies + " / " + E.epreuves.length + " jeux" +
    (aVenir ? " · à suivre : " + aVenir.nom : "");
  // La télé d'une fenêtre remplacée montrerait un vieux classement sans rien dire.
  var perdue = MIROIR && !!direct.releve;
  document.getElementById("tv-sous").classList.toggle("perdue", perdue);
  document.getElementById("tv-sous").classList.toggle("essai", !!E.vraie);
  if (perdue) document.getElementById("tv-sous").textContent = "Cette télé ne suit plus la soirée. À l'ordinateur, touchez « Reprendre ici ».";
  document.getElementById("tv-points").innerHTML =
    dispo.map(function(x,i){ return '<span class="'+(i===iPanneau?'on':'')+'"></span>'; }).join("");

  // La cérémonie ne se rejoue pas à chaque rendu, seulement quand on y arrive.
  var entre = choisi || !p || p.id !== panneauMontre;
  var avant = {};
  Array.prototype.forEach.call(corps.querySelectorAll("[data-jid]"), function(el){
    avant[el.getAttribute("data-jid")] = el.getBoundingClientRect().top;
  });

  if (!p) corps.innerHTML = '<div class="tv-vide">Ajoutez des joueurs pour lancer le classement.</div>';
  else if (p.id.indexOf("duel-") === 0) corps.innerHTML = tvDuel(p.ep);
  else if (p.id.indexOf("defi-") === 0) corps.innerHTML = tvDefi(p.ep);
  else if (p.id === "vote")       corps.innerHTML = tvVote();
  else if (p.id === "prix")       corps.innerHTML = tvPrix(entre);
  else if (p.id === "tables")     corps.innerHTML = tvTables();
  else if (p.id === "codes")      corps.innerHTML = tvCodes();
  else if (p.id === "classement") corps.innerHTML = tvClassement();
  else if (p.id === "derniere")   corps.innerHTML = tvDerniere(p.ep);
  else if (p.id === "photos")     corps.innerHTML = tvPhotos();
  else if (p.id === "jeux")       corps.innerHTML = tvJeux();
  else if (p.id === "alliances")  corps.innerHTML = tvAlliances();
  else                            corps.innerHTML = tvSaillants();

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && corps.querySelector("[data-jid]")){
    Array.prototype.forEach.call(corps.querySelectorAll("[data-jid]"), function(el){
      var a = avant[el.getAttribute("data-jid")];
      if (a === undefined) return;
      var d = a - el.getBoundingClientRect().top;
      if (Math.abs(d) < 2 || !el.animate) return;
      el.animate([{ transform:"translateY("+d+"px)" }, { transform:"translateY(0)" }],
                 { duration:560, easing:"cubic-bezier(.2,.7,.3,1)" });
    });
  }
  // La capture du jeu baigne le fond, assez pâle pour ne rien cacher.
  var decor = document.getElementById("tv-decor"), src = p && p.ep ? vueDe(p.ep.ecran) : "";
  if (decor.getAttribute("src") !== src){ decor.hidden = !src; if (src) decor.src = src; else decor.removeAttribute("src"); }
  var id = p ? p.id : null;
  if (choisi || id !== panneauMontre){ panneauMontre = id; relancerProgres(); }
}

/* Le duel, face à face : qui joue, qui est derrière, et le bruit que fait
   chaque camp. Aucun total ici : le panneau peut rester sous le sceau. */
function tvDuel(x){
  if (enEquipes(x)) return tvEquipes(x);
  var res = calculerEpreuve(x), choix = x.statut === "declarations";
  var cartes = x.participants.map(function(p){
    var foule = partisansDe(x, p), gagne = res.classee && res.vainqueurs.length === 1 && res.vainqueurs[0] === p;
    var j = trouverJoueur(p);
    if (!j) return "";
    return '<div class="tv-camp'+(gagne ? " devant" : "")+'">'+jeton(p, true)+'<div class="nm">'+esc(j.nom)+'</div>'+
      '<div class="cri">'+(j.cri ? '&#171;&#160;'+esc(j.cri)+'&#160;&#187;' : '&#160;')+'</div>'+
      '<div class="foule">'+foule.map(function(a){ return '<span class="lien">'+jeton(a)+esc(nomDe(a))+'</span>'; }).join("")+
        (foule.length ? '' : '<span class="creux">Personne dans les estrades</span>')+'</div>'+
      (choix || !SERVEUR ? '' : '<div class="clameur"><div class="barre"><i data-bravo-barre="'+x.id+'|'+p+'" style="width:'+partBravos(x, p)+'%"></i></div>'+
        '<span><b class="chiffre" data-bravo="'+x.id+'|'+p+'">'+bravosDe(x, p)+'</b> bravos</span></div>')+'</div>';
  });
  for (var i = placesLibres(x); choix && i > 0; i--)
    cartes.push('<div class="tv-camp libre"><div class="nm">Place libre</div><div class="cri">Qui relève le défi ?</div></div>');
  var sans = presents().filter(function(j){ return roleDans(x, j.id) === "absent"; });
  return '<div class="tv-duel'+(cartes.length > 2 ? ' trois' : '')+'">'+cartes.join('<span class="contre">contre</span>')+'</div>'+
    '<div class="tv-consigne">'+(choix
      ? '<b>Choisis ton camp'+(SERVEUR ? ' sur ton téléphone' : '')+'.</b> Tu auras exactement les points de ton joueur.'+
        (sans.length ? ' <span class="sourdine">On attend '+sans.map(function(j){ return esc(j.nom); }).join(", ")+'.</span>' : '')
      : (SERVEUR ? '<b>Encourage ton camp</b> : plus tu tapes, plus la barre monte.' : '<b>Faites du bruit</b> pour votre camp.'))+'</div>';
}

// Deux, trois ou quatre camps, avec tout leur monde.
function tvEquipes(x){
  var res = calculerEpreuve(x), choix = x.statut === "declarations", tete = podiumEquipes(x, 2);
  var seule = res.classee && tete.length > 1 && tete[0].v.pts > tete[1].v.pts ? tete[0].k : -1;
  return '<div class="tv-duel'+(x.equipes > 2 ? ' trois' : '')+'">'+(choix ? lesEquipes(x) : equipesPleines(x)).map(function(q){
    var foule = partisansEquipe(x, q.k), p = q.membres[0];
    return '<div class="tv-camp equipe-tv e'+q.k+(q.k === seule ? " devant" : "")+'"><div class="nm">'+esc(q.titre)+'</div><div class="equipiers">'+
        (q.membres.length ? q.membres.map(function(j){ return '<span>'+jeton(j, true)+'<b>'+esc(nomDe(j))+'</b></span>'; }).join("") : '<span class="creux">Il manque du monde</span>')+'</div>'+
      '<div class="foule">'+foule.map(function(a){ return '<span class="lien">'+jeton(a)+esc(nomDe(a))+'</span>'; }).join("")+
        (foule.length ? '' : '<span class="creux">Personne dans les estrades</span>')+'</div>'+
      (choix || !SERVEUR || !p ? '' : '<div class="clameur"><div class="barre"><i data-bravo-barre="'+x.id+'|'+p+'" style="width:'+partBravos(x, p)+'%"></i></div>'+
        '<span><b class="chiffre" data-bravo="'+x.id+'|'+p+'">'+bravosDe(x, p)+'</b> bravos</span></div>')+'</div>'; }).join('<span class="contre">contre</span>')+'</div>'+
    '<div class="tv-consigne">'+(choix ? '<b>Choisis ton équipe'+(SERVEUR ? ' sur ton téléphone' : '')+'</b>, ou encourages-en une : tu auras exactement ses points.'
      : (SERVEUR ? '<b>Encourage ton équipe</b> : plus tu tapes, plus la barre monte.' : '<b>Faites du bruit</b> pour votre équipe.'))+'</div>';
}

/* Qui joue à quoi, et qui est libre. Ni point ni rang : le panneau peut rester
   sous le sceau. */
function tablesOuvertes(){
  return ["en_jeu", "declarations"].reduce(function(l, s){ return l.concat(E.epreuves.filter(function(x){ return x.statut === s; })); }, []);
}
function tvTables(){
  var l = tablesOuvertes().slice(0, 4), ouvre = l.filter(function(x){ return x.statut === "declarations"; });
  var libres = l.length > ouvre.length && E.epreuves.some(function(x){ return x.statut === "a_venir"; }) ? joueursLibres() : [];
  function gens(q){ return q.map(function(j){ return '<span>'+jeton(j, true)+'<b>'+esc(nomDe(j))+'</b></span>'; }).join(""); }
  return '<div class="tv-tables n'+l.length+'">'+l.map(function(x){
    var qui = x.participants.filter(trouverJoueur), choix = x.statut === "declarations", nbM = x.manches.length;
    return '<section class="tv-table'+(choix ? ' ouvre' : '')+(qui.length > 6 ? ' foule' : '')+'"><span class="v">'+balise(x)+'</span><div class="t">'+
      '<span class="etat">'+(choix ? "On s'inscrit" : nbM > 1 && !toutNote(x) ? (x.petit ? "Partie " : "Manche ")+(mancheAFaire(x) + 1)+(x.petit ? "" : " sur "+nbM) : "Ça joue")+'</span>'+
      '<b class="nm">'+esc(x.nom)+'</b>'+
      (!qui.length ? '<span class="creux">Qui joue ?</span>' : enEquipes(x)
        ? equipesPleines(x).map(function(q){ return '<div class="gens e'+q.k+'">'+gens(q.membres)+'</div>'; }).join('')
        : '<div class="gens">'+gens(qui)+'</div>')+'</div></section>'; }).join("")+'</div>'+
    '<div class="tv-consigne">'+(ouvre.length ? '<b>'+esc(enumerer(ouvre.map(function(x){ return x.nom; })).replace(/\.$/, ""))+'.</b> Choisis'+(SERVEUR ? ' sur ton téléphone' : '')+' : jouer, suivre quelqu\'un, ou passer.'
      : libres.length > 1 ? '<b>Libres pour une autre partie :</b> '+esc(enumerer(libres.map(function(j){ return j.nom; })))+'.' : '&#160;')+'</div>';
}

function tvDefi(x){
  return '<div class="tv-duel">'+[x.defi.de, x.defi.a].map(function(q, i){
    var j = trouverJoueur(q);
    if (!j) return "";
    return '<div class="tv-camp">'+jeton(q, true)+'<div class="nm">'+esc(j.nom)+'</div><div class="cri">'+
      (j.cri ? '&#171;&#160;'+esc(j.cri)+'&#160;&#187;' : (i ? 'relève le défi' : 'lance le défi'))+'</div></div>';
  }).join('<span class="contre">contre</span>')+'</div>'+
  '<div class="tv-consigne"><b>'+esc(x.nom.replace(/^Défi : /, "").replace(/\.$/, ""))+'.</b> Préparez-vous à choisir votre camp.</div>';
}

/* La remise : les prix sortent un à un, le temps de lire et d'applaudir. */
function tvPrix(entre){
  var l = lesPrix();
  return '<div class="tv-prix n'+l.length+(entre ? ' entre' : '')+'">'+l.map(function(p, i){
    return '<div class="tv-un-prix '+p.ton+'" style="animation-delay:'+(0.3 + i*1.5).toFixed(1)+'s">'+
      '<span class="sceau-prix">'+svgIcone("trophee", 30)+'</span><span class="etiq">'+esc(p.nom)+'</span>'+
      '<span class="laureats">'+p.qui.map(function(j){ return jeton(j, true); }).join("")+'</span>'+
      '<b>'+esc(nomsPrix(p))+'</b><span class="quoi">'+esc(p.d)+'</span></div>';
  }).join("")+'</div>';
}

/* Combien par rangée pour que les codes soient le plus gros possible, sans
   qu'aucun ne dépasse : un code coupé ne se lit pas. La feuille de style mesure
   la vraie place ; ici on choisit seulement la disposition. */
function rangerCodes(n){
  var L = window.innerWidth || 1920, H = (window.innerHeight || 1080) * .7, mieux = null;
  for (var r = 1; r <= Math.max(1, n); r++){
    var c = Math.ceil(n / r), t = Math.min(L * .92 / c, H / r - 48);
    if (!mieux || t > mieux.t) mieux = { r:r, c:c, t:t };
  }
  return "--c:"+mieux.c+";--r:"+mieux.r;
}
function tvCodes(){
  var qui = aRelier().slice(0,12);
  var inviter = invitationOuverte();
  return '<div class="tv-codes'+(inviter ? ' invite' : '')+'" style="'+rangerCodes(qui.length + (inviter ? 1 : 0))+'"><div>'+qui.map(function(j){
    return '<div class="tv-code">'+qrSVG(urlJoueur(j.id), "Code de "+j.nom)+'<div class="nm">'+jeton(j.id)+'<span class="tronque">'+esc(j.nom)+'</span></div></div>';
  }).join("")+(inviter ? '<div class="tv-code nouveau">'+qrSVG(inviter, "Code d'invitation")+'<div class="nm">Pas inscrit ?</div>'+
      '<div class="tv-court">'+esc(location.host)+'<b>'+esc(lireInvitation().court || "")+'</b></div></div>' : '')+
    '</div></div><div class="tv-consigne"><b>'+(qui.length ? "Ouvre l'appareil photo et vise ton nom." : "Ouvre l'appareil photo et inscris-toi.")+'</b> '+
    'Tu choisis tes parties et tu suis ton score sur ton téléphone.'+(LIGNE ? '' : ' Il faut être sur le Wi-Fi de la maison.')+'</div>';
}

// Tout le monde à l'écran : les lignes maigrissent, puis passent sur deux colonnes.
function rangees(n){
  var deux = n > 12;
  return (deux ? ' deux' : '')+'" style="--n:'+(deux ? Math.ceil(n / 2) : Math.max(1, n))+'"';
}
function tvClassement(){
  if (estAveugle()){
    var reste = epreuvesRestantes();
    return '<div class="tv-vide"><div><div class="sceau">&#9878;</div><b>Classement scellé</b>'+
      'Il reste '+reste+' jeu'+(reste>1?'x':'')+'. Les points s\'accumulent en silence.</div></div>';
  }
  var cl = classement();
  if (!cl.length) return '<div class="tv-vide">Ajoutez des joueurs pour lancer le classement.</div>';
  var tete = cl[0].total, mv = mouvements(), hc = horsCourse(cl);
  return '<div class="tv-grille'+rangees(cl.length)+'>' + cl.map(function(r,i){
    var largeur = tete > 0 ? Math.max(0,(r.total/tete)*100) : 0;
    var d = mv ? (mv.rangAvant[r.joueur.id] - (i+1)) : null;
    var ecart = r.departage ? '<span class="motif-departage">= '+esc(r.departage.court)+'</span>'
             : (i === 0 ? "" : "&#8722;" + fmt(arrondir(tete - r.total)));
    return '<div class="tv-l'+(i===0 && r.total>0?' tete':'')+(hc[r.joueur.id]?' horscourse':'')+'" data-jid="'+r.joueur.id+'">'+
      '<div class="jauge" style="width:'+largeur+'%"></div>'+
      '<span class="place">'+(i+1)+'</span>'+ badgeDelta(d) + jeton(r.joueur.id, true)+
      '<span class="nom">'+esc(r.joueur.nom)+'</span><span class="ecart">'+ecart+'</span>'+
      '<span class="total">'+fmt(r.total)+'</span></div>';
  }).join("") + '</div>';
}

function tvDerniere(x){
  var r = calculerEpreuve(x);
  var liste = Object.keys(r.parJoueur)
    .filter(function(k){ return r.parJoueur[k].pts !== null; })
    .sort(parPoints(r));
  if (!liste.length) return '<div class="tv-vide">Résultats à venir.</div>';
  return '<div class="tv-liste'+rangees(liste.length)+'>' + liste.map(function(jid, i){
    var v = r.parJoueur[jid];
    var cls = v.role === "suit" ? " suit" : (v.role === "parie" ? " parie" : v.role === "abstient" ? " passe" : "");
    var marque = v.role === "suit" ? "&#8627;" : (v.role === "parie" ? "&#9733;" : v.role === "abstient" ? "&#8211;" : String(i+1));
    var note = "";
    if (enEquipes(x) && v.role === "joue"){
      // Tous les gagnants sont premiers : c'est l'équipe qui a une place.
      marque = String(1 + podiumEquipes(x, 4).filter(function(o){ return o.v.pts > v.pts; }).length);
      note = ' <span class="sourdine" style="font-weight:400">avec '+esc(nomCamp(x, jid))+'</span>';
    } else if (v.role === "suit") note = ' <span class="sourdine" style="font-weight:400">'+(aEstrades(x) ? "a encouragé " : "a suivi ")+esc(nomCamp(x, v.porteur))+'</span>';
    else if (v.role === "abstient") note = ' <span class="sourdine" style="font-weight:400">a passé son tour</span>';
    else if (v.role === "parie") note = ' <span class="sourdine" style="font-weight:400">pronostic gagnant</span>';
    else if (v.gainPari) note = ' <span class="sourdine" style="font-weight:400">+'+fmt(v.gainPari)+' pronostic</span>';
    else if (v.bonus) note = ' <span class="sourdine" style="font-weight:400">+'+fmt(v.bonus)+' porteur</span>';
    if (x.petit){
      var fort = x.petit === "gagnant" ? v.pts > 0 : v.pts < 0;
      marque = fort ? marqueRang(x) : x.petit === "gagnant" ? "&#8211;" : "&#10003;";
      cls = fort ? " "+x.petit : "";
    }
    return '<div class="tv-r'+cls+'" data-jid="d-'+jid+'"><span class="rg">'+marque+'</span>'+ jeton(jid, true)+
      '<span class="nm">'+esc(nomDe(jid))+note+'</span><span class="pt">'+(x.petit ? signe(v.pts) : fmt(v.pts))+'</span></div>';
  }).join("") + '</div>';
}

/* La disposition qui fait les plus grandes cartes, pour qu'elles remplissent
   l'écran. `forme` : la largeur d'une carte quand sa hauteur vaut un. */
function disposer(n, forme){
  var L = (window.innerWidth || 1920) * .93, H = (window.innerHeight || 1080) * .78, mieux = null;
  for (var r = 1; r <= Math.max(1, n); r++){
    var c = Math.ceil(n / r), t = Math.min(L / c / forme, H / r);
    if (!mieux || t > mieux.t) mieux = { r:r, c:c, t:t };
  }
  return "--c:"+mieux.c+";--r:"+mieux.r;
}
function tuilesTV(l, forme){ return '<div class="tv-tuiles" style="'+disposer(l.length, forme)+'"><div>'+l.join("")+'</div></div>'; }

function tvJeux(){
  if (!E.epreuves.length) return '<div class="tv-vide">Aucun jeu au programme.</div>';
  return tuilesTV(E.epreuves.map(function(x){
    var p = podium(x, 3), vif = x.statut === "en_jeu" || x.statut === "declarations";
    return '<div class="tv-jeu'+(vif ? ' vif' : '')+'"><div class="en">'+(p.length ? blason(x, 22, 'mini') : '')+
      '<span class="nm">'+esc(x.nom)+'</span>'+(fois(x) ? '<span class="fois">'+fois(x)+'</span>' : '')+'</div>'+
      (p.length ? '<div class="podium-jeu">'+p.map(function(o,i){
          return '<span class="pl'+(o.v.role==="suit"?" suit":"")+'"><span class="n">'+marqueRang(x, i)+'</span>'+
            '<span class="q">'+esc(nomPodium(o))+(o.v.role==="suit"?' &#8627;':'')+'</span></span>';
        }).join("")+'</div>'
      : '<div class="v">'+(balise(x) || svgIcone(x.icone, 40))+'<span class="etat">'+LIB_STATUT[x.statut]+'</span></div>')+'</div>';
  }), 1.45);
}

/* Chaque joueur sur un cercle, une corde par équipe formée.
   L'épaisseur dit combien de fois le duo a joué ensemble. */
function tvAlliances(){
  var js = deLaSoiree(), n = js.length;
  if (n < 2) return '<div class="tv-vide">Il faut au moins deux joueurs.</div>';
  var paires = pairesAlliance(), cles = Object.keys(paires);
  if (!cles.length) return '<div class="tv-vide">Aucune équipe formée pour l\'instant.</div>';

  var W = 1000, H = 600, cx = 500, cy = 300, R = 200, pos = {};
  js.forEach(function(j,i){
    var a = -Math.PI/2 + i*2*Math.PI/n;
    pos[j.id] = { x: cx + R*Math.cos(a), y: cy + R*Math.sin(a), a:a };
  });
  var maxN = Math.max.apply(null, cles.map(function(k){ return paires[k]; }));
  var s = '<svg class="tv-svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Réseau des alliances">';

  cles.forEach(function(k){
    var duo = k.split("|"), a = duo[0], b = duo[1], cnt = paires[k];
    if (!pos[a] || !pos[b]) return;
    s += '<path d="M'+pos[a].x.toFixed(1)+' '+pos[a].y.toFixed(1)+' Q'+cx+' '+cy+' '+
         pos[b].x.toFixed(1)+' '+pos[b].y.toFixed(1)+'" fill="none" stroke="'+jetonCSS("--suit","#0E7490")+'" stroke-width="'+
         (3 + (cnt/maxN)*11).toFixed(1)+'" stroke-linecap="round" opacity="'+(0.3 + 0.5*cnt/maxN).toFixed(2)+'"/>';
  });
  js.forEach(function(j){
    var p = pos[j.id];
    var liens = partenairesDe(j.id).length;
    var lx = cx + (p.x-cx)*1.17, ly = cy + (p.y-cy)*1.17;
    // Le joueur du haut porte son nom au-dessus de lui : sans ce cran, la
    // seconde ligne retombait sur sa pastille.
    if (Math.sin(p.a) < -0.7) ly -= 28;
    var cosA = Math.cos(p.a);
    var anc = cosA > 0.3 ? "start" : (cosA < -0.3 ? "end" : "middle");
    s += '<circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="21" fill="'+esc(j.couleur)+'"/>'+
      '<text x="'+p.x.toFixed(1)+'" y="'+(p.y+6).toFixed(1)+'" text-anchor="middle" font-family="system-ui,sans-serif" '+
      'font-size="17" font-weight="800" fill="'+(estPale(j.couleur) ? jetonCSS("--texte","#15181D") : jetonCSS("--sur-encre","#FFFFFF"))+'">'+esc(initiales(j.nom))+'</text>'+portraitSVG(j, p.x, p.y, 21)+
      '<text x="'+lx.toFixed(1)+'" y="'+ly.toFixed(1)+'" text-anchor="'+anc+'" dominant-baseline="middle" '+
      'font-family="system-ui,sans-serif" font-size="22" font-weight="700" fill="'+jetonCSS("--texte","#15181D")+'">'+esc(j.nom)+'</text>'+
      '<text x="'+lx.toFixed(1)+'" y="'+(ly+24).toFixed(1)+'" text-anchor="'+anc+'" dominant-baseline="middle" '+
      'font-family="system-ui,sans-serif" font-size="18" fill="'+jetonCSS("--sourdine","#5F6875")+'">'+liens+' lien'+(liens>1?'s':'')+'</text>';
  });
  return s + '</svg>';
}

// La tête par-dessus les initiales, l'anneau de couleur autour.
function portraitSVG(j, x, y, r){
  var src = vuePortrait(j.portrait), i = r - 2.5;
  if (!src) return "";
  return '<clipPath id="tete-'+esc(j.id)+'"><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+i+'"/></clipPath>'+
    (j.portrait.charAt(0) === ":" ? '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+i+'" fill="'+jetonCSS("--surface","#FFFFFF")+'"/>'+
      '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+i+'" fill="'+esc(j.couleur)+'" opacity=".24"/>' : '')+
    '<image href="'+esc(src)+'" x="'+(x-i).toFixed(1)+'" y="'+(y-i).toFixed(1)+'" width="'+(2*i)+'" height="'+(2*i)+'" clip-path="url(#tete-'+esc(j.id)+')" preserveAspectRatio="xMidYMid slice"/>';
}

function tvSaillants(){
  var fs = faitsSaillants();
  if (!fs.length) return '<div class="tv-vide">Les faits saillants arrivent après le premier jeu.</div>';
  return tuilesTV(fs.map(function(f){
    return '<div class="tv-carte '+f.ton+'"><span class="etiq">'+esc(f.etiq)+'</span>'+
      '<div class="gros">'+esc(f.v)+'</div><div class="qui">'+esc(f.q)+'</div>'+
      '<div class="quoi">'+esc(f.d)+'</div></div>';
  }), 1.15);
}

function relancerProgres(){
  var montre = E.epreuves.filter(function(x){ return "duel-"+x.id === panneauMontre; })[0];
  var duree = panneauMontre === "prix" || (montre && montre.statut === "en_jeu") ? DUREE_DUEL : DUREE_PANNEAU;
  var barre = document.getElementById("tv-progres");
  barre.classList.remove("court");
  void barre.offsetWidth;
  barre.style.animationDuration = (duree/1000) + "s";
  barre.classList.add("court");
  barre.style.animationPlayState = tvPause ? "paused" : "running";
  clearTimeout(minuterieTV);
  if (!tvPause) minuterieTV = setTimeout(function(){ changerPanneau(1); }, duree);
}
function changerPanneau(d){
  var n = panneauxDisponibles().length || 1;
  iPanneau = ((iPanneau + d) % n + n) % n;
  rendreTV(true);
}
var tv = document.getElementById("tv");
// Le nombre de cartes par rangée dépend de l'écran : plein écran, on recompte.
var minuterieTaille = null;
window.addEventListener("resize", function(){
  if (!tv.classList.contains("actif")) return;
  clearTimeout(minuterieTaille);
  minuterieTaille = setTimeout(function(){ if (tv.classList.contains("actif")) rendreTV(); }, 150);
});
function ouvrirTV(){
  tv.classList.add("actif");
  iPanneau = 0;
  rendreTV(true);
  majVeille(true);
  if (!MIROIR){ try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); } catch(e){} }
}
function fermerTV(){
  if (MIROIR) return;
  tv.classList.remove("actif");
  clearTimeout(minuterieTV);
  majVeille(true);
  try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch(e){}
}
