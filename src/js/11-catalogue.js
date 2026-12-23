/* ==========================================================================
   10 bis. LE CATALOGUE
   Près de deux cents jeux, qu'on feuillette comme une étagère : une image, un
   nom, on touche, c'est au programme. On touche encore, il en sort. Pas de
   texte à lire, pas de page à quitter entre deux ajouts.
   Seulement des jeux où l'on se mesure : ni solo, ni coopératif.
   ========================================================================== */
var toutLeCatalogue = null;
function catalogue(){
  if (!toutLeCatalogue){
    toutLeCatalogue = [];
    PRESETS.forEach(function(f){ f.jeux.forEach(function(g){ toutLeCatalogue.push({ g:g, f:f, cle:cleNom(g.nom), rayon:g.console ? "video" : f.rayon }); }); });
  }
  return toutLeCatalogue;
}
function duCatalogue(nom){ var k = cleNom(nom); return (catalogue().filter(function(o){ return o.cle === k; })[0] || {}).g; }
function rayons(){
  var out = [{ id:"video", nom:"Jeux vidéo" }];
  catalogue().forEach(function(o){
    if (o.rayon !== "video" && !out.some(function(r){ return r.id === o.rayon; })) out.push({ id:o.rayon, nom:o.rayon }); });
  return out;
}
function dansLeRayon(r, c){ return catalogue().filter(function(o){ return o.rayon === r && (!c || o.g.console === c); }); }

/* « smash », « n64 », « cribbage » : le nom, la console ou le petit nom. Ce
   qui commence pareil passe devant ce qui contient. */
function chercherJeux(texte){
  var k = cleNom(texte), vus = {}, cibles = {};
  if (!k) return [];
  Object.keys(SYNONYMES).forEach(function(s){ if (cleNom(s).indexOf(k) === 0) cibles[cleNom(SYNONYMES[s])] = 1; });
  function rang(o){
    var c = CONSOLES[o.g.console] || { nom:"", court:"" };
    if (o.cle === k) return 0;
    if (o.cle.indexOf(k) === 0) return 1;
    if (cibles[o.cle]) return 2;
    if (k.length > 1 && o.cle.indexOf(k) !== -1) return 3;
    return k.length > 1 && (cleNom(c.court).indexOf(k) === 0 || cleNom(c.nom).indexOf(k) === 0) ? 4 : -1;
  }
  return catalogue().map(function(o, i){ return { o:o, r:rang(o), i:i }; }).filter(function(t){ return t.r >= 0; })
    .sort(function(a, b){ return a.r - b.r || a.i - b.i; }).map(function(t){ return t.o; });
}

/* La fiche d'un jeu, montrée quand on le touche : de quoi décider si on n'y a
   jamais joué. Un jeu inventé par la gang n'en a pas, et c'est correct. */
function ficheJeu(nom){
  var f = familleDuNom(nom), o = f && catalogue().filter(function(c){ return c.cle === f.cle; })[0];
  return o ? { nom:o.g.nom, joueurs:combienJouent(o.g), duree:direDuree(o.g.minutes * o.g.manches), resume:o.g.resume, icone:o.g.icone, petit:o.g.petit || "" } : null;
}
function combienJouent(g){
  var min = g.joueurs[0], max = g.joueurs[1];
  if (!max) return min+" joueurs et plus";
  if (min !== max) return min+" à "+max+" joueurs";
  // Deux manettes, mais tout le salon peut s'inscrire : on se relaie.
  return max === 2 && g.places !== 2 ? "2 à la fois" : max+" joueurs";
}

