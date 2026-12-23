/* ==========================================================================
   13 bis. LE LIEN AVEC LES TÉLÉPHONES — côté écran principal
   Ne s'éveille que si la page est servie par outils/serveur.py. L'écran
   principal reste seul arbitre : il publie l'état, reçoit des demandes, les
   applique avec les mêmes règles que ses propres boutons, et répond. Ce qui
   ne sert qu'en ligne est dans 14-enligne.js.
   ========================================================================== */
/* Sans témoin de connexion : on n'en a aucun, et le navigateur ouvre alors une
   deuxième ligne pour ces demandes. Sur la même que la page, nginx finirait
   d'envoyer toutes les images avant d'y répondre : vingt secondes de rien sur un
   réseau faible. */
function appel(chemin, corps, signal){
  var o = { headers:{ "X-Tourneo":"1" }, cache:"no-store", credentials:"omit", signal:signal };
  if (cleOrganisateur && chemin.indexOf("/api/hote/") === 0) o.headers["X-Tourneo-Cle"] = cleOrganisateur;
  if (corps){ o.method = "POST"; o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(corps); }
  return fetch(chemin, o).then(function(r){
    if (!r.ok){ var e = new Error("réponse " + r.status); e.statut = r.status; throw e; }
    return r.json();
  });
}

/* --- Les codes personnels ------------------------------------------------
   Rangés à part de la soirée : ils survivent ainsi à une annulation, ne
   partent pas dans un export, et ne voyagent jamais vers les téléphones. */
function lireCodes(){
  try { return JSON.parse(Stockage.lire(CLE_CODES) || "{}") || {}; } catch(e){ return {}; }
}
function nouveauCode(longueur){
  // Sans 0/O ni 1/I/L : un code se dicte aussi à voix haute.
  var alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", t = new Uint8Array(longueur || 10), s = "";
  try { window.crypto.getRandomValues(t); }
  catch(e){ for (var i=0;i<t.length;i++) t[i] = Math.floor(Math.random()*256); }
  for (var k=0;k<t.length;k++) s += alphabet[t[k] % alphabet.length];
  return s;
}
function codeDe(jid){
  var c = lireCodes();
  if (!c[jid]){ c[jid] = nouveauCode(); Stockage.ecrire(CLE_CODES, JSON.stringify(c)); }
  return c[jid];
}

/* --- Ce qui bouge sans faire partie de la soirée -------------------------
   Présences et bravos ne comptent pour rien et ne se sauvegardent pas. La
   fenêtre miroir les lit au vol dans le stockage du navigateur. */
var direct = { adresse:"", presents:[], bravos:{}, clameur:null, album:[] };
var lien = { etat:"attente", instance:null, v:-1, session:id(), adresses:[], port:"",
             publie:null, enCours:false, sale:false, ecoute:false };

function etiqueterClameur(){ direct.clameur = { soiree:E.soiree, n:clameurSoiree() }; }
function diffuserDirect(){
  etiqueterClameur();
  direct.album = dernieresPhotos(5);
  Stockage.ecrire(CLE_DIRECT, JSON.stringify(direct));
}
function lireDirect(){
  try { direct = Object.assign({ adresse:"", presents:[], bravos:{}, clameur:null, album:[] }, JSON.parse(Stockage.lire(CLE_DIRECT) || "{}")); }
  catch(e){}
}
function choisirAdresse(){
  if (LIGNE){ direct.adresse = location.origin; return; }
  var voulue = Stockage.lire(CLE_ADRESSE);
  var a = lien.adresses.indexOf(voulue) !== -1 ? voulue : (lien.adresses[0] || "");
  direct.adresse = a ? "http://" + a + ":" + lien.port : "";
}
// Ce qui, en changeant, demande de redessiner la télé. Les bravos bougent sur place.
function traitsDirects(){ return !!direct.releve + direct.adresse + direct.presents.join() + (direct.album || []).map(function(p){ return p.r; }).join(); }
function estConnecte(jid){ return direct.presents.indexOf(jid) !== -1; }
function urlJoueur(jid){ return direct.adresse ? direct.adresse + "/#j=" + codeDe(jid) : ""; }

