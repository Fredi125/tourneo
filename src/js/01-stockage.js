/* ==========================================================================
   1. STOCKAGE
   localStorage quand il est disponible, mémoire vive sinon, et le mode
   dégradé est annoncé à l'écran : perdre une soirée sans avertissement
   serait pire que de ne rien sauvegarder du tout.
   ========================================================================== */
var MIROIR = location.hash === "#tv";

var Stockage = (function(){
  var dispo = false;
  try {
    var t = "__essai_tourneo__";
    window.localStorage.setItem(t, "1");
    window.localStorage.removeItem(t);
    dispo = true;
  } catch (e) { dispo = false; }
  var memoire = {}, ferme = false;
  // L'application s'est appelée « Tournoi maison » avant Tourneo : on
  // récupère les soirées enregistrées sous l'ancien nom, une fois, sans
  // effacer l'original au cas où il faudrait revenir en arrière.
  var HERITAGE = { "tourneo-v1":"tournoi-maison-v1", "tourneo-archives":"tournoi-maison-archives" };
  return {
    dispo: dispo,
    lire: function(cle){
      try {
        var v = dispo ? window.localStorage.getItem(cle) : (memoire[cle] === undefined ? null : memoire[cle]);
        if (v === null && dispo && HERITAGE[cle]){
          v = window.localStorage.getItem(HERITAGE[cle]);
          if (v !== null) this.ecrire(cle, v);
        }
        return v;
      }
      catch(e){ return memoire[cle] === undefined ? null : memoire[cle]; }
    },
    ecrire: function(cle, val){
      if (ferme) return false;
      memoire[cle] = val;
      if (!dispo) return false;
      try { window.localStorage.setItem(cle, val); return true; } catch(e){ return false; }
    },
    // L'appareil doit tout oublier. D'ici au rechargement, une réponse du serveur
    // peut encore redessiner l'écran : elle ne doit rien réécrire.
    oublier: function(cles){ cles.forEach(this.effacer); ferme = true; },
    effacer: function(cle){
      delete memoire[cle];
      if (dispo) { try { window.localStorage.removeItem(cle); } catch(e){} }
    }
  };
})();
var CLE = "tourneo-v1";
var CLE_ARCHIVES = "tourneo-archives";
var CLE_CODES = "tourneo-codes";      // le code personnel de chaque joueur
var CLE_DIRECT = "tourneo-direct";    // présences et bravos, pour la fenêtre miroir
var CLE_IMAGES = "tourneo-images";    // les jaquettes et captures apportées par Fred
var CLE_CLAMEUR = "tourneo-clameur";  // les bravos de chacun, pour le prix du vacarme
var CLE_ADRESSE = "tourneo-adresse";  // l'adresse retenue quand l'ordinateur en a plusieurs
var CLE_ORGANISATEUR = "tourneo-organisateur"; // en ligne : ce qui fait de ce navigateur l'écran principal
var CLE_INVITATION = "tourneo-invitation";     // en ligne : { code, ouverte }
var CLE_ACCORD = "tourneo-accord";             // en ligne : la dernière version que le serveur a confirmée
var CLE_MON_CODE = "tourneo-mon-code";         // sur un téléphone : sa propre page, pour y revenir

/* --- Qui ouvre cette page ? -----------------------------------------------
   Le relais (outils/serveur.py) signe la page qu'il sert : "hote" pour
   l'ordinateur qui tient la soirée, "invite" pour les téléphones du salon,
   "ligne" pour tout le monde quand il tourne sur un serveur. Ouvert en
   double-cliquant, le fichier ne porte aucune signature et ne fait donc
   aucune requête : c'est l'invariant, et c'est ici qu'il se joue. */
var SERVEUR = (function(){
  try { return document.documentElement.getAttribute("data-serveur") || ""; } catch(e){ return ""; }
})();
var LIGNE = SERVEUR === "ligne";
function dansLAdresse(motif){ return (motif.exec(location.hash) || [])[1] || ""; }

// Le code personnel porté par le lien du QR, sinon une chaîne vide.
var CODE_JOUEUR = SERVEUR ? dansLAdresse(/^#j=([A-Za-z0-9]+)$/) : "";
var INVITATION  = LIGNE ? dansLAdresse(/^#i=([A-Za-z0-9]+)(?:&autre)?$/) : "";
var ADMIN = LIGNE && location.hash === "#admin";      // tourneo.fmpinfo.ca/admin
/* En ligne, l'organisateur se reconnaît à une clé, reçue une fois par son lien
   secret ou en échange de son mot de passe, puis gardée dans ce navigateur.
   On l'efface aussitôt de l'adresse :
   cet écran-là finit sur la télé du salon. */
var cleOrganisateur = (function(){
  if (!LIGNE) return "";
  var recue = dansLAdresse(/^#o=([A-Za-z0-9_-]+)$/);
  if (recue && Stockage.ecrire(CLE_ORGANISATEUR, recue)){
    try { history.replaceState(null, "", location.pathname); } catch(e){}
  }
  return recue || Stockage.lire(CLE_ORGANISATEUR) || "";
})();

var TELEPHONE = !!CODE_JOUEUR || !!INVITATION || SERVEUR === "invite" || (LIGNE && !cleOrganisateur);
var HOTE = (SERVEUR === "hote" || LIGNE) && !TELEPHONE && !MIROIR;
// L'écran principal ou son miroir, quand des téléphones peuvent s'y relier.
var RELIE = (SERVEUR === "hote" || LIGNE) && !TELEPHONE;
// Tout ce qui n'est pas l'écran principal regarde et ne touche pas à l'état.
var SPECTATEUR = MIROIR || TELEPHONE;
// Où regarder quand le lien manque : ça dépend de l'endroit où vit le relais.
var CONSEIL_LIEN = LIGNE ? "Vérifie ta connexion Internet." : "Vérifie que ton téléphone est sur le Wi-Fi de la maison.";
