/* ==========================================================================
   13 octies. NOTER LES RÉSULTATS, AU TÉLÉPHONE
   Chez la personne à qui Fred les confie, et elle seule. Un nom touché se
   classe tout de suite à l'écran ; la demande part derrière. On ne fait
   attendre personne qui note huit arrivées de suite, un verre à la main.
   ========================================================================== */
var notes = [], manchesSures = {}, egaliteAvec = "";   // ce qui attend sa réponse, ce que l'écran principal a confirmé, le jeu où l'on note une égalité

// Un état arrive : ce qui n'est pas encore confirmé se repose par-dessus.
function reposerNotes(){
  manchesSures = {};
  if (!estMarqueur(tel.moi)){ notes = []; return; }
  E.epreuves.forEach(function(x){ if (x.statut === "en_jeu") manchesSures[x.id] = JSON.stringify(x.manches); });
  notes.forEach(function(n){ var x = ep(n.ep); if (x) noterResultat(x, n.type, n.p, n.val); });
}
// Une demande refusée ou perdue : on revient à ce qui est sûr, puis au reste.
function oublierNote(n){
  notes = notes.filter(function(q){ return q !== n; });
  var x = ep(n.ep);
  if (!x || !manchesSures[x.id]) return;
  x.manches = JSON.parse(manchesSures[x.id]);
  notes.forEach(function(q){ if (q.ep === x.id) noterResultat(x, q.type, q.p, q.val); });
}
function noter(type, x, p){
  var n = { ep:x.id, type:type, p:p || "", val:x.manches[indexManche(x)].id };
  mancheSaisie(x);                  // on reste sur cette manche
  egaliteAvec = "";
  if (noterResultat(x, n.type, n.p, n.val)) return;
  notes.push(n);
  tel.message = "";
  demander(type, { ep:n.ep, p:n.p, val:n.val }, "note", function(){ notes = notes.filter(function(q){ return q !== n; }); }, function(){ oublierNote(n); });
  // Tout de suite, sans attendre que le doigt se lève : la touche suivante
  // tomberait sinon sur le bouton d'avant.
  if (TELEPHONE) rendreTelephone();
}
function clicNote(b){
  var type = b.getAttribute("data-tel"), x = ep(b.getAttribute("data-ep")), manque;
  if (!x) return;
  if (type === "note-manche"){ mancheActive[x.id] = Number(b.getAttribute("data-k")); egaliteAvec = ""; rendreTelephone(); return; }
  if (type === "note-egalite"){ egaliteAvec = egaliteAvec === x.id ? "" : x.id; rendreTelephone(); return; }
  if (type === "note-partie" || type === "note-corriger"){
    delete mancheActive[x.id];      // la nouvelle partie s'ouvrira d'elle-même
    demander(type, { ep:x.id }, type+x.id);
    return;
  }
  if (type === "note-fin"){
    manque = [direManchesVides(x), direOrphelins(x)].filter(Boolean);
    if (manque[0] && !confirm(manque[0]) || manque[1] && !confirm(manque[1])){
      if (direManchesVides(x)){ mancheActive[x.id] = manchesSansResultat(x)[0]; rendreTelephone(); }
      return;
    }
    demander(type, { ep:x.id, val:manque.length ? "1" : "" }, type+x.id, x.nom+" : c'est noté.");
    return;
  }
  noter(type, x, b.getAttribute("data-p"));
}

/* La liste garde son ordre pendant qu'on touche : un nom qui bougerait sous
   le doigt ferait classer quelqu'un d'autre. */