/* --- Publier ------------------------------------------------------------
   Sans minuterie : le navigateur les endort quand la fenêtre passe derrière
   celle du téléviseur, et c'est justement la disposition d'une vraie soirée.
   Une publication à la fois ; ce qui change entre-temps part à la suite. */
// Pendant une répétition, les deux partent : chaque page prend la sienne.
function etatPublic(){
  var o = versionPublique();
  if (E.vraie) o.vraie = dansLaVraie(versionPublique); else delete o.vraie;
  return o;
}
function versionPublique(){
  var o = Object.assign({}, E);
  delete o.onglet;
  var j = jaquettesPubliques();
  if (j) o.jaquettes = j;
  // Entre deux soirées, de quoi se situer. Seulement ce qui est archivé.
  var l = soireeCommencee() ? [] : ligue(false);
  if (l.length) o.ligue = l;
  return o;
}
function publier(prise){
  if (!HOTE || lien.etat === "releve" && !prise) return;
  if (LIGNE && !lien.repris) return;       // on ne parle pas avant d'avoir lu ce que le serveur garde
  if (lien.enCours){ lien.sale = true; return; }
  var etat = etatPublic(), codes = {};
  tousLesJoueurs().forEach(function(j){ codes[codeDe(j.id)] = j.id; });
  var empreinte = JSON.stringify([etat, codes]);
  var plus = LIGNE ? supplementEnLigne(prise) : null, jalon = !!lien.jalon;
  var paquet = paquetImages();
  if (!prise && empreinte === lien.publie && !plus && !paquet.poids) return;
  bravosPublies = JSON.stringify(direct.bravos);
  etiqueterClameur();
  envoyer(Object.assign({ session:lien.session, prise:!!prise, etat:etat, codes:codes, direct:{ bravos:direct.bravos, clameur:direct.clameur },
                          album:{ soiree:E.soiree, max:limitePhotos() }, refs:paquet.refs, images:paquet.images }, plus, LIGNE ? { resume:resumeSoiree(E), jalon:jalon, agenda:dansLaVraie(fichierCalendrier) } : null),
          function(r){ lien.publie = empreinte; if (jalon) lien.jalon = false; if (imagesRecues(paquet, r.manque)) lien.sale = true; if (LIGNE) confirmerEnLigne(plus, empreinte, r.v); });
}
function envoyer(corps, fait){
  lien.enCours = true; lien.sale = false;
  appel("/api/hote/publier", corps).then(function(r){
    if (r.releve) return changerLien("releve");
    if (fait) fait(r);
  }).catch(function(e){ lien.publie = null; if (e.statut === 403) changerLien("refuse"); }).then(function(){
    lien.enCours = false;
    // On n'écoute qu'une fois la main prise : après un rechargement, le
    // relais connaît encore l'ancienne fenêtre et nous croirait relevés.
    if (corps.prise && !lien.ecoute) ecouterTelephones();
    if (lien.sale){ lien.sale = false; publier(); publierBravosSiBesoin(); }
  });
}
var bravosPublies = "";
function publierBravosSiBesoin(){
  var s = JSON.stringify(direct.bravos);
  if (s === bravosPublies) return;
  if (lien.enCours){ lien.sale = true; return; }
  bravosPublies = s;
  etiqueterClameur();
  envoyer({ session:lien.session, direct:{ bravos:direct.bravos, clameur:direct.clameur } });
}

