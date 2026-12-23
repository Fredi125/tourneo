/* ==========================================================================
   13 decies. QUAND CET ÉCRAN NE COMMANDE PLUS
   Une seule fenêtre tient la soirée, la dernière ouverte. L'ancienne avait
   l'air de marcher : on y notait des résultats qui n'allaient nulle part.
   Elle se fige donc et le dit partout. Un lien coupé, lui, ne fait rien
   perdre : on le signale sans empêcher de continuer.
   ========================================================================== */
var DELAI_COUPURE = 4000;     // un redémarrage du serveur passe inaperçu
function estReleve(){ return HOTE && lien.etat === "releve"; }

function avisLien(){
  if (!HOTE) return avisRepetition();
  if (lien.etat === "releve") return { fige:true, titre:LIGNE ? "La soirée est ouverte sur un autre appareil." : "Une autre fenêtre tient la soirée.",
    texte:"Ici, plus rien ne s'enregistre.", bouton:"Reprendre ici" };
  if (lien.etat === "refuse") return { titre:"Ce lien d'organisateur n'est plus bon.",
    texte:"Ouvrez le nouveau dans ce navigateur. En attendant, la soirée est gardée ici." };
  if (lien.etat === "coupe" && Date.now() - (lien.depuis || 0) >= DELAI_COUPURE) return LIGNE
    ? { titre:"Le lien avec le serveur est coupé.", texte:"Les téléphones attendent. Continuez à pointer : tout est gardé ici et repartira tout seul. Ne fermez pas cette page." }
    : { titre:"Le lien avec les téléphones est coupé.", texte:"La fenêtre noire de Tourneo s'est-elle fermée ? Relancez-la : tout reprend où c'était, rien n'est perdu." };
  return avisRepetition();
}
function majBandeauLien(){
  if (MIROIR || TELEPHONE) return;
  var b = document.getElementById("bandeau-lien"), a = avisLien(), h = "";
  if (!b) return;
  if (a) h = '<span><strong>'+esc(a.titre)+'</strong> '+esc(a.texte)+'</span>'+(a.bouton ? '<button class="btn primaire" data-act="'+(a.act || "reprendre-main")+'">'+esc(a.bouton)+'</button>' : '');
  b.className = "bandeau-lien"+(a && a.fige ? " fige" : a && a.essai ? " essai" : "");
  b.hidden = !a;
  if (b.getAttribute("data-dit") !== h){ b.innerHTML = h; b.setAttribute("data-dit", h); }
  var m = document.querySelector("main");
  m.inert = !!(a && a.fige);
  // La page descend d'autant : sinon son premier bouton resterait dessous.
  m.style.marginTop = a ? (b.offsetHeight + 8)+"px" : "";
  document.body.classList.toggle("releve", !!(a && a.fige));
}
