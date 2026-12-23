/* ==========================================================================
   8 bis. LES IMAGES DE FRED
   Jaquettes et captures qu'il apporte lui-même. Elles vivent à part de la
   soirée : un jeu n'en garde qu'une référence (« @ » et douze caractères).
   Vingt jaquettes recopiées dans chaque état alourdiraient chaque annulation,
   chaque sauvegarde et chaque nouvelle envoyée à dix téléphones.
   Rien ici ne va chercher quoi que ce soit sur Internet : Fred choisit un
   dossier, des fichiers, ou colle une image.
   ========================================================================== */
var images = null, blobs = {};
function lireImages(){
  if (!images){
    var o = null;
    try { o = JSON.parse(Stockage.lire(CLE_IMAGES) || "null"); } catch(e){}
    images = { noms:(o && o.noms) || {}, vues:(o && o.vues) || {} };   // noms : { cléDuNom: { b:jaquette, e:capture } }
  }
  return images;
}
/* Le navigateur n'offre qu'environ cinq millions de caractères. Si ça déborde,
   les captures partent d'abord : elles décorent, les jaquettes servent. */
function garderImages(){
  var im = lireImages();
  if (Stockage.ecrire(CLE_IMAGES, JSON.stringify(im))) return true;
  var leger = { noms:{}, vues:{} };
  Object.keys(im.noms).forEach(function(k){ if (im.noms[k].b) leger.noms[k] = { b:im.noms[k].b }; });
  refsDe(leger.noms).concat(refsDesJeux()).forEach(function(r){ if (im.vues[r]) leger.vues[r] = im.vues[r]; });
  Stockage.ecrire(CLE_IMAGES, JSON.stringify(leger));
  return false;
}
function refsDe(noms){
  var out = [];
  Object.keys(noms).forEach(function(k){ ["b", "e"].forEach(function(g){ if (noms[k][g]) out.push(noms[k][g]); }); });
  return out;
}
function refsDesJeux(){
  var out = [];
  E.epreuves.concat(E.propositions).forEach(function(x){
    [x.image, x.ecran].forEach(function(r){ if (r && r.charAt(0) === "@" && out.indexOf(r) === -1) out.push(r); }); });
  return out.concat(refsDesPortraits());
}
function refsDesPortraits(){ return E.joueurs.map(function(j){ return j.portrait || ""; }).filter(function(r){ return r.charAt(0) === "@"; }); }
// À l'ouverture, quand plus aucune annulation ne peut réclamer une vieille image.
function elaguerImages(){
  var im = lireImages(), garde = {}, avant = Object.keys(im.vues).length;
  refsDe(im.noms).concat(refsDesJeux()).forEach(function(r){ garde[r] = 1; });
  Object.keys(im.vues).forEach(function(r){ if (!garde[r]) delete im.vues[r]; });
  if (Object.keys(im.vues).length !== avant) garderImages();
}
function deposerVue(donnees){
  var ref = "@" + nouveauCode(12);
  lireImages().vues[ref] = donnees;
  return ref;
}
function imageDuNom(nom, genre){
  var k = cleNom(nom);
  if (TELEPHONE) return genre === "e" ? "" : (E.jaquettes || {})[k] || "";
  return MIROIR ? "" : (lireImages().noms[k] || {})[genre || "b"] || "";
}
/* Tant qu'on propose des jeux, chacun parcourt le catalogue sur son téléphone :
   il lui faut les références de toutes les jaquettes, pas seulement celles du
   programme. Ensuite, elles ne feraient qu'alourdir chaque nouvelle. */
function jaquettesPubliques(){
  if (!enPreparation()) return null;
  var noms = lireImages().noms, out = {};
  Object.keys(noms).forEach(function(k){ if (noms[k].b) out[k] = noms[k].b; });
  return out;
}

/* Une image donnée à un jeu vaut pour ce jeu partout : au programme, dans les
   idées de la gang, et la prochaine fois qu'on le choisira. */
