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

/* La date d'une soirée est celle qu'on a annoncée : on archive souvent passé
   minuit, ou le lendemain. */
function jourLocal(d){ return d.getFullYear()+"-"+("0"+(d.getMonth() + 1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2); }
function dateSoiree(){
  var n = joursAvant(E.quand);
  return n !== null && n <= 0 && n > -8 ? dateSeule(E.quand) : jourLocal(new Date());
}
function dateLongue(jour, options){
  var d = dateDe(jour+"T12:00");
  return d ? d.toLocaleDateString("fr-CA", options || { year:"numeric", month:"long", day:"numeric" }) : "";
}

/* --- Entre deux soirées ----------------------------------------------------
   Archiver efface les résultats, donc de quoi refaire l'image. On garde ce
   qu'elle dit, pas l'image : quelques mots par personne. */
function garderSouvenirs(){
  if (!jeuxFinis().length) return;                 // rien ne s'est joué : ceux d'avant restent
  var par = {};
  deLaSoiree().forEach(function(j){
    var s = souvenirDe(j.id), m = s && s.moment;
    if (s) par[j.id] = { place:s.place, titre:s.titre, chiffres:s.chiffres, prix:s.prix.map(function(p){ return { nom:p.nom, d:p.d }; }),
                         moment:m ? { nom:m.x.nom, icone:m.x.icone, defi:!!m.x.defi, manuel:!!m.x.blasonManuel, pts:m.pts, dit:m.dit } : null };
  });
  E.souvenirs = { nom:E.nom, date:dateSoiree(), par:par };
}
function normaliserSouvenirs(g){
  if (!g || typeof g !== "object" || !g.par || typeof g.par !== "object") return null;
  function t(v){ return texteCourt(v, 160); }
  function l(v){ return Array.isArray(v) ? v : []; }
  var out = { nom:t(g.nom), date:dateSeule(g.date), par:{} };
  Object.keys(g.par).forEach(function(j){
    var s = g.par[j], m = s && s.moment;
    if (s) out.par[j] = { place:Math.max(0, Math.min(3, Number(s.place) || 0)), titre:t(s.titre),
      chiffres:l(s.chiffres).slice(0, 3).map(function(c){ return [Number(l(c)[0]) || 0, t(l(c)[1])]; }),
      prix:l(s.prix).map(function(p){ return { nom:t(p && p.nom), d:t(p && p.d) }; }),
      moment:m ? { nom:t(m.nom), icone:t(m.icone), defi:!!m.defi, manuel:!!m.manuel, pts:Number(m.pts) || 0, dit:t(m.dit) } : null };
  });
  return out;
}
// Ils se montrent jusqu'au premier jeu de la soirée suivante.
function souvenirsGardes(){ return !soireeCommencee() && E.souvenirs ? E.souvenirs : null; }
function souvenirGarde(j){
  var g = souvenirsGardes(), s = g && g.par[j], q = trouverJoueur(j), m = s && s.moment;
  return !s || !q ? null : { joueur:q, place:s.place, titre:s.titre, chiffres:s.chiffres, prix:s.prix, soiree:g.nom, date:g.date,
    moment:m ? { x:{ nom:m.nom, icone:m.icone, defi:m.defi, blasonManuel:m.manuel }, pts:m.pts, dit:m.dit } : null };
}
function jourSouvenir(){ return dateLongue(souvenirsGardes().date, { month:"long", day:"numeric" }); }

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
  c.fillText(ajuster(c, s.soiree || E.nom || "Tournoi maison", W - 160, 750, 34, 24, P), W/2, H - 94);
  c.fillStyle = T.muet; c.font = "600 24px " + P;
  c.fillText(dateLongue(s.date || dateSoiree()) + "  ·  TOURNEO", W/2, H - 52);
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
  var s = souvenirPret() ? souvenirDe(j) : souvenirGarde(j);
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
  var la = souvenirPret() && deLaSoiree().some(function(j){ return j.id === moi.id; });
  if (!la && (souvenirPret() || !souvenirGarde(moi.id))) return "";
  return '<button class="tel-choix photo souvenir" data-tel="souvenir"><span class="sceau-prix">'+svgIcone("trophee", 28)+'</span><span class="t"><b>'+
    (la ? "Ton souvenir de la soirée" : "Ton souvenir du "+esc(jourSouvenir()))+'</b><span>Une image à garder</span></span></button>';
}
function pucesSouvenirs(titre, gens){
  return !gens.length ? "" : '<div class="carte" style="margin:12px 0"><div class="etiq" style="margin-bottom:9px">'+esc(titre)+'</div><div class="envies" style="margin-bottom:0">'+gens.map(function(j){
    return '<button class="puce-envie" data-act="souvenir" data-j="'+j.id+'" aria-label="Le souvenir '+esc(deNom(j.nom))+'">'+jeton(j.id)+esc(j.nom)+'</button>'; }).join("")+'</div></div>';
}
function blocSouvenirs(){ return !souvenirPret() ? "" : pucesSouvenirs("Un souvenir pour chacun", deLaSoiree()); }
// Avec la ligue, une fois la soirée archivée.
function blocSouvenirsGardes(){
  return !souvenirsGardes() ? "" : pucesSouvenirs("Les souvenirs du "+jourSouvenir(), E.joueurs.filter(function(j){ return souvenirGarde(j.id); }));
}