/* --- Écouter ------------------------------------------------------------ */
function changerLien(etat){
  if (lien.etat === etat) return;
  lien.etat = etat; lien.depuis = Date.now();
  // Figée tout de suite, même sous un doigt : ce doigt-là noterait dans le vide.
  if (etat === "releve") majBandeauLien();
  if (etat === "coupe") setTimeout(rendreDoux, DELAI_COUPURE + 50);
  if (!!direct.releve !== (etat === "releve")){ direct.releve = etat === "releve"; diffuserDirect(); }
  rendreDoux();
}
function prendreLaMain(){
  // En ligne, l'autre fenêtre est peut-être un autre ordinateur, plus à jour
  // que celui-ci : on repart de ce que le serveur garde.
  if (LIGNE){ location.reload(); return; }
  lien.publie = null; lien.v = -1; lien.etat = "attente";
  publier(true);
  rendre();
}
function ecouterTelephones(){
  lien.ecoute = true;
  appel("/api/hote/ecouter?session=" + encodeURIComponent(lien.session) + "&v=" + lien.v).then(function(r){
    // Le relais a redémarré : il a tout oublié, on lui redonne tout.
    if (lien.instance !== r.instance){
      var premiere = lien.instance === null;
      lien.instance = r.instance;
      if (!premiere){ lien.publie = null; oublierConfiees(); publier(true); }
    } else if (r.releve){ lien.ecoute = false; changerLien("releve"); return; }
    lien.v = r.v;
    recevoir(r);
    changerLien("ok");
    ecouterTelephones();
  }).catch(function(e){
    if (e.statut === 403){ lien.ecoute = false; changerLien("refuse"); return; }
    changerLien("coupe");
    setTimeout(ecouterTelephones, 1500);
  });
}

function recevoir(r){
  var avant = direct.adresse + "|" + direct.presents.join(), reponses = [], bouge = false;
  lien.adresses = r.adresses || []; lien.port = r.port;
  choisirAdresse();
  direct.presents = r.presents || [];

  (r.gestes || []).forEach(function(g){
    var etatAvant = JSON.stringify(E), refus;
    // Un geste mal formé ne doit pas faire tomber l'écran de Fred.
    try { refus = traiterGeste(g); } catch(e){ refus = "Ce choix n'a pas pu être enregistré."; }
    reponses.push({ n:g.n, ok:!refus, texte:refus || "" });
    if (JSON.stringify(E) !== etatAvant) bouge = true;
  });
  if (reponses.length) appel("/api/hote/repondre", { session:lien.session, reponses:reponses }).catch(function(){});
  if (LIGNE && recevoirFile(r.file || [], r.instance)) bouge = true;

  rapatrierPortraits();
  if (r.a !== undefined && r.a !== album.v) chargerAlbum();
  if (bouge){
    Stockage.ecrire(CLE, JSON.stringify(E));   // la fenêtre miroir n'attend pas la minuterie
    publier();
  }
  var acclame = compterBravos(r.bravos || []);
  if (acclame || avant !== direct.adresse + "|" + direct.presents.join()) diffuserDirect();
  if (acclame){ publierBravosSiBesoin(); majBravos(); }
  if (bouge || avant !== direct.adresse + "|" + direct.presents.join()) rendreDoux();
}

/* Un geste venu d'un téléphone : mêmes fonctions que les boutons de l'écran
   principal, même photo avant-après pour l'annulation. `g.j` est posé par le
   relais d'après le code du téléphone, jamais par la demande elle-même.
   Retourne null, ou le motif du refus. */
var ACTION_GESTE = { envie:"envie", vote:"vote-pour", joue:"declare-joue", suit:"choisir-porteur", parie:"choisir-pari",
                     passe:"declare-passe", vide:"declare-vide", propose:"proposer", apporte:"apport", "propose-retire":"prop-ecarter", defier:"defi-lancer", "defi-oui":"defi-oui",
                     "defi-non":"defi-non", "defi-retirer":"defi-retirer", nom:"joueur-nom", couleur:"joueur-couleur", cri:"joueur-cri", portrait:"portrait", presence:"presence" };
