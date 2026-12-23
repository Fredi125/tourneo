/* ==========================================================================
   9 bis. LES RÉGLAGES
   Des règles qu'on lit d'un coup d'œil, pas un formulaire. Trois façons de
   jouer en haut ; dessous, des tuiles qui montrent ce que ça donne. Ces mêmes
   tuiles s'ouvrent sur leurs boutons quand on veut personnaliser : le dessin
   bouge sous le doigt, et c'est lui qui explique.
   ========================================================================== */
var personnalise = false;      // les tuiles montrent-elles leurs boutons ?
var SANS_LIMITE = 7;           // au-delà de six places, on ne compte plus

/* Un cran de plus ou de moins. Travaille sur les réglages qu'on lui donne,
   pour qu'on puisse aussi essayer sur une copie et savoir si ça bouge. */
function pasReglage(R, k, sens){
  function borne(v, min, max){ return Math.max(min, Math.min(max, v)); }
  var places = R.capaciteActive && Number(R.capaciteAffilies) > 0 ? Math.min(6, Number(R.capaciteAffilies)) : SANS_LIMITE;
  var base = Number(R.ptsBase) || 0, sommet = arrondiPropre(base + (Number(R.ptsEtendue) || 0));
  switch(k){
    // On pense « le premier touche 10, le dernier 2 ». Le moteur, lui, compte
    // en base et en étendue : la traduction se fait ici, et nulle part ailleurs.
    case "premier": sommet = borne(sommet + sens, base + 1, 50); R.ptsEtendue = arrondiPropre(sommet - base); break;
    case "dernier": base = borne(base + sens, 0, sommet - 1); R.ptsBase = arrondiPropre(base); R.ptsEtendue = arrondiPropre(sommet - base); break;
    case "taux":    R.tauxHeritage = borne((Number(R.tauxHeritage) || 0) + 10*sens, 0, 200); break;
    case "bonus":   R.bonusPorteur = borne((Number(R.bonusPorteur) || 0) + sens, 0, 5); break;
    case "pari":    R.gainPari = borne((Number(R.gainPari) || 0) + sens, 1, 20); break;
    case "fin":     R.aveugleDernieres = borne((Number(R.aveugleDernieres) || 1) + sens, 1, 5); break;
    case "equipe":  R.plafondPartenaires = borne((Number(R.plafondPartenaires) || 1) + sens, 1, 8); break;
    case "photos":  R.photosMax = borne(limitePhotos() + 5*sens, 0, 200); break;
    case "places":
      places = borne(places + sens, 1, SANS_LIMITE);
      R.capaciteActive = places < SANS_LIMITE;
      if (R.capaciteActive) R.capaciteAffilies = places;
      break;
  }
}
function arrondiPropre(n){ return Math.round(n * 100) / 100; }   // 0,1 + 0,2 ne doit pas s'afficher tel quel
// « Points ronds » règle deux choses d'un coup : le calcul et l'affichage.
function basculerReglage(R, k){
  if (k !== "ronds"){ R[k] = !R[k]; return; }
  var ronds = Number(R.decimales) === 0;
  R.decimales = ronds ? 1 : 0; R.pointsEntiers = !ronds;
}

function vueReglages(){
  var actif = profilActif();
  var h = entete("Réglages", "Comment on joue.")+
    '<div class="carte mince"><label class="champ nom-soiree"><span class="nom">Nom de la soirée</span>'+
      '<input type="text" value="'+esc(E.nom)+'" data-act="r-nom" data-focus="r-nom"></label></div>'+
    '<div class="facons">'+PROFILS.map(function(p){
      return '<button class="facon'+(actif === p.cle ? ' actif' : '')+'" data-act="profil" data-p="'+esc(p.cle)+'" aria-pressed="'+(actif === p.cle)+'">'+
        '<span class="rond">'+svgIcone(p.icone, 30)+'</span><b>'+esc(p.nom)+'</b><span>'+esc(p.note)+'</span></button>'; }).join("")+'</div>'+
    '<div class="rangee entre tete-regles"><h2 class="titre">Les règles'+(actif ? '' : ' <span class="pastille etat declarations">à votre goût</span>')+'</h2>'+
      '<button class="btn mini'+(personnalise ? ' primaire' : '')+'" data-act="personnaliser" data-focus="personnaliser" aria-expanded="'+personnalise+'">'+(personnalise ? 'Terminé' : 'Personnaliser')+'</button></div>'+
    tuilesRegles(personnalise);

  h += blocAcces() + '<h2 class="titre">Données</h2><div class="carte"><p class="petit sourdine" style="margin-top:0">'+(!Stockage.dispo
      ? 'La sauvegarde est bloquée dans ce navigateur. Exportez régulièrement, ou téléchargez ce fichier et ouvrez-le directement.'
      : LIGNE ? 'Gardées ici et sur votre serveur.' : 'Gardées dans ce navigateur. Exportez avant de changer d\'appareil.')+'</p>'+
    '<div class="rangee" style="gap:9px;flex-wrap:wrap">'+
      '<button class="btn" data-act="exporte">Exporter</button>'+(E.vraie ? '' : '<button class="btn" data-act="importe">Importer</button>')+
      (MIROIR ? '' : '<button class="btn" data-act="copies" data-focus="copies" aria-expanded="'+copies.ouvert+'">'+(copies.ouvert ? 'Fermer les copies' : 'Revenir en arrière')+'</button>')+
      (LIGNE && HOTE ? '<button class="btn" data-act="quitter-appareil">Oublier sur cet appareil</button>' : '')+
      (E.vraie ? '' : '<button class="btn danger pousse" data-act="reinit">Tout effacer</button>')+'</div>'+listeCopies()+
    '<input type="file" id="fichier-import" accept="application/json,.json" hidden></div>';

  return h + '<div class="petit sourdine" style="text-align:center;padding:10px 0 20px">'+
    (LIGNE ? 'Tourneo &middot; la soirée vit dans ce navigateur et sur votre serveur, nulle part ailleurs.'
     : SERVEUR ? 'Tourneo &middot; les téléphones passent par votre Wi-Fi, rien ne sort de la maison.'
             : 'Tourneo &middot; fonctionne hors ligne, aucune donnée ne quitte l\'appareil.')+'</div>';
}

