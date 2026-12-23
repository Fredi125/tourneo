/* ==========================================================================
   13 ter. LA PAGE DU JOUEUR — sur son téléphone
   Le même fichier et le même moteur que l'écran principal, en lecture seule :
   les limites et les points affichés ici ne peuvent pas diverger de ceux de
   la télé. Ici on tutoie : une page, une personne.
   ========================================================================== */
var tel = { cible:"", moi:null, etat:"attente", e:-1, d:-1, envoi:null, message:"", bon:false,
            vus:0, bravosAEnvoyer:{}, coupure:null, profil:false, enFile:false, jeu:"",
            essai:"", essayeurs:[],                        // de la répétition, ou pas (05-repetition.js)
            catalogue:false, choisi:"", defile:0 };   // le catalogue ouvert, le jeu touché dedans, où l'on était rendu

/* --- Suivre la soirée ---------------------------------------------------- */
function suivreSoiree(){
  var controle = new AbortController();
  tel.coupure = controle;
  tel.vus = Date.now();
  // Un téléphone qui se réveille garde parfois une requête morte ouverte
  // pour toujours : on se donne un délai plutôt que de faire confiance.
  var garde = setTimeout(function(){ controle.abort(); }, 30000);
  appel("/api/joueur/suivre?code=" + CODE_JOUEUR + "&e=" + tel.e + "&d=" + tel.d + "&a=" + album.vu, null, controle.signal)
    .then(function(r){
      clearTimeout(garde);
      var avant = tel.etat;
      tel.d = r.d;
      // Toujours retenir ce que le relais vient de dire, même sans pouvoir ouvrir
      // l'album : sinon il répondrait aussitôt, et on redemanderait sans fin.
      album.vu = r.a;
      if (r.moi && !r.enFile && album.v !== r.a) chargerAlbum();
      direct.bravos = (r.direct && r.direct.bravos) || {};
      direct.clameur = (r.direct && r.direct.clameur) || null;
      if (r.etat){ tel.e = r.e; adopter(r.etat, r.moi); appliquerFile(r.file); tel.moi = r.moi; tel.enFile = !!r.enFile; }
      if (r.inconnu) oublierPage(CODE_JOUEUR);
      else if (tel.moi) retenirPage(CODE_JOUEUR, tel.moi, (trouverJoueur(tel.moi) || {}).nom);
      tel.etat = r.attente ? "attente" : (r.inconnu ? "inconnu" : (r.hote ? "ok" : "absent"));
      if (r.inconnu || r.attente) tel.e = -1;
      if (r.etat || avant !== tel.etat) rendreDoux(); else majBravos();
      suivreSoiree();
    })
    .catch(function(){
      clearTimeout(garde);
      if (tel.coupure !== controle) return;     // relancée à la main, ailleurs
      if (tel.etat !== "coupe"){ tel.etat = "coupe"; rendreDoux(); }
      setTimeout(function(){ if (tel.coupure === controle) suivreSoiree(); }, 1500);
    });
}
function adopter(o, moi){
  var avant = E.epreuves.filter(function(x){ return x.statut === "declarations"; }).map(function(x){ return x.id; });
  var connu = tel.moi !== null, defisAvant = connu ? defisPour(tel.moi).map(function(d){ return d.id; }) : [];
  var notait = estMarqueur(tel.moi);
  E = choisirSoiree(etatDepuis(o), moi);
  reposerNotes();
  var confie = connu && !notait && estMarqueur(tel.moi);
  if (confie) annoncer("L'organisateur te confie les résultats.", true);
  var nouveau = connu && E.epreuves.some(function(x){ return x.statut === "declarations" && avant.indexOf(x.id) === -1; }) ||
    (connu && defisPour(tel.moi).some(function(d){ return defisAvant.indexOf(d.id) === -1; }));
  if ((nouveau || confie) && navigator.vibrate){ try { navigator.vibrate([90,60,90]); } catch(e){} }
}

function defisPour(j){ return defisEnAttente().filter(function(d){ return d.a === j; }); }

/* --- Demander ------------------------------------------------------------ */
// Une demande à la fois, dans l'ordre : changer son nom puis toucher une
// couleur, c'est deux gestes d'affilée, et les deux comptent.
var filDemandes = [];
function demander(type, donnees, cle, succes, echec){
  // Assez pour noter douze arrivées d'affilée sur un réseau lent.
  if (filDemandes.length < 40) filDemandes.push({ type:type, donnees:donnees, cle:cle || type, succes:succes, echec:echec });
  else if (echec) echec();
  if (!tel.envoi) demandeSuivante();
}
function demandeSuivante(){
  var d = filDemandes.shift();
  if (!d) return;
  var type = d.type, donnees = d.donnees;
  tel.envoi = d.cle; tel.message = "";
  rendreDoux();
  appel("/api/joueur/geste", Object.assign({ code:CODE_JOUEUR, type:type }, donnees)).then(function(r){
    tel.envoi = null;
    if (!r.ok){ if (d.echec) d.echec(); annoncer(r.texte || "Ça n'a pas passé. Réessaie."); }
    else if (typeof d.succes === "function") d.succes();
    else if (d.succes) annoncer(d.succes, true);
    rendreDoux();
    demandeSuivante();
  }).catch(function(){
    var perdues = [d].concat(filDemandes);
    tel.envoi = null; filDemandes = [];
    perdues.forEach(function(q){ if (q.echec) q.echec(); });
    annoncer("Le lien est coupé. " + CONSEIL_LIEN);
    rendreDoux();
  });
}
var minuterieMessage = null;
function annoncer(texte, bon){
  tel.message = texte; tel.bon = !!bon;
  clearTimeout(minuterieMessage);
  minuterieMessage = setTimeout(function(){ tel.message = ""; rendreDoux(); }, 6000);
}

/* --- Applaudir -----------------------------------------------------------
   On compte sur place et on envoie par poignées : vingt tapes à la seconde
   ne doivent pas faire vingt requêtes. */
