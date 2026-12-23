/* ==========================================================================
   12 bis. LE SOUVENIR
   Une image par personne, à la fin : sa tête, ce qu'elle a fait de mieux, son
   prix. Chacun la prend sur son téléphone ; l'écran principal l'ouvre pour qui
   n'en a pas.
   On n'y met que du bon. Le rang n'y paraît que sur le podium, jamais une
   dernière place : c'est une image qu'on garde. Et comme elle part chez les
   gens, elle ne montre jamais une jaquette de Fred, seulement nos dessins.
   ========================================================================== */
function souvenirPret(){ return prixVisibles(); }

function meilleurMoment(j){
  var top = null;
  jeuxFinis().forEach(function(x){
    var r = calculerEpreuve(x), v = r.parJoueur[j];
    if (!v || !(v.pts > 0) || v.role === "abstient") return;
    var gagne = v.role === "joue" && r.vainqueurs.indexOf(j) !== -1;
    // À points égaux, l'avoir joué vaut mieux que l'avoir suivi.
    var poids = v.pts + (gagne ? .02 : v.role === "joue" ? .01 : 0);
    if (top && poids <= top.poids) return;
    var dit = x.petit === "perdant" ? "En gardant la tour debout"
      : v.role === "suit" ? (aEstrades(x) ? "En encourageant " : "En suivant ")+nomCamp(x, v.porteur)
      : v.role !== "joue" ? "En devinant le gagnant"
      : gagne ? (enEquipes(x) ? "Victoire avec "+nomCamp(x, j) : r.vainqueurs.length > 1 ? "Première place partagée" : "Victoire")
      : x.petit ? "Dans la partie"
      : enEquipes(x) ? "Avec "+nomCamp(x, j)
      : ordinal(1 + x.participants.filter(function(p){ var o = r.parJoueur[p]; return o && o.pts !== null && o.brut > v.brut; }).length)+" sur "+x.participants.length;
    top = { poids:poids, x:x, pts:v.pts, dit:x.petit === "perdant" && x.nom !== "Jenga" ? "En évitant le pire" : dit };
  });
  return top;
}
function souvenirDe(j){
  var cl = classement(), r = cl.filter(function(o){ return o.joueur.id === j; })[0];
  if (!r) return null;
  var place = 1 + cl.filter(function(o){ return o.total > r.total; }).length, prix = lesPrix().filter(function(p){ return p.qui.indexOf(j) !== -1; });
  var joues = 0, gagnes = 0, paris = 0;
  jeuxFinis().forEach(function(x){
    var c = calculerEpreuve(x), v = c.parJoueur[j];
    if (!v) return;
    if (v.role === "joue") joues++;
    if (v.role === "joue" && c.vainqueurs.indexOf(j) !== -1 && x.petit !== "perdant") gagnes++;
    if (v.gainPari > 0) paris++;
  });
  var podium = r.total > 0 && place <= 3 && place < cl.length;
  // Les trois premiers chiffres qui font plaisir ; un zéro n'en est pas un.
  var chiffres = [[r.total, r.total > 1 ? "points" : "point"], [gagnes, gagnes > 1 ? "jeux gagnés" : "jeu gagné"], [joues, joues > 1 ? "jeux joués" : "jeu joué"],
    [paris, paris > 1 ? "bons pronostics" : "bon pronostic"], [clameurSoiree()[j] || 0, "bravos envoyés"],
    [album.liste.filter(function(p){ return p.j === j && p.s === E.soiree; }).length, "photos prises"]].filter(function(c){ return c[0] > 0; }).slice(0, 3);
  return { joueur:r.joueur, place:podium ? place : 0, prix:prix, moment:meilleurMoment(j), chiffres:chiffres,
           titre:podium && place === 1 ? "1re place de la soirée" : prix.length ? prix[0].nom : podium ? ordinal(place)+" de la soirée" : "Était de la partie" };
}

