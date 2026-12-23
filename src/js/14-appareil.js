/* ==========================================================================
   13 septies. L'APPAREIL PHOTO
   Un vieil appareil qu'on tient à deux mains : capot chromé, cuir, compteur de
   poses, molette qui avance d'un cran à chaque photo. Tout ça n'existe qu'à
   l'écran. La photo est ce que voit la fenêtre, sans cadre ni retouche.
   La caméra en direct exige HTTPS. À la maison, où il n'y en a pas, ou si la
   permission est refusée, c'est l'appareil du téléphone qui s'ouvre.
   ========================================================================== */
var app = { flux:null, face:"environment", occupe:false, torche:false, eclair:false, tours:0, demande:0 };

function appareilPossible(){ return !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
function prendrePhoto(){
  if (posesRestantes() <= 0){ direAlbum("Ta pellicule est finie. Retire une de tes photos pour en reprendre."); rendreDoux(); return; }
  if (appareilPossible()) ouvrirAppareil(); else choisirPhotos(true);
}
function boitier(){
  var a = document.getElementById("appareil");
  if (a) return a;
  a = document.createElement("div");
  a.id = "appareil"; a.setAttribute("role", "dialog"); a.setAttribute("aria-modal", "true"); a.setAttribute("aria-label", "Appareil photo");
  a.innerHTML = '<div class="boitier">'+
    '<div class="capot"><button data-app="fermer" class="ap-rond" aria-label="Fermer l\'appareil">&#10005;</button>'+
      '<button data-app="eclair" class="ap-flash" aria-label="Flash" aria-pressed="false"><i></i></button><span class="ap-marque">Tourneo</span>'+
      '<span class="ap-compteur" role="status" aria-label="Poses restantes"><b></b><small>poses</small></span></div>'+
    '<div class="ap-cuir"><div class="ap-fenetre"><video playsinline autoplay muted></video><i class="ap-verre"></i><i class="ap-reperes"></i><i class="ap-rideau"></i>'+
      '<div class="ap-mot" hidden><p></p><button class="btn" data-app="telephone">Ouvrir l\'appareil du téléphone</button></div></div></div>'+
    '<div class="ap-socle"><button data-app="album" class="ap-derniere" aria-label="Voir la dernière photo"></button>'+
      '<button data-app="declic" class="ap-declic" aria-label="Prendre la photo"><i></i></button>'+
      '<button data-app="tourner" class="ap-molette" aria-label="Changer de caméra"><i></i><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.2L4 9M4 4v5h5M4 13a8 8 0 0 0 14.3 4.2L20 15M20 20v-5h-5"/></svg></button></div></div>';
  document.body.appendChild(a);
  a.addEventListener("click", function(evt){
    var b = evt.target.closest("[data-app]"), quoi = b && b.getAttribute("data-app");
    if (quoi === "fermer") depiler();
    else if (quoi === "declic") declencher();
    else if (quoi === "tourner"){ app.face = app.face === "user" ? "environment" : "user"; tournerMolette(); allumerCamera(); }
    else if (quoi === "eclair"){ app.eclair = !app.eclair; majAppareil(); }
    else if (quoi === "telephone"){ depiler(); choisirPhotos(true); }
    else if (quoi === "album"){ var l = album.liste.filter(function(p){ return p.j === tel.moi; }); if (l.length) ouvrirPhoto(l[l.length - 1].r); }
  });
  return a;
}
function ouvrirAppareil(){
  boitier().classList.add("actif"); app.apercu = "";
  document.body.classList.add("appareil-ouvert");
  empiler(fermerAppareil);
  majAppareil(); allumerCamera();
}
function fermerAppareil(){
  boitier().classList.remove("actif");
  document.body.classList.remove("appareil-ouvert");
  eteindreCamera(); rendreDoux();
}
function eteindreCamera(){
  app.demande++;
  if (app.flux) app.flux.getTracks().forEach(function(t){ t.stop(); });
  app.flux = null;
  boitier().querySelector("video").srcObject = null;
}
function allumerCamera(){
  eteindreCamera(); motAppareil("");
  var moi = app.demande;      // on a peut-être refermé, ou changé de côté, avant la réponse
  navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:{ ideal:app.face }, width:{ ideal:2560 }, height:{ ideal:1920 } } }).then(function(f){
    if (moi !== app.demande || !boitier().classList.contains("actif")){ f.getTracks().forEach(function(t){ t.stop(); }); return; }
    var v = boitier().querySelector("video"), piste = f.getVideoTracks()[0], sait = {};
    app.flux = f; v.srcObject = f;
    var joue = v.play(); if (joue && joue.catch) joue.catch(function(){});
    try { sait = piste.getCapabilities ? piste.getCapabilities() : {}; } catch(e){}
    app.torche = !!sait.torch;
    // On se voit comme dans un miroir ; la photo, elle, garde le bon sens.
    v.classList.toggle("miroir-video", app.face === "user");
    majAppareil();
  }).catch(function(e){
    if (moi !== app.demande) return;
    motAppareil(e && e.name === "NotAllowedError" ? "La caméra est bloquée pour ce site. Autorise-la dans ton navigateur, ou passe par l'appareil de ton téléphone."
                                                  : "La caméra ne répond pas. Une autre application s'en sert peut-être.");
  });
}
function motAppareil(texte){
  var m = boitier().querySelector(".ap-mot");
  m.hidden = !texte; m.querySelector("p").textContent = texte;
}
function majAppareil(){
  var a = document.getElementById("appareil");
  if (!a || !a.classList.contains("actif")) return;
  var reste = posesRestantes(), miennes = album.liste.filter(function(p){ return p.j === tel.moi; }), d = miennes[miennes.length - 1];
  a.querySelector(".ap-compteur b").textContent = reste;
  a.querySelector(".ap-declic").disabled = !reste || !app.flux;
  // Le flash arrière quand le téléphone le permet ; devant, l'écran éclaire.
  var f = a.querySelector(".ap-flash"), peut = app.torche || app.face === "user";
  f.disabled = !peut; f.setAttribute("aria-pressed", String(app.eclair && peut));
  var vue = app.apercu || (d ? adressePhoto(d.r, ".mini") : "");
  a.querySelector(".ap-derniere").innerHTML = vue ? '<img src="'+esc(vue)+'" alt="">' : '';
  a.querySelector(".ap-derniere").disabled = !d;
  if (!reste) motFin(a); else a.classList.remove("finie");
}
function motFin(a){ a.classList.add("finie"); }
function tournerMolette(){ app.tours++; boitier().querySelector(".ap-molette i").style.transform = "rotate("+app.tours * 60+"deg)"; }