var minuterieBravo = null;
function applaudir(epId, bouton){
  tel.bravosAEnvoyer[epId] = (tel.bravosAEnvoyer[epId] || 0) + 1;
  majBravos();
  if (bouton && bouton.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    bouton.animate([{ transform:"scale(.94)" }, { transform:"scale(1.03)" }, { transform:"scale(1)" }], { duration:220 });
  if (navigator.vibrate){ try { navigator.vibrate(12); } catch(e){} }
  if (minuterieBravo) return;
  minuterieBravo = setTimeout(function(){
    minuterieBravo = null;
    var lot = tel.bravosAEnvoyer; tel.bravosAEnvoyer = {};
    Object.keys(lot).forEach(function(k){
      appel("/api/joueur/bravo", { code:CODE_JOUEUR, ep:k, n:Math.min(25, lot[k]) }).catch(function(){});
    });
  }, 350);
}

/* --- Les écrans ----------------------------------------------------------- */
function rendreTelephone(){
  var racine = document.getElementById("telephone"), puces = lirePuces();
  var moi = tel.moi && trouverJoueur(tel.moi);
  document.body.classList.toggle("accueil", LIGNE && !ADMIN && !INVITATION && !CODE_JOUEUR);
  if (ADMIN) racine.innerHTML = vuePorte();
  else if (INVITATION) racine.innerHTML = vueInvitation();
  else if (!CODE_JOUEUR && LIGNE) racine.innerHTML = vueAccueil();
  else if (!CODE_JOUEUR) racine.innerHTML = telPorte("Scanne ton code",
    "Chaque joueur a le sien, à côté de son nom sur l'écran principal et sur la télé. Ouvre l'appareil photo et vise-le.");
  else if (tel.etat === "inconnu") racine.innerHTML = telPorte("Ce code ne sert plus",
    "Demande à l'organisateur de te montrer le nouveau, à côté de ton nom dans l'onglet Joueurs.",
    telPages(1) + (LIGNE ? '<button class="btn lien" data-inv="accueil">Entrer le code d\'une soirée</button>' : ""));
  else if (!moi) racine.innerHTML = telPorte(tel.etat === "coupe" ? "Pas de lien pour l'instant" : "Un instant",
    tel.etat === "coupe" ? CONSEIL_LIEN+" On réessaie tout seul."
                         : "On attend l'écran principal. Ta page s'ouvrira toute seule.");
  else racine.innerHTML = vueTelephone(moi) + telAppel(moi);
  remettrePuces(puces);
  majAppel();
  var aFaire = CODE_JOUEUR && aDecider(moi).length;
  document.title = (aFaire ? "\u25CF "+agirSur(aDecider(moi))+" \u2014 " : "") + "Tourneo";
}
/* --- À toi -------------------------------------------------------------------
   Ce qui attend une réponse de cette personne. La page fait plusieurs écrans de
   haut : qui a défilé ne verrait pas qu'un jeu vient d'ouvrir. Un bandeau reste
   alors en haut, et s'efface dès que la question elle-même est à l'écran. On ne
   fait jamais défiler la page tout seul : ça bougerait sous le doigt. */
function aDecider(moi){
  if (!moi || tel.enFile && moi.id === tel.moi) return [];
  if (estParti(moi.id)) return [];
  var l = soireeAnnoncee() && !presenceDe(moi) ? [{ id:"presence", dit:"Tu viens ?", reponse:true }] : [];
  l = l.concat(defisPour(moi.id).map(function(d){ return { id:"defi-"+d.id, dit:nomDe(d.de)+" te défie" }; }));
  if (choixDuVote().length && !E.vote.voix[moi.id]) l.push({ id:"vote", dit:"On joue à quoi ?" });
  E.epreuves.forEach(function(x){ if (x.statut === "declarations" && !aChoisi(x, moi.id)) l.push({ id:"jeu-"+x.id, dit:x.nom+" va commencer" }); });
  // Ses propres choix d'abord : ils se ferment, les résultats attendent.
  if (!l.length && estMarqueur(moi.id)) E.epreuves.forEach(function(x){ if (x.statut === "en_jeu") l.push({ id:"note-"+x.id, dit:x.nom, note:true }); });
  return l;
}
function agirSur(l){ return l[0].note ? "À toi de noter" : l[0].reponse ? "À toi de répondre" : "À toi de choisir"; }
function telAppel(moi){
  // Sans l'écran principal, le choix ne passerait pas : on n'appelle pas pour rien.
  var l = tel.etat === "ok" ? aDecider(moi) : [];
  return !l.length ? "" : '<button class="tel-appel" data-tel="appel" data-ids="'+esc(l.map(function(o){ return o.id; }).join(" "))+'"><span><b>'+esc(l.length > 1 ? l.length+(l[0].note ? " parties en cours" : " choix t'attendent") : l[0].dit)+'</b>'+agirSur(l)+'</span><i aria-hidden="true">&#8594;</i></button>';
}
function majAppel(){
  var b = document.querySelector(".tel-appel");
  if (!b) return;
  var vu = b.getAttribute("data-ids").split(" ").some(function(k){
    var c = document.getElementById("decide-"+k), r = c && c.getBoundingClientRect();
    // Un bout qui dépasse ne suffit pas : il faut que ça se lise.
    return r && Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) > Math.min(170, r.height * .8);
  });
  b.classList.toggle("montre", !vu);
  b.tabIndex = vu ? -1 : 0;
}
function allerAuChoix(){
  // Dans l'album ou le catalogue, on revient d'abord à sa page.
  if (tel.album || tel.catalogue){ tel.versChoix = true; history.back(); return; }
  var b = document.querySelector(".tel-appel"), c = b && document.getElementById("decide-"+b.getAttribute("data-ids").split(" ")[0]);
  if (c) c.scrollIntoView({ block:"start", behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function retourVersChoix(){ if (tel.versChoix){ tel.versChoix = false; allerAuChoix(); } }

function telPorte(titre, texte, suite){
  return '<div class="tel-porte"><span class="sigle">Tourneo</span><h1>'+esc(titre)+'</h1><p>'+esc(texte)+'</p>'+(suite || "")+'</div>';
}
function aChoisi(x, j){ return roleDans(x, j) !== "absent" || !!x.paris[j]; }

function vueTelephone(moi){
  if (tel.album) return telAlbum();
  if (tel.catalogue && enPreparation()) return telCatalogue(moi);
  // Qui n'est pas là n'a rien à choisir ; ce qui est joué lui reste.
  var la = !estParti(moi.id);
  var ouverts  = E.epreuves.filter(function(x){ return la && x.statut === "declarations"; });
  var enJeu    = E.epreuves.filter(function(x){ return x.statut === "en_jeu" && (la || roleDans(x, moi.id) !== "absent"); });
  var aVenir   = E.epreuves.filter(function(x){ return la && x.statut === "a_venir"; });
  var finis    = E.epreuves.filter(function(x){ return x.statut === "terminee"; })
                           .sort(function(a,b){ return (b.rangFin||0) - (a.rangFin||0); });

  var h = telPages() + '<header class="tel-tete"><button class="portrait-bouton" data-tel="profil" aria-label="Changer ta photo">'+jeton(moi.id, true)+'<span class="insigne">'+APPAREIL+'</span></button>'+
    '<div class="tel-qui"><h1>'+esc(moi.nom)+'</h1><span>'+esc(E.nom || "Tournoi maison")+'</span></div>'+
    (album.max && !tel.enFile ? '<button class="tel-photo" data-tel="photo-prendre" aria-label="Prendre une photo">'+APPAREIL+'</button>' : '')+'</header>';
  h += telEssai(moi);
  if (tel.etat === "coupe")
    h += '<div class="avis grave" role="status">Le lien est coupé. '+CONSEIL_LIEN+' Ça reviendra tout seul.</div>';
  else if (LIGNE) h += telAvantSoiree(moi, enJeu.length + ouverts.length + finis.length);
  else if (tel.etat === "absent")
    h += '<div class="avis grave" role="status">L\'écran principal est fermé. Tu peux regarder, tes choix devront attendre.</div>';
  // Au-dessus de tout : le score et le podium changent de hauteur à mesure
  // qu'on note, et feraient glisser les noms sous le doigt.
  h += telQuand(CODE_JOUEUR, moi) + telAbsent(moi) + telMarqueur(moi, enJeu);
  h += (la || aLaisseTrace(moi.id) || maLigue(moi) ? telScore(moi) : "") + telSouvenir(moi) + telMesPrix(moi) + defisPour(moi.id).map(telDefiRecu).join("");

  if (la) h += telVote(moi);
  if (ouverts.length) h += entete("À toi", ouverts.length > 1 ? "Fais tes choix." : "Fais ton choix.")+
    ouverts.map(function(x){ return telChoix(x, moi); }).join("");
  if (enJeu.length) h += entete("En ce moment", "Ça joue.")+
    enJeu.map(function(x){ return telEnJeu(x, moi); }).join("");
  h += telPhotos() + (la ? telPreparation(moi) : "");
  if (la && !choixDuVote().length && !enPreparation() && !(LIGNE && tel.etat === "absent") && !tel.enFile && !ouverts.length && !enJeu.length && !defisPour(moi.id).length && (aVenir.length || !finis.length))
    h += '<div class="carte tel-calme">Rien à décider pour l\'instant. La prochaine partie s\'ouvrira ici toute seule.</div>';

  if (aVenir.length) h += entete(soireeCommencee() ? "À venir" : "C'est décidé", soireeCommencee() ? "Ce qui s'en vient." : "Au programme.", "Dis ce qui te tente : tu seras inscrit dès l'ouverture.")+
    '<div class="tel-liste">'+aVenir.map(function(x){ return telAVenir(x, moi); }).join("")+'</div>';
  // Avant la soirée, on veut savoir comment ça marche ; ensuite, on veut
  // d'abord savoir où on en est.
  if (!soireeCommencee()) h += telRegles();
  if (la && !tel.enFile && (!LIGNE || tel.etat === "ok")) h += telLancerDefi(moi);
  if (finis.length) h += entete("Déjà joué", "Ce que tu as fait.")+
    '<div class="tel-liste">'+finis.map(function(x){ return telFini(x, moi); }).join("")+'</div>';

  h += telClassement(moi) + telLigue(moi) + (soireeCommencee() ? telRegles() : "") + telProfil(moi);
  if (tel.message) h += '<div class="tel-message'+(tel.bon ? ' bon' : '')+'" role="alert">'+esc(tel.message)+'</div>';
  return h;
}

/* En ligne, la page vit bien avant la soirée. On dit ce qui est noté et
   comment revenir, plutôt que d'annoncer une panne qui n'en est pas une. */
function telAvantSoiree(moi, commence){
  if (tel.enFile)
    return '<div class="avis info" role="status"><strong>C\'est noté, '+esc(moi.nom)+'.</strong> L\'organisateur verra ton inscription en ouvrant la soirée. '+
      'Pour revenir ici, rouvre simplement l\'invitation.</div>';
  if (tel.etat !== "absent") return "";
  return '<div class="avis info" role="status">'+(commence
    ? "L'écran principal est fermé pour l'instant. Ce qui te tente pour la suite est noté quand même."
    : "La soirée n'est pas encore ouverte. Dis déjà ce qui te tente : c'est noté.")+'</div>';
}

function avanceTexte(n){ return fmt(n)+" point"+(n > 1 ? "s" : ""); }
// Le score, sauf sous le sceau : la promesse vaut aussi sur les téléphones.
function telScore(moi){
  if (estAveugle())
    return '<section class="tel-score scelle-tel"><div class="gros">&#9878;</div><div><b>Classement scellé</b>'+
      '<span>Tes points s\'accumulent en silence. Tout se révèle à la fin.</span></div></section>';
  var L = maLigue(moi);
  if (L) return '<section class="tel-score" aria-label="Ta place dans la ligue"><div class="gros chiffre">'+fmt(L.r.total)+'<small>pts</small></div>'+
    '<div><b>'+(L.place === 1 ? "Tu mènes la ligue" : ordinal(L.place)+" de la ligue")+'</b><span>en '+esc(pluriel(L.r.soirees, "soirée"))+'. La prochaine repart à zéro.</span></div></section>';
  var cl = classement(), i = cl.map(function(r){ return r.joueur.id; }).indexOf(moi.id), r = cl[i];
  var commence = cl.length && cl[0].total > 0, ecart = commence ? arrondir(cl[0].total - r.total) : 0;
  var place = !commence ? (soireeCommencee() ? "La soirée commence" : "La soirée s'en vient")
    : (i === 0 ? "Tu mènes" : ordinal(i+1)+" sur "+cl.length);
  var detail = !commence ? "Tes points s'afficheront ici en direct."
    : (i === 0 ? (cl[1] ? (arrondir(r.total - cl[1].total) > 0 ? avanceTexte(arrondir(r.total - cl[1].total))+" d'avance sur "+cl[1].joueur.nom : "à égalité avec "+cl[1].joueur.nom) : "")
               : (ecart > 0 ? "à "+avanceTexte(ecart)+" "+deNom(cl[0].joueur.nom) : "à égalité avec "+cl[0].joueur.nom));
  // Qui arrive au quatrième jeu n'a pas besoin de lire d'abord qu'il est dernier.
  if (commence && !r.total && epreuvesRestantes() && !aLaisseTrace(moi.id)){ place = "À toi de jouer"; detail = "Il reste "+pluriel(epreuvesRestantes(), "jeu", "x")+" ce soir."; }
  return '<section class="tel-score" aria-label="Ton score"><div class="gros chiffre">'+fmt(r.total)+'<small>pts</small></div>'+
    '<div><b>'+esc(place)+'</b><span>'+esc(detail)+'</span></div></section>';
}

function telBouton(o){
  var actif = !!o.actif, cle = o.cle;
  return '<button class="tel-choix '+(o.ton||"")+(actif?" actif":"")+(tel.envoi===cle?" envoi":"")+'" data-tel="'+o.type+'"'+
    (o.ep ? ' data-ep="'+esc(o.ep)+'"' : '')+(o.p ? ' data-p="'+esc(o.p)+'"' : '')+(o.val ? ' data-val="'+esc(o.val)+'"' : '')+' data-cle="'+esc(cle)+'"'+
    ' aria-pressed="'+actif+'"'+(o.bloque ? ' data-refus="'+esc(o.bloque)+'"' : '')+'>'+
    (o.jid ? jeton(o.jid) : '')+'<span class="t"><b>'+esc(o.titre)+'</b>'+(o.note ? '<span>'+esc(o.note)+'</span>' : '')+'</span>'+
    (actif ? '<span class="coche" aria-hidden="true">&#10003;</span>' : '')+'</button>';
}
function telTeteJeu(x, droite){
  return '<div class="rangee tel-jeu">'+blason(x, 20, "mini")+'<b>'+esc(x.nom)+'</b>'+(droite||"")+'</div>';
}

/* Une partie ouverte : tout est visible d'un coup, un seul geste par choix.
   Pas de panneau à déplier, pas de bouton « valider ». */
function telChoix(x, moi){
  var role = roleDans(x, moi.id), estrades = aEstrades(x), libres = placesLibres(x);
  var porteur = x.affiliations[moi.id], pari = x.paris[moi.id];
  var suivi = partisansDe(x, moi.id).length, ailleurs = tableDe(moi.id, x);
  var dit = role === "joue" && enEquipes(x) ? "Tu joues avec "+nomCamp(x, moi.id)+"." : role === "joue" ? "Tu joues"+(suivi ? ", et "+pluriel(suivi, "personne")+" "+(suivi>1?"comptent":"compte")+" sur toi." : ".")
          : role === "suit" ? (estrades ? "Tu encourages "+nomCamp(x, porteur)+"." : "Tu suis "+nomDe(porteur)+".")
          : role === "abstient" ? "Tu passes ton tour : "+pluriel(pointsPasse(x), "point")+" quand même."
          : pari ? "Tu mises sur "+nomDe(pari)+", sans plus."
          : ailleurs ? "Tu joues déjà : "+ailleurs.nom+"." : "Tu n'as pas encore choisi.";
  var h = '<section class="carte tel-carte" id="decide-jeu-'+esc(x.id)+'">'+telTeteJeu(x)+
    '<p class="tel-dit'+(aChoisi(x, moi.id) ? "" : " a-faire")+'">'+esc(dit)+'</p>';

  var jouer = "", ou = true;
  if (enEquipes(x)) h += telEquipes(x, moi, role);
  else if (role === "joue" || libres > 0)
    jouer = telBouton({ type:"joue", ep:x.id, cle:"joue"+x.id, ton:"joue", actif:role==="joue", titre:"Je joue",
      note: x.places ? (libres ? pluriel(libres, "place")+" "+(libres>1?"libres":"libre")+" sur "+x.places : "")
                     : (x.participants.length ? pluriel(x.participants.length, "inscrit") : "Sois le premier") });
  // Déjà assis ailleurs : suivre quelqu'un d'abord, jouer aux deux ensuite.
  if (ailleurs && role !== "joue") ou = false; else { h += jouer; jouer = ""; }

  var choix = role === "joue" || enEquipes(x) ? [] : porteursPossibles(x, moi.id);
  if (choix.length){
    h += '<h3>'+(estrades ? (libres > 0 ? (ou ? "Ou encourage" : "Encourage")+" quelqu'un" : "Qui encourages-tu ?") : (ou ? "Ou suis" : "Suis")+" quelqu'un")+'</h3>'+
      '<p class="tel-aide">'+(estrades || Number(E.reglages.tauxHeritage) === 100
        ? "Tu auras exactement ses points." : "Tu auras "+fmtTaux()+" de ses points.")+'</p><div class="tel-grille">'+
      choix.map(function(p){
        var actif = porteur === p.id, n = partisansDe(x, p.id).length, bloque = p.blocage && !actif;
        return telBouton({ type:"suit", ep:x.id, p:p.id, jid:p.id, cle:"suit"+x.id+p.id, ton:"suit"+(bloque?" bloque":""),
          actif:actif, titre:p.nom, bloque:bloque ? p.blocage.texte : "",
          note: bloque ? p.blocage.court : (n ? pluriel(n, estrades ? "partisan" : "affilié") : (estrades ? "pas encore de partisan" : "")) });
      }).join("")+'</div>';
  } else if (role !== "joue" && estrades && !enEquipes(x)) h += '<p class="tel-aide">Personne ne s\'est encore inscrit. Reviens dans un instant pour choisir ton camp.</p>';

  if (E.reglages.parisActifs && !estrades){
    var mises = misesPossibles(x, moi.id);
    if (mises.length) h += '<h3>En plus, qui va gagner ?</h3><p class="tel-aide">Si tu devines juste : +'+
      fmt(E.reglages.gainPari)+' points.</p><div class="tel-grille">'+mises.map(function(p){
        return telBouton({ type:pari===p.id?"pari-retire":"parie", ep:x.id, p:p.id, jid:p.id, cle:"parie"+x.id+p.id, ton:"parie"+(p.blocage?" bloque":""), actif:pari===p.id, titre:p.nom,
          bloque:p.blocage ? p.blocage.texte : "", note:p.blocage ? "Tu as déjà ses points" : "" });
      }).join("")+'</div>';
  }
  if (jouer) h += '<h3>Ou joue aux deux</h3><div class="tel-grille" style="margin-top:9px">'+jouer+'</div>';
  // Toujours en dernier : c'est permis, ce n'est pas l'invitation.
  if (E.reglages.abstentionActive || role === "abstient")
    h += '<h3>Pas cette fois ?</h3><div class="tel-grille" style="margin-top:9px">'+telBouton({ type:"passe", ep:x.id, cle:"passe"+x.id, ton:"passe", actif:role==="abstient",
      titre:"Je passe mon tour", note:pluriel(pointsPasse(x), "point")+", sans jouer ni choisir" })+'</div>';
  if (aChoisi(x, moi.id))
    h += '<button class="btn lien" data-tel="vide" data-ep="'+esc(x.id)+'" data-cle="vide'+esc(x.id)+'">Effacer mon choix</button>';
  return h + '</section>';
}
// D'abord jouer, dans l'équipe qu'on veut ; sinon, encourager.
function telEquipes(x, moi, role){
  var ma = role === "joue" ? equipeDe(x, moi.id) : -1, la = role === "suit" ? equipeDe(x, x.affiliations[moi.id]) : -1, pleines = equipesPleines(x);
  var h = lesEquipes(x).map(function(q){
    var autres = q.membres.filter(function(j){ return j !== moi.id; });
    return telBouton({ type:"joue", ep:x.id, p:String(q.k), cle:"joue"+x.id+q.k, ton:"joue e"+q.k, actif:ma === q.k, titre:"Je joue avec "+q.nom,
      note:autres.length ? enumerer(autres.map(nomDe)) : "Personne encore" }); }).join("");
  h = '<div class="tel-grille">'+h+'</div>';
  if (role === "joue") return h;
  return h + (pleines.length ? '<h3>Ou encourage une équipe</h3><p class="tel-aide">Tu auras exactement ses points.</p><div class="tel-grille">'+pleines.map(function(q){
    var n = partisansEquipe(x, q.k).length;
    return telBouton({ type:"suit", ep:x.id, p:q.membres[0], cle:"suit"+x.id+q.k, ton:"suit", actif:la === q.k, titre:q.titre, note:n ? pluriel(n, "partisan") : "pas encore de partisan" }); }).join("")+'</div>' : '');
}
function fmtTaux(){ return Math.round(Number(E.reglages.tauxHeritage) || 0) + "\u00A0%"; }

function telEnJeu(x, moi){
  var role = roleDans(x, moi.id), porteur = x.affiliations[moi.id], pari = x.paris[moi.id];
  var res = calculerEpreuve(x), estrades = aEstrades(x);
  var h = '<section class="carte tel-carte">'+telTeteJeu(x, '<span class="pastille etat en_jeu">en jeu</span>');
  if (enEquipes(x)) h += '<p class="tel-affiche">'+equipesPleines(x).map(function(q){ return '<span class="lien-nom e'+q.k+'"><b>'+esc(q.titre)+'</b></span>'; }).join('<i>contre</i>')+'</p>';
  else h += '<p class="tel-affiche">'+x.participants.map(function(p){
    return '<span class="lien-nom">'+jeton(p)+esc(nomDe(p))+'</span>'; }).join(estrades ? '<i>contre</i>' : "")+'</p>';

  if (role === "suit"){
    h += '<button class="tel-bravo" data-tel="bravo" data-ep="'+esc(x.id)+'"><span class="mains" aria-hidden="true">&#128079;</span>'+
      '<b>'+(enEquipes(x) ? 'Allez '+esc(nomCamp(x, porteur)) : 'Vas-y '+esc(nomDe(porteur)))+' !</b><span><span data-bravo="'+esc(x.id)+'|'+esc(porteur)+'">'+bravosTexte(x, porteur)+'</span></span></button>'+
      '<p class="tel-aide">Tape autant que tu veux'+(estrades ? ", ça s'affiche sur la télé" : "")+'.</p>';
  } else if (role === "joue"){
    var n = enEquipes(x) ? partisansEquipe(x, equipeDe(x, moi.id)).length : partisansDe(x, moi.id).length;
    if (enEquipes(x)) h += '<p class="tel-aide">Tu joues avec '+esc(nomCamp(x, moi.id))+(membres(x, equipeDe(x, moi.id)).length > 1 ? ' : '+esc(enumerer(membres(x, equipeDe(x, moi.id)).filter(function(j){ return j !== moi.id; }).map(nomDe))) : '')+'.</p>';
    h += '<p class="tel-dit">'+(x.petit ? "C'est à toi : "+reglePetit(x)+"." : n ? pluriel(n, "personne")+" "+(n>1?"sont":"est")+" derrière toi. Bonne partie !" : "C'est à toi. Bonne partie !")+'</p>';
  } else if (role === "abstient") h += '<p class="tel-dit">Tu passes ton tour : '+pluriel(pointsPasse(x), "point")+' à la fin du jeu.</p>';
  else h += '<p class="tel-aide">'+(pari ? "" : "Tu regardes celle-ci. Rien à perdre, rien à gagner.")+'</p>';
  if (pari && E.reglages.parisActifs && !estrades) h += '<p class="tel-aide">Ta mise : '+esc(nomDe(pari))+'.</p>';

  if (x.petit) return h + (direPetit(x) ? '<p class="tel-aide">'+esc(direPetit(x))+'.</p>' : '')+'</section>';
  if (res.classee) h += '<div class="tel-podium">'+podium(x, 3).map(function(o,i){
    return '<span'+(o.jid===moi.id || o.membres && o.membres.indexOf(moi.id) !== -1 ?' class="moi"':'')+'><b>'+(i+1)+'</b>'+esc(nomPodium(o))+'<i class="chiffre">'+fmt(o.v.pts)+'</i></span>'; }).join("")+'</div>';
  return h + '</section>';
}
function bravosTexte(x, p){
  var n = bravosDe(x, p) + (tel.bravosAEnvoyer[x.id] || 0);
  return n ? pluriel(n, "bravo")+" jusqu'ici" : "Lance le premier bravo";
}

/* Un défi reçu : deux boutons, et rien n'insiste. Le non reste entre nous. */
function telDefiRecu(d){
  return '<section class="carte tel-carte tel-defi" id="decide-defi-'+esc(d.id)+'"><div class="rangee">'+jeton(d.de, true)+
    '<b>'+esc(nomDe(d.de))+' te défie : '+esc(d.jeu)+'</b></div>'+
    '<p class="tel-aide">Le salon choisira son camp. Ça vaut la moitié d\'un jeu.</p><div class="tel-grille">'+
    telBouton({ type:"defi-oui", val:d.id, cle:"oui"+d.id, ton:"joue plein", titre:"Je relève le défi" })+
    telBouton({ type:"defi-non", val:d.id, cle:"non"+d.id, titre:"Pas cette fois", note:"Rien ne s'affichera à la télé" })+'</div></section>';
}
function telLancerDefi(moi){
  var h = entete("Défis", "Toi contre qui ?"), miens = E.defis.filter(function(d){ return d.de === moi.id; });
  var attend = miens.filter(function(d){ return d.statut === "lance"; })[0];
  var refus = miens.filter(function(d){ return d.statut === "refuse" && !d.vu; });
  h += refus.map(function(d){
    return '<div class="carte tel-calme">'+esc(nomDe(d.a))+' passe son tour cette fois. '+
      '<button class="btn mini" data-tel="defi-retirer" data-val="'+esc(d.id)+'" data-cle="vu'+esc(d.id)+'">Compris</button></div>'; }).join("");
  if (attend)
    return h + '<section class="carte tel-carte"><p class="tel-dit" style="margin-top:0">Tu as défié '+esc(nomDe(attend.a))+' : '+esc(attend.jeu)+'.</p>'+
      '<p class="tel-aide">On attend sa réponse.</p><button class="btn lien" data-tel="defi-retirer" data-val="'+esc(attend.id)+'" data-cle="retire'+esc(attend.id)+'">Retirer mon défi</button></section>';
  var non = defisFermes() || (defisLances(moi.id) >= DEFIS_PAR_JOUEUR ? "Tu as lancé tes "+DEFIS_PAR_JOUEUR+" défis de la soirée. On peut encore te défier." : null);
  if (non) return h + '<div class="carte tel-calme">'+esc(non)+'</div>';

  var autres = presents().filter(function(j){ return j.id !== moi.id && !miens.some(function(d){ return d.a === j.id && d.statut === "refuse"; }); });
  if (!autres.length) return "";
  if (!autres.some(function(j){ return j.id === tel.cible; })) tel.cible = "";
  h += '<section class="carte tel-carte"><p class="tel-aide">Choisis quelqu\'un, puis un jeu. '+
    'Tu en as '+(DEFIS_PAR_JOUEUR - defisLances(moi.id))+' à lancer ce soir.</p><div class="tel-puces">'+autres.map(function(j){
      return '<button class="tel-puce'+(tel.cible===j.id?" actif":"")+'" data-tel="cible" data-p="'+esc(j.id)+'" aria-pressed="'+(tel.cible===j.id)+'">'+jeton(j.id)+esc(j.nom)+'</button>'; }).join("")+'</div>';
  if (tel.cible) h += '<h3>Défier '+esc(nomDe(tel.cible))+' à quoi ?</h3><div class="tel-puces" style="margin-top:9px">'+jeuxDefiables().map(function(g){
      return '<button class="tel-puce jeu'+(tel.envoi==="defi"+g.nom?" envoi":"")+'" data-tel="defier" data-p="'+esc(tel.cible)+'" data-val="'+esc(g.nom)+'" data-cle="defi'+esc(g.nom)+'">'+esc(g.nom)+'</button>'; }).join("")+'</div>';
  return h + '</section>';
}

function telMesPrix(moi){
  var l = lesPrix();
  if (!l.length) return "";
  var miens = l.filter(function(p){ return p.qui.indexOf(moi.id) !== -1; });
  return (miens.length ? miens.map(function(p){
      return '<section class="carte tel-prix"><span class="sceau-prix">'+svgIcone("trophee", 34)+'</span><div><b>'+esc(p.nom)+'</b><span>'+
        (p.qui.length > 1 ? "Partagé avec "+esc(enumerer(p.qui.filter(function(j){ return j !== moi.id; }).map(nomDe)))+" : " : "Il est à toi : ")+esc(p.d)+'.</span></div></section>'; }).join("") : '')+
    entete("Les prix", "Qui a fait la soirée.")+'<div class="tel-liste">'+l.map(function(p){
      return '<div class="tel-ligne'+(p.qui.indexOf(moi.id) !== -1 ? " moi" : "")+'">'+jeton(p.qui[0])+'<span class="t"><b>'+esc(nomsPrix(p))+'</b><span>'+esc(p.nom)+' : '+esc(p.d)+'</span></span></div>'; }).join("")+'</div>';
}

function telAVenir(x, moi){
  if (x.defi) return '<div class="tel-ligne">'+blason(x, 18, "mini")+'<span class="t"><b>'+esc(x.nom)+'</b><span>'+
    esc(x.defi.de === moi.id || x.defi.a === moi.id ? "Toi contre "+nomDe(x.defi.de === moi.id ? x.defi.a : x.defi.de)+". Prépare-toi !" : affiche(x))+'</span></span></div>';
  if (vientDailleurs(x)) return telJeuPropose(x, moi);
  var qui = interesses(x), veut = qui.indexOf(moi.id) !== -1, n = qui.length, places = Number(x.places) || 0;
  var note = enEquipes(x) ? x.equipes+" équipes"+(n ? " · "+pluriel(n, "intéressé") : "") : x.petit ? reglePetit(x)+(n ? " · "+pluriel(n, "intéressé") : "") : n ? pluriel(n, "intéressé") : (places ? places+" places" : "Ouvert à tous");
  if (veut && places && qui.indexOf(moi.id) >= places) note = "En réserve : "+places+" places, "+n+" intéressés";
  return '<div class="tel-ligne">'+blason(x, 18, "mini")+'<span class="t"><b>'+esc(x.nom)+'</b><span>'+esc(note)+'</span></span>'+
    '<button class="tel-envie'+(veut?" actif":"")+(tel.envoi==="envie"+x.id?" envoi":"")+'" data-tel="envie" data-ep="'+esc(x.id)+'" data-val="'+(veut?"":"1")+'" data-cle="envie'+esc(x.id)+'" '+
    'aria-pressed="'+veut+'" aria-label="Je veux jouer à '+esc(x.nom)+'">'+(veut ? "&#10003; Je joue" : "Je veux jouer")+'</button></div>';
}

/* --- Avant la soirée ------------------------------------------------------
   Ce que les autres proposent, et de quoi proposer à son tour. */
function telPreparation(moi){
  var h = "", mes = apportsDe(moi.id), props = propositionsTriees();
  if (mes.length) h += '<div class="avis info tel-rappel"><strong>Tu apportes :</strong> '+esc(enumerer(mes.map(function(x){ return x.nom; })))+'.</div>';
  if (soireeCommencee()) return h;
  if (props.length) h += entete("Avant la soirée", "Ce qui se propose.", "Inscris-toi à ce qui te tente. L'organisateur choisira ce qui se joue.")+
    '<div class="tel-liste">'+props.map(function(x){ return telJeuPropose(x, moi); }).join("")+'</div>';
  if (!enPreparation()) return h;
  h += entete("Ton idée", "Propose un jeu.");
  if (propositionsDe(moi.id) >= PROPOSITIONS_PAR_JOUEUR)
    return h + '<div class="carte tel-calme">Tu as proposé tes '+PROPOSITIONS_PAR_JOUEUR+' jeux. Retires-en un pour faire de la place.</div>';
  return h + '<section class="carte tel-carte"><label class="champ"><span class="nom">Quel jeu ?</span>'+
      '<input type="text" id="tel-jeu" maxlength="'+LONGUEUR_JEU+'" value="'+esc(tel.jeu)+'" placeholder="Écris-le, ou touche une idée" autocomplete="off" enterkeyhint="done"></label>'+
    '<div class="tel-puces" id="tel-suggestions">'+telSuggestions()+'</div>'+
    '<button class="tel-choix tel-parcourir" data-tel="cat-ouvrir"><span class="trio-images">'+["Catan", "Rocket League", "Poker"].map(function(n){ return balise({ nom:n }); }).join("")+'</span>'+
      '<span class="t"><b>Tout le catalogue</b><span>'+catalogue().length+' jeux à parcourir</span></span></button>'+
    '<div class="tel-grille" style="margin-top:15px">'+
    telBouton({ type:"propose", val:"1", cle:"propose1", ton:"joue plein", titre:"Je le propose et je l'apporte" })+
    telBouton({ type:"propose", cle:"propose0", titre:"Je le propose", note:"Mais je ne l'ai pas" })+'</div></section>';
}
function telSuggestions(){
  return suggestionsJeux(tel.jeu).map(function(n){
    var f = familleDuNom(n) || { icone:"manette" }, choisi = cleNom(n) === cleNom(tel.jeu), deja = jeuNomme(n);
    return '<button class="tel-puce jeu'+(choisi ? ' actif' : '')+'" data-tel="suggestion" data-val="'+esc(n)+'" aria-pressed="'+choisi+'">'+
      balise({ nom:n, icone:f.icone, image:imageDuNom(n) })+'<span>'+esc(n)+(deja ? '<small>'+(proposition(deja.id) ? "déjà proposé" : "au programme")+'</small>' : '')+'</span>'+(choisi ? ' &#10003;' : '')+'</button>'; }).join("");
}
/* Le catalogue au complet, sur toute la page. On touche un jeu, et les deux
   mêmes boutons que d'habitude se présentent en bas, sous le pouce : proposer
   trois jeux de suite ne demande jamais de revenir en arrière. */
function telCatalogue(moi){
  return '<div class="tel-cat"><div class="cat-barre"><div class="rangee" style="gap:9px">'+
      '<button class="btn" data-tel="cat-fermer" aria-label="Revenir à ta page">&#8592;</button>'+
      '<input type="search" id="tel-cherche" value="'+esc(chercheJeu)+'" maxlength="'+LONGUEUR_JEU+'" placeholder="Chercher un jeu" aria-label="Chercher un jeu" autocomplete="off" enterkeyhint="search"></div>'+pucesRayons()+'</div>'+
    '<div id="cat-resultats">'+resultatsCatalogue()+'</div>'+(tel.choisi ? telChoisi(moi) : '')+
    (tel.message ? '<div class="tel-message'+(tel.bon ? ' bon' : '')+'" role="alert">'+esc(tel.message)+'</div>' :
      tel.envoi ? '<div class="tel-message bon" role="status">On l\'envoie&hellip;</div>' : '')+'</div>';
}
function telTuile(o){
  var g = o.g, x = jeuNomme(g.nom), choisi = cleNom(tel.choisi) === o.cle, n = x ? interesses(x).length : 0;
  var mien = x && x.envies.indexOf(tel.moi) !== -1;
  return '<button class="jeu-cat'+(choisi ? ' choisi' : '')+(mien ? ' pris' : '')+'" data-tel="cat-jeu" data-val="'+esc(g.nom)+'" aria-pressed="'+choisi+'"><span class="v">'+
      balise({ nom:g.nom, image:imageDuNom(g.nom), icone:g.icone })+(mien ? '<span class="coche" aria-hidden="true">&#10003;</span>' : '')+
      (x && !mien ? '<span class="ruban">'+(proposition(x.id) ? 'Proposé' : 'Au programme')+(n ? ' &middot; '+n : '')+'</span>' : '')+'</span>'+
    '<b>'+esc(g.nom)+'</b><span class="m">'+esc(mien ? "tu joues" : [g.console ? CONSOLES[g.console].court : "", g.places === 2 ? "duel" : "", g.petit ? "petit jeu" : "", g.equipes ? "en équipes" : ""].filter(Boolean).join(" · ") || o.f.rayon)+'</span></button>';
}
function telAutreJeu(t){
  return '<button class="tel-choix" data-tel="cat-jeu" data-val="'+esc(t)+'"><span class="t"><b>&#171;&#160;'+esc(t)+'&#160;&#187;</b><span>Pas au catalogue ? Propose-le quand même.</span></span></button>';
}
function telChoisi(moi){
  var x = jeuNomme(tel.choisi), f = familleDuNom(tel.choisi) || { icone:"manette" }, mien = x && x.envies.indexOf(moi.id) !== -1, refus = refusProposer(moi.id, tel.choisi), fiche = ficheJeu(tel.choisi), dit;
  dit = mien ? "Tu es dans la liste." : x ? (interesses(x).length ? pluriel(interesses(x).length, "intéressé") : "Personne encore") : "";
  dit = [fiche ? fiche.joueurs : "", fiche ? fiche.duree : "", fiche && fiche.petit ? "petit jeu" : "", dit].filter(Boolean).join(" · ");
  return '<div class="tel-choisi" role="region" aria-label="'+esc(tel.choisi)+'"><div class="rangee" style="gap:12px">'+
      balise({ nom:tel.choisi, image:imageDuNom(tel.choisi), icone:f.icone })+'<span class="t"><b>'+esc(x ? x.nom : tel.choisi)+'</b>'+(dit ? '<span>'+esc(dit)+'</span>' : '')+'</span>'+
      '<button class="btn" data-tel="cat-jeu" data-val="" aria-label="Fermer">&#10005;</button></div>'+
    (fiche ? '<p class="resume">'+esc(fiche.resume)+'</p>' : '')+
    (mien ? '' : refus ? '<p class="tel-aide">'+esc(refus)+'</p>' : '<div class="tel-grille">'+
      telBouton({ type:"propose", val:"1", cle:"propose1", ton:"joue plein", titre:(x ? "Je veux jouer" : "Je le propose")+" et je l'apporte" })+
      telBouton({ type:"propose", cle:"propose0", titre:x ? "Je veux jouer" : "Je le propose", note:"Mais je ne l'ai pas" })+'</div>')+'</div>';
}
// Le bouton Retour du téléphone doit ramener à la page, pas quitter Tourneo.
function ouvrirCatalogueTel(){
  tel.defile = window.scrollY; tel.catalogue = true; tel.choisi = ""; tel.message = "";
  rayonVu = consoleVue = ""; chercheJeu = tel.jeu;
  try { history.pushState({ catalogue:1 }, ""); } catch(e){}
  rendreTelephone(); window.scrollTo(0, 0); montrerPuces();
}
function fermerCatalogueTel(){
  if (!tel.catalogue) return;
  tel.catalogue = false; tel.choisi = ""; chercheJeu = "";
  rendreTelephone(); window.scrollTo(0, tel.defile); retourVersChoix();
}
function telJeuPropose(x, moi){
  var veut = x.envies.indexOf(moi.id) !== -1, apporte = x.apporte.indexOf(moi.id) !== -1, n = interesses(x).length;
  var seul = proposition(x.id) && x.propose === moi.id && !x.envies.concat(x.apporte).some(function(q){ return q !== moi.id; });
  function choix(type, actif, oui, non){
    return '<button class="tel-envie'+(actif?" actif":"")+(tel.envoi===type+x.id?" envoi":"")+'" data-tel="'+type+'" data-ep="'+esc(x.id)+'" data-val="'+(actif?"":"1")+'" '+
      'data-cle="'+type+esc(x.id)+'" aria-pressed="'+actif+'" aria-label="'+esc(non+" : "+x.nom)+'">'+(actif ? "&#10003; "+oui : non)+'</button>';
  }
  return '<div class="tel-ligne tel-propose">'+blason(x, 18, "mini")+'<span class="t"><b>'+esc(x.nom)+'</b><span>'+
      esc([x.propose === moi.id ? "Ton idée" : (x.propose ? "Idée "+deNom(nomDe(x.propose)) : ""), n ? pluriel(n, "intéressé") : ""].filter(Boolean).join(", "))+'</span>'+
      '<span class="apport'+(quiApporte(x).length ? "" : " manque")+'">'+esc(apportTexte(x, moi.id))+'</span></span>'+
    '<div class="tel-deux">'+choix("envie", veut, "Je joue", "Je veux jouer")+
      (apporte || !quiApporte(x).length ? choix("apporte", apporte, "Je l'apporte", "Je l'apporte") : "")+
      (seul ? '<button class="btn lien" data-tel="propose-retire" data-ep="'+esc(x.id)+'" data-cle="retire'+esc(x.id)+'">Retirer</button>' : "")+'</div></div>';
}
function clicProposer(apporte){
  var champ = document.getElementById("tel-jeu"), nom = texteCourt(champ ? champ.value : tel.catalogue ? tel.choisi : tel.jeu, LONGUEUR_JEU);
  var refus = refusProposer(tel.moi, nom), deja = jeuNomme(nom);
  if (champ) champ.blur();
  if (refus){ annoncer(refus); rendreDoux(); return; }
  tel.jeu = tel.choisi = "";
  if (champ) champ.value = "";
  demander("propose", { val:nom, p:apporte ? "1" : "" }, "propose"+(apporte ? 1 : 0),
    deja ? "« "+deja.nom+" » y était déjà : te voilà dans la liste." : "« "+nom+" » est proposé à tout le monde.");
}

function telFini(x, moi){
  var v = calculerEpreuve(x).parJoueur[moi.id], texte = "Tu n'as pas participé", pts = "";
  if (v){
    if (x.petit) texte = v.pts === null ? "Tu as joué" : x.petit === "gagnant" ? (v.pts > 0 ? "Tu as gagné" : "Tu as joué") : (v.pts < 0 ? "Tu as perdu" : "Tu t'en es bien sorti");
    else if (v.role === "joue" && enEquipes(x)) texte = v.pts === null ? "Tu as joué, sans rang"
      : (podiumEquipes(x, 1)[0].v.pts === v.pts ? "Tu as gagné avec " : "Tu as joué avec ")+nomCamp(x, moi.id);
    else if (v.role === "joue"){
      var devant = x.participants.filter(function(p){
        var o = calculerEpreuve(x).parJoueur[p]; return o && o.pts !== null && p !== moi.id && o.brut > v.brut; }).length;
      texte = v.pts === null ? "Tu as joué, sans rang" : "Tu as joué, "+ordinal(devant+1)+" sur "+x.participants.length;
    } else if (v.role === "suit") texte = (aEstrades(x) ? "Tu as encouragé " : "Tu as suivi ")+nomCamp(x, v.porteur);
    else if (v.role === "abstient") texte = "Tu as passé ton tour";
    else texte = v.pariGagne ? "Pronostic réussi" : "Pronostic raté";
    if (v.pariGagne && v.role !== "parie") texte += ", pronostic réussi";
    pts = v.pts === null ? "&#8212;" : signe(v.pts);
  }
  return '<div class="tel-ligne">'+blason(x, 18, "mini")+'<span class="t"><b>'+esc(x.nom)+'</b><span>'+esc(texte)+'</span></span>'+
    '<span class="chiffre tel-pts">'+pts+'</span></div>';
}

function telClassement(moi){
  if (estAveugle()) return "";
  var cl = classement();
  if (!cl.length || cl[0].total <= 0) return "";
  return entete("Classement", "Où en est tout le monde.")+'<div class="tel-liste">'+cl.map(function(r,i){
    return '<div class="tel-ligne'+(r.joueur.id===moi.id?" moi":"")+'"><span class="chiffre tel-rang">'+(i+1)+'</span>'+jeton(r.joueur.id)+
      '<span class="t"><b>'+esc(r.joueur.nom)+'</b>'+(estParti(r.joueur.id) ? '<span>a quitté</span>' : '')+'</span><span class="chiffre tel-pts">'+fmt(r.total)+'</span></div>';
  }).join("")+'</div>';
}

/* Entre deux soirées, le cumul. Pendant la soirée, on regarde la soirée. */
function maLigue(moi){
  var l = soireeCommencee() || !Array.isArray(E.ligue) ? [] : E.ligue, i = l.map(function(r){ return cleLigue(r.nom); }).indexOf(cleLigue(moi.nom));
  return i === -1 ? null : { place:i + 1, r:l[i] };
}
function telLigue(moi){
  var l = Array.isArray(E.ligue) ? E.ligue : [], mienne = maLigue(moi);
  if (soireeCommencee() || !l.length) return "";
  var i = mienne ? mienne.place - 1 : -1, court = l.length > 8;
  return entete("La ligue", "Le cumul des soirées.")+'<div class="tel-liste">'+l.map(function(r, n){
    if (court && n > 4 && n !== i) return "";
    return '<div class="tel-ligne'+(n === i ? " moi" : "")+'"><span class="chiffre tel-rang">'+(n + 1)+'</span><span class="t"><b>'+esc(r.nom)+'</b><span>'+
      esc(pluriel(r.soirees, "soirée")+(r.victoires ? ", "+pluriel(r.victoires, "victoire") : ""))+'</span></span><span class="chiffre tel-pts">'+fmt(r.total)+'</span></div>'; }).join("")+'</div>';
}

function telRegles(){ return entete("Les règles", "Comment ça compte.") + tuilesRegles(false); }

function telProfil(moi){
  var actuelle = String(moi.couleur).toUpperCase();
  return '<div id="tel-profil">'+entete("Ton profil", "À ton goût.")+'</div><section class="carte tel-carte">'+
    '<span class="nom tel-etiquette">Ta photo, ou un personnage</span>'+choixPortrait(moi, "data-tel")+
    '<label class="champ"><span class="nom">Ton nom</span><input type="text" data-tel-champ="nom" maxlength="'+LONGUEUR_NOM+'" value="'+esc(moi.nom)+'" autocomplete="off" enterkeyhint="done">'+
      '<span class="aide">Garde la même orthographe d\'une soirée à l\'autre : c\'est elle qui relie tes points dans la ligue.</span></label>'+
    '<label class="champ"><span class="nom">Ton cri de ralliement</span><input type="text" data-tel-champ="cri" maxlength="'+LONGUEUR_CRI+'" value="'+esc(moi.cri||"")+'" placeholder="Pas de pitié !" autocomplete="off" enterkeyhint="done">'+
      '<span class="aide">Il s\'affiche sur la télé quand tu joues un duel.</span></label>'+
    '<span class="nom tel-etiquette" id="tel-couleurs">Ta couleur</span><div class="tel-couleurs" role="group" aria-labelledby="tel-couleurs">'+
      PALETTE.map(function(c, i){
        return '<button data-tel="couleur" data-val="'+c+'" data-cle="couleur'+i+'" style="background:'+c+'" aria-label="Couleur '+(i+1)+'" aria-pressed="'+(c.toUpperCase()===actuelle)+'"></button>';
      }).join("")+'</div></section>'+
    '<p class="tel-pied">Tourneo &middot; '+(LIGNE ? "ton nom, ta photo et tes points restent sur le serveur de l\'organisateur" : "rien ne sort de la maison")+'.</p>'+telGererPages(moi);
}

// On la montre tout de suite ; si elle ne passe pas, l'ancienne revient.
function changerPortrait(p){
  var moi = trouverJoueur(tel.moi), avant = moi && moi.portrait, photo = p.indexOf("data:") === 0;
  if (!moi || p === avant) return;
  moi.portrait = p;
  demander("portrait", { val:photo ? "" : p, image:photo ? p : "" }, "portrait", photo ? "C'est ta nouvelle photo." : "", function(){
    var m = trouverJoueur(tel.moi); if (m && m.portrait === p) m.portrait = avant;
  });
}

/* --- Démarrer ------------------------------------------------------------- */
function demarrerTelephone(){
  document.body.classList.add("telephone");
  // Revenu par l'adresse toute nue : on le ramène à sa page.
  if (!CODE_JOUEUR && !INVITATION && !ADMIN && Stockage.lire(CLE_MON_CODE)){
    location.replace("#j=" + Stockage.lire(CLE_MON_CODE)); location.reload(); return;
  }
  document.addEventListener("click", function(evt){
    var i = evt.target.closest("[data-inv]");
    if (i){ clicInvitation(i); return; }
    var b = evt.target.closest("[data-tel]");
    if (!b) return;
    var type = b.getAttribute("data-tel"), o = { ep:b.getAttribute("data-ep"), p:b.getAttribute("data-p") };
    if (b.getAttribute("data-refus")){ annoncer(b.getAttribute("data-refus")); rendreDoux(); return; }
    if (type === "cible"){ tel.cible = tel.cible === o.p ? "" : o.p; rendreDoux(); return; }
    if (type === "bravo"){ applaudir(o.ep, b); return; }
    if (type === "profil"){ document.getElementById("tel-profil").scrollIntoView({ behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return; }
    if (type === "portrait"){ changerPortrait(b.getAttribute("data-val")); return; }
    if (type === "portrait-selfie" || type === "portrait-photo"){
      demanderPhoto(type === "portrait-selfie", function(d){
        if (d) changerPortrait(d); else { annoncer("Cette photo ne s'ouvre pas. Essaies-en une autre."); rendreDoux(); }
      });
      return;
    }
    if (type === "appel"){ allerAuChoix(); return; }
    if (/^page/.test(type)){ clicPages(type, b.getAttribute("data-val")); return; }
    if (/^note/.test(type)){ clicNote(b); return; }
    if (type === "souvenir"){ ouvrirSouvenir(tel.moi); return; }
    if (/^(photo|album)-/.test(type)){ clicAlbum(type); return; }
    if (type === "cat-ouvrir"){ ouvrirCatalogueTel(); return; }
    if (type === "cat-fermer"){ if (history.state && history.state.catalogue) history.back(); else fermerCatalogueTel(); return; }
    if (type === "cat-rayon" || type === "cat-console"){
      if (type === "cat-rayon"){ rayonVu = b.getAttribute("data-v"); consoleVue = ""; } else consoleVue = b.getAttribute("data-v");
      chercheJeu = ""; rendreTelephone(); window.scrollTo(0, 0); montrerPuces();
      return;
    }
    if (type === "cat-jeu"){
      o = b.getAttribute("data-val"); tel.choisi = o && cleNom(o) !== cleNom(tel.choisi) ? o : ""; tel.message = "";
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      rendreTelephone();
      return;
    }
    if (type === "propose"){ clicProposer(!!b.getAttribute("data-val")); return; }
    if (type === "suggestion"){
      tel.jeu = b.getAttribute("data-val");
      document.getElementById("tel-jeu").value = tel.jeu;
      document.getElementById("tel-suggestions").innerHTML = telSuggestions();
      return;
    }
    if (type === "pari-retire"){ type = "parie"; o.p = null; }
    if (type === "envie" || type === "apporte") o.val = !!b.getAttribute("data-val");
    if (type === "couleur" || type === "presence" || type === "essai" || type.indexOf("defi") === 0) o.val = b.getAttribute("data-val");
    demander(type, o, b.getAttribute("data-cle"));
  });
  // Les idées suivent la frappe, sans redessiner la page sous le clavier.
  window.addEventListener("scroll", majAppel, { passive:true });
  window.addEventListener("resize", majAppel);
  window.addEventListener("popstate", fermerCatalogueTel);
  document.addEventListener("input", function(evt){
    if (evt.target.id === "tel-cherche"){
      chercheJeu = evt.target.value;
      document.getElementById("cat-resultats").innerHTML = resultatsCatalogue();
      return;
    }
    if (evt.target.id !== "tel-jeu") return;
    tel.jeu = evt.target.value;
    document.getElementById("tel-suggestions").innerHTML = telSuggestions();
  });
  document.addEventListener("change", function(evt){
    var champ = evt.target.getAttribute("data-tel-champ");
    if (!champ) return;
    var moi = trouverJoueur(tel.moi), v = texteCourt(evt.target.value, champ === "nom" ? LONGUEUR_NOM : LONGUEUR_CRI);
    // On montre tout de suite ce qui vient d'être tapé ; l'écran principal
    // confirme un instant plus tard.
    if (moi && (v || champ === "cri")) moi[champ] = v;
    demander(champ, { val:v });
  });
  document.addEventListener("keydown", function(e){
    if (e.key === "Enter" && e.target.getAttribute && (e.target.id === "inv-nom" || e.target.id === "tel-jeu" || e.target.id === "tel-cherche" || e.target.getAttribute("data-tel-champ"))) e.target.blur();
  });
  // Au réveil du téléphone, on n'attend pas qu'une vieille requête expire.
  document.addEventListener("visibilitychange", function(){
    if (document.visibilityState !== "visible" || !CODE_JOUEUR || Date.now() - tel.vus < 2500) return;
    var ancienne = tel.coupure;
    suivreSoiree();
    if (ancienne) ancienne.abort();
  });
  window.addEventListener("hashchange", function(){ location.reload(); });
  surveillerLaMain();
  rendreTelephone();
  if (INVITATION) ouvrirInvitation();
  else if (CODE_JOUEUR) suivreSoiree();
}