function dessinerSouvenir(s, tete, image){
  var W = 1080, H = 1350, T = encresDuDessin(), P = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif", M = "ui-monospace,Menlo,Consolas,monospace";
  var cv = document.createElement("canvas"), c = cv.getContext("2d"), y;
  cv.width = W; cv.height = H;
  c.fillStyle = T.bg; c.fillRect(0, 0, W, H);
  var g = c.createLinearGradient(0, 0, W, 640);
  g.addColorStop(0, T.encre); g.addColorStop(1, T.vive);
  c.fillStyle = g; c.fillRect(0, 0, W, 640);

  // Des confettis toujours au même endroit pour la même personne.
  var graine = 7, teintes = [T.or, T.argent, T.bronze, T.lueur, s.joueur.couleur];
  String(s.joueur.nom).split("").forEach(function(l){ graine = (graine * 31 + l.charCodeAt(0)) % 100003; });
  function hasard(){ graine = (graine * 1103 + 12345) % 100003; return graine / 100003; }
  for (var i = 0; i < 90; i++){
    var x = hasard() * W, h = hasard() * 610, coin = hasard() * 3;
    if (Math.abs(x - W/2) < (h > 390 ? 480 : 230) && h > 40) continue;       // jamais sur le visage ni sur le nom
    c.save(); c.translate(x, h); c.rotate(coin); c.globalAlpha = .85; c.fillStyle = teintes[i % 5];
    if (i % 3) c.fillRect(-9, -5, 18, 10); else { c.beginPath(); c.arc(0, 0, 7, 0, Math.PI*2); c.fill(); }
    c.restore();
  }

  c.beginPath(); c.arc(W/2, 214, 154, 0, Math.PI*2); c.fillStyle = T.blanc; c.fill();
  medaillon(c, s.joueur, W/2, 214, 143, tete, T, P);
  if (s.place){
    c.beginPath(); c.arc(W/2 + 112, 318, 46, 0, Math.PI*2); c.fillStyle = T.blanc; c.fill();
    c.beginPath(); c.arc(W/2 + 112, 318, 39, 0, Math.PI*2); c.fillStyle = [T.or, T.argent, T.bronze][s.place - 1]; c.fill();
    c.fillStyle = T.fg; c.font = "800 44px " + M; c.textAlign = "center"; c.fillText(String(s.place), W/2 + 112, 334);
  }
  c.textAlign = "center"; c.fillStyle = T.blanc;
  c.fillText(ajuster(c, s.joueur.nom, W - 160, 800, 86, 44, P), W/2, 474);
  c.fillStyle = T.lueur;
  c.fillText(ajuster(c, s.titre, W - 160, 700, 46, 30, P), W/2, 548);

  function carte(haut, hauteur){
    coinsArrondis(c, 60, haut, W - 120, hauteur, 30);
    c.fillStyle = T.surf; c.fill(); c.strokeStyle = T.bord; c.lineWidth = 2; c.stroke();
  }
  // Les chiffres chevauchent le bandeau, comme une étiquette posée dessus.
  y = 596; carte(y, 176);
  s.chiffres.forEach(function(k, n){
    var cx = 60 + (W - 120) * (n + .5) / s.chiffres.length;
    c.fillStyle = n ? T.fg : T.encre; c.font = "800 72px " + M; c.fillText(fmt(k[0]), cx, y + 92);
    c.fillStyle = T.muet; c.font = "650 28px " + P; c.fillText(k[1], cx, y + 138);
  });
  if (!s.chiffres.length){ c.fillStyle = T.fg; c.font = "700 40px " + P; c.fillText("Une belle soirée entre amis", W/2, y + 102); }
  c.textAlign = "left";

  y += 206;
  if (s.moment){
    carte(y, 214);
    var gx = 90;
    if (image){
      c.save(); coinsArrondis(c, 90, y + 30, 154, 154, 22); c.clip(); c.drawImage(image, 90, y + 30, 154, 154); c.restore();
      gx = 276;
    }
    c.fillStyle = T.muet; c.font = "700 23px " + P; c.fillText("MEILLEUR MOMENT", gx, y + 62);
    c.fillStyle = T.fg; c.fillText(ajuster(c, s.moment.x.nom.replace(/^Défi : /, "Le défi à "), W - 330 - gx, 800, 46, 26, P), gx, y + 118);
    c.fillStyle = T.muet; c.fillText(ajuster(c, s.moment.dit, W - 330 - gx, 600, 31, 22, P), gx, y + 166);
    c.textAlign = "right"; c.fillStyle = T.joue; c.font = "800 66px " + M; c.fillText("+" + fmt(s.moment.pts), W - 96, y + 130); c.textAlign = "left";
    y += 240;
  }
  var place = s.moment ? 1 : 2, autres = s.prix.slice(place).map(function(p){ return p.nom.charAt(0).toLowerCase() + p.nom.slice(1); });
  s.prix.slice(0, place).forEach(function(p, n){
    var dessous = n === place - 1 && autres.length ? "Et aussi : "+enumerer(autres) : p.d.charAt(0).toUpperCase() + p.d.slice(1);
    carte(y, 138);
    c.beginPath(); c.arc(148, y + 69, 40, 0, Math.PI*2); c.fillStyle = T.or; c.fill();
    c.save(); c.translate(148 - 25, y + 69 - 25); c.scale(50/24, 50/24); c.strokeStyle = T.fg; c.lineWidth = 1.9; c.lineCap = c.lineJoin = "round";
    dessinerIcone(c, "trophee"); c.restore();
    c.fillStyle = T.fg; c.fillText(ajuster(c, p.nom, W - 320, 800, 38, 26, P), 216, y + 62);
    c.fillStyle = T.muet; c.fillText(ajuster(c, dessous, W - 320, 600, 28, 19, P), 216, y + 104);
    y += 160;
  });

  c.textAlign = "center"; c.fillStyle = T.fg;
  c.fillText(ajuster(c, E.nom || "Tournoi maison", W - 160, 750, 34, 24, P), W/2, H - 94);
  c.fillStyle = T.muet; c.font = "600 24px " + P;
  c.fillText(new Date().toLocaleDateString("fr-CA", { year:"numeric", month:"long", day:"numeric" }) + "  ·  TOURNEO", W/2, H - 52);
  c.textAlign = "left";
  return cv;
}
// Les pictogrammes sont des tracés SVG : le canvas sait lire les mêmes.
function dessinerIcone(c, cle){
  var m, re = /<path[^>]*\sd="([^"]+)"/g, s = ' ' + (ICONES[cle] || "");
  while ((m = re.exec(s))) c.stroke(new Path2D(m[1]));
}

