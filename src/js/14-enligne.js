/* ==========================================================================
   13 quater. EN LIGNE — ce qui ne sert que si le relais vit sur un serveur
   Deux choses que la maison ne permet pas : s'inscrire avant la soirée, et
   reprendre la soirée sur un autre appareil. Le serveur garde la dernière
   soirée publiée et une file de demandes ; il n'en comprend aucune. C'est
   l'écran principal qui les applique en s'ouvrant, avec ses propres règles.
   ========================================================================== */

/* --- Le lien d'invitation -------------------------------------------------
   Un seul pour tout le monde, rangé à part comme les codes personnels : il ne
   part pas dans un export et survit à une annulation. */
function lireInvitation(){
  try {
    var o = JSON.parse(Stockage.lire(CLE_INVITATION) || "null");
    if (o && o.code && (o.court || !HOTE)) return o;
    // Une invitation d'avant les codes courts : elle garde son lien.
    if (o && o.code) return poserInvitation({ code:o.code, court:nouveauCode(4), ouverte:o.ouverte });
  } catch(e){}
  return neuveInvitation();
}
// Le lien porte un code long, impossible à deviner. Le court se dicte et se
// tape ; le serveur compte les essais ratés pour qu'on ne les fasse pas tous.
function neuveInvitation(){ return poserInvitation({ code:nouveauCode(), court:nouveauCode(4), ouverte:true }); }
function poserInvitation(o){ Stockage.ecrire(CLE_INVITATION, JSON.stringify(o)); return o; }
// Pour la télé, qui regarde sans jamais écrire.
function invitationOuverte(){
  if (!LIGNE || !RELIE || !Stockage.lire(CLE_INVITATION)) return "";
  return lireInvitation().ouverte ? urlInvitation() : "";
}
function urlInvitation(){ return location.origin + "/#i=" + lireInvitation().code; }
function basculerInvitation(){
  var o = lireInvitation(); o.ouverte = !o.ouverte; poserInvitation(o);
  publier(); rendre();
}
function changerInvitation(){
  if (!confirm("Changer le lien et le code d'invitation ?\n\nLes anciens ne fonctionneront plus. Ceux qui sont déjà inscrits gardent leur page.")) return;
  neuveInvitation();
  publier(); rendre();
}

/* --- Ouvrir la soirée -----------------------------------------------------
   Le serveur a peut-être mieux que ce navigateur : la soirée préparée sur un
   autre appareil. Ou l'inverse : une fin de soirée pointée sans Internet. Le
   numéro de la dernière version confirmée tranche. S'il n'a pas bougé, ce
   navigateur est à jour ou en avance ; sinon, quelqu'un a publié depuis. */
