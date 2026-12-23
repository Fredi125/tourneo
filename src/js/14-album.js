/* ==========================================================================
   13 sexies. L'ALBUM
   Les photos de la soirée, prises ou choisies au téléphone, vues par toute la
   gang et téléchargeables par tous. Elles vivent au relais, hors de la soirée :
   ni l'annulation ni l'écran principal n'y touchent, et une photo part même
   quand cet écran est fermé. Sans relais, il n'y a pas d'album.
   L'appareil qui envoie réduit lui-même la photo. Redessinée, elle perd aussi
   l'endroit où elle a été prise, que le téléphone y cachait.
   ========================================================================== */
var COTE_PHOTO = 2048, COTE_VIGNETTE = 480;
var album = { liste:[], v:-1, vu:-1, max:30, billet:"", soiree:"", garde:true, charge:false, encore:false,
              file:[], total:0, faits:0, envoi:false, echecs:[], defile:0 };

function avecAlbum(){ return !!SERVEUR; }
function limitePhotos(){ var n = Number(E.reglages.photosMax); return isFinite(n) && n >= 0 ? n : 30; }

/* --- Le lire ---------------------------------------------------------------- */
function chargerAlbum(){
  if (album.charge){ album.encore = true; return; }
  album.charge = true;
  appel(TELEPHONE ? "/api/joueur/album?code=" + CODE_JOUEUR : "/api/hote/album").then(function(r){
    if (!r.ok) return;
    album.v = r.v; album.max = r.max; album.billet = r.billet; album.soiree = r.soiree; album.garde = r.garde;
    album.liste = r.photos;
    if (!album.envoi) app.apercu = "";       // la vraie est arrivée
    majAppareil();
    if (HOTE) diffuserDirect();
    rendreDoux();
  }).catch(function(){}).then(function(){
    album.charge = false;
    if (album.encore){ album.encore = false; chargerAlbum(); }
  });
}
function parDate(){ return album.liste.slice().sort(function(a, b){ return b.t - a.t; }); }
// Les dernières arrivées, pour la télé. La fenêtre miroir les reçoit toutes
// faites : elle n'a pas la clé pour les demander.
function dernieresPhotos(n){ return MIROIR ? (direct.album || []).slice(0, n) : album.liste.slice(-n).reverse(); }
function adressePhoto(r, sorte){ return "/api/photo/" + r + (sorte || ""); }
function mesPhotos(){ return album.liste.filter(function(p){ return p.j === tel.moi && p.s === album.soiree; }).length; }
function posesRestantes(){ return TELEPHONE ? Math.max(0, album.max - mesPhotos() - album.file.length - (album.envoi ? 1 : 0)) : Infinity; }

/* --- Envoyer ----------------------------------------------------------------
   Une à la fois : douze photos d'un coup sur un Wi-Fi de salon s'étoufferaient.
   Celles qui n'ont pas passé restent ici, à renvoyer d'un doigt : une photo
   prise dans Tourneo n'existe nulle part ailleurs. */
