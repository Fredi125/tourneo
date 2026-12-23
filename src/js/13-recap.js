/* ==========================================================================
   12. RÉCAPITULATIF PARTAGEABLE
   Dessiné directement au canvas plutôt que via SVG : pas de dépendance à
   la sérialisation, pas de canvas taché, ça marche partout.
   ========================================================================== */
function coinsArrondis(c, x, y, w, h, r){
  c.beginPath();
  c.moveTo(x+r, y);
  c.arcTo(x+w, y,   x+w, y+h, r);
  c.arcTo(x+w, y+h, x,   y+h, r);
  c.arcTo(x,   y+h, x,   y,   r);
  c.arcTo(x,   y,   x+w, y,   r);
  c.closePath();
}
function tronquer(c, texte, largeur){
  if (c.measureText(texte).width <= largeur) return texte;
  var t = texte;
  while (t.length > 1 && c.measureText(t + "…").width > largeur) t = t.slice(0, -1);
  return t + "…";
}

// Réduit le caractère jusqu'à ce que le texte entre, plutôt que de couper un
// nom : « Bruno et Car… » n'est pas un lauréat.
function ajuster(c, texte, largeur, graisse, taille, mini, police){
  do { c.font = graisse+" "+taille+"px "+police; } while (c.measureText(texte).width > largeur && --taille >= mini);
  return tronquer(c, texte, largeur);
}

// La tête d'un joueur : sa photo si elle est prête, sinon ses initiales.
function medaillon(c, j, x, y, r, image, T, police){
  c.beginPath(); c.arc(x, y, r, 0, Math.PI*2);
  c.fillStyle = j.couleur; c.fill();
  if (image){
    var i = r * .92;
    c.save(); c.beginPath(); c.arc(x, y, i, 0, Math.PI*2); c.clip();
    c.fillStyle = T.surf; c.fillRect(x-i, y-i, 2*i, 2*i);
    c.globalAlpha = .24; c.fillStyle = j.couleur; c.fillRect(x-i, y-i, 2*i, 2*i); c.globalAlpha = 1;
    c.drawImage(image, x-i, y-i, 2*i, 2*i);
    c.restore();
    return;
  }
  c.fillStyle = estPale(j.couleur) ? T.fg : T.blanc;
  c.font = "800 " + Math.round(r * .76) + "px " + police;
  c.textAlign = "center";
  c.fillText(initiales(j.nom), x, y + r * .27);
  c.textAlign = "left";
}

// Le canvas ne lit pas la feuille de style : on lui apporte ses jetons.
function encresDuDessin(){
  return {
    bg:     jetonCSS("--fond","#F1F3F6"),
    surf:   jetonCSS("--surface","#FFFFFF"),
    bord:   jetonCSS("--ligne-douce","#E2E6EC"),
    fg:     jetonCSS("--texte","#15181D"),
    muet:   jetonCSS("--sourdine","#5F6875"),
    encre:  jetonCSS("--encre","#3730A3"),
    vive:   jetonCSS("--encre-vive","#4F46E5"),
    lueur:  jetonCSS("--lueur","#A5B4FC"),
    blanc:  jetonCSS("--sur-encre","#FFFFFF"),
    suit:   jetonCSS("--suit","#0E7490"),
    joue:   jetonCSS("--joue","#15803D"),
    parie:  jetonCSS("--parie","#BE185D"),
    or:     jetonCSS("--or","#E8B130"),
    argent: jetonCSS("--argent","#BCC4CF"),
    bronze: jetonCSS("--bronze","#C98D5C")
  };
}

