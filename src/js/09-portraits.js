/* ==========================================================================
   8 ter. LES PORTRAITS
   La tête de chacun : un personnage de Tourneo, une photo, ou ses initiales.
   `j.portrait` vaut « :renard », « @ » et douze caractères, ou rien. Comme les
   jaquettes, une photo vit à part de la soirée (09-images.js).
   La couleur du joueur reste autour, en anneau : c'est elle qui dit qui est
   qui partout où il n'y a pas la place d'une tête.
   ========================================================================== */
var PERSONNAGES = [["renard", "Renard"], ["chat", "Chat"], ["chien", "Chien"], ["ours", "Ours"], ["panda", "Panda"],
  ["lapin", "Lapin"], ["hibou", "Hibou"], ["pingouin", "Pingouin"], ["grenouille", "Grenouille"], ["lion", "Lion"],
  ["orignal", "Orignal"], ["licorne", "Licorne"], ["dragon", "Dragon"], ["robot", "Robot"], ["fantome", "Fantôme"],
  ["pirate", "Pirate"], ["ninja", "Ninja"], ["astronaute", "Astronaute"], ["sorcier", "Sorcier"]];

function portraitPropre(p){ return /^(@[A-Za-z0-9]{8,24}|:[a-z]{2,20})$/.test(String(p || "")) ? String(p) : ""; }
function vuePortrait(p){
  if (!p) return "";
  if (p.charAt(0) !== ":") return vueDe(p);
  return AVATARS[p.slice(1)] ? enBlob("a" + p, AVATARS[p.slice(1)]) : "";
}

/* --- Montrer --------------------------------------------------------------
   Les initiales restent dessous : une photo que le serveur n'a plus s'efface,
   et on sait encore de qui il s'agit. */
function jetonDe(j, gros){
  var c = (j && j.couleur) || "#666", src = j ? vuePortrait(j.portrait) : "", i = esc(initiales(j ? j.nom : "?"));
  return '<span class="jeton'+(gros ? ' gros' : '')+(src ? ' portrait' : '')+'" style="'+(src ? '--j:'+esc(c)+';' : '')+'background:'+esc(c)+
         (estPale(c) ? ';color:var(--texte)' : '')+'">'+(src ? '<i>'+i+'</i><img src="'+esc(src)+'" data-portrait alt="" decoding="sync">' : i)+'</span>';
}
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("error", function(evt){
  var im = evt.target;
  if (im && im.hasAttribute && im.hasAttribute("data-portrait")) im.remove();
}, true);

/* --- Choisir --------------------------------------------------------------
   Le même choix à l'inscription, sur la page du joueur et à l'écran
   principal. `attr` : l'attribut que chacun écoute. */
var APPAREIL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
  '<path d="M4 8h3.2L9 5h6l1.8 3H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>';
function choixPortrait(j, attr, plus){
  var p = j.portrait || "";
  function un(val, nom, dedans){
    return '<button type="button" '+attr+'="portrait" data-val="'+val+'"'+(plus || '')+' aria-label="'+nom+'" aria-pressed="'+(p === val)+'">'+dedans+'</button>';
  }
  return '<div class="portraits"><div class="portrait-tete">'+jetonDe(j, true)+'<div class="portrait-prendre">'+
      '<button type="button" class="btn primaire selfie" '+attr+'="portrait-selfie"'+(plus || '')+'>'+APPAREIL+'Un selfie</button>'+
      '<button type="button" class="btn" '+attr+'="portrait-photo"'+(plus || '')+'>'+(TELEPHONE ? 'Mes photos' : 'Choisir une photo')+'</button></div></div>'+
    '<div class="grille-portraits" role="group" aria-label="Ou un personnage" style="--j:'+esc(j.couleur)+'">'+
      un("", "Mes initiales", '<b>'+esc(initiales(j.nom))+'</b>')+
      PERSONNAGES.map(function(a){ return un(":" + a[0], a[1], '<img src="'+esc(vuePortrait(":" + a[0]))+'" alt="">'); }).join("")+'</div>'+
    (TELEPHONE ? '<p class="aide">Seuls les gens de la soirée voient ta photo.</p>' : '')+'</div>';
}

/* Le champ vit hors de la page. Elle se redessine pendant que l'appareil photo
   est ouvert, et un champ disparu ne rendrait jamais sa photo. `capture` ouvre
   directement la caméra du téléphone : ni permission à demander, ni HTTPS, donc
   ça marche aussi à la maison. Un ordinateur l'ignore et ouvre ses dossiers. */
var champPhoto = null;
function demanderPhoto(selfie, fait){
  if (champPhoto) champPhoto.remove();
  var c = champPhoto = document.createElement("input");
  c.type = "file"; c.accept = "image/*"; c.hidden = true; c.id = "champ-photo";
  if (selfie) c.setAttribute("capture", "user");
  c.addEventListener("change", function(){ if (c.files[0]) reduire(c.files[0], "p", fait); });
  document.body.appendChild(c);
  c.click();
}

/* --- Garder ---------------------------------------------------------------
   Une photo prise au téléphone arrive au relais, pas ici. L'écran principal
   va la chercher une fois : sans ça, un relais redémarré ou une soirée
   exportée la perdrait. */
var rapatriements = {};
function rapatrierPortraits(){
  if (!HOTE || !SERVEUR) return;
  tousLesJoueurs().forEach(function(j){
    var r = j.portrait || "";
    if (r.charAt(0) !== "@" || lireImages().vues[r] || (rapatriements[r] || 0) > 2) return;
    rapatriements[r] = (rapatriements[r] || 0) + 1;
    fetch("/api/image/" + r.slice(1)).then(function(q){ if (!q.ok) throw new Error("absente"); return q.blob(); }).then(function(b){
      var l = new FileReader();
      l.onload = function(){
        if (!/^data:image\/(webp|jpeg|png);base64,/.test(l.result)) return;
        lireImages().vues[r] = l.result; imagesConfiees[r] = 1;
        garderImages();
      };
      l.readAsDataURL(b);
    }).catch(function(){});
  });
}

// Pour le récapitulatif : un canvas ne dessine que des images déjà chargées.
function chargerPortraits(joueurs, fait){
  var out = {}, reste = 1, garde = 0;
  function fini(){ if (reste > 0 && --reste === 0){ clearTimeout(garde); fait(out); } }
  joueurs.forEach(function(j){
    var src = vuePortrait(j.portrait);
    if (!src) return;
    var im = new Image();
    reste++;
    im.onload = function(){ out[j.id] = im; fini(); };
    im.onerror = fini;
    im.src = src;
  });
  if (reste > 1) garde = setTimeout(function(){ if (reste > 0){ reste = 0; fait(out); } }, 4000);
  fini();
}
