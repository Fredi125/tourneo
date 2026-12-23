/* ==========================================================================
   13 undecies. PLUSIEURS PERSONNES SUR UN MÊME TÉLÉPHONE
   Un couple, un enfant sans téléphone. L'appareil retient chaque page ouverte
   ici, et leurs têtes restent en haut : on touche la sienne. Rien de tout ça ne
   part d'ici ; le code de chacun était déjà gardé dans ce navigateur.
   ========================================================================== */
var CLE_PAGES = "tourneo-mes-pages";       // { i:l'invitation, l:[{ c:code, j:joueur, n:nom }] }
function lirePages(){
  var o;
  try { o = JSON.parse(Stockage.lire(CLE_PAGES) || "null"); } catch(e){}
  o = o || {};
  return { i:/^[A-Za-z0-9]+$/.test(o.i) ? o.i : "", l:(Array.isArray(o.l) ? o.l : []).filter(function(p){ return p && /^[A-Za-z0-9]+$/.test(p.c); }) };
}
function ecrirePages(o){ Stockage.ecrire(CLE_PAGES, JSON.stringify(o)); }
function retenirInvitation(code){ var o = lirePages(); if (o.i !== code){ o.i = code; ecrirePages(o); } }
// Chacun garde sa place dans la rangée : une tête qui se déplace se fait toucher par erreur.
function retenirPage(code, jid, nom){
  var o = lirePages(), p = o.l.filter(function(q){ return q.c === code; })[0], avant = JSON.stringify(o);
  if (!p) o.l.push(p = { c:code });
  p.j = jid || p.j || ""; p.n = nom || p.n || "";
  if (JSON.stringify(o) !== avant) ecrirePages(o);
  Stockage.ecrire(CLE_MON_CODE, code);
}
function oublierPage(code){
  var o = lirePages();
  o.l = o.l.filter(function(p){ return p.c !== code; });
  ecrirePages(o);
  if (Stockage.lire(CLE_MON_CODE) !== code) return;
  if (o.l.length) Stockage.ecrire(CLE_MON_CODE, o.l[0].c); else Stockage.effacer(CLE_MON_CODE);
}
// Son inscription n'est peut-être pas encore passée : on se fie alors au nom.
function quiEst(p){
  function ici(){ return trouverJoueur(p.j) || homonyme(p.n || ""); }
  return ici() || dansLaVraie(ici) || { id:"", nom:p.n || "Sans nom", couleur:"" };
}

// `min` : combien il en faut pour que la rangée serve à quelque chose.
function telPages(min){
  var l = lirePages().l;
  if (l.length < (min || 2)) return "";
  return '<nav class="tel-pages" aria-label="Les pages de ce téléphone">'+l.map(function(p){
    var ici = p.c === CODE_JOUEUR, q = quiEst(p), aFaire = ici || tel.etat !== "ok" ? [] : aDecider(trouverJoueur(q.id));
    return '<button data-tel="page" data-val="'+esc(p.c)+'"'+(ici ? ' aria-current="page"' : '')+'>'+jetonDe(q)+'<span>'+esc(q.nom)+
      (aFaire.length ? '<i>À toi !</i>' : '')+'</span></button>'; }).join("")+'</nav>';
}
// Au bas du profil : ajouter quelqu'un, ou retirer une page ouverte par erreur.
function telGererPages(moi){
  var o = lirePages(), h = (LIGNE && o.i ? '<button class="btn lien" data-tel="page-autre">Inscrire quelqu\'un d\'autre sur ce téléphone</button>' : '')+
    (o.l.length > 1 ? '<button class="btn lien" data-tel="page-oublier">Retirer la page '+esc(deNom(moi.nom))+' de ce téléphone</button>' : '');
  return h && '<div class="tel-gerer">'+h+'</div>';
}
function clicPages(type, code){
  if (type === "page"){ if (code !== CODE_JOUEUR) allerPage(code); return; }
  if (type === "page-autre"){ location.hash = "#i="+lirePages().i+"&autre"; return; }
  var moi = trouverJoueur(tel.moi), nom = moi ? moi.nom : "cette personne";
  if (!confirm("Retirer la page "+deNom(nom)+" de ce téléphone ?\n\n"+(moi ? nom : "Cette personne")+" reste dans la soirée. Pour y revenir ici, il faudra viser son code.")) return;
  oublierPage(CODE_JOUEUR);
  allerPage(lirePages().l[0].c);
}
function allerPage(code){ location.hash = "#j=" + code; }        // la page se recharge sur la sienne