// Qui choisit pour une partie est forcément là, même si on l'avait cru parti.
var PROUVE_LA = ["vote", "joue", "suit", "parie", "passe", "defier", "defi-oui"];
function traiterGeste(g){
  if (g.type === "essai") return gesteEssai(g);
  // Qui n'est pas de la répétition parle de la vraie soirée.
  if (E.vraie && !trouverJoueur(g.j)) return dansLaVraie(function(){ return traiterGeste(g); });
  var j = trouverJoueur(g.j);
  if (!j) return "Tu n'es plus dans la soirée. Vois avec l'organisateur.";
  var davance = g.type === "envie" || g.type === "apporte";
  var note = NOTES.indexOf(g.type) !== -1, surJeu = note || davance || ["joue","suit","parie","passe","vide"].indexOf(g.type) !== -1;
  var x = !surJeu ? null : davance ? jeuOuPropose(String(g.ep)) : ep(String(g.ep));
  if (note && !estMarqueur(j.id)) return "Les résultats ne te sont plus confiés. Vois avec l'organisateur.";
  if (surJeu && !x) return "Ce jeu n'est plus au programme.";

  var avant = instantane(), auteur = j.nom, refus = null, v;
  if (PROUVE_LA.indexOf(g.type) !== -1 && estParti(j.id)) poserPresence(j.id, "oui");
  if (note) refus = noterResultat(x, g.type, String(g.p || ""), String(g.val || ""));
  else switch(g.type){
    case "vote":  refus = voter(j.id, String(g.ep)); break;
    case "envie": refus = declarerEnvie(x, j.id, !!g.val); break;
    case "joue":  refus = declarerJoue(x, j.id, g.p); break;
    case "suit":  refus = declarerSuit(x, j.id, String(g.p)); break;
    case "parie": refus = declarerPari(x, j.id, g.p ? String(g.p) : null); break;
    case "passe": refus = declarerPasse(x, j.id); break;
    case "vide":  refus = declarerVide(x, j.id); break;
    case "propose":        refus = proposer(j.id, g.val, g.p === "1", g.cle); break;
    case "apporte":        refus = declarerApport(x, j.id, !!g.val); break;
    case "propose-retire": refus = retirerProposition(String(g.ep), j.id); break;
    case "defier":       refus = lancerDefi(j.id, String(g.p), String(g.val)); break;
    case "defi-oui":     refus = repondreDefi(String(g.val), true, j.id); break;
    case "defi-non":     refus = repondreDefi(String(g.val), false, j.id); break;
    case "defi-retirer": refus = retirerDefi(String(g.val), j.id); break;
    case "nom":
      v = texteCourt(g.val, LONGUEUR_NOM);
      if (!v) refus = "Il faut au moins une lettre."; else j.nom = v;
      break;
    case "couleur":
      if (/^#[0-9a-f]{6}$/i.test(String(g.val))) j.couleur = String(g.val); else refus = "Couleur inconnue.";
      break;
    case "presence":
      if (!presencePropre(g.val)) refus = "Réponse inconnue.";
      else if (g.val === "non" && soireeCommencee()) refus = "La soirée est commencée : dis-le à l'organisateur.";
      else poserPresence(j.id, g.val);
      break;
    case "cri": j.cri = texteCourt(g.val, LONGUEUR_CRI); break;
    case "portrait":
      if (g.val && !portraitPropre(g.val)) refus = "Portrait inconnu."; else j.portrait = portraitPropre(g.val);
      break;
    default: return "Geste inconnu.";
  }
  // Une manche notée se défait d'un coup ; la clôture, elle, se défait à part.
  memoriser(avant, ACTION_GESTE[g.type] || (LIB_ACTION[g.type] ? g.type : "note"), auteur,
            j.id + "|" + (note ? x.id + "|" + (LIB_ACTION[g.type] && g.type !== "note" ? g.type : g.val) : surJeu ? x.id : g.type));
  return refus;
}

/* Les bravos vont au joueur qu'on suit, le temps que dure la partie. */
function compterBravos(recus){
  var bouge = false;
  Object.keys(direct.bravos).forEach(function(k){
    var x = ep(k);
    if (!x || x.statut !== "en_jeu"){ delete direct.bravos[k]; bouge = true; }
  });
  recus.forEach(function(b){
    var x = ep(b.ep), p = x && x.statut === "en_jeu" ? x.affiliations[b.j] : null;
    if (!p) return;
    var t = direct.bravos[x.id] = direct.bravos[x.id] || {};
    t[p] = (t[p] || 0) + b.n;
    noterClameur(b.j, b.n);
    bouge = true;
  });
  return bouge;
}
/* Les compteurs bougent sur place : redessiner la page à chaque bravo ferait
   clignoter la télé. */
function majBravos(){
  Array.prototype.forEach.call(document.querySelectorAll("[data-bravo]"), function(el){
    var c = el.getAttribute("data-bravo").split("|"), x = ep(c[0]);
    if (x) el.textContent = TELEPHONE ? bravosTexte(x, c[1]) : String(bravosDe(x, c[1]));
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-bravo-barre]"), function(el){
    var c = el.getAttribute("data-bravo-barre").split("|"), x = ep(c[0]);
    if (x) el.style.width = partBravos(x, c[1]) + "%";
  });
}
// La barre se mesure au plus acclamé, pas au total : le meneur la remplit.
function partBravos(x, p){
  var max = Math.max.apply(null, x.participants.map(function(q){ return bravosDe(x, q); }).concat(1));
  return Math.round(bravosDe(x, p) / max * 100);
}
function bravosDe(x, p){
  var t = (direct.bravos || {})[x.id] || {};
  // En équipes, le bruit va à l'équipe, peu importe qui l'on a touché.
  return enEquipes(x) ? membres(x, equipeDe(x, p)).reduce(function(s, j){ return s + (t[j] || 0); }, 0) : t[p] || 0;
}

