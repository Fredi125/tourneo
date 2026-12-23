/* ==========================================================================
   14. DÉMARRAGE
   ========================================================================== */
document.body.classList.remove("attente");
if (TELEPHONE){
  demarrerTelephone();
} else if (!MIROIR){
  document.getElementById("btn-annuler").addEventListener("click", annuler);
  document.getElementById("btn-tv").addEventListener("click", ouvrirTV);
  document.getElementById("btn-fenetre").addEventListener("click", function(){
    window.open(location.href.split("#")[0] + "#tv", "tourneo-tv", "width=1280,height=760");
  });
  document.getElementById("tv-fermer").addEventListener("click", fermerTV);
  document.getElementById("recap-fermer").addEventListener("click", function(){
    document.getElementById("recap").classList.remove("actif");
  });
  document.getElementById("recap-tel").addEventListener("click", function(){
    var a = document.createElement("a");
    a.href = document.getElementById("recap-img").src;
    a.download = (E.nom || "tourneo").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") +
                 "-" + new Date().toISOString().slice(0,10) + ".png";
    document.body.appendChild(a); a.click(); a.remove();
  });
  document.getElementById("code-fermer").addEventListener("click", fermerCode);
  document.getElementById("code-grand").addEventListener("click", function(e){ if (e.target === this) fermerCode(); });
  document.addEventListener("keydown", function(e){
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z"){ e.preventDefault(); annuler(); return; }
    if (e.key !== "Escape" || couches.length) return;
    if (document.getElementById("code-grand").classList.contains("actif")){ fermerCode(); return; }
    if (document.getElementById("recap").classList.contains("actif"))
      document.getElementById("recap").classList.remove("actif");
    else fermerTV();
  });
  setInterval(majDuree, 30000);
  // Chronomètre : on ne redessine pas toute l'interface chaque seconde.
  setInterval(function(){
    if (!E.reglages.chronoActif) return;
    Array.prototype.forEach.call(document.querySelectorAll("[data-chrono]"), function(el){
      var x = ep(el.getAttribute("data-chrono"));
      if (x) el.textContent = chronoTexte(x);
    });
  }, 1000);
} else {
  document.body.classList.add("miroir");
  document.getElementById("tv-fermer").hidden = true;
}

document.getElementById("tv-prec").addEventListener("click", function(){ changerPanneau(-1); });
document.getElementById("tv-suiv").addEventListener("click", function(){ changerPanneau(1); });
document.getElementById("tv-pause").addEventListener("click", function(){
  tvPause = !tvPause;
  this.innerHTML = tvPause ? "&#9654;" : "&#10074;&#10074;";
  this.setAttribute("aria-label", tvPause ? "Reprendre la rotation" : "Mettre en pause");
  relancerProgres();
});
document.addEventListener("keydown", function(e){
  if (!document.getElementById("tv").classList.contains("actif")) return;
  if (e.key === "ArrowRight") changerPanneau(1);
  if (e.key === "ArrowLeft")  changerPanneau(-1);
});

window.addEventListener("storage", function(e){
  if (TELEPHONE) return;
  if (MIROIR && e.key === CLE_DIRECT){
    var avant = traitsDirects();
    lireDirect();
    if (avant !== traitsDirects()) rendreTV(); else majBravos();
    return;
  }
  if (e.key === CLE_IMAGES){ images = null; if (MIROIR) rendreTV(); return; }
  if (e.key !== CLE) return;
  charger();
  rendre();      // une fenêtre miroir n'y redessine que la télé
});

if (!Stockage.dispo && !TELEPHONE){
  var bandeau = document.getElementById("bandeau-stockage");
  bandeau.hidden = false;
  bandeau.innerHTML = "La sauvegarde automatique est bloquée dans cet aperçu — le tournoi vivra seulement le temps de l'onglet. " +
    "Téléchargez <code>tourneo.html</code> et ouvrez-le directement pour retrouver l'enregistrement au fil de la saisie. " +
    "En attendant, <strong>Réglages &#8594; Exporter</strong> conserve tout dans un fichier.";
}

if (!TELEPHONE){
  charger();
  if (MIROIR){ lireDirect(); ouvrirTV(); }
  else {
    elaguerImages();
    if (HOTE) surveillerLaMain();
    if (HOTE && LIGNE){
      if (ADMIN) history.replaceState(null, "", "/");     // déjà entré
      ouvrirEnLigne();
      window.addEventListener("hashchange", function(){ location.reload(); });   // un nouveau lien d'organisateur
    } else if (HOTE) publier(true);
    rendre();
  }
}

// Sur un petit téléphone, « Annuler » fait passer l'en-tête sur deux lignes :
// ce qui colle dessous doit connaître sa vraie hauteur.
if (window.ResizeObserver){
  new ResizeObserver(function(l){
    document.documentElement.style.setProperty("--haut", l[0].target.offsetHeight+"px");
  }).observe(document.querySelector("header.appbar"));
}

// Servie par le relais, la page est toujours à jour : la garder en cache
// montrerait la version d'hier après un assemblage.
if (!SERVEUR && "serviceWorker" in navigator && location.protocol.indexOf("http") === 0){
  navigator.serviceWorker.register("./sw.js").catch(function(){ /* servi sans cache hors ligne */ });
}