function reduirePhoto(source, w, h){
  function jpeg(cote, qualite){
    var k = Math.min(1, cote / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.fillStyle = jetonCSS("--surface", "white"); x.fillRect(0, 0, c.width, c.height);
    x.drawImage(source, 0, 0, c.width, c.height);
    return { d:c.toDataURL("image/jpeg", qualite), w:c.width, h:c.height };
  }
  var p = jpeg(COTE_PHOTO, .86);
  if (p.d.length > 3000000) p = jpeg(COTE_PHOTO, .7);
  return { photo:p.d, mini:jpeg(COTE_VIGNETTE, .78).d, w:p.w, h:p.h };
}
function lirePhoto(f, fait){
  var u = URL.createObjectURL(f), im = new Image();
  im.onload = function(){
    var p = null;
    try { p = reduirePhoto(im, im.naturalWidth, im.naturalHeight); p.prise = f.lastModified || Date.now(); } catch(e){}
    URL.revokeObjectURL(u); fait(p);
  };
  im.onerror = function(){ URL.revokeObjectURL(u); fait(null); };
  im.src = u;
}
// `lot` : des fichiers, ou des photos déjà prêtes qui sortent de l'appareil.
function envoyerPhotos(lot){
  lot = Array.prototype.slice.call(lot);
  var place = posesRestantes(), trop = lot.length > place;
  if (trop) lot = lot.slice(0, place);
  if (trop) direAlbum(place ? "Il te restait "+pluriel(place, "pose")+" : seules les premières partent." : "Ta pellicule est finie. Retire une de tes photos pour faire de la place.");
  if (!lot.length){ rendreDoux(); return; }
  if (!album.envoi){ album.total = album.faits = 0; }
  album.total += lot.length; album.file = album.file.concat(lot);
  if (!album.envoi) photoSuivante();
  rendreDoux();
}
function photoSuivante(){
  var f = album.file.shift();
  if (!f){
    album.envoi = false;
    if (album.faits && !album.echecs.length) direAlbum(album.faits > 1 ? "Tes "+album.faits+" photos sont dans l'album." : "Ta photo est dans l'album.", true);
    chargerAlbum(); majAppareil(); rendreDoux();
    return;
  }
  album.envoi = true;
  if (!f.photo) lirePhoto(f, function(p){
    if (p) partir(p); else { album.total--; direAlbum("Une des photos ne s'ouvre pas."); photoSuivante(); } });
  else partir(f);
}
function partir(p){
  p.essais = (p.essais || 0) + 1;
  appel(TELEPHONE ? "/api/joueur/photo?code=" + CODE_JOUEUR : "/api/hote/photo", p).then(function(r){
    if (!r.ok){
      album.file = []; album.envoi = false; direAlbum(r.texte || "Cette photo n'a pas passé.");
      chargerAlbum(); majAppareil(); rendreDoux(); return;
    }
    album.faits++;
    rendreDoux(); photoSuivante();
  }).catch(function(){
    if (p.essais < 3){ setTimeout(function(){ partir(p); }, 1200 * p.essais); return; }
    p.essais = 0; album.echecs.push(p);
    photoSuivante();
  });
}
function direAlbum(texte, bon){ if (TELEPHONE) annoncer(texte, bon); else album.message = texte; }
function suiviEnvoi(attr){
  if (album.envoi) return '<div class="envoi-photos" role="status"><span>On envoie '+Math.min(album.faits + 1, album.total)+' sur '+album.total+'&hellip;</span><i><u style="width:'+Math.round(album.faits / album.total * 100)+'%"></u></i></div>';
  return !album.echecs.length ? "" : '<div class="avis grave envoi-rate">'+(album.echecs.length > 1 ? album.echecs.length+" photos n'ont pas passé." : "Une photo n'a pas passé.")+
    ' <button class="btn mini" '+attr+'="photo-renvoyer">Renvoyer</button></div>';
}
/* Le champ vit hors de la page, comme celui des portraits. `prendre` ouvre la
   caméra du téléphone, sinon on choisit autant de photos qu'on veut. */
function choisirPhotos(prendre){
  var c = document.getElementById("champ-album");
  if (c) c.remove();
  c = document.createElement("input");
  c.type = "file"; c.accept = "image/*"; c.hidden = true; c.id = "champ-album";
  if (prendre) c.setAttribute("capture", "environment"); else c.multiple = true;
  c.addEventListener("change", function(){ if (c.files.length) envoyerPhotos(c.files); });
  document.body.appendChild(c);
  c.click();
}
function clicAlbum(quoi){
  if (quoi === "photo-prendre") prendrePhoto();
  else if (quoi === "photo-choisir") choisirPhotos();
  else if (quoi === "photo-renvoyer"){ var l = album.echecs; album.echecs = []; album.total = album.faits = 0; album.file = album.file.concat(l); album.total = l.length; if (!album.envoi) photoSuivante(); rendreDoux(); }
  else if (quoi === "album-ouvrir") ouvrirAlbumTel();
  else if (quoi === "album-fermer") depiler();
  else if (quoi === "album-vider"){
    if (!confirm("Vider l'album ?\n\nLes "+album.liste.length+" photos disparaîtront pour tout le monde, sans retour possible. Téléchargez-les d'abord.")) return true;
    appel("/api/hote/album-vider", {}).then(chargerAlbum).catch(function(){ alert("Le serveur ne répond pas. Réessayez."); });
  } else return false;
  return true;
}

/* --- Les écrans par-dessus la page -------------------------------------------
   Le bouton Retour du téléphone ferme celui du dessus au lieu de quitter. */
var couches = [];
function empiler(fermer){ couches.push(fermer); try { history.pushState({ couche:couches.length }, ""); } catch(e){} }
function depiler(){ if (couches.length) history.back(); }
if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("popstate", function(){ var f = couches.pop(); if (f) f(); });

/* --- Le montrer --------------------------------------------------------------- */
function grillePhotos(){
  var jour = "", h = "";
  parDate().forEach(function(p){
    var d = jourDe(p.t);
    if (d !== jour){ h += (jour ? '</div>' : '')+'<h3 class="jour-album">'+esc(d)+'</h3><div class="grille-photos">'; jour = d; }
    h += '<button class="vignette" data-photo="'+esc(p.r)+'" aria-label="Photo '+esc(auteurPhoto(p) ? deNom(auteurPhoto(p)) : "de la soirée")+'"><img src="'+esc(adressePhoto(p.r, ".mini"))+'" alt="" loading="lazy" decoding="async">'+
      (trouverJoueur(p.j) ? jeton(p.j) : '')+'</button>';
  });
  return h + (jour ? '</div>' : '');
}
function auteurPhoto(p){ var j = trouverJoueur(p.j); return j ? j.nom : ""; }
function boutonArchive(classe){
  return !album.liste.length ? "" : '<a class="btn '+(classe || "")+'" href="/api/album.zip?b='+esc(encodeURIComponent(album.billet))+'" download>Tout télécharger</a>';
}

// Sur la page du joueur : trois boutons, et les dernières pour donner envie.
function telPhotos(){
  if (tel.enFile || !album.max && !album.liste.length) return "";
  var n = album.liste.length, reste = posesRestantes();
  return '<div id="tel-photos">'+entete("L'album", "Nos photos.")+'</div><section class="carte tel-carte">'+
    (n ? '<div class="apercus-photos">'+parDate().slice(0, 4).map(function(p){ return '<button class="vignette" data-photo="'+esc(p.r)+'" aria-label="Voir la photo"><img src="'+esc(adressePhoto(p.r, ".mini"))+'" alt="" decoding="async"></button>'; }).join("")+'</div>' : '')+
    '<div class="tel-grille">'+(album.max ? '<button class="tel-choix photo" data-tel="photo-prendre"'+(reste ? '' : ' data-refus="Ta pellicule est finie. Retire une de tes photos de l\'album pour en reprendre."')+'>'+APPAREIL+'<span class="t"><b>Prendre une photo</b><span>'+
        (reste ? "Il te reste "+pluriel(reste, "pose") : "Pellicule finie")+'</span></span></button>'+
      '<button class="tel-choix" data-tel="photo-choisir"><span class="t"><b>Envoyer mes photos</b><span>Plusieurs à la fois, de ton téléphone</span></span></button>' : '')+
      (n ? '<button class="tel-choix" data-tel="album-ouvrir"><span class="t"><b>Voir l\'album</b><span>'+pluriel(n, "photo")+' à regarder et à garder</span></span></button>' : '')+'</div>'+suiviEnvoi("data-tel")+'</section>';
}
function ouvrirAlbumTel(){
  album.defile = window.scrollY; tel.album = true; tel.message = "";
  empiler(function(){ tel.album = false; rendreTelephone(); window.scrollTo(0, album.defile); retourVersChoix(); });
  rendreTelephone(); window.scrollTo(0, 0);
}
function telAlbum(){
  var n = album.liste.length;
  return '<div class="tel-album"><div class="rangee tete-album"><button class="btn" data-tel="album-fermer" aria-label="Revenir à ta page">&#8592;</button><h1>L\'album</h1><span class="petit sourdine">'+pluriel(n, "photo")+'</span></div>'+
    '<div class="rangee actions-album">'+(album.max ? '<button class="btn primaire" data-tel="photo-prendre" aria-label="Prendre une photo">'+APPAREIL+'Photo</button><button class="btn" data-tel="photo-choisir">Envoyer</button>' : '')+boutonArchive()+'</div>'+
    suiviEnvoi("data-tel")+(n ? grillePhotos() : '<div class="carte tel-calme">L\'album est vide. À toi la première !</div>')+
    (tel.message ? '<div class="tel-message'+(tel.bon ? ' bon' : '')+'" role="alert">'+esc(tel.message)+'</div>' : '')+'</div>';
}
// À l'écran principal, dans Classement.
function vuePhotos(){
  var n = album.liste.length, m = album.message;
  album.message = "";
  return '<div class="carte"><div class="rangee" style="gap:9px;flex-wrap:wrap"><button class="btn primaire" data-act="photo-choisir">Ajouter des photos</button>'+boutonArchive()+
      (n ? '<button class="btn danger pousse" data-act="album-vider">Vider l\'album</button>' : '')+'</div>'+suiviEnvoi("data-act")+
      (m ? '<p class="petit" role="alert" style="margin:10px 0 0;color:var(--alerte)">'+esc(m)+'</p>' : '')+
      (album.garde ? '' : '<p class="petit" style="margin:10px 0 0"><strong>Téléchargez l\'album avant de fermer Tourneo.</strong> À la maison, les photos ne sont gardées nulle part.</p>')+'</div>'+
    (n ? grillePhotos() : '<div class="carte"><div class="vide-etat"><strong>Pas encore de photo.</strong>Chacun peut en prendre et en envoyer depuis sa page. Elles paraissent ici, à la télé et sur tous les téléphones.</div></div>');
}
function tvPhotos(){
  var l = dernieresPhotos(5);
  return '<div class="tv-photos n'+l.length+'">'+l.map(function(p, i){
    return '<figure><img src="'+esc(adressePhoto(p.r, i ? ".mini" : ""))+'" alt="">'+(trouverJoueur(p.j) ? '<figcaption>'+jeton(p.j)+esc(auteurPhoto(p))+'</figcaption>' : '')+'</figure>'; }).join("")+'</div>';
}

/* --- Une photo en grand --------------------------------------------------------
   On passe de l'une à l'autre du doigt : c'est le défilement du navigateur,
   qui s'arrête de lui-même sur chacune. */
function visionneuse(){
  var v = document.getElementById("visionneuse");
  if (v) return v;
  v = document.createElement("div");
  v.id = "visionneuse"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", "Photo");
  v.innerHTML = '<div class="piste"></div><button class="btn tourne avant" data-vis="-1" aria-label="Photo précédente">&#8249;</button><button class="btn tourne apres" data-vis="1" aria-label="Photo suivante">&#8250;</button>'+
    '<div class="bas"><span class="legende"></span><button class="btn danger" data-vis="retirer">Retirer</button><button class="btn" data-vis="garder">Enregistrer</button><button class="btn" data-vis="fermer">Fermer</button></div>';
  document.body.appendChild(v);
  v.addEventListener("click", function(evt){ var b = evt.target.closest("[data-vis]"); if (b) clicVisionneuse(b.getAttribute("data-vis")); });
  v.querySelector(".piste").addEventListener("scroll", legendePhoto, { passive:true });
  return v;
}
function photoVue(){
  var p = visionneuse().querySelector(".piste"), i = Math.round(p.scrollLeft / Math.max(1, p.clientWidth)), f = p.children[i];
  return f && album.liste.filter(function(q){ return q.r === f.getAttribute("data-r"); })[0] || null;
}
function legendePhoto(){
  var p = photoVue(), v = visionneuse();
  if (!p) return;
  v.querySelector(".legende").innerHTML = (trouverJoueur(p.j) ? jeton(p.j)+'<b>'+esc(auteurPhoto(p))+'</b> ' : '')+'<span>'+esc(heureDe(new Date(p.t)))+'</span>';
  v.querySelector('[data-vis="retirer"]').hidden = TELEPHONE && p.j !== tel.moi;
}
function ouvrirPhoto(ref){
  var v = visionneuse(), piste = v.querySelector(".piste"), l = parDate(), deja = v.classList.contains("actif");
  piste.innerHTML = l.map(function(p){ return '<figure data-r="'+esc(p.r)+'"><img src="'+esc(adressePhoto(p.r))+'" alt="" loading="lazy" decoding="async" width="'+p.w+'" height="'+p.h+'"></figure>'; }).join("");
  v.classList.add("actif");
  piste.scrollLeft = Math.max(0, l.map(function(p){ return p.r; }).indexOf(ref)) * piste.clientWidth;
  legendePhoto();
  if (!deja) empiler(fermerPhoto);
}
function fermerPhoto(){ var v = visionneuse(); v.classList.remove("actif"); v.querySelector(".piste").innerHTML = ""; rendreDoux(); }
function clicVisionneuse(quoi){
  var p = photoVue(), piste = visionneuse().querySelector(".piste"), suite;
  if (quoi === "fermer" || !p){ depiler(); return; }
  if (quoi === "garder"){ garderPhoto(p); return; }
  if (quoi === "retirer"){
    if (!confirm(TELEPHONE ? "Retirer cette photo de l'album ? Elle disparaîtra pour tout le monde." : "Retirer cette photo ? Elle disparaîtra pour tout le monde, sans retour possible.")) return;
    suite = parDate(); suite = suite[suite.indexOf(p) + 1] || suite[suite.indexOf(p) - 1];
    appel(TELEPHONE ? "/api/joueur/photo-retirer?code=" + CODE_JOUEUR : "/api/hote/photo-retirer", { r:p.r }).then(function(r){
      if (!r.ok){ alert(r.texte); return; }
      album.liste = album.liste.filter(function(q){ return q.r !== p.r; });
      if (suite) ouvrirPhoto(suite.r); else depiler();
      chargerAlbum();
    }).catch(function(){ alert("Ça n'a pas passé. " + CONSEIL_LIEN); });
    return;
  }
  piste.scrollBy({ left:Number(quoi) * piste.clientWidth, behavior:"smooth" });
}
/* Un iPhone range un téléchargement dans Fichiers ; par la feuille de partage,
   la photo va dans Photos, où on la cherchera. Les autres la rangent d'eux-mêmes
   dans la galerie. */
function garderPhoto(p){ garderImage(adressePhoto(p.r), "tourneo-" + p.r.slice(0, 6) + ".jpg", adressePhoto(p.r) + "?d=1"); }
function garderImage(adresse, nom, telechargement){
  var iphone = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.platform || "") && navigator.maxTouchPoints > 1;
  function lien(){
    var a = document.createElement("a");
    a.href = telechargement || adresse; a.download = telechargement ? "" : nom;
    document.body.appendChild(a); a.click(); a.remove();
  }
  if (!iphone || !navigator.canShare) return lien();
  imageEnBlob(adresse).then(function(b){
    var f = new File([b], nom, { type:b.type });
    if (!navigator.canShare({ files:[f] })) return lien();
    return navigator.share({ files:[f] }).catch(function(e){ if (e.name !== "AbortError") lien(); });
  }).catch(lien);
}

// La politique de contenu interdit de relire une adresse « blob: » : l'image déjà
// affichée se redessine plutôt.
function imageEnBlob(adresse){
  if (adresse.indexOf("blob:") !== 0) return fetch(adresse).then(function(r){ return r.blob(); });
  return new Promise(function(oui, non){
    var im = new Image();
    im.onload = function(){ var c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d").drawImage(im, 0, 0); c.toBlob(oui, "image/png"); };
    im.onerror = non; im.src = adresse;
  });
}

if (typeof document !== "undefined" && document.addEventListener){
  document.addEventListener("click", function(evt){
    var b = !MIROIR && evt.target.closest && evt.target.closest("[data-photo]");
    if (b) ouvrirPhoto(b.getAttribute("data-photo"));
  });
  document.addEventListener("keydown", function(evt){
    var v = document.getElementById("visionneuse");
    if (!v || !v.classList.contains("actif")) return;
    if (evt.key === "Escape") depiler();
    else if (evt.key === "ArrowRight" || evt.key === "ArrowLeft") clicVisionneuse(evt.key === "ArrowRight" ? "1" : "-1");
  });
}
