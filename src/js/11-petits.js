/* ==========================================================================
   10 ter. UN PETIT JEU, À L'ÉCRAN PRINCIPAL
   Trois gestes : qui joue, qui a perdu, terminé. Rien d'autre à lire.
   ========================================================================== */
function cartePetit(x){
  var h = teteJeu(x), T = PETITS[x.petit], res = calculerPetit(x), nbM = x.manches.length, qui = quiLance(x), n = qui.length, pris = interesses(x).filter(function(j){ return qui.indexOf(j) === -1; });
  if (x.statut === "a_venir")
    return h + '<div class="etiq" style="margin-bottom:8px">Qui joue ?</div>'+puces(x, "envie", qui)+(vientDailleurs(x) ? blocApport(x) : '')+
      '<p class="petit sourdine" style="margin:0 0 13px">'+(pris.length ? esc(direPris(pris, x))+'. Touchez '+(pris.length > 1 ? 'leur nom pour les' : 'son nom pour l\'')+(pris.length > 1 ? ' inscrire' : 'inscrire')+' quand même.' : 'Ceux qui ne jouent pas n\'y perdent rien.')+'</p>'+
      '<button class="btn primaire" data-act="petit-lancer" data-ep="'+x.id+'"'+(n < 2 ? ' disabled' : '')+'>Lancer'+(n > 1 ? ' à '+n : '')+'</button></div>';

  var iM = indexManche(x), m = x.manches[iM];
  h += ligneMarqueur(x);
  if (nbM > 1) h += '<div class="manches">'+x.manches.map(function(mm, k){
    return '<button class="manche" data-act="manche" data-ep="'+x.id+'" data-k="'+k+'" aria-pressed="'+(k === iM)+'">Partie '+(k+1)+
      (mancheClassee(mm) ? ' <span class="ok">&#10003;</span>' : '')+'</button>'; }).join("")+
    (x.statut === "en_jeu" ? '<button class="manche ajout" data-act="manche-moins" data-ep="'+x.id+'" data-k="'+iM+'">&#8722; Retirer</button>' : '')+'</div>';

  h += '<div class="question-petit">'+T.question+'</div><div class="grille-petit">'+x.participants.filter(trouverJoueur).map(function(p){
    var touche = estTouche(x, m, p), v = res.parJoueur[p];
    return '<button class="petit-joueur'+(touche ? ' '+x.petit : '')+'" data-act="petit-toucher" data-ep="'+x.id+'" data-j="'+p+'" aria-pressed="'+touche+'">'+
      jeton(p, true)+'<b>'+esc(nomDe(p))+'</b>'+marqueParti(p)+'<span class="chiffre">'+(v.pts === null ? '&#160;' : signe(v.pts))+'</span></button>'; }).join("")+'</div>';

  var pret = x.statut === "en_jeu" && res.classee;
  h += '<div class="rangee actions-jeu'+(pret ? ' pret' : '')+'" style="gap:9px;margin-top:15px;flex-wrap:wrap">'+(x.statut === "en_jeu"
    ? '<button class="btn primaire" data-act="statut" data-ep="'+x.id+'" data-val="terminee"'+(res.classee ? '' : ' disabled')+'>Clôturer le jeu</button>'+
      '<button class="btn" data-act="manche-plus" data-ep="'+x.id+'"'+(mancheClassee(x.manches[nbM-1]) ? '' : ' disabled')+'>Encore une partie</button>'
    : '<button class="btn" data-act="statut" data-ep="'+x.id+'" data-val="en_jeu">Corriger les résultats</button>')+'</div>';
  return h + '<div style="margin-top:9px"><button class="btn lien" data-act="petit-rouvrir" data-ep="'+x.id+'">Changer qui joue</button>'+lienMarqueur(x)+'</div></div>';
}

// Trois façons de compter, côte à côte. C'est le seul réglage qu'il faut.
function choixPetit(x){
  var fige = x.statut === "en_jeu" || x.statut === "terminee", bareme = barmeAutoPour(5);
  function un(v, rond, nom, dit){
    return '<button class="facon'+(x.petit === v ? ' actif' : '')+'" data-act="ep-petit" data-ep="'+x.id+'" data-v="'+v+'" aria-pressed="'+(x.petit === v)+'"'+(fige && x.petit !== v ? ' disabled' : '')+'>'+
      '<span class="rond">'+rond+'</span><b>'+nom+'</b><span>'+dit+'</span></button>';
  }
  return '<div class="facons compte">'+
    un("", svgIcone("trophee", 28), "Au classement", fmt(bareme[0])+" au premier, "+fmt(bareme[4])+" au dernier")+
    un("gagnant", '<i class="chiffre">'+signe(PETITS.gagnant.touche)+'</i>', PETITS.gagnant.nom, "Rien pour les autres")+
    un("perdant", '<i class="chiffre">'+signe(PETITS.perdant.touche)+'</i>', PETITS.perdant.nom, signe(PETITS.perdant.autres)+" pour les autres")+'</div>'+
    (fige ? '<p class="petit sourdine" style="margin:0 0 14px">La partie est lancée : ça ne bouge plus.</p>' : '');
}