function declencher(){
  if (app.occupe || !app.flux || posesRestantes() <= 0) return;
  var a = boitier(), v = a.querySelector("video"), eclaire = app.eclair && (app.torche || app.face === "user"), piste = app.flux.getVideoTracks()[0];
  if (!v.videoWidth) return;
  app.occupe = true;
  if (eclaire && app.face === "user") a.classList.add("ecran-flash");
  var pret = eclaire && app.torche && app.face !== "user" ? piste.applyConstraints({ advanced:[{ torch:true }] }).catch(function(){}) : Promise.resolve();
  pret.then(function(){ return new Promise(function(f){ setTimeout(f, eclaire ? 420 : 0); }); }).then(function(){
    var p = cadrer(v, a.querySelector(".ap-fenetre"));
    if (eclaire && app.torche) piste.applyConstraints({ advanced:[{ torch:false }] }).catch(function(){});
    a.classList.remove("ecran-flash");
    a.classList.remove("clic"); void a.offsetWidth; a.classList.add("clic");
    if (navigator.vibrate){ try { navigator.vibrate(18); } catch(e){} }
    tournerMolette();
    if (p){ app.apercu = p.mini; envoyerPhotos([p]); }
  }).catch(function(){ a.classList.remove("ecran-flash"); }).then(function(){ app.occupe = false; majAppareil(); });
}
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("keydown", function(evt){
  var a = document.getElementById("appareil"), v = document.getElementById("visionneuse");
  if (!a || !a.classList.contains("actif") || v && v.classList.contains("actif")) return;
  if (evt.key === "Escape") depiler();
});
// Exactement ce que montre la fenêtre : la caméra voit plus large qu'elle.
function cadrer(v, fenetre){
  var W = v.videoWidth, H = v.videoHeight, r = fenetre.clientWidth / fenetre.clientHeight, w = W, h = W / r;
  if (h > H){ h = H; w = H * r; }
  var c = document.createElement("canvas");
  c.width = Math.round(w); c.height = Math.round(h);
  c.getContext("2d").drawImage(v, (W - w) / 2, (H - h) / 2, w, h, 0, 0, c.width, c.height);
  var p = reduirePhoto(c, c.width, c.height);
  p.prise = Date.now();
  return p;
}
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("visibilitychange", function(){
  var a = document.getElementById("appareil");
  if (!a || !a.classList.contains("actif")) return;
  // La caméra ne reste pas allumée dans une poche.
  if (document.visibilityState === "visible") allumerCamera(); else eteindreCamera();
});
