/* ==========================================================================
   5 quaterdecies. LA RÉPÉTITION
   Essayer la soirée quelques jours avant, avec de vrais téléphones, sans rien
   abîmer de ce qui est prêt. Pendant ce temps, `E` est l'essai, et la vraie
   soirée attend dans `E.vraie`, intacte. Elle voyage avec lui : on peut fermer
   la page, changer d'ordinateur ou annuler sans la perdre.
   Seuls ceux qui essaient sont dans l'essai. Les autres, chez eux, continuent
   de voir la vraie soirée et d'y répondre.
   ========================================================================== */
var repet = { ouvert:false, qui:{}, message:"" };
// Ce qui remplace la soirée d'un coup emporterait la vraie avec l'essai.
var PAS_EN_REPETITION = ["archiver", "reinit", "importe", "exemple"];

/* Faire quelque chose dans la vraie soirée pendant un essai. `enCoulisse` garde
   l'essai : l'annulation photographie toujours les deux ensemble. */
var enCoulisse = null;
function dansLaVraie(f){
  if (!E.vraie) return f();
  enCoulisse = E; E = E.vraie;
  try { return f(); } finally { enCoulisse.vraie = E; E = enCoulisse; enCoulisse = null; }
}
function tousLesJoueurs(){ return E.joueurs.concat(E.vraie ? E.vraie.joueurs : []); }
function tousLesJeux(){ return E.epreuves.concat(E.propositions, E.vraie ? E.vraie.epreuves.concat(E.vraie.propositions) : []); }

function peutRepeter(){ return !E.vraie && !soireeCommencee() && E.joueurs.length > 0; }
function commencerRepetition(ids){
  if (!peutRepeter() || !ids.length) return false;
  var vraie = E;
  E = etatDepuis(JSON.parse(JSON.stringify(vraie)));
  E.vraie = vraie; E.soiree = id();          // ses photos et ses bravos se comptent à part
  E.quand = E.ou = "";                       // on ne demande pas « tu viens ? » à qui est déjà là
  E.joueurs.slice().forEach(function(j){ if (ids.indexOf(j.id) === -1) retirerJoueur(j.id); });
  E.joueurs.forEach(function(j){ j.presence = j.pourLe = ""; });
  E.epreuves.forEach(function(x){ x.propose = null; });       // inutile de chercher qui apporte
  return true;
}
function rejoindreRepetition(jid){
  var j = dansLaVraie(function(){ return trouverJoueur(jid); });
  if (!E.vraie || !j || trouverJoueur(jid)) return;
  E.joueurs.push(Object.assign({}, j, { presence:"", pourLe:"" }));
}
/* Tout revient comme avant. On garde seulement ce qui n'était pas un essai : le
   nom de la soirée, la tête et le nom que chacun s'est choisis, et les règles si
   Fred le veut. */
function finirRepetition(garderRegles){
  var essai = E, vraie = E.vraie;
  if (!vraie) return;
  E = vraie; E.onglet = essai.onglet; E.nom = essai.nom;
  essai.joueurs.forEach(function(q){
    var j = trouverJoueur(q.id);
    if (j) ["nom", "couleur", "portrait", "cri"].forEach(function(k){ if (q[k] !== undefined) j[k] = q[k]; });
  });
  if (garderRegles) E.reglages = essai.reglages;
}
function reglesChangees(){ return !!E.vraie && JSON.stringify(E.reglages) !== JSON.stringify(E.vraie.reglages); }

// Seulement celles des gens de l'essai : quelqu'un, chez lui, a pu en envoyer une pour vrai.
function photosDeLEssai(soiree){
  return album.liste.filter(function(p){ return p.s === soiree && (!p.j || trouverJoueur(p.j)); }).map(function(p){ return p.r; });
}
function retirerPhotos(refs){
  if (!refs.length){ chargerAlbum(); return; }
  appel("/api/hote/photo-retirer", { r:refs[0] }).then(function(){ retirerPhotos(refs.slice(1)); })
    .catch(function(){ alert("Certaines photos n'ont pas pu être retirées. Vous pouvez le faire dans l'album."); chargerAlbum(); });
}

