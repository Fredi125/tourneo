/* ==========================================================================
   1. STOCKAGE
   localStorage quand il est disponible, mémoire vive sinon, et le mode
   dégradé est annoncé à l'écran : perdre une soirée sans avertissement
   serait pire que de ne rien sauvegarder du tout.
   ========================================================================== */
var MIROIR = location.hash === "#tv";

/* Le relais local (outils/serveur.py) signe la page qu'il sert : "hote" pour
   l'ordinateur qui tient la soirée, "invite" pour les téléphones du salon.
   Ouvert en double-cliquant, le fichier ne porte aucune signature et ne fait
   donc aucune requête : c'est l'invariant, et c'est ici qu'il se joue. */
var SERVEUR = (function(){
  try { return document.documentElement.getAttribute("data-serveur") || ""; } catch(e){ return ""; }
})();
// Le code personnel porté par le lien du QR, sinon une chaîne vide.
var CODE_JOUEUR = SERVEUR ? ((/^#j=([A-Za-z0-9]+)$/.exec(location.hash) || [])[1] || "") : "";
var TELEPHONE = !!CODE_JOUEUR || SERVEUR === "invite";
var HOTE = SERVEUR === "hote" && !TELEPHONE && !MIROIR;
// Tout ce qui n'est pas l'écran principal regarde et ne touche pas à l'état.
var SPECTATEUR = MIROIR || TELEPHONE;

var Stockage = (function(){
  var dispo = false;
  try {
    var t = "__essai_tourneo__";
    window.localStorage.setItem(t, "1");
    window.localStorage.removeItem(t);
    dispo = true;
  } catch (e) { dispo = false; }
  var memoire = {};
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
      memoire[cle] = val;
      if (!dispo) return false;
      try { window.localStorage.setItem(cle, val); return true; } catch(e){ return false; }
    },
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
var CLE_CLAMEUR = "tourneo-clameur";  // les bravos de chacun, pour le prix du vacarme
var CLE_ADRESSE = "tourneo-adresse";  // l'adresse retenue quand l'ordinateur en a plusieurs