/* --- Rendre sans déranger -------------------------------------------------
   Le rendu réécrit tout l'écran. Déclenché par quelqu'un d'autre, il
   effacerait un nom à moitié tapé, refermerait une liste, ou ferait
   disparaître un bouton sous le doigt. On attend donc que la main se lève. */
var rendreEnAttente = false, doigtPose = false;
function saisieEnCours(){
  var a = document.activeElement;
  if (!a || !a.tagName) return false;
  if (a.tagName === "SELECT" || a.tagName === "TEXTAREA") return true;
  return a.tagName === "INPUT" && ["checkbox","radio","button","file"].indexOf(a.type) === -1;
}
function rendrePage(){ if (TELEPHONE) rendreTelephone(); else rendre(); }
function rendreDoux(){
  if (saisieEnCours() || doigtPose){
    rendreEnAttente = true;
    if (!TELEPHONE && document.getElementById("tv").classList.contains("actif")) rendreTV();
    return;
  }
  rendreEnAttente = false;
  rendrePage();
}
function surveillerLaMain(){
  function relacher(){
    setTimeout(function(){ doigtPose = false; if (rendreEnAttente) rendreDoux(); }, 60);
  }
  document.addEventListener("pointerdown", function(){ doigtPose = true; }, true);
  document.addEventListener("pointerup", relacher, true);
  document.addEventListener("pointercancel", relacher, true);
  document.addEventListener("focusout", function(){
    setTimeout(function(){ if (rendreEnAttente) rendreDoux(); }, 0);
  });
}

/* --- Le code en grand, à tendre à quelqu'un ------------------------------ */
function ouvrirCode(jid){
  var u = urlJoueur(jid);
  if (!u) return;
  montrerCode(nomDe(jid), "Code de " + nomDe(jid), u);
}
function montrerCode(titre, description, u){
  document.getElementById("code-nom").textContent = titre;
  document.getElementById("code-image").innerHTML = qrSVG(u, description);
  document.getElementById("code-adresse").textContent = u;
  document.getElementById("code-conseil").textContent = "Ouvre l'appareil photo de ton téléphone et vise le code." +
    (LIGNE ? "" : " Il faut être sur le Wi-Fi de la maison.");
  document.getElementById("code-grand").classList.add("actif");
  document.getElementById("code-fermer").focus();
}
function fermerCode(){ document.getElementById("code-grand").classList.remove("actif"); }