/* --- À l'écran principal -------------------------------------------------- */
function choixDeQui(joueurs, action, pris){
  return '<div class="choix-qui" role="group" aria-label="Qui est là pour essayer ?">'+joueurs.map(function(j){
    return '<button class="reponse '+(pris(j) ? "oui" : "attend")+'" data-act="'+action+'" data-j="'+j.id+'" data-focus="'+action+j.id+'" aria-pressed="'+!!pris(j)+'">'+jetonDe(j)+esc(j.nom)+(pris(j) ? '<i aria-hidden="true">&#10003;</i>' : '')+'</button>'; }).join("")+'</div>';
}
// Au bas du programme, tant que la soirée n'est pas commencée.
function carteRepetition(){
  if (!peutRepeter()) return "";
  if (!repet.ouvert) return '<div class="carte mince rangee entre repetition"><div><strong>Envie d\'essayer avant ?</strong><div class="petit sourdine">Jouez pour vrai, rien ne comptera.</div></div>'+
    '<button class="btn" data-act="repet-ouvrir">Faire une répétition</button></div>';
  return '<div class="carte repetition" id="repetition"><strong>Qui est là pour essayer ?</strong>'+
    choixDeQui(E.joueurs, "repet-qui", function(j){ return repet.qui[j.id]; })+
    '<p class="petit '+(repet.message ? 'grave" role="alert' : 'sourdine')+'">'+esc(repet.message || "À la fin, tout reviendra comme maintenant.")+'</p>'+
    '<div class="rangee" style="gap:9px"><button class="btn primaire" data-act="repet-commencer">Commencer la répétition</button>'+
      '<button class="btn lien" data-act="repet-ouvrir">Laisser faire</button></div></div>';
}
// Pendant l'essai, dans Joueurs : qui en est, qui vient de s'inscrire pour vrai.
function carteQuiEssaie(){
  return !E.vraie ? "" : '<div class="carte mince repetition"><strong>Qui essaie ?</strong>'+
    choixDeQui(E.vraie.joueurs, "repet-joueur", function(j){ return trouverJoueur(j.id); })+
    '<p class="petit sourdine">Les autres voient toujours la vraie soirée sur leur téléphone.</p></div>';
}
function avisRepetition(){
  return !E.vraie ? null : { essai:true, titre:"Répétition.", texte:"Rien ne compte. À la fin, tout revient comme avant.", bouton:"Terminer la répétition", act:"repet-finir" };
}
// Rend vrai quand il ne reste qu'à redessiner.
function clicRepetition(a, b){
  var jid = b.getAttribute("data-j"), ids, garder, soiree, photos;
  if (a === "repet-ouvrir"){
    repet.ouvert = !repet.ouvert; repet.message = ""; repet.qui = {};
    // Un téléphone allumé dans la maison est sans doute de l'essai.
    direct.presents.forEach(function(j){ if (trouverJoueur(j)) repet.qui[j] = 1; });
  }
  if (a === "repet-qui"){ repet.message = ""; if (repet.qui[jid]) delete repet.qui[jid]; else repet.qui[jid] = 1; }
  if (a === "repet-commencer"){
    ids = Object.keys(repet.qui).filter(trouverJoueur);
    if (!ids.length){ repet.message = "Touchez au moins un nom."; return true; }
    copieAvant();
    if (commencerRepetition(ids)){ remettreAZeroLEcran(); repet = { ouvert:false, qui:{}, message:"" }; }
  }
  if (a === "repet-joueur"){ if (trouverJoueur(jid)) retirerJoueur(jid); else rejoindreRepetition(jid); }
  if (a === "repet-finir"){
    if (!E.vraie || !confirm("Terminer la répétition ?\n\nLes joueurs, les jeux et les points reviennent comme avant.")) return false;
    garder = reglesChangees() && confirm("Vous avez changé des règles pendant la répétition.\n\nOK les garde pour la vraie soirée. Annuler remet celles d'avant.");
    soiree = E.soiree; photos = photosDeLEssai(soiree);
    copieAvant();
    finirRepetition(garder);
    remettreAZeroLEcran();
    if (photos.length && confirm("Retirer aussi "+(photos.length > 1 ? "les "+photos.length+" photos prises" : "la photo prise")+" pendant la répétition ?\n\nÇa ne s'annule pas.")) retirerPhotos(photos);
  }
  return true;
}
function remettreAZeroLEcran(){ window.scrollTo(0, 0); fermerPanneaux(); epreuveOuverte = null; choixPreset = false; mancheActive = {}; jeuDeploye = null; ongletRang = "soir"; }

/* --- Sur les téléphones -----------------------------------------------------
   La publication porte les deux soirées ; chaque page prend la sienne. */
function choisirSoiree(e, moi){
  tel.essayeurs = e.vraie ? e.joueurs.map(function(j){ return j.id; }) : [];
  tel.essai = !e.vraie ? "" : tel.essayeurs.indexOf(moi) !== -1 ? "dedans" : "dehors";
  return tel.essai === "dehors" ? e.vraie : e;
}
function telEssai(moi){
  if (tel.essai === "dedans") return '<div class="tel-essai"><span><b>Répétition.</b> Rien ne compte.</span>'+
    '<button class="btn mini" data-tel="essai" data-val="" data-cle="essai0">Quitter l\'essai</button></div>';
  if (tel.essai !== "dehors" || tel.enFile || tel.etat !== "ok") return "";
  return '<section class="carte tel-carte"><p class="tel-dit" style="margin-top:0;color:var(--texte)">On répète la soirée en ce moment. Tu es sur place ?</p>'+
    telBouton({ type:"essai", val:"1", cle:"essai1", ton:"joue", titre:"J'essaie aussi", note:"Rien ne compte" })+'</section>';
}
function gesteEssai(g){
  var avant = instantane(), j = dansLaVraie(function(){ return trouverJoueur(g.j); }) || trouverJoueur(g.j);
  if (!E.vraie) return "La répétition est terminée.";
  if (!j) return "Tu n'es plus dans la soirée. Vois avec l'organisateur.";
  if (g.val) rejoindreRepetition(j.id); else retirerJoueur(j.id);
  memoriser(avant, "repet-joueur", j.nom, j.id + "|essai");
  return null;
}