function associer(nom, genre, ref){
  var im = lireImages(), k = cleNom(nom);
  im.noms[k] = im.noms[k] || {};
  if (ref) im.noms[k][genre] = ref; else delete im.noms[k][genre];
  E.epreuves.concat(E.propositions).forEach(function(x){
    if (cleNom(x.nom) === k) x[genre === "e" ? "ecran" : "image"] = ref || ""; });
}
// Un fichier exporté ailleurs apporte ses images ; celles d'ici restent.
function reprendreImages(o){
  if (!o || !o.noms || !o.vues) return;
  var im = lireImages();
  Object.keys(o.vues).forEach(function(r){ if (/^@[A-Za-z0-9]{8,24}$/.test(r) && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(o.vues[r])) im.vues[r] = o.vues[r]; });
  Object.keys(o.noms).forEach(function(k){ if (!im.noms[k]) im.noms[k] = { b:o.noms[k].b, e:o.noms[k].e }; });
  garderImages();
}
// Les soirées d'avant portaient l'image entière dans le jeu : on la range.
function rangerImages(e){
  if (SPECTATEUR) return;
  var bouge = false;
  e.epreuves.concat(e.propositions).forEach(function(x){
    if (!x.image || x.image.indexOf("data:image/") !== 0) return;
    x.image = deposerVue(x.image); bouge = true;
  });
  if (bouge) garderImages();
}

/* --- Montrer --------------------------------------------------------------
   Une adresse courte plutôt que douze mille caractères par image : le
   catalogue en montre une centaine, et tout se redessine à chaque geste. */
function enBlob(cle, donnees){
  if (blobs[cle]) return blobs[cle];
  if (!donnees || donnees.indexOf("data:") !== 0) return donnees || "";
  try {
    var c = donnees.split(","), brut = atob(c[1]), n = brut.length, o = new Uint8Array(n);
    while (n--) o[n] = brut.charCodeAt(n);
    var u = URL.createObjectURL(new Blob([o], { type:/data:([^;]+)/.exec(c[0])[1] }));
    return u ? (blobs[cle] = u) : donnees;
  } catch(e){ return donnees; }
}
/* Nos propres images arrivent après le code, dans les derniers blocs du fichier.
   D'ici là un jeu montre son pictogramme, et la page marche déjà. */
var APERCUS = {}, COUVERTURES = {};
function poserBanque(banque, vues){
  Object.assign(banque, vues);
  rendreDoux();
}
function vueGenerique(icone){ return enBlob("g:" + icone, APERCUS[icone]); }
/* L'illustration dessinée pour ce jeu-là. Fred qui choisit un pictogramme à la
   main l'écarte ; un défi, lui, garde celle du jeu qu'il oppose. */
function couvertureDe(x){
  if (!x.nom || x.blasonManuel && !x.defi) return "";
  var nom = x.defi ? x.nom.replace(/^Défi : /, "") : x.nom, k = (familleDuNom(nom) || {}).cle || cleNom(nom);
  return COUVERTURES[k] ? enBlob("c:" + k, COUVERTURES[k]) : "";
}
function vueDe(ref){
  if (!ref) return "";
  if (ref.charAt(0) !== "@") return ref;
  var ici = !TELEPHONE && lireImages().vues[ref];
  if (ici) return enBlob(ref, ici);
  return SERVEUR ? "/api/image/" + ref.slice(1) : "";
}
// La jaquette de Fred, sinon l'illustration du jeu, sinon celle de sa famille.
function apercuDe(x){ return vueDe(x.image) || couvertureDe(x) || vueGenerique(x.icone) || ""; }
function balise(x, classe){
  var src = apercuDe(x);
  return src ? '<img'+(classe ? ' class="'+classe+'"' : '')+' src="'+esc(src)+'" data-secours="'+esc(x.icone)+'" alt="" decoding="sync">' : '';
}
// Une image que le serveur n'a plus : le visuel de la famille prend sa place.
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("error", function(evt){
  var im = evt.target, icone = im && im.getAttribute && im.getAttribute("data-secours");
  if (icone === null || icone === undefined || !im.tagName || im.tagName !== "IMG") return;
  im.removeAttribute("data-secours");
  if (vueGenerique(icone)) im.src = vueGenerique(icone); else im.remove();
}, true);