function auProgramme(cle){ return E.epreuves.filter(function(x){ return !x.defi && cleNom(x.nom) === cle; })[0] || null; }
// Retirer d'un doigt ne doit rien faire perdre à personne.
function retirable(x){
  return x.statut === "a_venir" && x.propose === null && !x.envies.length && !x.participants.length && !x.apporte.length;
}
// Le même catalogue sert à l'écran principal et au téléphone, qui n'écoutent
// pas les mêmes boutons.
function agir(quoi){ return (TELEPHONE ? 'data-tel="' : 'data-act="')+quoi+'"'; }
function tuileCatalogue(o){
  if (TELEPHONE) return telTuile(o);
  var g = o.g, x = auProgramme(o.cle), idee = !x && jeuNomme(g.nom), libre = !x || retirable(x);
  var details = [g.console ? CONSOLES[g.console].court : "", g.places === 2 ? "duel" : "", g.petit ? "petit jeu" : "", g.equipes ? "en équipes" : "", g.poids > 1 ? "compte double" : ""].filter(Boolean);
  return '<button class="jeu-cat'+(x ? ' pris' : '')+'" data-act="'+(x ? 'retirer-preset' : 'ajouter-preset')+'" data-nom="'+esc(g.nom)+'" data-depot="'+esc(g.nom)+'" '+
    'aria-pressed="'+!!x+'" title="'+esc(combienJouent(g)+", "+direDuree(g.minutes * g.manches)+". "+g.resume)+'"'+(libre ? '' : ' disabled')+'><span class="v">'+balise({ nom:g.nom, image:imageDuNom(g.nom), icone:g.icone })+
      (x ? '<span class="coche" aria-hidden="true">&#10003;</span>' : idee && proposition(idee.id) ? '<span class="ruban">Idée de la gang</span>' : '')+'</span>'+
    '<b>'+esc(g.nom)+'</b><span class="m">'+esc(x ? 'au programme' : details.join(' · ') || o.f.rayon)+'</span></button>';
}
function etagere(titre, jeux, max, bouton){
  if (!jeux.length) return "";
  return '<section class="etagere"><div class="rangee entre"><h3>'+esc(titre)+'</h3>'+(bouton || '')+'</div><div class="grille-cat">'+
    jeux.slice(0, max || jeux.length).map(tuileCatalogue).join("")+'</div></section>';
}
function puceCat(act, val, nom, actif){
  return '<button class="puce-cat'+(actif ? ' actif' : '')+'" '+agir(act)+' data-v="'+val+'" aria-pressed="'+actif+'">'+esc(nom)+'</button>';
}

function resultatsCatalogue(){
  var t = chercheJeu.trim(), h = "";
  if (t){
    var l = chercherJeux(t), connu = auProgramme(cleNom(t)) || l.some(function(o){ return o.cle === cleNom(t); });
    h = etagere(l.length ? pluriel(l.length, "jeu", "x") : "Pas au catalogue", l, 48);
    if (TELEPHONE) return h + (connu ? '' : telAutreJeu(t));
    return h + (connu ? '' : '<button class="btn'+(l.length ? '' : ' primaire')+' creer-jeu" data-act="epreuve-ajoute">Créer &#171;&#160;'+esc(t)+'&#160;&#187;</button>');
  }
  if (rayonVu === "video"){
    h = '<div class="puces-cat consoles">'+puceCat("cat-console", "", "Toutes", !consoleVue)+Object.keys(CONSOLES).map(function(c){
      return puceCat("cat-console", c, CONSOLES[c].court, consoleVue === c); }).join("")+'</div>';
    return h + Object.keys(CONSOLES).filter(function(c){ return !consoleVue || c === consoleVue; }).map(function(c){
      return etagere(CONSOLES[c].nom, dansLeRayon("video", c)); }).join("");
  }
  if (rayonVu) return etagere(rayonVu, dansLeRayon(rayonVu));
  function tout(r){ return '<button class="btn mini lien" '+agir("cat-rayon")+' data-v="'+r.id+'">Tout voir ('+dansLeRayon(r.id).length+')</button>'; }
  return rayons().map(function(r){
    var l = r.id === "video" ? VEDETTES.map(function(n){ return catalogue().filter(function(o){ return o.g.nom === n; })[0]; }) : dansLeRayon(r.id);
    return etagere(r.nom, l, r.id === "video" ? 12 : 6, dansLeRayon(r.id).length > 6 ? tout(r) : ''); }).join("");
}