/* --- Les tuiles ------------------------------------------------------------
   Fermées, elles servent aussi aux téléphones : les joueurs lisent les règles
   sur le même dessin que Fred, jamais sur une copie qui vieillirait. */
function tuilesRegles(ouvert){
  var R = E.reglages, bareme = barmeAutoPour(5), sommet = bareme[0] || 1;
  var taux = Number(R.tauxHeritage) || 0, suivi = arrondir(sommet * taux / 100);
  var places = R.capaciteActive && Number(R.capaciteAffilies) > 0 ? Number(R.capaciteAffilies) : 0;
  var fin = R.aveugleActif ? Math.min(5, Number(R.aveugleDernieres) || 0) : 0;

  function tuile(classe, titre, dessin, dit, boutons){
    return '<section class="regle '+classe+'"><h3>'+titre+'</h3><div class="dessin">'+dessin+'</div><p>'+dit+'</p>'+
      (ouvert && boutons ? '<div class="boutons">'+boutons+'</div>' : '')+'</section>';
  }
  function points(n, plein){ for (var t = "", i = 0; i < n; i++) t += '<i'+(plein && i >= plein ? ' class="creux"' : '')+'></i>'; return t; }

  var h = tuile("joue large", "Jouer",
    '<div class="barres">'+bareme.map(function(v, i){
      return '<div><b class="chiffre">'+fmt(v)+'</b><i style="height:'+Math.max(6, Math.round(v / sommet * 74))+'px"></i><span>'+ordinal(i+1)+'</span></div>'; }).join("")+'</div>',
    "Selon la place, ici à cinq. À égalité, on partage.",
    pas("premier", "Le premier", fmtPas(Number(R.ptsBase) + Number(R.ptsEtendue)))+pas("dernier", "Le dernier", fmtPas(R.ptsBase))+
    inter("ronds", "Points ronds", Number(R.decimales) === 0));

  h += tuile("suit", "Suivre",
    '<div class="echange"><b class="chiffre gagne">'+fmt(sommet)+'</b><span aria-hidden="true">&#8594;</span><b class="chiffre">'+fmt(suivi)+'</b></div>',
    (taux === 100 ? "Les mêmes points" : taux+"&nbsp;% des points")+(places ? ", "+pluriel(places, "place") : ", sans limite")+
      '<span class="places">'+(places ? points(places) : '')+'</span>',
    pas("taux", "Part des points", taux+"&nbsp;%")+pas("places", "Places par joueur", places || "&#8734;")+
    pas("bonus", "Bonus à qui est suivi", "+"+fmtPas(R.bonusPorteur)));

  h += tuile("parie"+(R.parisActifs ? "" : " eteint"), "Deviner",
    '<div class="echange">'+svgIcone("cible", 40)+'<b class="chiffre">'+(R.parisActifs ? "+"+fmtPas(R.gainPari) : "&#8212;")+'</b></div>',
    R.parisActifs ? "Le gagnant, sauf soi et qui on suit" : "Pas de paris",
    inter("parisActifs", "Les paris", R.parisActifs)+(R.parisActifs ? pas("pari", "Bon pronostic", "+"+fmtPas(R.gainPari)) : ""));

  if (ouvert || R.plafondActif) h += tuile("equipe"+(R.plafondActif ? "" : " eteint"), "Équipes",
    '<div class="ronds">'+(R.plafondActif ? points(1 + Math.min(8, Number(R.plafondPartenaires) || 0)) : '<b class="chiffre">&#8734;</b>')+'</div>',
    R.plafondActif ? pluriel(Number(R.plafondPartenaires) || 0, "coéquipier")+" au plus" : "On suit qui on veut",
    inter("plafondActif", "Limiter les équipes", R.plafondActif)+(R.plafondActif ? pas("equipe", "Coéquipiers", R.plafondPartenaires) : ""));

  // « Selon la place » plus haut, la moitié du sommet ici : le même 10 aux deux.
  if (ouvert || R.abstentionActive) h += tuile("passe-tour"+(R.abstentionActive ? "" : " eteint"), "Passer",
    '<div class="demi"><b class="chiffre">'+(R.abstentionActive ? fmtPas(moitie(sommet)) : "0")+'</b><i><u'+(R.abstentionActive ? '' : ' style="height:0"')+'></u></i></div>',
    R.abstentionActive ? "La moitié, sans jouer" : "Ne rien choisir ne donne rien",
    inter("abstentionActive", "Passer son tour", R.abstentionActive));

  h += tuile("tuile-petits", "Petits jeux",
    '<div class="petits"><div><b class="chiffre">'+signe(PETITS.gagnant.touche)+'</b><span>le gagnant</span></div><div class="malus"><b class="chiffre">'+signe(PETITS.perdant.touche)+
      '</b><span>le perdant</span></div></div>',
    "Et au jeu du perdant, "+signe(PETITS.perdant.autres)+" aux autres", "");

  if (avecAlbum()) h += tuile("photos"+(limitePhotos() ? "" : " eteint"), "L'album",
    '<div class="echange pellicule">'+APPAREIL+'<b class="chiffre">'+limitePhotos()+'</b></div>', limitePhotos() ? "Photos chacun, à partager" : "Pas de photos",
    pas("photos", "Par personne", limitePhotos()));

  h += tuile("fin", "La fin",
    '<div class="jeux-fin">'+points(5, 5 - fin || -1)+'</div>',
    fin ? (fin > 1 ? "Classement caché, "+fin+" derniers jeux" : "Classement caché au dernier jeu") : "Classement toujours visible",
    inter("aveugleActif", "Cacher le classement", R.aveugleActif)+(R.aveugleActif ? pas("fin", "Derniers jeux", R.aveugleDernieres) : ""));

  if (ouvert) h += '<section class="regle large extras"><h3>En plus</h3><div class="boutons">'+
    inter("affiliationObligatoire", "Avertir si quelqu'un n'a rien choisi", R.affiliationObligatoire)+
    inter("chronoActif", "Chronométrer les jeux", R.chronoActif)+'</div>'+
    '<div class="egalite"><b>À égalité</b><span>jeux gagnés</span><span>meilleure manche</span><span>jeux joués</span></div></section>';
  // Deux colonnes sous les barres. Un nombre impair laisserait un trou : la
  // dernière tuile prend alors toute la largeur.
  var petites = 4 + (avecAlbum() ? 1 : 0) + (ouvert || R.plafondActif ? 1 : 0) + (ouvert || R.abstentionActive ? 1 : 0);
  return '<div class="regles'+(ouvert ? ' ouvertes' : '')+(petites % 2 ? ' impair' : '')+'">'+h+'</div>';
}
function fmtPas(n){ return String(arrondiPropre(Number(n) || 0)).replace(".", ","); }

function pas(k, libelle, valeur){
  function bouton(sens, signe, mot){
    // On essaie sur une copie : un bouton au bout de sa course se grise.
    var copie = Object.assign({}, E.reglages);
    pasReglage(copie, k, sens);
    var bout = JSON.stringify(copie) === JSON.stringify(E.reglages);
    return '<button data-act="r-pas" data-k="'+k+'" data-s="'+sens+'" data-focus="pas-'+k+sens+'" aria-label="'+libelle+' : '+mot+'"'+(bout ? ' disabled' : '')+'>'+signe+'</button>';
  }
  return '<div class="reglage"><span>'+libelle+'</span><div class="pas" role="group" aria-label="'+libelle+'">'+
    bouton(-1, "&#8722;", "moins")+'<output class="chiffre">'+valeur+'</output>'+bouton(1, "+", "plus")+'</div></div>';
}
function inter(k, libelle, oui){
  return '<button class="reglage inter" role="switch" aria-checked="'+!!oui+'" data-act="r-inter" data-k="'+k+'" data-focus="inter-'+k+'"><span>'+libelle+'</span><i aria-hidden="true"></i></button>';
}