function dessinerRecap(tetes){
  tetes = tetes || {};
  var W = 1080, H = 1500;
  var cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  var c = cv.getContext("2d");
  var S = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
  var M = "ui-monospace,Menlo,Consolas,monospace";

  var T = encresDuDessin();

  c.fillStyle = T.bg;    c.fillRect(0,0,W,H);
  c.fillStyle = T.encre; c.fillRect(0,0,W,12);

  var y = 100;
  c.fillStyle = T.muet; c.font = "700 26px "+S;
  c.fillText(new Date().toLocaleDateString("fr-CA", {year:"numeric", month:"long", day:"numeric"}).toUpperCase(), 72, y);
  y += 62;
  c.fillStyle = T.fg; c.font = "800 60px "+S;
  c.fillText(tronquer(c, E.nom || "Tournoi maison", W-144), 72, y);

  var cl = classement();
  var jouees = E.epreuves.filter(function(x){ return calculerEpreuve(x).classee; });
  y += 34;
  c.fillStyle = T.muet; c.font = "600 27px "+S;
  c.fillText(cl.length + " joueurs · " + jouees.length + " jeux disputés", 72, y);

  // Podium : le meneur sur une marche à l'encre, comme à l'écran.
  y += 56;
  var hauteurs = [190, 150, 128];
  var medailles = [T.or, T.argent, T.bronze];
  for (var i=0; i<Math.min(3, cl.length); i++){
    var hh = hauteurs[i], premier = i === 0;
    coinsArrondis(c, 72, y, W-144, hh, 24);
    if (premier){
      var g = c.createLinearGradient(72, y, W-72, y+hh);
      g.addColorStop(0, T.encre); g.addColorStop(1, T.vive);
      c.fillStyle = g; c.fill();
    } else {
      c.fillStyle = T.surf; c.fill();
      c.strokeStyle = T.bord; c.lineWidth = 2; c.stroke();
    }

    // La médaille : un aplat, le rang écrit dedans.
    c.beginPath();
    c.arc(124, y + hh/2, premier?34:27, 0, Math.PI*2);
    c.fillStyle = medailles[i]; c.fill();
    c.fillStyle = T.fg; c.font = "800 " + (premier?38:30) + "px " + M;
    c.textAlign = "center";
    c.fillText(String(i+1), 124, y + hh/2 + (premier?13:10));

    c.textAlign = "left";
    medaillon(c, cl[i].joueur, 230, y + hh/2, premier?56:46, tetes[cl[i].joueur.id], T, S);

    c.fillStyle = premier ? T.blanc : T.fg; c.font = "750 " + (premier?52:42) + "px " + S;
    c.fillText(tronquer(c, cl[i].joueur.nom, 460), 312, y + hh/2 + (premier?18:15));

    c.fillStyle = premier ? T.blanc : T.fg; c.font = "800 " + (premier?70:52) + "px " + M;
    c.textAlign = "right";
    c.fillText(fmt(cl[i].total), W-108, y + hh/2 + (premier?25:19));
    c.textAlign = "left";
    y += hh + 14;
  }

  // Reste du classement
  if (cl.length > 3){
    y += 18;
    c.fillStyle = T.muet; c.font = "700 23px "+S;
    c.fillText("SUITE DU CLASSEMENT", 72, y);
    y += 26;
    for (var k=3; k<Math.min(cl.length, 10); k++){
      y += 46;
      c.fillStyle = T.muet; c.font = "700 30px "+M;
      c.fillText(String(k+1), 76, y);
      c.fillStyle = T.fg; c.font = "650 31px "+S;
      medaillon(c, cl[k].joueur, 148, y - 11, 19, tetes[cl[k].joueur.id], T, S);
      c.fillStyle = T.fg; c.font = "650 31px "+S;
      c.fillText(tronquer(c, cl[k].joueur.nom, 540), 182, y);
      c.fillStyle = T.muet; c.font = "700 31px "+M;
      c.textAlign = "right"; c.fillText(fmt(cl[k].total), W-76, y); c.textAlign = "left";
    }
    y += 22;
  }

  // Faits saillants
  // Une fois les prix remis, ce sont eux qu'on veut garder.
  var prix = lesPrix().slice(0, 3);
  var fs = prix.length ? prix.map(function(p){ return { etiq:p.nom, v:nomsPrix(p), q:p.d, ton:p.ton, nom:true }; })
                       : faitsSaillants().slice(0, 3);
  if (fs.length){
    y += 40;
    c.fillStyle = T.muet; c.font = "700 23px "+S;
    c.fillText(prix.length ? "LES PRIX DE LA SOIRÉE" : "FAITS SAILLANTS", 72, y);
    y += 20;
    var largeur = (W - 144 - 24) / Math.max(fs.length,1);
    var couleurs = { "":T.encre, suit:T.suit, joue:T.joue, parie:T.parie };
    fs.forEach(function(f, n){
      var x = 72 + n*(largeur+12);
      coinsArrondis(c, x, y, largeur, 156, 18);
      c.fillStyle = T.surf; c.fill();
      c.strokeStyle = T.bord; c.lineWidth = 2; c.stroke();
      c.fillStyle = T.muet; c.font = "700 17px "+S;
      c.fillText(tronquer(c, f.etiq.toUpperCase(), largeur-36), x+20, y+38);
      c.fillStyle = couleurs[f.ton] || T.encre; c.font = "800 46px "+M;
      c.fillText(f.nom ? ajuster(c, f.v, largeur-36, 800, 34, 20, S) : tronquer(c, String(f.v), largeur-36), x+20, y+88);
      c.fillStyle = T.fg; c.font = "700 25px "+S;
      c.fillText(f.nom ? ajuster(c, f.q, largeur-36, 600, 20, 15, S) : tronquer(c, f.q, largeur-36), x+20, y+124);
    });
    y += 178;
  }

  // Vainqueurs par jeu. Un souvenir ne garde pas le nom de qui a fait tomber la tour.
  jouees = jouees.filter(function(x){ return podium(x, 1).length && x.petit !== "perdant"; });
  if (jouees.length){
    y += 34;
    c.fillStyle = T.muet; c.font = "700 23px "+S;
    c.fillText("VAINQUEURS PAR JEU", 72, y);
    y += 14;
    jouees.slice(0, 8).forEach(function(x){
      y += 44;
      var p = podium(x, 1)[0];
      c.beginPath(); c.arc(90, y-9, 13, 0, Math.PI*2);
      c.fillStyle = x.teinte; c.fill();
      c.fillStyle = T.fg; c.font = "650 28px "+S;
      c.fillText(tronquer(c, x.nom, 460), 118, y);
      c.fillStyle = T.encre; c.font = "700 28px "+S;
      c.textAlign = "right";
      c.fillText(tronquer(c, p ? nomPodium(p) : "—", 380), W-76, y);
      c.textAlign = "left";
    });
  }

  c.fillStyle = T.muet; c.font = "700 22px "+S;
  c.textAlign = "center";
  c.fillText("TOURNEO", W/2, H-46);
  c.textAlign = "left";

  return cv.toDataURL("image/png");
}

function ouvrirRecap(){
  if (!E.joueurs.length){ alert("Ajoutez des joueurs avant de générer un récapitulatif."); return; }
  if (estAveugle() && !confirm("Le classement est encore scellé. Le récapitulatif affichera tous les totaux.\n\nLe générer quand même ?")) return;
  chargerPortraits(E.joueurs, function(tetes){
    var url;
    // Un navigateur qui refuse les dessins dans un canvas a droit aux initiales.
    try { url = dessinerRecap(tetes); }
    catch(e){
      try { url = dessinerRecap(); }
      catch(e2){ alert("Le récapitulatif n'a pas pu être dessiné dans ce navigateur."); return; }
    }
    document.getElementById("recap-img").src = url;
    document.getElementById("recap").classList.add("actif");
  });
}
