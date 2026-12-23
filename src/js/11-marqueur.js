/* ==========================================================================
   10 quinquies. QUI NOTE LES RÉSULTATS, À L'ÉCRAN PRINCIPAL
   Fred touche une centaine de boutons dans une soirée. Il peut confier ceux
   des résultats à une personne, qui les touche de son téléphone. Rien ne lui
   est retiré : ses propres boutons marchent toujours.
   ========================================================================== */
function relieAuxTelephones(){ return HOTE && !!direct.adresse; }

function choixMarqueur(ep){
  var m = marqueur();
  function puce(j, dedans){
    var oui = j === (m ? m.id : "");
    return '<button class="puce-envie'+(oui ? ' actif' : '')+'" data-act="marqueur"'+(ep ? ' data-ep="'+ep+'"' : '')+' data-j="'+j+'" aria-pressed="'+oui+'">'+dedans+(oui ? ' &#10003;' : '')+'</button>';
  }
  return '<div class="envies qui-note-choix">'+puce("", '<span class="jeton moi-seul">'+svgIcone("trophee", 17)+'</span>Vous')+
    presents().map(function(j){ return puce(j.id, jeton(j.id)+esc(j.nom)); }).join("")+'</div>';
}
// Dans l'onglet Joueurs, pour y penser avant que ça commence.
function carteMarqueur(){
  var m = marqueur();
  if (!relieAuxTelephones() || !E.joueurs.length) return "";
  return '<div class="carte mince" id="qui-note"><div class="etiq" style="margin-bottom:9px">Qui note les résultats ?</div>'+choixMarqueur()+
    '<p class="petit sourdine" style="margin:0">'+(!m ? "Confiez-les à quelqu'un : ça se fait de son téléphone, et vos boutons marchent encore."
      : estConnecte(m.id) ? esc(m.nom)+" les note de son téléphone. Vos boutons marchent encore."
      : "Le téléphone "+esc(deNom(m.nom))+" n'est pas encore relié.")+'</p></div>';
}
// Dans un jeu en cours : qui s'en occupe, en haut, pour ne pas le faire à deux.
function ligneMarqueur(x){
  var m = marqueur(), ouvert = panneauOuvert && panneauOuvert.type === "marqueur" && panneauOuvert.ep === x.id;
  if (x.statut !== "en_jeu" || !relieAuxTelephones() || !m && !ouvert) return "";
  return '<div class="qui-note">'+(m ? '<div class="rangee">'+jeton(m.id)+'<span><b>'+esc(m.nom)+'</b> note les résultats'+(estConnecte(m.id) ? '' : ', mais son téléphone n\'est pas relié')+'.</span>'+
    '<button class="btn lien" data-act="marqueur-qui" data-ep="'+x.id+'" aria-expanded="'+!!ouvert+'">Changer</button></div>' : '<div class="etiq">Qui note les résultats ?</div>')+
    (ouvert ? choixMarqueur(x.id) : '')+'</div>';
}
// Et l'invitation à le faire, au moment où ça pèse.
function lienMarqueur(x){
  return x.statut !== "en_jeu" || !relieAuxTelephones() || marqueur() ? "" :
    '<button class="btn lien" data-act="marqueur-qui" data-ep="'+x.id+'">Confier les résultats</button>';
}
