/* ==========================================================================
   13 quinquies. LES SAUVEGARDES
   L'annulation défait les derniers gestes, tant que la page reste ouverte. Ceci
   sert au reste : la soirée effacée par erreur, ou découverte abîmée le
   lendemain. Une copie se prend toute seule, au plus aux dix minutes, et juste
   avant tout ce qui remplace la soirée d'un coup. En ligne, c'est le serveur qui
   les garde ; ailleurs, ce navigateur.
   ========================================================================== */
var CLE_COPIES = "tourneo-copies";
var COPIES_ICI = 8, DELAI_COPIE = 10 * 60 * 1000;
var copies = { ouvert:false, liste:null, message:"" };

function resumeSoiree(e){
  var jeux = (e.epreuves || []).length, joues = (e.epreuves || []).filter(function(x){ return x.statut === "terminee"; }).length, j = (e.joueurs || []).length;
  if (!j && !jeux && !(e.propositions || []).length) return "";       // rien à garder
  return (e.vraie ? "Répétition · " : "") + pluriel(j, "joueur") + " · " + (joues ? pluriel(joues, "jeu", "x") + " sur " + jeux : pluriel(jeux, "jeu", "x"));
}
function lireCopies(){
  try { var l = JSON.parse(Stockage.lire(CLE_COPIES) || "[]"); return Array.isArray(l) ? l : []; } catch(e){ return []; }
}
// `photo` : ce que rend instantane(). Celle de la soirée d'avant le geste.
function copierIci(photo, force){
  if (LIGNE || SPECTATEUR || !photo) return;
  var l = lireCopies(), dernier = l[0], o;
  if (dernier && (!force && Date.now() - dernier.quand < DELAI_COPIE || dernier.photo === photo)) return;
  try { o = JSON.parse(photo); } catch(e){ return; }
  var r = resumeSoiree(o.e);
  if (!r) return;
  l = [{ q:id(), quand:Date.now(), resume:r, photo:photo }].concat(l).slice(0, COPIES_ICI);
  // Les jaquettes prennent peut-être déjà toute la place : on garde ce qui entre.
  while (l.length && !Stockage.ecrire(CLE_COPIES, JSON.stringify(l)) && Stockage.dispo) l.pop();
}
/* À appeler juste avant d'effacer, d'archiver ou de remplacer la soirée. En
   ligne, la prochaine publication dit au serveur de copier ce qu'il a avant
   de l'écraser : la soirée d'avant, justement. */
function copieAvant(){ if (LIGNE) lien.jalon = true; else copierIci(instantane(), true); }

/* --- Y revenir ------------------------------------------------------------- */
function ouvrirCopies(){
  copies.ouvert = !copies.ouvert; copies.liste = null; copies.message = "";
  if (!copies.ouvert) return;
  if (!LIGNE){ copies.liste = lireCopies(); return; }
  appel("/api/hote/sauvegardes").then(function(r){ copies.liste = r.copies || []; rendreDoux(); })
    .catch(function(){ copies.message = "Le serveur ne répond pas. Réessayez dans un instant."; rendreDoux(); });
}
function reprendreCopie(q){
  var c = (copies.liste || []).filter(function(o){ return o.q === q; })[0];
  if (!c || !confirm("Revenir à la soirée " + momentDe(c.quand) + " ?\n\nCelle de maintenant est gardée aussi : vous pourrez y revenir.")) return;
  if (!LIGNE){ var o = JSON.parse(c.photo); poserCopie({ etat:o.e, prive:{ archives:o.a } }); return; }
  appel("/api/hote/sauvegarde?q=" + encodeURIComponent(q)).then(poserCopie)
    .catch(function(){ copies.message = "Cette copie n'a pas pu être lue."; rendreDoux(); });
}
function poserCopie(r){
  if (!r || !r.etat) return;
  var avant = instantane(), onglet = E.onglet, prive = r.prive || {};
  copieAvant();
  E = etatDepuis(r.etat);
  E.onglet = onglet;
  var c = lireCodes();
  Object.keys(r.codes || {}).forEach(function(code){ c[r.codes[code]] = code; });
  Stockage.ecrire(CLE_CODES, JSON.stringify(c));
  // La ligue ne perd rien de ce qui s'est ajouté depuis, sauf cette soirée-ci :
  // rouverte, elle y compterait deux fois.
  var connues = (prive.archives || []).map(function(s){ return s.id; });
  ecrireArchives(lireArchives().filter(function(s){ return !s.soiree || s.soiree !== E.soiree || connues.indexOf(s.id) !== -1; }));
  reprendreArchives(prive.archives);
  if (prive.images){ var im = lireImages(); im.noms = Object.assign({}, prive.images, im.noms); garderImages(); }
  adopterClameur(r.direct && r.direct.clameur);
  copies.ouvert = false; copies.liste = null;
  fermerPanneaux(); epreuveOuverte = null; choixPreset = false; mancheActive = {};
  memoriser(avant, "copie");
  rendre();
}

function jourDe(t){
  var d = new Date(t), ecart = Math.round((new Date().setHours(0,0,0,0) - new Date(t).setHours(0,0,0,0)) / 86400000);
  return ecart === 0 ? "aujourd'hui" : ecart === 1 ? "hier" : d.toLocaleDateString("fr-CA", { weekday:"long", day:"numeric", month:"long" });
}
function momentDe(t){ var j = jourDe(t); return (/hui$|^hier$/.test(j) ? "d'" : "du ") + j + ", " + heureDe(new Date(t)); }
function heureDe(d){ return d.getHours() + " h " + ("0" + d.getMinutes()).slice(-2); }
function listeCopies(){
  if (!copies.ouvert) return "";
  if (copies.message) return '<p class="petit" style="margin:12px 0 0;color:var(--alerte)">'+esc(copies.message)+'</p>';
  if (!copies.liste) return '<p class="petit sourdine" style="margin:12px 0 0">Un instant…</p>';
  if (!copies.liste.length) return '<p class="petit sourdine" style="margin:12px 0 0">Aucune copie encore. La première se prend toute seule, dans les dix minutes.</p>';
  return '<div class="copies">'+copies.liste.map(function(c){
    return '<button class="copie" data-act="copie-reprendre" data-q="'+esc(c.q)+'"><b>'+esc(momentDe(c.quand).replace(/^(d'|du )/, ""))+'</b><span>'+esc(c.resume)+'</span></button>'; }).join("")+'</div>';
}
