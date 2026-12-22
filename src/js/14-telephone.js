/* ==========================================================================
   13 ter. LA PAGE DU JOUEUR — sur son téléphone
   Le même fichier et le même moteur que l'écran principal, en lecture seule :
   les limites et les points affichés ici ne peuvent pas diverger de ceux de
   la télé. Ici on tutoie : une page, une personne.
   ========================================================================== */
var tel = { moi:null, etat:"attente", e:-1, d:-1, envoi:null, message:"", bon:false,
            vus:0, bravosAEnvoyer:{}, coupure:null, profil:false };

/* --- Suivre la soirée ---------------------------------------------------- */
function suivreSoiree(){
  var controle = new AbortController();
  tel.coupure = controle;
  tel.vus = Date.now();
  // Un téléphone qui se réveille garde parfois une requête morte ouverte
  // pour toujours : on se donne un délai plutôt que de faire confiance.
  var garde = setTimeout(function(){ controle.abort(); }, 30000);
  appel("/api/joueur/suivre?code=" + CODE_JOUEUR + "&e=" + tel.e + "&d=" + tel.d, null, controle.signal)
    .then(function(r){
      clearTimeout(garde);
      var avant = tel.etat;
      tel.d = r.d;
      direct.bravos = (r.direct && r.direct.bravos) || {};
      if (r.etat){ tel.e = r.e; adopter(r.etat); tel.moi = r.moi; }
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
function adopter(o){
  var avant = E.epreuves.filter(function(x){ return x.statut === "declarations"; }).map(function(x){ return x.id; });
  var connu = tel.moi !== null;
  E = Object.assign(etatVierge(), o);
  E.reglages = Object.assign(reglagesDefaut(), o.reglages || {});
  E.joueurs = (o.joueurs || []).map(normaliserJoueur);
  E.epreuves = (o.epreuves || []).map(normaliserEpreuve);
  var nouveau = connu && E.epreuves.some(function(x){ return x.statut === "declarations" && avant.indexOf(x.id) === -1; });
  if (nouveau && navigator.vibrate){ try { navigator.vibrate([90,60,90]); } catch(e){} }
}

/* --- Demander ------------------------------------------------------------ */
// Une demande à la fois, dans l'ordre : changer son nom puis toucher une
// couleur, c'est deux gestes d'affilée, et les deux comptent.
var filDemandes = [];
function demander(type, donnees, cle){
  if (filDemandes.length < 6) filDemandes.push({ type:type, donnees:donnees, cle:cle || type });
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
    if (!r.ok) annoncer(r.texte || "Ça n'a pas passé. Réessaie.");
    rendreDoux();
    demandeSuivante();
  }).catch(function(){
    tel.envoi = null; filDemandes = [];
    annoncer("Le lien est coupé. Vérifie que ton téléphone est sur le Wi-Fi de la maison.");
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
  var racine = document.getElementById("telephone");
  var moi = tel.moi && trouverJoueur(tel.moi);
  if (!CODE_JOUEUR) racine.innerHTML = telPorte("Scanne ton code",
    "Chaque joueur a le sien, à côté de son nom sur l'écran principal et sur la télé. Ouvre l'appareil photo et vise-le.");
  else if (tel.etat === "inconnu") racine.innerHTML = telPorte("Ce code ne sert plus",
    "Demande à l'organisateur de te montrer le nouveau, à côté de ton nom dans l'onglet Joueurs.");
  else if (!moi) racine.innerHTML = telPorte(tel.etat === "coupe" ? "Pas de lien pour l'instant" : "Un instant",
    tel.etat === "coupe" ? "Vérifie que ton téléphone est sur le Wi-Fi de la maison. On réessaie tout seul."
                         : "On attend l'écran principal. Ta page s'ouvrira toute seule.");
  else racine.innerHTML = vueTelephone(moi);
  var aFaire = moi && E.epreuves.some(function(x){ return x.statut === "declarations" && !aChoisi(x, moi.id); });
  document.title = (aFaire ? "\u25CF \u00C0 toi de choisir \u2014 " : "") + "Tourneo";
}
function telPorte(titre, texte){
  return '<div class="tel-porte"><span class="sigle">Tourneo</span><h1>'+esc(titre)+'</h1><p>'+esc(texte)+'</p></div>';
}
function aChoisi(x, j){ return roleDans(x, j) !== "absent" || !!x.paris[j]; }

function vueTelephone(moi){
  var ouverts  = E.epreuves.filter(function(x){ return x.statut === "declarations"; });
  var enJeu    = E.epreuves.filter(function(x){ return x.statut === "en_jeu"; });
  var aVenir   = E.epreuves.filter(function(x){ return x.statut === "a_venir"; });
  var finis    = E.epreuves.filter(function(x){ return x.statut === "terminee"; })
                           .sort(function(a,b){ return (b.rangFin||0) - (a.rangFin||0); });

  var h = '<header class="tel-tete">'+jeton(moi.id, true)+
    '<div class="tel-qui"><h1>'+esc(moi.nom)+'</h1><span>'+esc(E.nom || "Tournoi maison")+'</span></div></header>';
  if (tel.etat === "absent" || tel.etat === "coupe")
    h += '<div class="avis grave" role="status">'+(tel.etat === "coupe"
      ? "Le lien est coupé. Vérifie que tu es sur le Wi-Fi de la maison : ça reviendra tout seul."
      : "L'écran principal est fermé. Tu peux regarder, tes choix devront attendre.")+'</div>';
  h += telScore(moi);

  if (ouverts.length) h += entete("À toi", ouverts.length > 1 ? "Fais tes choix." : "Fais ton choix.")+
    ouverts.map(function(x){ return telChoix(x, moi); }).join("");
  if (enJeu.length) h += entete("En ce moment", "Ça joue.")+
    enJeu.map(function(x){ return telEnJeu(x, moi); }).join("");
  if (!ouverts.length && !enJeu.length && (aVenir.length || !finis.length))
    h += '<div class="carte tel-calme">Rien à décider pour l\'instant. La prochaine partie s\'ouvrira ici toute seule.</div>';

  if (aVenir.length) h += entete("À venir", "Ce qui s'en vient.", "Dis ce qui te tente : tu seras inscrit dès l'ouverture.")+
    '<div class="tel-liste">'+aVenir.map(function(x){ return telAVenir(x, moi); }).join("")+'</div>';
  if (finis.length) h += entete("Déjà joué", "Ce que tu as fait.")+
    '<div class="tel-liste">'+finis.map(function(x){ return telFini(x, moi); }).join("")+'</div>';

  h += telClassement(moi) + telProfil(moi);
  if (tel.message) h += '<div class="tel-message'+(tel.bon ? ' bon' : '')+'" role="alert">'+esc(tel.message)+'</div>';
  return h;
}

// Le score, sauf sous le sceau : la promesse vaut aussi sur les téléphones.
function telScore(moi){
  if (estAveugle())
    return '<section class="tel-score scelle-tel"><div class="gros">&#9878;</div><div><b>Classement scellé</b>'+
      '<span>Tes points s\'accumulent en silence. Tout se révèle à la fin.</span></div></section>';
  var cl = classement(), i = cl.map(function(r){ return r.joueur.id; }).indexOf(moi.id), r = cl[i];
  var commence = cl.length && cl[0].total > 0, ecart = commence ? arrondir(cl[0].total - r.total) : 0;
  var place = !commence ? "La soirée commence"
    : (i === 0 ? "Tu mènes" : ordinal(i+1)+" sur "+cl.length);
  var detail = !commence ? "Tes points s'afficheront ici en direct."
    : (i === 0 ? (cl[1] ? (arrondir(r.total - cl[1].total) > 0 ? fmt(arrondir(r.total - cl[1].total))+" d'avance sur "+cl[1].joueur.nom : "à égalité avec "+cl[1].joueur.nom) : "")
               : (ecart > 0 ? "à "+fmt(ecart)+" point"+(ecart>1?"s":"")+" "+deNom(cl[0].joueur.nom) : "à égalité avec "+cl[0].joueur.nom));
  return '<section class="tel-score" aria-label="Ton score"><div class="gros chiffre">'+fmt(r.total)+'<small>pts</small></div>'+
    '<div><b>'+esc(place)+'</b><span>'+esc(detail)+'</span></div></section>';
}

function telBouton(o){
  var actif = !!o.actif, cle = o.cle;
  return '<button class="tel-choix '+(o.ton||"")+(actif?" actif":"")+(tel.envoi===cle?" envoi":"")+'" data-tel="'+o.type+'"'+
    (o.ep ? ' data-ep="'+esc(o.ep)+'"' : '')+(o.p ? ' data-p="'+esc(o.p)+'"' : '')+' data-cle="'+esc(cle)+'"'+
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
  var suivi = partisansDe(x, moi.id).length;
  var dit = role === "joue" ? "Tu joues"+(suivi ? ", et "+pluriel(suivi, "personne")+" "+(suivi>1?"comptent":"compte")+" sur toi." : ".")
          : role === "suit" ? (estrades ? "Tu encourages "+nomDe(porteur)+"." : "Tu suis "+nomDe(porteur)+".")
          : pari ? "Tu mises sur "+nomDe(pari)+", sans plus."
          : "Tu n'as pas encore choisi.";
  var h = '<section class="carte tel-carte">'+telTeteJeu(x)+
    '<p class="tel-dit'+(aChoisi(x, moi.id) ? "" : " a-faire")+'">'+esc(dit)+'</p>';

  if (role === "joue" || libres > 0)
    h += telBouton({ type:"joue", ep:x.id, cle:"joue"+x.id, ton:"joue", actif:role==="joue", titre:"Je joue",
      note: x.places ? (libres ? pluriel(libres, "place")+" "+(libres>1?"libres":"libre")+" sur "+x.places : "")
                     : (x.participants.length ? pluriel(x.participants.length, "inscrit") : "Sois le premier") });

  var choix = role === "joue" ? [] : porteursPossibles(x, moi.id);
  if (choix.length){
    h += '<h3>'+(estrades ? (libres > 0 ? "Ou encourage quelqu'un" : "Qui encourages-tu ?") : "Ou suis quelqu'un")+'</h3>'+
      '<p class="tel-aide">'+(estrades || Number(E.reglages.tauxHeritage) === 100
        ? "Tu auras exactement ses points." : "Tu auras "+fmtTaux()+" de ses points.")+'</p><div class="tel-grille">'+
      choix.map(function(p){
        var actif = porteur === p.id, n = partisansDe(x, p.id).length, bloque = p.blocage && !actif;
        return telBouton({ type:"suit", ep:x.id, p:p.id, jid:p.id, cle:"suit"+x.id+p.id, ton:"suit"+(bloque?" bloque":""),
          actif:actif, titre:p.nom, bloque:bloque ? p.blocage.texte : "",
          note: bloque ? p.blocage.court : (n ? pluriel(n, estrades ? "partisan" : "affilié") : (estrades ? "pas encore de partisan" : "")) });
      }).join("")+'</div>';
  } else if (role !== "joue" && estrades) h += '<p class="tel-aide">Personne ne s\'est encore inscrit. Reviens dans un instant pour choisir ton camp.</p>';

  if (E.reglages.parisActifs && !estrades){
    var mises = misesPossibles(x, moi.id);
    if (mises.length) h += '<h3>En plus, qui va gagner ?</h3><p class="tel-aide">Si tu devines juste : +'+
      fmt(E.reglages.gainPari)+' points.</p><div class="tel-grille">'+mises.map(function(p){
        return telBouton({ type:pari===p.id?"pari-retire":"parie", ep:x.id, p:p.id, jid:p.id, cle:"parie"+x.id+p.id, ton:"parie", actif:pari===p.id, titre:p.nom });
      }).join("")+'</div>';
  }
  if (aChoisi(x, moi.id))
    h += '<button class="btn lien" data-tel="vide" data-ep="'+esc(x.id)+'" data-cle="vide'+esc(x.id)+'">Effacer mon choix</button>';
  return h + '</section>';
}
function fmtTaux(){ return Math.round(Number(E.reglages.tauxHeritage) || 0) + "\u00A0%"; }

function telEnJeu(x, moi){
  var role = roleDans(x, moi.id), porteur = x.affiliations[moi.id], pari = x.paris[moi.id];
  var res = calculerEpreuve(x), estrades = aEstrades(x);
  var h = '<section class="carte tel-carte">'+telTeteJeu(x, '<span class="pastille etat en_jeu">en jeu</span>');
  h += '<p class="tel-affiche">'+x.participants.map(function(p){
    return '<span class="lien-nom">'+jeton(p)+esc(nomDe(p))+'</span>'; }).join(estrades ? '<i>contre</i>' : "")+'</p>';

  if (role === "suit"){
    h += '<button class="tel-bravo" data-tel="bravo" data-ep="'+esc(x.id)+'"><span class="mains" aria-hidden="true">&#128079;</span>'+
      '<b>Vas-y '+esc(nomDe(porteur))+' !</b><span><span data-bravo="'+esc(x.id)+'|'+esc(porteur)+'">'+bravosTexte(x, porteur)+'</span></span></button>'+
      '<p class="tel-aide">Tape autant que tu veux'+(estrades ? ", ça s'affiche sur la télé" : "")+'.</p>';
  } else if (role === "joue"){
    var n = partisansDe(x, moi.id).length;
    h += '<p class="tel-dit">'+(n ? pluriel(n, "personne")+" "+(n>1?"sont":"est")+" derrière toi. Bonne partie !" : "C'est à toi. Bonne partie !")+'</p>';
  } else h += '<p class="tel-aide">'+(pari ? "" : "Tu regardes celle-ci. Rien à perdre, rien à gagner.")+'</p>';
  if (pari && E.reglages.parisActifs && !estrades) h += '<p class="tel-aide">Ta mise : '+esc(nomDe(pari))+'.</p>';

  if (res.classee) h += '<div class="tel-podium">'+podium(x, 3).map(function(o,i){
    return '<span'+(o.jid===moi.id?' class="moi"':'')+'><b>'+(i+1)+'</b>'+esc(nomDe(o.jid))+'<i class="chiffre">'+fmt(o.v.pts)+'</i></span>'; }).join("")+'</div>';
  return h + '</section>';
}
function bravosTexte(x, p){
  var n = bravosDe(x, p) + (tel.bravosAEnvoyer[x.id] || 0);
  return n ? pluriel(n, "bravo")+" jusqu'ici" : "Lance le premier bravo";
}

function telAVenir(x, moi){
  var veut = x.envies.indexOf(moi.id) !== -1, n = x.envies.length, places = Number(x.places) || 0;
  var note = n ? pluriel(n, "intéressé") : (places ? places+" places" : "Ouvert à tous");
  if (veut && places && x.envies.indexOf(moi.id) >= places) note = "En réserve : "+places+" places, "+n+" intéressés";
  return '<div class="tel-ligne">'+blason(x, 18, "mini")+'<span class="t"><b>'+esc(x.nom)+'</b><span>'+esc(note)+'</span></span>'+
    '<button class="tel-envie'+(veut?" actif":"")+(tel.envoi==="envie"+x.id?" envoi":"")+'" data-tel="envie" data-ep="'+esc(x.id)+'" data-val="'+(veut?"":"1")+'" data-cle="envie'+esc(x.id)+'" '+
    'aria-pressed="'+veut+'" aria-label="Je veux jouer à '+esc(x.nom)+'">'+(veut ? "&#10003; Je joue" : "Je veux jouer")+'</button></div>';
}

function telFini(x, moi){
  var v = calculerEpreuve(x).parJoueur[moi.id], texte = "Tu n'as pas participé", pts = "";
  if (v){
    if (v.role === "joue"){
      var devant = x.participants.filter(function(p){
        var o = calculerEpreuve(x).parJoueur[p]; return o && o.pts !== null && p !== moi.id && o.brut > v.brut; }).length;
      texte = v.pts === null ? "Tu as joué, sans rang" : "Tu as joué, "+ordinal(devant+1)+" sur "+x.participants.length;
    } else if (v.role === "suit") texte = (aEstrades(x) ? "Tu as encouragé " : "Tu as suivi ")+nomDe(v.porteur);
    else texte = v.pariGagne ? "Pronostic réussi" : "Pronostic raté";
    if (v.pariGagne && v.role !== "parie") texte += ", pronostic réussi";
    pts = v.pts === null ? "&#8212;" : (v.pts > 0 ? "+" : "")+fmt(v.pts);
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
      '<span class="t"><b>'+esc(r.joueur.nom)+'</b></span><span class="chiffre tel-pts">'+fmt(r.total)+'</span></div>';
  }).join("")+'</div>';
}

function telProfil(moi){
  var actuelle = String(moi.couleur).toUpperCase();
  return entete("Ton profil", "À ton goût.")+'<section class="carte tel-carte">'+
    '<label class="champ"><span class="nom">Ton nom</span><input type="text" data-tel-champ="nom" maxlength="'+LONGUEUR_NOM+'" value="'+esc(moi.nom)+'" autocomplete="off" enterkeyhint="done">'+
      '<span class="aide">Garde la même orthographe d\'une soirée à l\'autre : c\'est elle qui relie tes points dans la ligue.</span></label>'+
    '<label class="champ"><span class="nom">Ton cri de ralliement</span><input type="text" data-tel-champ="cri" maxlength="'+LONGUEUR_CRI+'" value="'+esc(moi.cri||"")+'" placeholder="Pas de pitié !" autocomplete="off" enterkeyhint="done">'+
      '<span class="aide">Il s\'affiche sur la télé quand tu joues un duel.</span></label>'+
    '<span class="nom tel-etiquette" id="tel-couleurs">Ta couleur</span><div class="tel-couleurs" role="group" aria-labelledby="tel-couleurs">'+
      PALETTE.map(function(c, i){
        return '<button data-tel="couleur" data-val="'+c+'" data-cle="couleur'+i+'" style="background:'+c+'" aria-label="Couleur '+(i+1)+'" aria-pressed="'+(c.toUpperCase()===actuelle)+'"></button>';
      }).join("")+'</div></section>'+
    '<p class="tel-pied">Tourneo &middot; rien ne sort de la maison.</p>';
}

/* --- Démarrer ------------------------------------------------------------- */
function demarrerTelephone(){
  document.body.classList.add("telephone");
  document.addEventListener("click", function(evt){
    var b = evt.target.closest("[data-tel]");
    if (!b) return;
    var type = b.getAttribute("data-tel"), o = { ep:b.getAttribute("data-ep"), p:b.getAttribute("data-p") };
    if (b.getAttribute("data-refus")){ annoncer(b.getAttribute("data-refus")); rendreDoux(); return; }
    if (type === "bravo"){ applaudir(o.ep, b); return; }
    if (type === "pari-retire"){ type = "parie"; o.p = null; }
    if (type === "envie") o.val = !!b.getAttribute("data-val");
    if (type === "couleur") o.val = b.getAttribute("data-val");
    demander(type, o, b.getAttribute("data-cle"));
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
    if (e.key === "Enter" && e.target.getAttribute && e.target.getAttribute("data-tel-champ")) e.target.blur();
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
  if (CODE_JOUEUR) suivreSoiree();
}
