/* ==========================================================================
   13 nonies. RESTER ÉVEILLÉ
   Tout passe par l'écran principal : qu'il s'endorme pendant un long Catan, et
   plus un téléphone ne peut choisir ni noter. On demande donc au navigateur de
   garder l'écran allumé, le temps de la soirée et pas une heure de plus.
   ========================================================================== */
var veille = { verrou:null, demande:false, refus:false, minuterie:null, vu:Date.now() };
var VEILLE_MAX = 4 * 3600 * 1000;    // sans un geste depuis : tout le monde est couché

function veillerEncore(){
  if (typeof E === "undefined" || Date.now() - veille.vu > VEILLE_MAX) return false;
  if (document.getElementById("tv").classList.contains("actif")) return true;
  return soireeCommencee() && !prixVisibles() && epreuvesRestantes() > 0;
}
// `geste` : la soirée vient de bouger, ce n'est pas la télé qui tourne seule.
function majVeille(geste){
  if (TELEPHONE || !document.visibilityState) return;
  if (geste) veille.vu = Date.now();
  var veut = veillerEncore();
  clearTimeout(veille.minuterie);
  if (veut) veille.minuterie = setTimeout(majVeille, VEILLE_MAX + 1000);
  if (!veut){
    if (veille.verrou){ var v = veille.verrou; veille.verrou = null; v.release().catch(function(){}); }
    return;
  }
  if (veille.verrou || veille.demande || document.visibilityState !== "visible") return;
  if (!navigator.wakeLock){ noterRefus(true); return; }
  veille.demande = true;
  navigator.wakeLock.request("screen").then(function(verrou){
    veille.demande = false; veille.verrou = verrou;
    // Une fenêtre cachée le perd ; on le reprend en y revenant.
    verrou.addEventListener("release", function(){ if (veille.verrou === verrou) veille.verrou = null; });
    noterRefus(false);
    if (!veillerEncore()) majVeille();
  }).catch(function(){ veille.demande = false; noterRefus(document.visibilityState === "visible"); });
}
function noterRefus(refus){
  if (veille.refus === refus) return;
  veille.refus = refus;
  if (!MIROIR) rendreDoux();
}
// Seulement si ça compte : sans téléphones, une veille ne fait rien perdre.
function avisVeille(){
  return !HOTE || !veille.refus || !veillerEncore() ? "" :
    '<div class="avis"><strong>Cet ordinateur peut s\'endormir</strong>, et les téléphones avec lui. Réglez sa mise en veille à « Jamais » pour la soirée.</div>';
}
if (!TELEPHONE && typeof document !== "undefined" && document.addEventListener)
  document.addEventListener("visibilitychange", function(){ majVeille(); });