var file = { faits:[], traites:{}, attente:[], recue:[], nouveaux:[], instance:null };
function hacher(t){
  for (var h = 5381, i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
function lireAccord(){
  try { return JSON.parse(Stockage.lire(CLE_ACCORD) || "null"); } catch(e){ return null; }
}
function ouvrirEnLigne(){
  appel("/api/hote/reprendre").then(function(r){
    var accord = lireAccord();
    if (r.etat && !(accord && accord.v === r.v)) adopterSoiree(r);
    acces.nom = r.acces || "";
    lien.repris = true;
    publier(true);
    rendreDoux();
  }).catch(function(e){
    if (e.statut === 403) return changerLien("refuse");
    changerLien("coupe");
    setTimeout(ouvrirEnLigne, 1500);
  });
}
function adopterSoiree(r){
  // Rien à copier ici : le serveur a déjà ce qu'on reprend, et l'annulation
  // garde ce que ce navigateur avait.
  var avant = E.joueurs.length || E.epreuves.length ? instantane() : null, onglet = E.onglet;
  Stockage.ecrire(CLE, JSON.stringify(r.etat));
  charger();
  E.onglet = onglet;
  var c = lireCodes();
  Object.keys(r.codes || {}).forEach(function(code){ c[r.codes[code]] = code; });
  Stockage.ecrire(CLE_CODES, JSON.stringify(c));
  if (r.prive){
    if (Array.isArray(r.prive.archives)) ecrireArchives(r.prive.archives);
    if (r.prive.invitation && r.prive.invitation.code) poserInvitation(r.prive.invitation);
    // Seulement les références : les images elles-mêmes sont sur le serveur.
    if (r.prive.images){ lireImages().noms = r.prive.images; garderImages(); }
  }
  adopterClameur(r.direct && r.direct.clameur);
  memoriser(avant, "reprise");
}

/* --- Publier un peu plus --------------------------------------------------
   Les archives et l'invitation suivent la soirée, à part : aucun téléphone ne
   les reçoit. On ne les renvoie que si elles ont changé. */
var privePublie = null;
function supplementEnLigne(prise){
  var inv = lireInvitation(), prive = { archives:lireArchives(), invitation:inv, images:lireImages().noms }, h = hacher(JSON.stringify(prive));
  var plus = {};
  if (prise || h !== privePublie){ plus.prive = prive; plus.invitation = inv.ouverte ? inv.code : ""; plus.code = inv.ouverte ? inv.court : ""; plus.h = h; }
  if (file.faits.length) plus.faits = file.faits.slice();
  return Object.keys(plus).length ? plus : null;
}
function confirmerEnLigne(plus, empreinte, v){
  if (plus && plus.h) privePublie = plus.h;
  if (plus && plus.faits) file.faits = file.faits.filter(function(n){ return plus.faits.indexOf(n) === -1; });
  // L'ordre compte. L'accord dit « ce navigateur a au moins ceci » : il ne
  // s'écrit donc qu'une fois la soirée posée ici. Sans ça, une page fermée
  // avant la sauvegarde différée se croirait à jour en se rouvrant, et
  // publierait sa vieille copie par-dessus la bonne.
  if (Stockage.ecrire(CLE, JSON.stringify(E))) Stockage.ecrire(CLE_ACCORD, JSON.stringify({ v:v }));
}

/* --- La file --------------------------------------------------------------
   Le serveur la renvoie en entier jusqu'à ce qu'on lui dise ce qui est fait :
   une panne entre les deux redonne la même demande, jamais aucune. Chaque
   geste doit donc pouvoir se faire deux fois sans dommage. */
function joueurDuCode(code){
  var c = lireCodes();
  for (var i=0;i<E.joueurs.length;i++) if (c[E.joueurs[i].id] === code) return E.joueurs[i];
  return null;
}
function homonyme(nom){
  // Un nom fait seulement d'emojis n'a pas de clé : on le compare tel quel.
  var k = cleNom(nom);
  return E.joueurs.filter(function(j){ return k ? cleNom(j.nom) === k : j.nom === nom; })[0] || null;
}

function recevoirFile(recue, instance){
  if (file.instance !== instance){ file.instance = instance; file.traites = {}; file.faits = []; }
  var avant = JSON.stringify(E), faits = file.faits.length, attente = file.attente.length;
  file.recue = recue; file.attente = [];
  var suspens = {};       // les jeux proposés par quelqu'un dont l'inscription n'est pas tranchée
  recue.forEach(function(g){
    if (file.traites[g.n]) return;
    var j = joueurDuCode(g.code) || dansLaVraie(function(){ return joueurDuCode(g.code); });
    if (g.ep && suspens[g.ep]) return;
    if (g.type === "inscription"){
      // On s'inscrit toujours à la vraie soirée, même pendant une répétition.
      if (!j && dansLaVraie(function(){ return homonyme(g.nom); })){ file.attente.push(g); return; }   // à Fred de dire si c'est la même personne
      if (!j) dansLaVraie(function(){ inscrire(g, null); });
    } else {
      if (!j){ if (g.cle) suspens[g.cle] = 1; return; }             // son inscription n'est pas tranchée
      try { traiterGeste({ type:g.type, ep:g.ep, val:g.val, p:g.p, cle:g.cle, j:j.id }); } catch(e){}
    }
    faitDansLaFile(g);
  });
  return JSON.stringify(E) !== avant || file.faits.length !== faits || file.attente.length !== attente;
}
function faitDansLaFile(g){ file.traites[g.n] = 1; file.faits.push(g.n); }

/* Sert aussi aux téléphones, sur leur copie : celui qui vient de s'inscrire
   voit tout de suite la page qu'il aura, sans attendre l'écran principal. */
function poserInscription(g, j, identite){
  if (!j){
    j = { id:identite || id(), nom:g.nom, couleur:g.couleur || couleurLibre(), cri:"" };
    E.joueurs.push(j);
  }
  // Une demande relue ne défait pas une photo changée depuis.
  if (!j.portrait) j.portrait = portraitPropre(g.portrait);
  // S'inscrire à une soirée annoncée, c'est dire qu'on y sera.
  if (soireeAnnoncee() && !presenceDe(j)) poserPresence(j.id, "oui");
  (g.envies || []).forEach(function(k){ var x = jeuOuPropose(k); if (x) declarerEnvie(x, j.id, true); });
  return j;
}
function inscrire(g, j){
  var avant = instantane();
  j = poserInscription(g, j);
  if (portraitPropre(g.portrait)) j.portrait = g.portrait;       // la même personne, avec sa nouvelle tête
  if (estParti(j.id)) poserPresence(j.id, "oui");               // on l'avait cru absent
  var c = lireCodes(); c[j.id] = g.code;
  Stockage.ecrire(CLE_CODES, JSON.stringify(c));
  file.nouveaux.push(j.id);
  memoriser(avant, "inscription", j.nom, j.id + "|inscription");
}
// La réponse de Fred quand deux personnes portent le même nom.
function trancherHomonyme(n, reponse){
  var g = file.attente.filter(function(q){ return String(q.n) === String(n); })[0];
  if (!g) return;
  dansLaVraie(function(){
    if (reponse === "meme") inscrire(g, homonyme(g.nom));
    else if (reponse === "autre"){
      for (var k=2; homonyme(g.nom+" "+k); k++);
      inscrire(Object.assign({}, g, { nom:texteCourt(g.nom, LONGUEUR_NOM-3)+" "+k }), null);
    }
  });
  faitDansLaFile(g);
  recevoirFile(file.recue, file.instance);      // ses autres demandes attendaient derrière
  Stockage.ecrire(CLE, JSON.stringify(E));
  publier();
}

/* --- Dans l'onglet Joueurs ------------------------------------------------ */
function blocInvitation(){
  if (!LIGNE || !HOTE || lien.etat !== "ok") return "";
  var o = lireInvitation(), u = urlInvitation();
  var h = file.attente.map(function(g){
    return '<div class="avis"><strong>'+esc(g.nom)+' vient de s\'inscrire</strong>, et ce nom est déjà dans la liste. C\'est la même personne ?'+
      '<div class="rangee" style="gap:8px;flex-wrap:wrap;margin-top:10px">'+
      '<button class="btn mini primaire" data-act="homonyme" data-v="meme" data-n="'+esc(g.n)+'">Oui, la même</button>'+
      '<button class="btn mini" data-act="homonyme" data-v="autre" data-n="'+esc(g.n)+'">Non, quelqu\'un d\'autre</button>'+
      '<button class="btn mini danger" data-act="homonyme" data-v="refus" data-n="'+esc(g.n)+'">Refuser</button></div></div>'; }).join("");
  var venus = file.nouveaux.map(function(k){ return dansLaVraie(function(){ return trouverJoueur(k); }); }).filter(Boolean).map(function(j){ return j.nom; });
  h += '<div class="carte invitation">'+(o.ouverte
      ? '<button class="code-joueur" data-act="montrer-invitation" aria-label="Agrandir le code d\'invitation">'+qrSVG(u, "Code d'invitation")+'</button>' : '')+
    '<div class="fiche-champs">'+(soireeCommencee() || E.vraie ? '' : champsQuand())+'<div class="etiq">'+(o.ouverte ? "Lien d'invitation" : "Inscriptions fermées")+'</div>'+
    '<p class="petit" style="margin:0">'+(o.ouverte
      ? 'Envoyez-le à votre gang, même des jours avant. Chacun s\'inscrit et dit ce qui le tente, que cette page soit ouverte ou non.'
      : 'Personne ne peut plus s\'inscrire. Ceux qui le sont déjà gardent leur page.')+'</p>'+
    (o.ouverte ? '<div class="code-court"><b>'+esc(o.court)+'</b><span class="petit sourdine">Le code à dicter, à entrer sur '+esc(location.host)+'</span></div>'+
      '<code class="adresse">'+esc(u)+'</code>' : '')+
    (venus.length ? '<p class="petit" style="margin:0;color:var(--joue)"><strong>Inscrits depuis l\'ouverture :</strong> '+esc(enumerer(venus))+'.</p>' : '')+
    '<div class="rangee" style="gap:8px;flex-wrap:wrap">'+(o.ouverte
      ? '<button class="btn mini primaire" data-act="copier" data-v="'+esc(u)+'">Copier le lien</button>' : '')+
      '<button class="btn mini" data-act="invitation-bascule">'+(o.ouverte ? "Fermer les inscriptions" : "Rouvrir les inscriptions")+'</button>'+
      (o.ouverte ? '<button class="btn mini" data-act="invitation-change">Changer le lien et le code</button>' : '')+'</div></div></div>';
  return h;
}
function copier(texte, bouton){
  var dit = bouton.textContent;
  function fini(ok){
    if (!ok){ prompt("Copiez ce lien :", texte); return; }
    bouton.textContent = "Copié";
    setTimeout(function(){ bouton.textContent = dit; }, 1600);
  }
  try { navigator.clipboard.writeText(texte).then(function(){ fini(true); }, function(){ fini(false); }); }
  catch(e){ fini(false); }
}

/* --- Dans les réglages ---------------------------------------------------- */
// Un accès facile à retenir, en plus du lien secret. Le serveur n'en garde
// qu'une empreinte ; ici, rien d'autre que le nom.
var acces = { nom:"", message:"", bon:false, envoi:false, ouvert:false };
function blocAcces(){
  if (!LIGNE || !HOTE) return "";
  var h = '<h2 class="titre">Votre accès</h2><div class="carte">'+
    '<div class="rangee" style="gap:9px;flex-wrap:wrap"><span class="petit" style="flex:1 1 200px;min-width:0">'+(acces.nom
      ? '<strong>'+esc(location.host)+'/admin</strong><br><span class="sourdine">Nom : '+esc(acces.nom)+'</span>'
      : 'Entrez par <strong>'+esc(location.host)+'/admin</strong> avec un nom et un mot de passe.')+'</span>'+
      (acces.nom ? '<button class="btn" data-act="acces-changer" aria-expanded="'+acces.ouvert+'">'+(acces.ouvert ? 'Annuler' : 'Changer')+'</button>' : '')+
      // Il ouvre tout : il se copie, il ne s'affiche pas.
      '<button class="btn" data-act="copier" data-v="organisateur">Copier mon lien secret</button></div>';
  if (!acces.nom || acces.ouvert)
    h += '<form id="form-acces"><div class="duo" style="margin-top:14px"><label class="champ"><span class="nom">Nom</span>'+
      '<input type="text" id="acces-nom" data-focus="acces-nom" maxlength="40" value="'+esc(acces.nom)+'" autocomplete="username"></label>'+
    '<label class="champ"><span class="nom">'+(acces.nom ? 'Nouveau mot de passe' : 'Mot de passe')+'</span>'+
      '<input type="password" id="acces-mdp" data-focus="acces-mdp" maxlength="200" autocomplete="new-password">'+
      '<span class="aide">8 caractères ou plus, difficile à deviner.</span></label></div>'+
    '<div class="rangee" style="gap:9px;flex-wrap:wrap"><button class="btn primaire" type="submit">Enregistrer</button>'+
      (acces.nom ? '<button class="btn lien" type="button" data-act="acces-retirer">Retirer le mot de passe</button>' : '')+'</div></form>';
  return h + (acces.message ? '<p class="petit" id="acces-dit" role="status" style="margin:12px 0 0;color:var('+(acces.bon ? '--joue' : '--alerte')+')">'+esc(acces.message)+'</p>' : '')+'</div>';
}
function choisirAcces(nom, mdp){
  if (acces.envoi) return;
  acces.envoi = true;
  appel("/api/hote/acces", { nom:nom, mdp:mdp }).then(function(r){
    acces.bon = r.ok;
    acces.message = !r.ok ? r.texte : mdp ? "C'est fait." : "Mot de passe retiré. Votre lien secret fonctionne toujours.";
    if (r.ok){
      acces.nom = r.acces; acces.ouvert = false;
      ["acces-nom", "acces-mdp"].forEach(function(i){ var c = document.getElementById(i); if (c) c.value = ""; });
    }
  }).catch(function(){ acces.bon = false; acces.message = "Le serveur ne répond pas. Réessayez dans un instant."; })
    .then(function(){ acces.envoi = false; rendre(); });
}

/* La porte de l'organisateur : tourneo.fmpinfo.ca/admin. */
var porte = { nom:"", message:"", envoi:false };
function vuePorte(){
  return '<div class="tel-porte"><span class="sigle">Tourneo</span><h1>Tenir la soirée.</h1>'+
    '<form id="form-porte" class="carte tel-carte"><label class="champ"><span class="nom">Nom</span>'+
      '<input type="text" id="porte-nom" value="'+esc(porte.nom)+'" autocomplete="username" autocapitalize="off" spellcheck="false"></label>'+
    '<label class="champ"><span class="nom">Mot de passe</span><input type="password" id="porte-mdp" autocomplete="current-password"></label>'+
    (porte.message ? '<p class="tel-aide" role="alert" style="color:var(--alerte)">'+esc(porte.message)+'</p>' : '')+
    '<button class="tel-choix joue plein'+(porte.envoi ? ' envoi' : '')+'" type="submit"><span class="t"><b>Entrer</b></span></button></form>'+
    '<p>Tu viens jouer ? <button class="btn lien" data-inv="accueil">Entre plutôt le code de la soirée</button></p></div>';
}
function entrer(nom, mdp){
  if (porte.envoi) return;
  porte.nom = nom;
  if (!nom.trim() || !mdp){ porte.message = "Il faut le nom et le mot de passe."; rendreTelephone(); return; }
  porte.envoi = true; porte.message = "";
  appel("/api/organisateur/entrer", { nom:nom, mdp:mdp }).then(function(r){
    porte.envoi = false;
    if (!r.ok){ porte.message = r.texte; rendreTelephone(); document.getElementById("porte-mdp").focus(); return; }
    Stockage.ecrire(CLE_ORGANISATEUR, r.cle);
    // Sans localStorage, la clé ne tient que dans l'adresse, comme le lien secret.
    history.replaceState(null, "", Stockage.dispo ? "/" : "/#o=" + r.cle);
    location.reload();
  }).catch(function(){ porte.envoi = false; porte.message = "Ça n'a pas passé. " + CONSEIL_LIEN; rendreTelephone(); });
}
document.addEventListener("submit", function(e){
  function val(i){ return document.getElementById(i).value; }
  if (e.target.id === "form-porte"){ e.preventDefault(); entrer(val("porte-nom"), val("porte-mdp")); }
  if (e.target.id === "form-acces"){
    e.preventDefault();
    if (!val("acces-mdp")){ acces.bon = false; acces.message = "Il manque le mot de passe."; rendre(); return; }
    choisirAcces(val("acces-nom"), val("acces-mdp"));
  }
});

function lienOrganisateur(){ return location.origin + "/#o=" + cleOrganisateur; }
function quitterCetAppareil(){
  if (lien.etat !== "ok" || lien.enCours){ alert("Le lien avec le serveur est coupé : ce qui est ici n'y est peut-être pas encore. Réessayez une fois le lien revenu."); return; }
  if (!confirm("Oublier la soirée sur cet appareil ?\n\nElle reste sur le serveur. Il faudra votre lien d'organisateur pour la rouvrir.")) return;
  clearTimeout(minuterieSauvegarde);
  Stockage.oublier([CLE, CLE_ARCHIVES, CLE_CODES, CLE_DIRECT, CLE_CLAMEUR, CLE_IMAGES, CLE_INVITATION, CLE_ACCORD, CLE_ORGANISATEUR, CLE_COPIES]);
  location.reload();
}

/* Sur un téléphone : la file, posée sur la copie qu'il affiche. Des jours
   avant la soirée, l'écran principal est éteint, et c'est comme ça que chacun
   voit quand même ce que les autres viennent de proposer. Même moteur, même
   ordre, donc le même résultat que celui que l'écran principal obtiendra. */
function appliquerFile(demandes){
  (demandes || []).forEach(function(g){
    // Ce que demandent ceux qui répètent ne touche pas à la vraie soirée.
    if (tel.essai === "dehors" && tel.essayeurs.indexOf(g.j) !== -1) return;
    try {
      if (g.type === "inscription") dansLaVraie(function(){ poserInscription(g, trouverJoueur(g.j), g.j); });
      else traiterGeste(g);
    } catch(e){}
  });
}

/* ==========================================================================
   LA PAGE D'INVITATION — sur le téléphone de quelqu'un qu'on attend
   ========================================================================== */
var inv = { etat:"attente", nom:"", couleur:"", couleurChoisie:false, portrait:"", envies:{}, envoi:false, message:"", autre:/&autre$/.test(location.hash) };

function ouvrirInvitation(){
  appel("/api/invite/programme?i=" + INVITATION).then(function(r){
    inv.etat = r.ferme ? "ferme" : "ok";
    if (!r.ferme) retenirInvitation(INVITATION);
    if (r.etat){
      adopter(r.etat); appliquerFile(r.file);
      if (!inv.couleurChoisie) inv.couleur = couleurLibre();
    }
    rendreDoux();
  }).catch(function(){
    inv.etat = "coupe"; rendreDoux();
    setTimeout(ouvrirInvitation, 2500);
  });
}
function invitesDeja(){
  var oui = reponses().oui.length, n = presents().length;
  return soireeAnnoncee() && oui ? pluriel(oui, "personne")+(oui > 1 ? " viennent déjà" : " vient déjà") : n ? pluriel(n, "personne")+" déjà dans la liste" : "On n'attend que toi";
}
function vueInvitation(){
  var deja = Stockage.lire(CLE_MON_CODE), pages = lirePages().l;
  if (pages.length > 1 && !inv.autre)
    return '<div class="tel-porte"><span class="sigle">Tourneo</span><h1>Te revoilà.</h1><p>À qui le tour ?</p>'+
      pages.map(function(p){ return '<button class="tel-choix joue" data-inv="ma-page" data-val="'+esc(p.c)+'">'+jetonDe(quiEst(p))+'<span class="t"><b>'+esc(quiEst(p).nom)+'</b></span></button>'; }).join("")+
      '<button class="btn lien" data-inv="autre">Inscrire quelqu\'un d\'autre</button></div>';
  if (deja && !inv.autre)
    return '<div class="tel-porte"><span class="sigle">Tourneo</span><h1>Te revoilà.</h1><p>Tu as déjà ta page sur ce téléphone.</p>'+
      '<button class="tel-choix joue plein" data-inv="ma-page"><span class="t"><b>Ouvrir ma page</b></span></button>'+
      '<button class="btn lien" data-inv="autre">Inscrire quelqu\'un d\'autre</button></div>';
  if (inv.etat === "ferme") return telPorte("Les inscriptions sont fermées", "Demande à l'organisateur s'il reste une place, ou un nouveau lien.");
  if (inv.etat !== "ok") return telPorte(inv.etat === "coupe" ? "Pas de lien pour l'instant" : "Un instant",
    inv.etat === "coupe" ? CONSEIL_LIEN+" On réessaie tout seul." : "On va chercher le programme.");

  var jeux = E.epreuves.filter(function(x){ return x.statut === "a_venir" && !x.defi; }).concat(soireeCommencee() ? [] : propositionsTriees());
  var h = '<header class="tel-tete"><div class="tel-qui"><span class="sigle">Tourneo</span><h1>'+esc(E.nom || "Tournoi maison")+'</h1>'+
      '<span>'+invitesDeja()+'</span></div></header>'+telQuand(INVITATION)+
    '<section class="carte tel-carte"><label class="champ"><span class="nom">Ton nom</span>'+
      '<input type="text" id="inv-nom" maxlength="'+LONGUEUR_NOM+'" value="'+esc(inv.nom)+'" autocomplete="given-name" enterkeyhint="done">'+
      '<span class="aide">Déjà venu ? Mets le même nom que d\'habitude, tes points de la ligue suivront.</span></label>'+
    '<span class="nom tel-etiquette">Ta photo, ou un personnage</span>'+choixPortrait(inv, "data-inv")+
    '<span class="nom tel-etiquette" id="tel-couleurs">Ta couleur</span><div class="tel-couleurs" role="group" aria-labelledby="tel-couleurs">'+
      PALETTE.map(function(c, i){
        return '<button data-inv="couleur" data-val="'+c+'" style="background:'+c+'" aria-label="Couleur '+(i+1)+'" aria-pressed="'+(c === inv.couleur)+'"></button>';
      }).join("")+'</div></section>';
  if (jeux.length) h += entete("Au programme", "Qu'est-ce qui te tente ?", "Touche ce que tu veux jouer. Rien n'est coulé dans le béton : tu pourras changer d'idée.")+
    '<div class="tel-liste">'+jeux.map(function(x){
      var veut = !!inv.envies[x.id], places = Number(x.places) || 0;
      return '<div class="tel-ligne">'+blason(x, 18, "mini")+'<span class="t"><b>'+esc(x.nom)+'</b><span>'+
        esc((proposition(x.id) ? "Proposé, " : "")+(interesses(x).length ? pluriel(interesses(x).length, "intéressé") : (places ? places+" places" : proposition(x.id) ? "personne encore" : "Ouvert à tous")))+'</span></span>'+
        '<button class="tel-envie'+(veut?" actif":"")+'" data-inv="envie" data-val="'+esc(x.id)+'" aria-pressed="'+veut+'" aria-label="Je veux jouer à '+esc(x.nom)+'">'+
        (veut ? "&#10003; Je joue" : "Je veux jouer")+'</button></div>'; }).join("")+'</div>';
  if (enPreparation()) h += '<p class="tel-aide" style="margin:16px 0 0">Tu as une autre idée ? Tu pourras proposer tes jeux juste après.</p>';
  h += '<button class="tel-choix joue plein tel-inscrire'+(inv.envoi ? " envoi" : "")+'" data-inv="inscrire"><span class="t"><b>Je m\'inscris</b></span></button>'+
    '<p class="tel-pied">Pas de compte, pas de mot de passe.</p>';
  if (inv.message) h += '<div class="tel-message" role="alert">'+esc(inv.message)+'</div>';
  return h;
}
function clicInvitation(b){
  var quoi = b.getAttribute("data-inv"), v = b.getAttribute("data-val"), champ = document.getElementById("inv-nom");
  if (champ) inv.nom = champ.value;
  inv.message = "";
  if (quoi === "ma-page"){ allerPage(v || Stockage.lire(CLE_MON_CODE)); return; }
  if (quoi === "accueil"){ history.replaceState(null, "", "/"); location.reload(); return; }
  if (quoi === "admin"){ location.hash = "#admin"; return; }
  if (quoi === "autre") inv.autre = true;
  if (quoi === "couleur"){ inv.couleur = v; inv.couleurChoisie = true; }
  if (quoi === "portrait") inv.portrait = v;
  if (quoi === "portrait-selfie" || quoi === "portrait-photo"){
    demanderPhoto(quoi === "portrait-selfie", function(d){
      var c = document.getElementById("inv-nom"); if (c) inv.nom = c.value;
      if (d) inv.portrait = d; else inv.message = "Cette photo ne s'ouvre pas. Essaies-en une autre.";
      rendreTelephone();
    });
  }
  if (quoi === "envie") inv.envies[v] = !inv.envies[v];
  if (quoi === "inscrire"){
    if (inv.envoi) return;
    inv.nom = texteCourt(inv.nom, LONGUEUR_NOM);
    if (!inv.nom){ inv.message = "Il manque ton nom."; rendreTelephone(); document.getElementById("inv-nom").focus(); return; }
    inv.envoi = true;
    appel("/api/invite/inscrire", { invitation:INVITATION, nom:inv.nom,
      // Celle qu'on propose n'est réservée à personne : trois qui ouvrent le lien
      // ensemble voient la même. On n'envoie que celle qu'on a choisie.
      couleur:inv.couleurChoisie ? inv.couleur : "",
      portrait:portraitPropre(inv.portrait), image:inv.portrait.indexOf("data:") === 0 ? inv.portrait : "",
      envies:Object.keys(inv.envies).filter(function(k){ return inv.envies[k]; }) }).then(function(r){
      inv.envoi = false;
      if (!r.ok){ inv.message = r.texte || "Ça n'a pas passé. Réessaie."; rendreTelephone(); return; }
      retenirPage(r.code, "", inv.nom);
      allerPage(r.code);
    }).catch(function(){ inv.envoi = false; inv.message = "Ça n'a pas passé. " + CONSEIL_LIEN; rendreTelephone(); });
  }
  rendreTelephone();
}