function telNote(x){
  var iM = indexManche(x), m = x.manches[iM], nbM = x.manches.length, gens = x.participants.filter(trouverJoueur);
  var suite = suiteDesManches(x, iM), classee = mancheClassee(m), egal = egaliteAvec === x.id && classee, h;
  function bouton(type, classe, dedans, plus){
    return '<button class="'+classe+(tel.envoi === type+x.id ? ' envoi' : '')+'" data-tel="'+type+'" data-ep="'+esc(x.id)+'" data-cle="'+type+esc(x.id)+'"'+(plus || "")+'>'+dedans+'</button>';
  }
  function nom(p, titre, tete, classe, marque){
    var note = estNote(x, m, p);
    return bouton(note ? "note-retire" : egal ? "note-egal" : "note", "tel-choix note "+classe+(note ? " mis" : ""),
      '<span class="badge-rang'+(marque ? '' : ' creux')+'">'+(marque || "&#8212;")+'</span>'+tete+'<span class="t"><b>'+esc(titre)+'</b></span>', ' data-p="'+esc(p)+'" aria-pressed="'+note+'"');
  }
  function liste(l){ return '<div class="tel-grille">'+l.join("")+'</div>'; }
  h = '<section class="carte tel-carte tel-note" id="decide-note-'+esc(x.id)+'">'+telTeteJeu(x, '<span class="pastille note">à noter</span>');
  if (nbM > 1) h += '<div class="manches"><span aria-hidden="true">'+(x.petit ? "Partie" : "Manche")+'</span>'+x.manches.map(function(q, k){
    return '<button class="manche" data-tel="note-manche" data-ep="'+esc(x.id)+'" data-k="'+k+'" aria-pressed="'+(k === iM)+'" aria-label="'+(x.petit ? "Partie " : "Manche ")+(k + 1)+(mancheClassee(q) ? ", notée" : "")+'">'+(k + 1)+(mancheClassee(q) ? ' <span class="ok">&#10003;</span>' : '')+'</button>'; }).join("")+'</div>';

  if (x.petit) h += '<h3>'+PETITS[x.petit].question+'</h3>'+liste(gens.map(function(p){
    return nom(p, nomDe(p), jeton(p), x.petit, estTouche(x, m, p) ? marqueRang(x) : ""); }));
  else if (enEquipes(x)){
    h += '<h3>'+(equipesPleines(x).length === 2 ? "Qui a gagné ?" : "Touche dans l'ordre.")+'</h3>'+liste(equipesPleines(x).map(function(q){
      return nom(q.membres[0], q.titre, "", "e"+q.k, rangEquipe(x, m, q.k)); }));
    if (!classee) h += bouton("note-autres", "btn mini", "Match nul");
  } else {
    var reste = gens.filter(function(p){ return !m.rangs[p]; }), dernier = prochainRangLibre(m) - 1;
    var avec = enumerer(gens.filter(function(p){ return dernier && m.rangs[p] === dernier; }).map(nomDe));
    h += '<h3>Touche dans l\'ordre d\'arrivée.</h3>'+liste(gens.map(function(p){
      return nom(p, nomDe(p), jeton(p), "", m.rangs[p] || 0); }));
    if (classee && reste.length) h += '<div class="tel-deux">'+bouton("note-egalite", "btn mini"+(egal ? " actif" : ""), (egal ? "Touche qui est à égalité avec " : "Égalité avec ")+esc(avec), ' aria-pressed="'+egal+'"')+
      (reste.length > 1 ? bouton("note-autres", "btn mini", "Les "+reste.length+" autres sont ex æquo") : "")+'</div>';
  }

  // Le geste suivant en plein, l'autre à côté : passer à la suite, ou finir.
  var fini = calculerEpreuve(x).classee, refus = fini ? "" : ' data-refus="Note d\'abord un résultat."';
  h += '<div class="tel-suite">'+
    (x.petit ? bouton("note-partie", "btn", "Encore une partie", mancheClassee(x.manches[nbM - 1]) ? "" : ' data-refus="Note d\'abord cette partie."')
      : suite.apres === undefined ? "" : '<button class="btn'+(suite.pleine ? ' primaire' : '')+'" data-tel="note-manche" data-ep="'+esc(x.id)+'" data-k="'+suite.apres+'">Manche '+(suite.apres + 1)+' &#8594;</button>')+
    bouton("note-fin", "btn"+(fini && !suite.vides.length ? " primaire" : ""), "Terminer", refus)+'</div>';
  return h + (classee ? bouton("note-vider", "btn lien", x.petit ? "Effacer cette partie" : "Effacer cette manche") : "")+'</section>';
}
// Pendant une partie, de quoi la noter. Entre deux : où ça va se passer, et de
// quoi réparer la dernière.
function telMarqueur(moi, enJeu){
  var x = dernierClos();
  if (!estMarqueur(moi.id)) return "";
  if (enJeu.length) return enJeu.map(telNote).join("");
  return '<div class="avis info tel-role"><strong>Tu notes les résultats.</strong> '+(x ? '<button class="btn" data-tel="note-corriger" data-ep="'+esc(x.id)+'">Corriger '+esc(x.nom)+'</button>'
    : 'Dès qu\'une partie commence, ça se passe ici.')+'</div>';
}