/* --- Appareiller, comme RetroArch -----------------------------------------
   Un fichier s'appelle « New Tetris, The (USA) (Rev 1).png ». On essaie dans
   l'ordre : le titre exact connu du catalogue, le même nom, puis un nom qui
   commence pareil (« Mario Kart » prend « Mario Kart 64 »). */
function titreDeFichier(nom){
  return nom.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/\s*[(\[][^)\]]*[)\]]/g, "").replace(/_/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^([^,]+), (The|A|An)\b/, "$2 $1");
}
function mots(s){ return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’.!]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
function genreDuChemin(chemin){
  return /Named_(Titles|Logos)/i.test(chemin) ? "" : /Named_Snaps/i.test(chemin) ? "e" : "b";
}
// `fichiers` : [{ nom, chemin }]. Rend { cléDuJeu: { b:[indices], e:[indices] } }, le meilleur d'abord.
function appareiller(fichiers, jeux){
  var F = fichiers.map(function(f, i){
    var sans = f.nom.replace(/\.[a-z0-9]{2,5}$/i, ""), t = titreDeFichier(f.nom);
    return { i:i, g:genreDuChemin(f.chemin || f.nom), exact:cleNom(sans), cle:cleNom(t), mots:mots(t)+" ", nom:sans,
             note:(/\((USA|World)|, USA/.test(sans) ? 0 : 4) + (/\((Beta|Demo|Proto|Sample|Kiosk)/i.test(sans) ? 8 : 0) + (/\(Rev|\(v\d/.test(sans) ? 1 : 0) };
  }).filter(function(f){ return f.g && /\.(png|jpe?g|webp|gif|avif)$/i.test(fichiers[f.i].nom); });
  var iconesVues = {}, out = {};
  jeux.forEach(function(j){
    var boite = j.boite ? cleNom(j.boite) : "", cle = cleNom(j.nom), titre = mots(j.nom)+" ";
    var parIcone = j.icone && !iconesVues[j.icone] ? cleNom(j.icone) : "";
    if (j.icone) iconesVues[j.icone] = 1;
    // Un nom très court (« 500 », « Toc ») ne se devine pas : il faut l'exact.
    var devine = cle.length >= 5 && j.video;
    ["b", "e"].forEach(function(g){
      var l = F.map(function(f){
        if (f.g !== g) return null;
        var rang = boite && f.exact === boite ? 0 : f.cle === cle ? 1 : boite && f.cle === cleNom(titreDeFichier(j.boite)) ? 2 :
                   g === "b" && parIcone && f.exact === parIcone ? 3 : devine && f.mots.indexOf(titre) === 0 ? 4 : -1;
        return rang < 0 ? null : { i:f.i, p:rang * 1000 + f.note * 100 + Math.min(99, f.nom.length) };
      }).filter(Boolean).sort(function(a, b){ return a.p - b.p; });
      if (l.length) (out[cle] = out[cle] || {})[g] = l.slice(0, 4).map(function(o){ return o.i; });
    });
  });
  return out;
}

/* --- Réduire --------------------------------------------------------------
   Une jaquette se montre en entier : la recadrer lui couperait le titre. Le
   vide est comblé par l'image elle-même, étirée depuis quelques pixels — un
   flou qui marche dans tous les navigateurs. */
function reduire(source, genre, fait){
  var url = URL.createObjectURL(source), img = new Image();
  function fini(d){ URL.revokeObjectURL(url); fait(d); }
  img.onerror = function(){ fini(""); };
  img.onload = function(){
    try {
      var L = img.naturalWidth, H = img.naturalHeight, cv = document.createElement("canvas"), c, r;
      if (!L || !H) return fini("");
      if (genre === "e"){
        r = Math.min(1, 320 / L);
        cv.width = Math.round(L * r); cv.height = Math.round(H * r);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      } else if (genre === "p"){
        // Un portrait : le carré, un peu plus haut que le milieu quand la
        // photo est debout, là où se tient le visage.
        r = Math.min(L, H);
        cv.width = cv.height = 240; c = cv.getContext("2d"); c.imageSmoothingQuality = "high";
        c.drawImage(img, (L - r) / 2, (H - r) * .4, r, r, 0, 0, 240, 240);
      } else {
        cv.width = cv.height = 224; c = cv.getContext("2d"); c.imageSmoothingQuality = "high";
        var forme = L / H, cote = Math.min(L, H);
        if (forme > 0.86 && forme < 1.16) c.drawImage(img, (L-cote)/2, (H-cote)/2, cote, cote, 0, 0, 224, 224);
        else {
          var p = document.createElement("canvas"); p.width = p.height = 9;
          p.getContext("2d").drawImage(img, (L-cote)/2, (H-cote)/2, cote, cote, 0, 0, 9, 9);
          c.drawImage(p, .5, .5, 8, 8, 0, 0, 224, 224);
          c.globalAlpha = .38; c.fillStyle = jetonCSS("--surface"); c.fillRect(0, 0, 224, 224); c.globalAlpha = 1;
          r = 224 / Math.max(L, H);
          c.drawImage(img, (224 - L*r)/2, (224 - H*r)/2, L*r, H*r);
        }
      }
      var d = cv.toDataURL("image/webp", genre === "e" ? .6 : .78);
      if (genre === "p" && d.indexOf("data:image/webp") !== 0) return fini(cv.toDataURL("image/jpeg", .72));
      fini(d.indexOf("data:image/webp") === 0 ? d : cv.toDataURL("image/jpeg", genre === "e" ? .6 : .8));
    } catch(e){ fini(""); }
  };
  img.src = url;
}

/* --- Apporter un dossier, ou quelques fichiers ---------------------------- */
var importEnCours = null, bilanImages = null;   // { fait, total }  puis  { jeux, sans:[…], plein }
function jeuxAHabiller(){
  var l = catalogue().map(function(o){ return { nom:o.g.nom, boite:o.g.boite, icone:o.g.icone, video:!!o.g.console }; }), vus = {};
  l.forEach(function(j){ vus[cleNom(j.nom)] = 1; });
  E.epreuves.concat(E.propositions).forEach(function(x){
    if (!x.defi && !vus[cleNom(x.nom)]){ vus[cleNom(x.nom)] = 1; l.push({ nom:x.nom, video:true }); } });
  return l;
}
function importerDossier(liste){
  var fichiers = Array.prototype.map.call(liste, function(f){ return { nom:f.name, chemin:f.webkitRelativePath || f.name, f:f }; });
  if (!fichiers.length || importEnCours) return;
  var jeux = jeuxAHabiller(), paires = appareiller(fichiers, jeux), travaux = [], avant = instantane(), habilles = {};
  jeux.forEach(function(j){ var p = paires[cleNom(j.nom)] || {};
    ["b", "e"].forEach(function(g){ if (p[g]) travaux.push({ nom:j.nom, g:g, l:p[g] }); }); });
  importEnCours = { fait:0, total:travaux.length }; bilanImages = null;
  rendre();
  function finir(){
    var sans = catalogue().filter(function(o){ return o.g.boite && !imageDuNom(o.g.nom); }).map(function(o){ return o.g.nom; });
    importEnCours = null;
    bilanImages = { jeux:Object.keys(habilles).length, sans:sans, plein:!garderImages() };
    rendre(); memoriser(avant, "images");
  }
  function suivant(){
    var t = travaux[importEnCours.fait];
    if (!t) return finir();
    essayer(t, 0);
  }
  // Certains fichiers de RetroArch ne sont que des renvois vers un autre :
  // illisibles ici, on passe au candidat suivant.
  function essayer(t, n){
    if (n >= t.l.length) return apres();
    reduire(fichiers[t.l[n]].f, t.g, function(d){
      if (!d) return essayer(t, n + 1);
      associer(t.nom, t.g, deposerVue(d));
      if (t.g === "b") habilles[t.nom] = 1;
      apres();
    });
  }
  function apres(){
    importEnCours.fait++;
    var b = document.getElementById("images-barre");
    if (b) b.style.width = Math.round(100 * importEnCours.fait / importEnCours.total) + "%";
    suivant();
  }
  suivant();
}
// Une image pour un seul jeu : choisie, collée ou déposée.
function importerImage(fichier, nom, fait){
  if (!fichier || !/^image\//.test(fichier.type || "")) return;
  var avant = instantane();
  reduire(fichier, "b", function(d){
    if (!d){ alert("Image illisible. Essayez un PNG, un JPEG ou un WebP."); return; }
    associer(nom, "b", deposerVue(d));
    garderImages();
    rendre(); memoriser(avant, "ep-image");
    if (fait) fait();
  });
}
function retirerImages(){
  // Les jaquettes s'en vont, pas les photos des gens.
  var vues = lireImages().vues, gens = {};
  refsDesPortraits().forEach(function(r){ if (vues[r]) gens[r] = vues[r]; });
  images = { noms:{}, vues:gens };
  E.epreuves.concat(E.propositions).forEach(function(x){ x.image = ""; x.ecran = ""; });
  bilanImages = null;
  garderImages();
}

/* --- Les confier au relais ------------------------------------------------
   Les téléphones vont y chercher celles qu'ils affichent. En ligne, le
   serveur garde aussi la réserve : un autre navigateur la retrouve. On
   n'envoie que ce qu'il n'a pas, par paquets. */
var imagesConfiees = {};
function paquetImages(){
  var im = lireImages(), refs = refsDesJeux();
  if (HOTE) refsDe(im.noms).forEach(function(r){ if (refs.indexOf(r) === -1) refs.push(r); });
  var envoi = {}, poids = 0, reste = false;
  refs.forEach(function(r){
    if (imagesConfiees[r] || !im.vues[r]) return;
    if (poids > 1200000){ reste = true; return; }
    envoi[r] = im.vues[r]; poids += im.vues[r].length;
  });
  return { refs:refs, images:envoi, poids:poids, reste:reste };
}
// `manque` : ce que le relais n'a pas. On n'insiste pas plus de trois fois.
function imagesRecues(paquet, manque){
  Object.keys(paquet.images).forEach(function(r){ imagesConfiees[r] = 1; });
  var encore = paquet.reste;
  (manque || []).forEach(function(r){
    if (!lireImages().vues[r]) return;
    var n = imagesEssais[r] = (imagesEssais[r] || 0) + 1;
    if (n < 4){ delete imagesConfiees[r]; encore = true; }
  });
  return encore;
}
var imagesEssais = {};
function oublierConfiees(){ imagesConfiees = {}; imagesEssais = {}; }

if (typeof document !== "undefined" && document.addEventListener){
  // Copier une image sur le Web, la coller ici : le plus court pour un jeu
  // que RetroArch ne connaît pas.
  document.addEventListener("paste", function(evt){
    var f = evt.clipboardData && evt.clipboardData.files && evt.clipboardData.files[0];
    var x = !SPECTATEUR && epreuveOuverte && ep(epreuveOuverte);
    if (!f || !x || !/^image\//.test(f.type)) return;
    evt.preventDefault();
    importerImage(f, x.nom);
  });
  ["dragover", "drop"].forEach(function(type){
    document.addEventListener(type, function(evt){
      var cible = !SPECTATEUR && evt.target.closest && evt.target.closest("[data-depot]");
      if (!cible) return;
      evt.preventDefault();
      if (type === "drop" && evt.dataTransfer.files.length) importerImage(evt.dataTransfer.files[0], cible.getAttribute("data-depot"));
    });
  });
}