function ecranSouvenir(){
  var v = document.getElementById("souvenir");
  if (v) return v;
  v = document.createElement("div");
  v.id = "souvenir"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", "Souvenir de la soirée");
  v.innerHTML = '<img alt=""><div class="rangee"><button class="btn primaire" data-sou="garder">Enregistrer</button><button class="btn" data-sou="fermer">Fermer</button></div>';
  document.body.appendChild(v);
  v.addEventListener("click", function(evt){
    var b = evt.target.closest("[data-sou]");
    if (!b && evt.target !== v) return;
    if (b && b.getAttribute("data-sou") === "garder") garderImage(v.querySelector("img").src, v.getAttribute("data-nom")); else depiler();
  });
  document.addEventListener("keydown", function(evt){ if (evt.key === "Escape" && v.classList.contains("actif")) depiler(); });
  return v;
}
function ouvrirSouvenir(j){
  var s = souvenirDe(j);
  if (!s) return;
  chargerPortraits([s.joueur], function(tetes){
    var src = s.moment && (couvertureDe(s.moment.x) || vueGenerique(s.moment.x.icone)), im = new Image();
    function finir(image){
      dessinerSouvenir(s, tetes[j], image).toBlob(function(b){
        var v = ecranSouvenir(), i = v.querySelector("img");
        if (i.src) URL.revokeObjectURL(i.src);
        i.src = URL.createObjectURL(b); i.alt = "Souvenir "+deNom(s.joueur.nom);
        v.setAttribute("data-nom", "souvenir-"+(cleNom(s.joueur.nom) || "tourneo")+".png");
        if (!v.classList.contains("actif")){ v.classList.add("actif"); empiler(function(){ v.classList.remove("actif"); }); }
      }, "image/png");
    }
    if (!src) return finir(null);
    im.onload = function(){ finir(im); }; im.onerror = function(){ finir(null); };
    im.src = src;
  });
}

function telSouvenir(moi){
  return !souvenirPret() ? "" : '<button class="tel-choix photo souvenir" data-tel="souvenir"><span class="sceau-prix">'+svgIcone("trophee", 28)+'</span><span class="t"><b>Ton souvenir de la soirée</b><span>Une image à garder</span></span></button>';
}
function blocSouvenirs(){
  return !souvenirPret() ? "" : '<div class="carte" style="margin-top:12px"><div class="etiq" style="margin-bottom:9px">Un souvenir pour chacun</div><div class="envies">'+E.joueurs.map(function(j){
    return '<button class="puce-envie" data-act="souvenir" data-j="'+j.id+'" aria-label="Le souvenir '+esc(deNom(j.nom))+'">'+jeton(j.id)+esc(j.nom)+'</button>'; }).join("")+'</div></div>';
}