function pucesRayons(){
  return '<div class="puces-cat">'+puceCat("cat-rayon", "", "Tout", !rayonVu)+rayons().map(function(r){ return puceCat("cat-rayon", r.id, r.nom, rayonVu === r.id); }).join("")+'</div>';
}
// Un rendu venu d'ailleurs ne doit pas ramener la rangée au début sous le doigt.
function rangeesPuces(){ return Array.prototype.slice.call(document.querySelectorAll(".puces-cat")); }
function lirePuces(){ return rangeesPuces().map(function(r){ return r.scrollLeft; }); }
function remettrePuces(l){ rangeesPuces().forEach(function(r, i){ if (l[i]) r.scrollLeft = l[i]; }); }
// Quand on change de rayon, la puce choisie reste sous les yeux même au bout de la rangée.
function montrerPuces(){
  rangeesPuces().forEach(function(r){
    var a = r.querySelector(".actif");
    if (a) r.scrollLeft = Math.max(0, a.offsetLeft - r.offsetLeft - 70);
  });
}
function catalogueJeux(){
  var n = E.epreuves.length, vu = jeuTouche && auProgramme(cleNom(jeuTouche)) ? ficheJeu(jeuTouche) : null;
  return entete("Le catalogue", "Choisissez vos jeux.")+
    '<div class="cat-barre"><div class="rangee" style="gap:9px">'+
      '<input type="search" id="nouvelle-epreuve" data-focus="nouvelle-epreuve" value="'+esc(chercheJeu)+'" placeholder="Chercher ou créer un jeu" aria-label="Chercher ou créer un jeu" autocomplete="off" enterkeyhint="search">'+
      '<button class="btn" data-act="images-ouvrir" aria-expanded="'+imagesOuvertes+'" style="flex:0 0 auto">Mes images</button></div>'+
      pucesRayons()+'</div>'+
    (imagesOuvertes || importEnCours ? blocImages() : '')+
    '<div id="cat-resultats">'+resultatsCatalogue()+'</div>'+
    '<div class="cat-pied'+(vu ? ' avec-fiche' : '')+'">'+(vu ? '<div class="cat-fiche" role="status">'+
        balise({ nom:vu.nom, image:imageDuNom(vu.nom), icone:vu.icone })+'<span class="t"><b>'+esc(vu.nom)+'</b> <em>'+esc(vu.joueurs)+' &middot; '+vu.duree+(vu.petit ? ' &middot; petit jeu' : '')+'</em><span>'+esc(vu.resume)+'</span></span></div>' : '')+
      '<span>'+(dureeSoiree() ? '<b data-duree>'+esc(direSoiree())+'</b>' : '<b>'+n+'</b> '+(n > 1 ? 'jeux' : 'jeu')+' au programme')+'</span><button class="btn primaire" data-act="fermer-preset">Terminé</button></div>';
}

/* Un dossier façon RetroArch habille tout le catalogue d'un coup ; pour un
   seul jeu, l'image se dépose sur sa tuile ou se colle dans ses réglages. */
function blocImages(){
  var n = Object.keys(lireImages().noms).filter(function(k){ return lireImages().noms[k].b; }).length;
  if (importEnCours) return '<div class="carte mes-images"><strong>On habille vos jeux&hellip;</strong><div class="barre-images"><i id="images-barre" style="width:'+
    Math.round(100 * importEnCours.fait / Math.max(1, importEnCours.total))+'%"></i></div></div>';
  var b = bilanImages, h = '<div class="carte mes-images"><div class="rangee entre" style="gap:9px;flex-wrap:wrap"><strong>'+
      (b ? (b.jeux ? b.jeux+(b.jeux > 1 ? ' jeux habillés.' : ' jeu habillé.') : 'Aucune image de jeu reconnue dans ce dossier.') : n ? n+(n > 1 ? ' jeux ont leur image.' : ' jeu a son image.') : 'Donnez leur vraie jaquette à vos jeux.')+'</strong>'+
      (n ? '<button class="btn mini lien danger" data-act="images-retirer">Tout retirer</button>' : '')+'</div>'+
    '<div class="rangee" style="gap:9px;flex-wrap:wrap;margin-top:12px"><button class="btn primaire" data-act="images-dossier">Choisir un dossier</button>'+
      '<button class="btn" data-act="images-fichiers">Choisir des images</button></div>'+
    '<p class="petit sourdine">Le dossier de RetroArch ou de <code>jaquettes.bat</code>, tel quel. Pour un seul jeu, glissez l\'image sur sa tuile.</p>';
  if (b && b.plein) h += '<p class="petit" style="color:var(--alerte)">Ce navigateur manque de place : les captures d\'écran ne sont pas toutes gardées.</p>';
  if (b && b.jeux && b.sans.length) h += '<p class="petit sourdine">Rien trouvé pour '+esc(enumerer(b.sans.slice(0, 6)))+(b.sans.length > 6 ? ' et '+(b.sans.length - 6)+' autres' : '')+'.</p>';
  return h+'<input type="file" id="images-dossier" webkitdirectory multiple hidden><input type="file" id="images-fichiers" accept="image/*" multiple hidden></div>';
}
