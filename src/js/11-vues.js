/* ==========================================================================
   10. RENDU
   ========================================================================== */
var VUES = [
  { id:"tournoi",     lib:"Jeux",       g:"\u25A6" },
  { id:"classement",  lib:"Classement", g:"\u25C6" },
  { id:"deroulement", lib:"En jeu",     g:"\u25B6" },
  { id:"joueurs",     lib:"Joueurs",    g:"\u25CF" },
  { id:"reglages",    lib:"Réglages",   g:"\u2699" }
];

function rendre(){
  if (MIROIR){ rendreTV(); return; }

  var actif = document.activeElement;
  var cle = actif && actif.dataset ? actif.dataset.focus : null;
  var debut = actif && actif.selectionStart != null ? actif.selectionStart : null;

  // Ces deux champs n'appartiennent pas à l'état tant qu'on n'a pas appuyé
  // sur le bouton : sans ce relais, un rendu venu d'ailleurs les viderait.
  var brouillons = ["nouveau-joueur", "nouvelle-epreuve", "nouvelle-proposition", "acces-nom", "acces-mdp"].map(function(i){
    var c = document.getElementById(i); return c && c.value ? [i, c.value] : null;
  }).filter(Boolean);

  document.getElementById("titre-appli").textContent = E.nom || "Tournoi maison";
  var finies = E.epreuves.length - epreuvesRestantes();
  document.getElementById("cadence").textContent =
    E.epreuves.length ? finies + " / " + E.epreuves.length + " jeux" : "";

  document.getElementById("onglets").innerHTML = VUES.map(function(v){
    return '<button data-onglet="'+v.id+'" aria-current="'+(E.onglet===v.id)+'">'+
           '<span class="g">'+v.g+'</span>'+v.lib+'</button>';
  }).join("");

  document.getElementById("vue-tournoi").innerHTML     = vueTournoi();
  document.getElementById("vue-classement").innerHTML  = vueClassement();
  document.getElementById("vue-deroulement").innerHTML = vueDeroulement();
  document.getElementById("vue-joueurs").innerHTML     = vueJoueurs();
  document.getElementById("vue-reglages").innerHTML    = vueReglages();
  VUES.forEach(function(v){
    document.getElementById("vue-"+v.id).classList.toggle("actif", E.onglet === v.id);
  });

  brouillons.forEach(function(b){ var c = document.getElementById(b[0]); if (c) c.value = b[1]; });

  if (document.getElementById("tv").classList.contains("actif")) rendreTV();

  if (cle){
    var cible = document.querySelector('[data-focus="'+cle+'"]');
    if (cible){
      cible.focus();
      if (debut != null && cible.setSelectionRange){ try { cible.setSelectionRange(debut, debut); } catch(e){} }
    }
  }
  sauvegarder();
}

/* ---------- Vue : les jeux ---------- */
function vueTournoi(){
  if (epreuveOuverte){
    var e = ep(epreuveOuverte);
    if (e) return panneauEpreuve(e);
    epreuveOuverte = null;
  }
  if (choixPreset) return catalogueJeux();

  var h = entete("Le programme", "Ce qu'on joue.",
    E.epreuves.length ? "Touchez une tuile pour aller la jouer, l'engrenage pour ses réglages." : null);

  if (!E.epreuves.length){
    return h + '<div class="carte"><div class="vide-etat"><strong>Rien au programme.</strong>'+
      'Choisissez vos jeux dans le catalogue : Mario Kart, Catan, baby-foot, dards&hellip; chacun devient une manche notée à part.'+
      '<div style="margin-top:18px;display:flex;gap:9px;justify-content:center;flex-wrap:wrap">'+
      '<button class="btn primaire" data-act="ouvrir-preset">Ouvrir le catalogue</button>'+
      '<button class="btn" data-act="exemple">Soirée d\'exemple</button></div></div></div>'+blocPropositions();
  }

  h += '<div class="grille-jeux">' + E.epreuves.map(function(x){
    var p = podium(x, 3);
    var nbM = (x.manches||[]).length;
    var ap = apercuDe(x);
    var t = '<button class="tuile-jeu" data-act="aller-jeu" data-ep="'+x.id+'">'+
      (ap ? '<img class="fond-jeu" src="'+esc(ap)+'" alt="" loading="lazy">' : '')+
      '<div class="halo" style="background:'+esc(x.teinte)+'"></div>'+ blason(x, 30)+
      '<div><div class="nom-jeu">'+esc(x.nom)+'</div><div class="etat-jeu">'+LIB_STATUT[x.statut]+
        (aEstrades(x) && !x.defi ? ' &middot; duel' : '') + (nbM>1 ? ' &middot; '+nbM+' manches' : '') + (fois(x) ? ' &middot; '+fois(x) : '')+
      '</div></div><div class="podium-mini">';
    if (p.length){
      t += p.map(function(o,i){
        return '<span class="pl'+(o.v.role==="suit"?" suit":"")+'"><span class="n">'+(i+1)+'</span>'+
          '<span class="q">'+esc(nomDe(o.jid))+(o.v.role==="suit"?' &#8627;':'')+'</span>'+
          '<span class="p">'+fmt(o.v.pts)+'</span></span>';
      }).join("");
    } else {
      t += '<span class="creux">'+(x.statut==="declarations"
        ? resumeInscrits(x)
        : (x.defi ? esc(affiche(x)) : x.envies.length ? pluriel(x.envies.length, "intéressé") : 'Podium à venir')+
          (manqueApport(x) ? '<br>Personne ne l\'apporte' : ''))+'</span>';
    }
    t += '</div></button><button class="reglage-jeu" data-act="ouvrir-epreuve" data-ep="'+x.id+'" '+
         'aria-label="Réglages de '+esc(x.nom)+'">&#9881;</button>';
    return '<div class="case-jeu">'+t+'</div>';
  }).join("") +
  '<button class="tuile-jeu tuile-ajout" data-act="ouvrir-preset">'+
    '<span class="plus">+</span><span style="font-size:.84rem;font-weight:650">Ajouter un jeu</span></button></div>';

  h += '<div class="petit sourdine">&#8627; signale un podium obtenu par affiliation.</div>';
  return h + blocPropositions();
}

/* La phase préparatoire, côté Fred. Rien n'entre au programme sans lui ; le
   reste, il peut le cocher pour ceux qui n'ont pas de téléphone. */
function blocPropositions(){
  var ouvert = enPreparation(), l = propositionsTriees(), commence = soireeCommencee();
  if (!l.length && (commence || !E.joueurs.length)) return "";
  var h = entete("Avant la soirée", "Ce que la gang propose.", commence
    ? "La soirée est commencée, plus personne ne propose. Vous pouvez encore puiser dans ce qui reste."
    : "Chacun propose des jeux, dit s'il les apporte et s'inscrit à ceux des autres. Vous choisissez ce qui se joue.");

  var manque = E.epreuves.filter(manqueApport), apports = E.joueurs.filter(function(j){ return apportsDe(j.id).length; });
  if (!commence && manque.length) h += '<div class="avis grave"><strong>Au programme, mais personne ne l\'apporte :</strong> '+
    esc(enumerer(manque.map(function(x){ return x.nom; })))+'.</div>';

  h += l.map(function(x){
    var n = x.envies.length;
    return '<div class="carte mince proposition"><div class="rangee" style="gap:11px">'+blason(x, 20, "mini")+
      '<div style="flex:1;min-width:0"><strong>'+esc(x.nom)+'</strong><div class="petit sourdine">'+
        (x.propose ? 'Idée '+esc(deNom(nomDe(x.propose)))+' &middot; ' : '')+'<span class="apport'+(x.apporte.length ? '' : ' manque')+'">'+esc(apportTexte(x))+'</span></div></div>'+
      '<button class="btn mini primaire" data-act="prop-retenir" data-ep="'+x.id+'">Ajouter au programme</button></div>'+
      '<div class="rangee" style="gap:9px;flex-wrap:wrap;margin-top:10px"><span class="interesses">'+x.envies.map(function(j){ return jeton(j); }).join("")+'</span>'+
        '<span class="petit sourdine">'+(n ? pluriel(n, "intéressé") : "personne pour l'instant")+'</span>'+
        '<button class="btn mini pousse" data-act="prop-panneau" data-ep="'+x.id+'" aria-expanded="'+(propOuverte === x.id)+'">Inscrire quelqu\'un</button>'+
        '<button class="btn mini danger" data-act="prop-ecarter" data-ep="'+x.id+'">Écarter</button></div>'+
      (propOuverte === x.id ? '<hr class="sep"><div class="etiq" style="margin-bottom:8px">Qui veut jouer ?</div>'+puces(x, "envie", x.envies)+blocApport(x) : '')+'</div>';
  }).join("");

  if (apports.length) h += '<div class="carte mince"><div class="etiq" style="margin-bottom:8px">Qui apporte quoi</div>'+apports.map(function(j){
    return '<div class="rangee" style="gap:9px;margin-top:6px">'+jeton(j.id)+'<span style="min-width:0"><strong>'+esc(j.nom)+'</strong> : '+
      esc(enumerer(apportsDe(j.id).map(function(x){ return x.nom; })))+'</span></div>'; }).join("")+'</div>';

  if (ouvert && brouillonJeu)
    h += '<div class="carte"><div class="etiq" style="margin-bottom:9px">Une idée de la gang</div><div class="trois-choix">'+
      '<select data-act="prop-champ" aria-label="De qui vient l\'idée ?"><option value="">De qui vient l\'idée ?</option>'+E.joueurs.map(function(j){
        return '<option value="'+j.id+'"'+(brouillonJeu.j === j.id ? ' selected' : '')+'>'+esc(j.nom)+'</option>'; }).join("")+'</select>'+
      '<input type="text" id="nouvelle-proposition" data-focus="nouvelle-proposition" maxlength="'+LONGUEUR_JEU+'" placeholder="Quel jeu ?" autocomplete="off"></div>'+
      (motifJeu ? '<div class="petit" role="alert" style="color:var(--alerte);margin-top:9px">'+esc(motifJeu)+'</div>' : '')+
      '<div class="rangee" style="gap:9px;margin-top:12px;flex-wrap:wrap"><button class="btn primaire" data-act="proposer" data-v="1">Proposer et l\'apporter</button>'+
      '<button class="btn" data-act="proposer" data-v="">Proposer sans l\'apporter</button>'+
      '<button class="btn lien" data-act="prop-ouvrir">Annuler</button></div></div>';
  else if (!commence)
    h += '<div class="rangee" style="gap:9px;flex-wrap:wrap">'+(ouvert ? '<button class="btn" data-act="prop-ouvrir">Noter l\'idée de quelqu\'un</button>' : '')+
      '<button class="btn'+(ouvert ? ' lien' : '')+'" data-act="prop-bascule">'+(ouvert ? 'Fermer les propositions' : 'Rouvrir les propositions')+'</button></div>';
  return h;
}
function puces(x, action, qui){
  return '<div class="envies">'+E.joueurs.map(function(j){
    var oui = qui.indexOf(j.id) !== -1;
    return '<button class="puce-envie'+(oui?' actif':'')+'" data-act="'+action+'" data-ep="'+x.id+'" data-j="'+j.id+'" aria-pressed="'+oui+'">'+
      jeton(j.id)+esc(j.nom)+(oui?' &#10003;':'')+'</button>'; }).join("")+'</div>';
}
function blocApport(x){
  return '<div class="etiq" style="margin-bottom:8px">Qui l\'apporte ?</div>'+puces(x, "apport", x.apporte);
}

function catalogueJeux(){
  var h = '<div class="rangee entre" style="align-items:flex-end">'+
    entete("Le catalogue", "Choisissez vos jeux.")+
    '<button class="btn mini" data-act="fermer-preset" style="margin-bottom:18px">Retour</button></div>';

  h += '<div class="carte"><div class="rangee" style="gap:8px">'+
    '<input type="text" id="nouvelle-epreuve" data-focus="nouvelle-epreuve" placeholder="Ou tapez un jeu maison&hellip;" autocomplete="off">'+
    '<button class="btn primaire" data-act="epreuve-ajoute" style="flex:0 0 auto">Créer</button></div>'+
    '<div class="petit sourdine" style="margin-top:8px">Vous choisirez son pictogramme, ses manches et son poids ensuite.</div></div>';

  h += PRESETS.map(function(f){
    return '<div class="famille"><span class="etiq">'+esc(f.cat)+'</span><div class="grille-presets">'+
      f.jeux.map(function(g){
        var deja = E.epreuves.some(function(x){ return x.nom === g.nom; });
        return '<button class="preset" data-act="ajouter-preset" data-nom="'+esc(g.nom)+'" data-icone="'+esc(g.icone)+'" '+
          'data-poids="'+g.poids+'" data-manches="'+g.manches+'" data-places="'+(g.places||0)+'" data-teinte="'+esc(f.teinte)+'"'+(deja?' disabled':'')+'>'+
          (APERCUS[g.icone]
            ? '<span class="blason mini"><img src="'+esc(APERCUS[g.icone])+'" alt="" loading="lazy"></span>'
            : '<span class="blason mini" style="background:'+esc(f.teinte)+'22;color:'+esc(f.teinte)+'">'+svgIcone(g.icone,20)+'</span>')+
          '<span class="t"><b>'+esc(g.nom)+'</b><span>'+(deja?'déjà au programme':esc(g.note))+'</span></span></button>';
      }).join("")+'</div></div>';
  }).join("");
  return h;
}

function panneauEpreuve(x){
  var nbPart = Math.max(x.participants.length, E.joueurs.length, 2);
  var bareme = (x.baremeManuel && x.baremeManuel.length) ? x.baremeManuel : barmeAutoPour(nbPart);
  var i = E.epreuves.indexOf(x);

  var h = '<div class="rangee entre" style="align-items:flex-end">'+
    entete("Réglages", "Ce jeu en détail.")+
    '<button class="btn mini" data-act="fermer-epreuve" style="margin-bottom:18px">Retour</button></div>';

  h += '<div class="carte"><div class="rangee" style="gap:11px;margin-bottom:13px">'+ blason(x, 30)+
    '<input type="text" value="'+esc(x.nom)+'" data-act="ep-nom" data-ep="'+x.id+'" data-focus="en-'+x.id+'" aria-label="Nom du jeu">'+
    '</div><div class="duo">'+
    '<label class="champ"><span class="nom">Poids</span>'+
    '<input type="number" step="any" min="0" value="'+esc(x.poids)+'" data-act="ep-poids" data-ep="'+x.id+'" data-focus="ep-'+x.id+'">'+
    '<span class="aide">Multiplie les points de ce jeu. Les flèches avancent d\'un cran ; les décimales restent permises au clavier.</span></label>'+
    '<label class="champ"><span class="nom">Plusieurs manches</span>'+
    '<select data-act="ep-cumul" data-ep="'+x.id+'">'+
      '<option value="somme"'+(x.cumul==="somme"?" selected":"")+'>Additionner les manches</option>'+
      '<option value="moyenne"'+(x.cumul==="moyenne"?" selected":"")+'>Moyenne des manches</option></select>'+
    '<span class="aide">'+(x.cumul==="somme"
      ? 'Trois manches rapportent trois fois plus qu\'un jeu unique — la durée est récompensée.'
      : 'Le jeu garde le même poids quel que soit le nombre de manches ; la chance est lissée.')+'</span></label></div>';

  var fige = x.statut === "en_jeu" || x.statut === "terminee", places = Number(x.places) || 0;
  h += '<label class="champ"><span class="nom">Combien jouent ?</span>'+
    '<select data-act="ep-places" data-ep="'+x.id+'"'+(fige?' disabled':'')+'>'+
      [[0,"Tous ceux qui veulent"],[2,"2 — un duel"],[3,"3 — un duel à trois"],[4,"4 places"],[5,"5 places"],[6,"6 places"],[8,"8 places"]].map(function(o){
        return '<option value="'+o[0]+'"'+(places===o[0]?" selected":"")+'>'+o[1]+'</option>'; }).join("")+'</select>'+
    '<span class="aide">'+(fige ? 'La partie est lancée : le nombre de places ne bouge plus.'
      : aEstrades(x) ? 'Les autres montent dans les estrades : chacun choisit qui il encourage et touche exactement ses points, sans limite de monde.'
      : 'À deux ou trois, les autres montent dans les estrades et encouragent. Au-delà, les règles d\'affiliation habituelles s\'appliquent.')+'</span></label>';

  h += '<label class="champ"><span class="nom">Barème</span>'+
    '<select data-act="ep-mode" data-ep="'+x.id+'">'+
      '<option value="auto"'+(x.mode==="auto"?" selected":"")+'>Automatique (normalisé)</option>'+
      '<option value="manuel"'+(x.mode==="manuel"?" selected":"")+'>Manuel (points par position)</option></select>'+
    '<span class="aide">'+(x.mode==="auto"
      ? 'Points = '+esc(E.reglages.ptsBase)+' + '+esc(E.reglages.ptsEtendue)+' &#215; (N &#8722; rang) &#247; (N &#8722; 1)'+
        (E.reglages.pointsEntiers ? ', arrondi au point.' : '.')
      : 'Vous fixez vous-même la valeur de chaque position.')+'</span></label>';

  if (x.mode === "manuel"){
    h += '<div class="etiq" style="margin-bottom:7px">Points par position</div><div class="grille-bareme">';
    for (var r=1; r<=bareme.length; r++){
      h += '<div><label for="bm-'+x.id+'-'+r+'">'+r+(r===1?"er":"e")+' place</label>'+
        '<input id="bm-'+x.id+'-'+r+'" type="number" step="any" value="'+esc(bareme[r-1])+'" '+
        'data-act="ep-bareme" data-ep="'+x.id+'" data-r="'+r+'" data-focus="bm-'+x.id+'-'+r+'"></div>';
    }
    h += '</div><div class="rangee" style="gap:8px;margin-top:10px;flex-wrap:wrap">'+
      '<button class="btn mini" data-act="bareme-auto" data-ep="'+x.id+'">Remplir depuis la formule</button>'+
      '<button class="btn mini" data-act="bareme-plus" data-ep="'+x.id+'">Ajouter une position</button>'+
      '<button class="btn mini" data-act="bareme-moins" data-ep="'+x.id+'">Retirer la dernière</button></div>'+
      '<div class="petit sourdine" style="margin-top:8px">Les flèches montent par point entier. Tapez 6,5 si vous voulez une demie.</div>';
  }
  h += '</div>';

  h += '<div class="carte"><div class="etiq" style="margin-bottom:9px">Pictogramme</div><div class="grille-icones">'+
    Object.keys(ICONES).map(function(k){
      return '<button class="puce-icone'+(x.icone===k && !x.image?' actif':'')+'" data-act="ep-icone" data-ep="'+x.id+
             '" data-i="'+k+'" aria-label="'+k+'">'+
             (APERCUS[k] ? '<img src="'+esc(APERCUS[k])+'" alt="" loading="lazy">' : svgIcone(k,22))+'</button>';
    }).join("")+'</div>'+
    '<div class="rangee" style="gap:10px;margin-top:14px;flex-wrap:wrap">'+
      '<label class="rangee" style="gap:9px;flex:0 0 auto"><span class="petit sourdine">Teinte</span>'+
      '<input type="color" value="'+esc(x.teinte)+'" data-act="ep-teinte" data-ep="'+x.id+'" aria-label="Teinte du jeu"></label>'+
      '<button class="btn mini" data-act="ep-image-choisir" data-ep="'+x.id+'">'+(x.image?'Remplacer l\'image':'Utiliser une image')+'</button>'+
      (x.image ? '<button class="btn mini lien" data-act="ep-image-vider" data-ep="'+x.id+'">Revenir au pictogramme</button>' : '')+
      '<input type="file" accept="image/*" data-act="ep-image" data-ep="'+x.id+'" id="img-'+x.id+'" hidden></div>'+
    '<div class="petit sourdine" style="margin-top:9px">L\'image est recadrée en carré de 128&nbsp;px et stockée dans ce navigateur. '+
    'Utilisez vos propres visuels : les jaquettes officielles sont protégées par le droit d\'auteur.</div></div>';

  h += '<div class="carte"><div class="rangee" style="gap:8px;flex-wrap:wrap">'+
    '<button class="btn mini" data-act="ep-monte" data-ep="'+x.id+'"'+(i===0?' disabled':'')+'>&#8593; Plus tôt</button>'+
    '<button class="btn mini" data-act="ep-descend" data-ep="'+x.id+'"'+(i===E.epreuves.length-1?' disabled':'')+'>&#8595; Plus tard</button>'+
    '<button class="btn mini danger pousse" data-act="ep-retire" data-ep="'+x.id+'">Supprimer ce jeu</button></div></div>';
  return h;
}

/* ---------- Vue : classement ---------- */
function vueClassement(){
  var h = '<div class="segments">'+
    '<button data-act="onglet-rang" data-v="soir" aria-pressed="'+(ongletRang==="soir")+'">Ce soir</button>'+
    '<button data-act="onglet-rang" data-v="moyenne" aria-pressed="'+(ongletRang==="moyenne")+'">À la moyenne</button>'+
    '<button data-act="onglet-rang" data-v="ligue" aria-pressed="'+(ongletRang==="ligue")+'">La ligue</button></div>';
  if (ongletRang === "ligue") return h + vueLigue();
  if (ongletRang === "moyenne") return h + vueMoyenne();
  return h + vueCeSoir();
}

// Le sceau, montré partout où un total pourrait fuir.
function blocScelle(){
  var reste = epreuvesRestantes();
  return '<div class="scelle"><div class="sceau">&#9878;</div>'+
    '<strong>Classement scellé</strong>'+
    '<p>Il reste '+reste+' jeu'+(reste>1?'x':'')+'. Les points continuent d\'être comptés, mais personne ne voit '+
    'où il en est — ni sur les téléphones, ni sur le téléviseur. Le classement se révélera à la fin.</p>'+
    '<button class="btn primaire" data-act="reveler">Briser le sceau maintenant</button></div>';
}

function vueMoyenne(){
  if (!E.joueurs.length)
    return '<div class="carte"><div class="vide-etat"><strong>Personne autour de la table.</strong>'+
      'Ajoutez les personnes présentes dans l\'onglet Joueurs.</div></div>';
  // Une moyenne, c'est un total déguisé : elle se tait sous le sceau.
  if (estAveugle()) return blocScelle();

  var cl = classementMoyenne();
  var tete = cl.length && cl[0].moyenne ? cl[0].moyenne : 0;
  var joues = cl.filter(function(r){ return r.jeux > 0; }).length;

  var h = entete("À la moyenne", "Qui performe.",
    "Points par jeu disputé, pour ceux qui n'étaient pas là depuis le début. "+
    "C'est un classement d'honneur : le vainqueur de la soirée reste celui du cumul.");

  if (!joues)
    return h + '<div class="carte"><div class="vide-etat"><strong>Rien à moyenner.</strong>'+
      'Dès qu\'un jeu est noté, ce classement se remplit.</div></div>';

  h += cl.map(function(r,i){
    var largeur = tete > 0 && r.moyenne ? Math.max(0,(r.moyenne/tete)*100) : 0;
    return '<div class="ligne-classement'+(i===0 && r.moyenne ? ' tete' : '')+'">'+
      '<div class="jauge" style="width:'+largeur+'%"></div>'+
      '<span class="place chiffre">'+(i+1)+'</span>'+ jeton(r.joueur.id)+
      '<span class="bloc-nom"><span class="nom">'+esc(r.joueur.nom)+'</span><span class="sous">'+
        (r.jeux ? '<span class="chiffre">'+r.jeux+' jeu'+(r.jeux>1?'x':'')+' &middot; '+fmt(r.total)+' au cumul</span>'
                : '<span>pas encore entré en jeu</span>')+
      '</span></span><span class="total">'+(r.moyenne === null ? '&#8212;' : fmt(r.moyenne))+'</span></div>';
  }).join("");

  return h + '<div class="petit sourdine" style="margin-top:8px">'+
    'Un jeu ne compte que si le joueur y a marqué, d\'une façon ou d\'une autre : en jouant, '+
    'en suivant quelqu\'un ou en pariant juste.</div>';
}

function vueCeSoir(){
  if (!E.joueurs.length){
    return '<div class="carte"><div class="vide-etat"><strong>Personne autour de la table.</strong>'+
      'Ajoutez les personnes présentes dans l\'onglet Joueurs, puis choisissez vos jeux.'+
      '<div style="margin-top:18px"><button class="btn primaire" data-act="exemple">Soirée d\'exemple</button></div></div></div>';
  }

  var aveugle = estAveugle();
  var h = "", suite = "", alliances = "", apresPodium = false;

  if (aveugle){
    h += blocScelle();
  } else {
    var cl = classement();
    var tete = cl.length ? cl[0].total : 0;
    var mv = mouvements();
    var hc = horsCourse(cl);

    var ligne = function(r, i){
      var largeur = tete > 0 ? Math.max(0,(r.total/tete)*100) : 0;
      var d = mv ? (mv.rangAvant[r.joueur.id] - (i+1)) : null;
      var ecart = i === 0 ? null : arrondir(tete - r.total);
      return '<div class="ligne-classement'+(i===0 && r.total>0?' tete':'')+(hc[r.joueur.id]?' horscourse':'')+'">'+
        '<div class="jauge" style="width:'+largeur+'%"></div>'+
        '<span class="place chiffre">'+(i+1)+'</span>'+ jeton(r.joueur.id)+
        '<span class="bloc-nom"><span class="nom">'+esc(r.joueur.nom)+'</span><span class="sous">'+ badgeDelta(d)+
          (ecart !== null && ecart > 0 ? '<span class="chiffre">&#8722;'+fmt(ecart)+' du meneur</span>' : '')+
          (r.departage ? '<span class="motif-departage">devance '+esc(r.departage.sur)+' '+esc(r.departage.long)+'</span>' : '')+
          (hc[r.joueur.id] ? '<span class="pastille horscourse">hors course</span>' : '')+
        '</span></span><span class="total">'+fmt(r.total)+'</span></div>';
    };

    // Le podium n'a de sens qu'une fois des points marqués : avant, tout le
    // monde est à zéro et l'ordre n'est qu'alphabétique. Trois marches au
    // plus, deux s'il n'y a que deux joueurs ; les autres suivent en liste.
    var marches = (tete > 0 && cl.length >= 2) ? Math.min(3, cl.length) : 0;
    var lignes = cl.map(ligne);

    if (marches)
      h += entete("Ce soir", "Qui mène.")+
           '<div class="podium n'+marches+'">'+lignes.slice(0, marches).join("")+'</div>';

    var reste = lignes.slice(marches).join("");
    var notes = "";
    if (mv) notes += 'Les flèches montrent le mouvement provoqué par <strong style="color:var(--texte)">'+esc(mv.epreuve.nom)+'</strong>. ';
    var restePts = pointsRestants();
    if (restePts > 0 && E.epreuves.some(function(x){ return calculerEpreuve(x).classee; }))
      notes += 'Il reste au maximum '+fmt(restePts)+' points à distribuer.';
    if (notes) notes = '<div class="petit sourdine" style="margin:6px 0 4px">'+notes+'</div>';

    // Sans podium, la liste est le classement : elle porte le titre.
    // Avec podium, elle n'en est que la suite. Et sans personne derrière
    // les marches, pas de colonne du tout : les notes se rangent dessous
    // et les alliances prennent la largeur.
    apresPodium = marches > 0;
    if (!marches) suite = entete("Ce soir", "Qui mène.") + reste + notes;
    else if (reste) suite = entete("La suite", "Qui s'accroche.") + reste + notes;
    else h += notes;
  }

  // Cercles d'équipe : ne révèlent aucun total, visibles même sous sceau.
  if (E.reglages.plafondActif && Number(E.reglages.plafondPartenaires) > 0){
    alliances += entete("Alliances", "Qui suit qui.");
    alliances += '<div class="carte mince petit sourdine" style="margin-bottom:10px">Chaque joueur peut faire équipe avec '+
      esc(E.reglages.plafondPartenaires)+' personne'+(E.reglages.plafondPartenaires>1?'s':'')+' au maximum ce soir'+
      (E.reglages.plafondBidirectionnel ? ' — porter quelqu\'un consomme un lien des deux côtés.' : '.')+'</div>';
    alliances += E.joueurs.slice().sort(function(a,b){ return a.nom.localeCompare(b.nom,"fr"); }).map(function(j){
      var p = partenairesDe(j.id);
      var libres = Math.max(0, Number(E.reglages.plafondPartenaires) - p.length);
      return '<div class="carte mince rangee" style="gap:10px">'+ jeton(j.id)+
        '<span style="font-weight:650;font-size:.89rem;min-width:78px">'+esc(j.nom)+'</span>'+
        '<span class="cercle pousse">'+
          p.map(function(x){ return '<span class="lien">'+jeton(x)+esc(nomDe(x))+'</span>'; }).join("")+
          new Array(libres+1).join('<span class="encoche"></span>')+
          (p.length===0 && libres===0 ? '<span class="petit sourdine">aucun lien</span>' : '')+
        '</span></div>';
    }).join("");
  }

  h += blocPrix();

  // Côte à côte sur grand écran quand les deux existent ; sinon chacun
  // prend la largeur qu'il trouve.
  var bloc = suite ? '<div class="bloc-suite'+(apresPodium ? ' apres-podium' : '')+'">'+suite+'</div>' : '';
  if (suite && alliances)
    h += '<div class="cote-a-cote">'+bloc+'<div class="bloc-alliances">'+alliances+'</div></div>';
  else
    h += bloc + alliances;

  var fs = faitsSaillants();
  if (fs.length){
    h += entete("Les moments", "Ce qui restera.")+'<div class="faits">'+
      fs.map(function(f){
        return '<div class="fait '+f.ton+'"><span class="etiq">'+esc(f.etiq)+'</span>'+
          '<div class="v">'+esc(f.v)+'</div><div class="q">'+esc(f.q)+'</div><div class="d">'+esc(f.d)+'</div></div>';
      }).join("")+'</div>';
  }

  var jouees = E.epreuves.filter(function(x){ return calculerEpreuve(x).classee; });
  if (jouees.length && !aveugle){
    var cl2 = classement();
    h += entete("Le détail", "Jeu par jeu.");
    h += '<div class="defile"><table class="matrice"><thead><tr><th>Joueur</th>'+
      jouees.map(function(x){
        return '<th>'+esc(x.nom)+(fois(x)?' <span class="sourdine">'+fois(x)+'</span>':'')+'</th>';
      }).join("")+'<th>Total</th></tr></thead><tbody>'+
      cl2.map(function(r){
        return '<tr><td>'+esc(r.joueur.nom)+'</td>'+
          jouees.map(function(x){
            var d = r.detail[x.id];
            if (!d || d.pts === null) return '<td class="val vide">&middot;</td>';
            var suit = d.role === "suit";
            return '<td class="val'+(suit?' herite':'')+'" title="'+(suit?'Hérité de '+esc(nomDe(d.porteur)):'')+'">'+
              (suit?'&#8627;':'')+fmt(d.pts)+'</td>';
          }).join("")+'<td class="val tot">'+fmt(r.total)+'</td></tr>';
      }).join("")+'</tbody></table></div>'+
      '<div class="petit sourdine" style="margin-top:8px">&#8627; = points hérités d\'un porteur.</div>';
  }

  h += '<div class="carte" style="margin-top:16px"><div class="rangee" style="gap:9px;flex-wrap:wrap">'+
    '<button class="btn primaire" data-act="recap">Récapitulatif partageable</button>'+
    (prixPossibles() && epreuvesRestantes() > 0
      ? '<button class="btn" data-act="prix-remettre">'+(E.prixRemis ? 'Reprendre la soirée' : 'Remettre les prix maintenant')+'</button>' : '')+
    '<button class="btn" data-act="archiver">Clore et archiver la soirée</button></div>'+
    '<div class="petit sourdine" style="margin-top:9px">L\'archivage verse le classement dans la ligue, '+
    'puis efface les résultats en gardant les joueurs et les jeux pour la prochaine fois.</div></div>';
  return h;
}

function vueLigue(){
  var arch = lireArchives();
  var L = ligue(true);
  if (!L.length){
    return '<div class="carte"><div class="vide-etat"><strong>Aucune soirée archivée.</strong>'+
      'Archivez une première soirée depuis l\'onglet « Ce soir » et le cumul démarrera ici.</div></div>';
  }
  var tete = L[0].total;
  var h = entete("La ligue", "Le cumul des soirées.");
  h += '<div class="carte mince petit sourdine" style="margin-bottom:10px">'+
    arch.length+' soirée'+(arch.length>1?'s':'')+' archivée'+(arch.length>1?'s':'')+
    ', plus celle en cours. Le cumul se fait par nom : gardez les mêmes orthographes d\'une fois à l\'autre.</div>';

  h += L.map(function(r,i){
    var largeur = tete > 0 ? Math.max(0,(r.total/tete)*100) : 0;
    return '<div class="ligne-classement'+(i===0?' tete':'')+'">'+
      '<div class="jauge" style="width:'+largeur+'%"></div>'+
      '<span class="place chiffre">'+(i+1)+'</span>'+
      '<span class="bloc-nom"><span class="nom">'+esc(r.nom)+'</span><span class="sous">'+
        '<span class="chiffre">'+r.soirees+' soirée'+(r.soirees>1?'s':'')+'</span>'+
        (r.victoires ? '<span class="chiffre" style="color:var(--encre)">'+r.victoires+' victoire'+(r.victoires>1?'s':'')+'</span>' : '')+
        (r.podiums ? '<span class="chiffre">'+r.podiums+' podium'+(r.podiums>1?'s':'')+'</span>' : '')+
      '</span></span><span class="total">'+fmt(r.total)+'</span></div>';
  }).join("");

  if (arch.length){
    h += entete("Les archives", "Ce qu'on a déjà joué.");
    h += arch.map(function(s){
      return '<div class="carte mince rangee" style="gap:10px">'+
        '<div style="flex:1;min-width:0"><div style="font-weight:650;font-size:.9rem">'+esc(s.nom)+'</div>'+
        '<div class="petit sourdine">'+esc(s.date)+' &middot; '+s.nbJeux+' jeu'+(s.nbJeux>1?'x':'')+
        ' &middot; vainqueur : '+esc(s.classement[0] ? s.classement[0].nom : "—")+'</div>'+
        (Array.isArray(s.prix) && s.prix.length ? '<div class="petit sourdine">'+s.prix.map(function(p){ return esc(p.nom)+' : '+esc(p.qui); }).join(" &middot; ")+'</div>' : '')+'</div>'+
        '<button class="btn mini danger" data-act="archive-retire" data-a="'+s.id+'">Retirer</button></div>';
    }).join("");
  }
  return h;
}

/* ---------- Vue : déroulement ---------- */
function vueDeroulement(){
  if (!E.epreuves.length)
    return '<div class="carte"><div class="vide-etat"><strong>Rien au programme.</strong>'+
      'Choisissez vos jeux dans l\'onglet Jeux. Chacun devient une manche notée séparément.</div></div>';
  var ouvert = jeuActif();
  var h = E.epreuves.length > 1
    ? '<div class="petit sourdine" style="margin:0 0 11px">Touchez un jeu replié pour l\'ouvrir.</div>' : '';
  return blocDefisRecus() + h + E.epreuves.map(function(x){
    return x.id === ouvert ? carteJeu(x) : carteJeuRepliee(x);
  }).join("") + blocLancerDefi();
}

// Les défis qui attendent une réponse. Ils n'apparaissent qu'ici et sur les
// deux téléphones concernés : la télé n'annonce que ceux qui sont relevés.
function blocDefisRecus(){
  return defisEnAttente().map(function(d){
    return '<div class="carte defi-recu"><div class="rangee">'+jeton(d.de)+'<span style="flex:1;min-width:0"><strong>'+esc(nomDe(d.de))+'</strong> défie <strong>'+
      esc(nomDe(d.a))+'</strong> : '+esc(d.jeu)+'</span>'+jeton(d.a)+'</div>'+
      '<div class="rangee" style="gap:8px;margin-top:11px;flex-wrap:wrap">'+
      '<button class="btn primaire" data-act="defi-oui" data-d="'+d.id+'">'+esc(nomDe(d.a))+' accepte</button>'+
      '<button class="btn" data-act="defi-non" data-d="'+d.id+'">Pas cette fois</button>'+
      '<button class="btn lien" data-act="defi-retirer" data-d="'+d.id+'">Retirer le défi</button></div></div>';
  }).join("") + (motifDefi && !brouillonDefi ? '<div class="avis grave" role="alert">'+esc(motifDefi)+'</div>' : '');
}
function blocLancerDefi(){
  if (E.joueurs.length < 2) return "";
  var ferme = defisFermes();
  if (ferme) return '<div class="petit sourdine" style="margin-top:14px">'+esc(ferme)+'</div>';
  if (!brouillonDefi)
    return '<button class="btn" style="margin-top:6px" data-act="defi-ouvrir">Lancer un défi</button>';
  function liste(cle, vide, options){
    return '<select data-act="defi-champ" data-k="'+cle+'" aria-label="'+vide+'"><option value="">'+vide+'</option>'+options.map(function(o){
      return '<option value="'+esc(o[0])+'"'+(brouillonDefi[cle]===o[0]?' selected':'')+'>'+esc(o[1])+'</option>'; }).join("")+'</select>';
  }
  var gens = E.joueurs.map(function(j){ return [j.id, j.nom]; });
  return '<div class="carte" style="margin-top:14px"><div class="etiq" style="margin-bottom:9px">Lancer un défi</div><div class="trois-choix">'+
    liste("de", "Qui défie ?", gens)+liste("a", "Défie qui ?", gens.filter(function(g){ return g[0] !== brouillonDefi.de; }))+
    liste("jeu", "À quel jeu ?", jeuxDefiables().map(function(g){ return [g.nom, g.nom]; }))+'</div>'+
    (motifDefi ? '<div class="petit" role="alert" style="color:var(--alerte);margin-top:9px">'+esc(motifDefi)+'</div>' : '')+
    '<div class="rangee" style="gap:9px;margin-top:12px"><button class="btn primaire" data-act="defi-lancer">Lancer</button>'+
    '<button class="btn lien" data-act="defi-ouvrir">Annuler</button></div>'+
    '<div class="petit sourdine" style="margin-top:9px">Le duel vaut la moitié d\'un jeu et passe juste après la partie en cours. Deux défis lancés par personne et par soirée.</div></div>';
}

function blocPrix(){
  var l = lesPrix();
  if (!l.length) return "";
  return entete("Les prix", "Qui a fait la soirée.")+'<div class="faits">'+l.map(function(p){
    return '<div class="fait prix '+p.ton+'"><span class="sceau-prix">'+svgIcone("trophee", 22)+'</span><span class="etiq">'+esc(p.nom)+'</span>'+
      '<div class="q">'+p.qui.map(function(j){ return jeton(j); }).join("")+' '+esc(nomsPrix(p))+'</div><div class="d">'+esc(p.d)+'</div></div>';
  }).join("")+'</div>';
}

function resumeInscrits(x){
  var n = Object.keys(x.affiliations).length;
  return pluriel(x.participants.length, aEstrades(x) ? "joueur" : "inscrit")+', '+
         (aEstrades(x) ? n+' dans les estrades' : pluriel(n, "affilié"));
}

// Ce qu'un jeu replié dit de lui en une ligne : assez pour le reconnaître
// sans l'ouvrir.
function resumeJeu(x){
  if (x.statut === "a_venir" && x.defi) return esc(affiche(x));
  if (x.statut === "a_venir")
    return x.envies.length ? pluriel(x.envies.length, "intéressé")+" déjà" : "Déclarations pas encore ouvertes";
  if (x.statut === "declarations") return resumeInscrits(x);
  var p = podium(x, 1);
  if (p.length) return nomDe(p[0].jid)+' en tête &middot; '+fmt(p[0].v.pts)+' pts';
  return "Aucun rang saisi";
}

function carteJeuRepliee(x){
  return '<button class="carte jeu-replie" data-act="deployer-jeu" data-ep="'+x.id+'" aria-expanded="false">'+
    blason(x, 18, 'mini')+
    '<span class="t"><b>'+esc(x.nom)+'</b><span class="petit sourdine">'+resumeJeu(x)+'</span></span>'+
    '<span class="pastille etat '+x.statut+'">'+LIB_STATUT[x.statut]+'</span>'+
    '<span class="chevron" aria-hidden="true">&#9662;</span></button>';
}

function carteJeu(x){
  var res = calculerEpreuve(x);
  var nbM = (x.manches||[]).length;

  var h = '<div class="carte" id="jeu-'+x.id+'"><div class="rangee" style="margin-bottom:12px;gap:11px">'+
    blason(x, 20, 'mini')+
    '<div style="flex:1;min-width:0"><div style="font-weight:700">'+esc(x.nom)+'</div>'+
    '<div class="petit sourdine">'+(x.mode==="manuel"?"Barème manuel":"Barème automatique")+
      (fois(x)?" &middot; poids "+fois(x):"")+
      (nbM>1 ? " &middot; "+(x.cumul==="moyenne"?"moyenne":"somme")+" de "+nbM+" manches" : "")+
      (E.reglages.chronoActif && x.debutA ? ' &middot; <span data-chrono="'+x.id+'">'+chronoTexte(x)+'</span>' : '')+
    '</div></div>'+
    '<span class="pastille etat '+x.statut+'">'+LIB_STATUT[x.statut]+'</span></div>';

  if (x.statut === "a_venir"){
    if (x.defi)
      return h + '<p style="margin:0 0 13px"><strong>'+esc(affiche(x))+'.</strong> Ouvrez les déclarations : le salon choisira son camp. '+
        '<span class="sourdine">Un défi vaut la moitié d\'un jeu.</span></p>'+
        '<button class="btn primaire" data-act="statut" data-ep="'+x.id+'" data-val="declarations">Ouvrir les déclarations</button></div>';
    return h + (E.joueurs.length ? '<div class="etiq" style="margin-bottom:8px">Qui veut jouer ?</div>'+puces(x, "envie", x.envies)+(vientDailleurs(x) ? blocApport(x) : '') : '')+
      '<p class="petit sourdine" style="margin:0 0 13px">Ils seront inscrits d\'office à l\'ouverture'+
        (Number(x.places) && x.envies.length > Number(x.places) ? ', les '+x.places+' premiers seulement : ce jeu a '+x.places+' places' : '')+
        '. Les camps et les paris se choisissent ensuite.</p>'+
      '<button class="btn primaire" data-act="statut" data-ep="'+x.id+'" data-val="declarations">Ouvrir les déclarations</button></div>';
  }

  if (x.statut === "declarations"){
    var estrades = aEstrades(x);
    h += estrades
      ? '<div class="avis">'+(placesLibres(x) ? 'Il manque '+pluriel(placesLibres(x), "joueur")+'. ' : '')+
        'Les autres sont dans les estrades : chacun choisit <strong>qui il encourage</strong> et touchera exactement ses points. '+
        'Une fois le jeu lancé, tout est figé. <button class="btn lien" data-act="fermer-estrades" data-ep="'+x.id+'">Laisser jouer plus de monde</button></div>'
      : '<div class="avis">Les affiliations et les paris se déclarent <strong>maintenant</strong>, avant que la partie commence. '+
        'Une fois le jeu lancé, tout est figé.</div>';
    h += '<div class="pile">' + E.joueurs.map(function(j){ return carteDeclaration(x, j); }).join("") + '</div>';
    var sans = E.joueurs.filter(function(j){ return roleDans(x, j.id) === "absent" && !x.paris[j.id]; });
    if (sans.length && E.reglages.affiliationObligatoire)
      h += '<div class="avis grave" style="margin-top:13px">'+(estrades ? 'N\'ont pas choisi qui encourager : ' : 'Sans camp ni pari : ')+
           sans.map(function(j){ return esc(j.nom); }).join(", ")+'. Ces joueurs marqueront 0 pour ce jeu.</div>';
    if (estradesASuggerer(x))
      h += '<div class="avis info" style="margin-top:13px">Ils ne sont que '+(x.participants.length===2?'deux':'trois')+' à jouer. '+
        'Ouvrez les estrades : chacun choisit qui il encourage et touche ses points, sans limite de places ni de coéquipiers. '+
        '<button class="btn mini" style="margin-top:9px" data-act="ouvrir-estrades" data-ep="'+x.id+'">Ouvrir les estrades</button></div>';
    return h + '<div class="rangee" style="gap:9px;margin-top:14px;flex-wrap:wrap">'+
      '<button class="btn primaire" data-act="lancer" data-ep="'+x.id+'"'+(x.participants.length<(estrades?2:1)?' disabled':'')+'>Verrouiller et lancer</button>'+
      '<button class="btn lien" data-act="statut" data-ep="'+x.id+'" data-val="a_venir">Rouvrir la préparation</button></div></div>';
  }

  // Manches
  var iM = indexManche(x);
  var m = x.manches[iM];
  if (nbM > 1 || x.statut === "en_jeu"){
    h += '<div class="manches">' + x.manches.map(function(mm, k){
      return '<button class="manche" data-act="manche" data-ep="'+x.id+'" data-k="'+k+'" aria-pressed="'+(k===iM)+'">'+
        'Manche '+(k+1)+(mancheClassee(mm)?' <span class="ok">&#10003;</span>':'')+'</button>';
    }).join("") +
    (x.statut === "en_jeu"
      ? '<button class="manche ajout" data-act="manche-plus" data-ep="'+x.id+'">+ Manche</button>'+
        (nbM>1 ? '<button class="manche ajout" data-act="manche-moins" data-ep="'+x.id+'" data-k="'+iM+'">&#8722; Retirer</button>' : '')
      : '') + '</div>';
  }

  var parts = x.participants.slice().sort(function(a,b){
    var ra = m.rangs[a]||99, rb = m.rangs[b]||99;
    return ra - rb || nomDe(a).localeCompare(nomDe(b),"fr");
  });
  var N = parts.filter(function(p){ return m.rangs[p] > 0; }).length;

  h += '<div class="etiq" style="margin-bottom:8px">Ordre d\'arrivée &#8212; manche '+(iM+1)+' &#8212; touchez dans l\'ordre</div>';
  h += '<div class="pile">' + parts.map(function(p){
    var rang = m.rangs[p] || 0;
    var pts = res.parJoueur[p];
    var opts = ['<option value="0"'+(rang?"":" selected")+'>&#8212;</option>'];
    for (var r=1; r<=parts.length; r++) opts.push('<option value="'+r+'"'+(rang===r?" selected":"")+'>'+r+'</option>');
    return '<div class="rangee" style="gap:8px">'+
      '<button class="tuile-rang'+(rang?' classe':'')+'" data-act="rang-suivant" data-ep="'+x.id+'" data-j="'+p+'">'+
        '<span class="badge-rang'+(rang?'':' creux')+'">'+(rang||"&#8212;")+'</span>'+ jeton(p)+
        '<span class="nom">'+esc(nomDe(p))+'</span>'+
        (pts && pts.pts!==null ? '<span class="chiffre" style="color:var(--encre);font-weight:700">'+fmt(pts.pts)+'</span>':'')+
      '</button>'+
      '<select style="width:74px;flex:0 0 auto" data-act="rang-select" data-ep="'+x.id+'" data-j="'+p+'" '+
      'aria-label="Rang de '+esc(nomDe(p))+'">'+opts.join("")+'</select></div>';
  }).join("") + '</div>';

  var orphelins = porteursSansRang(x, res);
  if (orphelins.length){
    h += '<div class="avis grave" style="margin-top:13px"><strong>Un porteur sans rang.</strong> '+
      orphelins.map(function(o){
        return esc(nomDe(o.porteur))+' porte '+
               o.affilies.map(function(a){ return esc(nomDe(a)); }).join(", ");
      }).join(' &middot; ')+
      '. Tant qu\'il n\'est pas classé, ses affiliés ne marquent rien.</div>';
  }

  var suiveurs = Object.keys(x.affiliations);
  if (suiveurs.length){
    h += '<div class="etiq" style="margin:15px 0 8px">'+(aEstrades(x) ? 'Dans les estrades' : 'Affiliations verrouillées')+'</div><div class="pile">'+
      suiveurs.map(function(a){
        var pts = res.parJoueur[a];
        return '<div class="tuile-suiveur">'+jeton(a)+
          '<span style="flex:1;min-width:0;font-weight:600;font-size:.9rem">'+esc(nomDe(a))+
          ' <span class="sourdine">'+(aEstrades(x) ? 'encourage' : 'suit')+'</span> '+esc(nomDe(x.affiliations[a]))+'</span>'+
          (pts && pts.pts!==null ? '<span class="chiffre" style="color:var(--suit);font-weight:700">'+fmt(pts.pts)+'</span>':'')+
        '</div>';
      }).join("")+'</div>';
  }

  var parieurs = Object.keys(x.paris || {});
  if (parieurs.length && E.reglages.parisActifs && !aEstrades(x)){
    h += '<div class="etiq" style="margin:15px 0 8px">Paris de salon</div><div class="pile">'+
      parieurs.map(function(a){
        var v = res.parJoueur[a];
        var etat = !res.classee ? '' :
          (v && v.pariGagne ? '<span class="pastille jeu">gagné +'+fmt(v.gainPari)+'</span>' : '<span class="pastille absent">perdu</span>');
        return '<div class="tuile-suiveur paris">'+jeton(a)+
          '<span style="flex:1;min-width:0;font-weight:600;font-size:.9rem">'+esc(nomDe(a))+
          ' <span class="sourdine">mise sur</span> '+esc(nomDe(x.paris[a]))+'</span>'+etat+'</div>';
      }).join("")+'</div>';
  }

  h += '<div class="petit sourdine" style="margin-top:11px">'+N+' joueur'+(N>1?'s':'')+' classé'+(N>1?'s':'')+
       ' sur '+parts.length+' dans cette manche. Les égalités sont permises : donnez le même rang à deux joueurs.</div>';
  // Une fois la manche classée, clôturer est le geste suivant : la rangée
  // colle au bas de l'écran pour ne pas se mériter en redescendant toute la
  // liste des affiliations et des paris. Seul le geste principal flotte —
  // effacer et rouvrir sont des corrections qu'on va chercher exprès.
  var pret = x.statut === "en_jeu" && res.classee;
  var liens = '<button class="btn lien" data-act="manche-vider" data-ep="'+x.id+'" data-k="'+iM+'">Effacer cette manche</button>'+
              '<button class="btn lien" data-act="deverrouiller" data-ep="'+x.id+'">Rouvrir les déclarations</button>';

  h += '<div class="rangee actions-jeu'+(pret ? ' pret' : '')+'" style="gap:9px;margin-top:13px;flex-wrap:wrap">'+
    (x.statut === "en_jeu"
      ? '<button class="btn primaire" data-act="statut" data-ep="'+x.id+'" data-val="terminee"'+(res.classee?'':' disabled')+'>Clôturer le jeu</button>'
      : '<button class="btn" data-act="statut" data-ep="'+x.id+'" data-val="en_jeu">Corriger les résultats</button>')+
    (pret ? '' : liens)+'</div>';
  if (pret)
    h += '<div class="rangee" style="gap:9px;margin-top:9px;flex-wrap:wrap">'+liens+'</div>';
  return h + '</div>';
}

function carteDeclaration(x, j){
  var role = roleDans(x, j.id);
  var pari = x.paris[j.id];
  var ouvertPorteur = panneauOuvert && panneauOuvert.type==="porteur" && panneauOuvert.ep===x.id && panneauOuvert.j===j.id;
  var ouvertPari    = panneauOuvert && panneauOuvert.type==="pari"    && panneauOuvert.ep===x.id && panneauOuvert.j===j.id;

  var estrades = aEstrades(x);
  var etat;
  if (role === "suit") etat = '<span class="pastille suit">'+(estrades ? 'encourage ' : 'suit ')+esc(nomDe(x.affiliations[j.id]))+'</span>';
  else if (role === "joue"){
    var n = 0;
    Object.keys(x.affiliations).forEach(function(k){ if (x.affiliations[k] === j.id) n++; });
    var cap = (!estrades && E.reglages.capaciteActive && Number(E.reglages.capaciteAffilies) > 0) ? Number(E.reglages.capaciteAffilies) : null;
    etat = '<span class="pastille jeu">joue'+(n ? (estrades ? ' &middot; '+pluriel(n, "partisan") : ' &middot; porte '+n+(cap?'/'+cap:'')) : '')+'</span>';
  } else etat = '<span class="pastille absent">sans camp</span>';
  if (pari && E.reglages.parisActifs) etat += ' <span class="pastille parie">mise sur '+esc(nomDe(pari))+'</span>';

  var h = '<div class="carte-joueur '+(role==="joue"?"joue":(role==="suit"?"suit":""))+'">'+
    '<div class="rangee" style="gap:10px;margin-bottom:10px;flex-wrap:wrap">'+ jeton(j.id)+
    '<span style="font-weight:700;font-size:.93rem;flex:1;min-width:0">'+esc(j.nom)+'</span>'+etat+'</div>';

  if (estrades){
    // Deux ou trois noms : on les montre tous, un geste suffit. Personne
    // n'a à ouvrir une liste pour dire « moi, c'est Ariane ».
    var camps = role === "joue" ? [] : x.participants;
    var joue = role === "joue" || placesLibres(x) > 0;
    h += '<div class="trio" style="grid-template-columns:repeat('+Math.max(1, camps.length + (joue ? 1 : 0))+',1fr)">'+
      (joue ? '<button class="'+(role==="joue"?"on-joue":"")+'" data-act="declare-joue" data-ep="'+x.id+'" data-j="'+j.id+'">Joue</button>' : '')+
      camps.map(function(p){
        return '<button class="'+(x.affiliations[j.id]===p?"on-suit":"")+'" data-act="choisir-porteur" data-ep="'+x.id+'" data-j="'+j.id+'" data-p="'+p+'" '+
          'aria-label="'+esc(j.nom)+' encourage '+esc(nomDe(p))+'">'+jeton(p)+'<span class="tronque">'+esc(nomDe(p))+'</span></button>'; }).join("")+'</div>';
  } else h += '<div class="trio">'+
    '<button class="'+(role==="joue"?"on-joue":"")+'" data-act="declare-joue" data-ep="'+x.id+'" data-j="'+j.id+'">Joue</button>'+
    '<button class="'+(role==="suit"||ouvertPorteur?"on-suit":"")+'" data-act="ouvrir-porteur" data-ep="'+x.id+'" data-j="'+j.id+'">'+
      (role==="suit"?"Suit &#9662;":"Suit")+'</button>'+
    (E.reglages.parisActifs
      ? '<button class="'+(pari||ouvertPari?"on-parie":"")+'" data-act="ouvrir-pari" data-ep="'+x.id+'" data-j="'+j.id+'">'+
        (pari?"Parie &#9662;":"Parie")+'</button>'
      : '<button disabled>Parie</button>')+
    '</div>';

  if (role !== "absent" || pari)
    h += '<div style="margin-top:9px"><button class="btn lien" data-act="declare-vide" data-ep="'+x.id+'" data-j="'+j.id+'">Effacer ses choix</button></div>';

  if (ouvertPorteur){
    var porteurs = porteursPossibles(x, j.id);
    h += '<div class="choix-liste">';
    if (!porteurs.length){
      h += '<span class="petit sourdine">Personne ne joue encore ce jeu. Inscrivez d\'abord un participant.</span>'+
           '<button class="puce-choix puce-annule" data-act="fermer-panneau">Fermer</button>';
    } else {
      h += porteurs.map(function(p){
        var actuel = x.affiliations[j.id] === p.id;
        var bloque = p.blocage && !actuel;
        return '<button class="puce-choix'+(actuel?' actuel':'')+(bloque?' bloque':'')+'" '+
          'data-act="'+(bloque?'porteur-refus':'choisir-porteur')+'" data-ep="'+x.id+'" data-j="'+j.id+'" data-p="'+p.id+'"'+
          (bloque?' title="'+esc(p.blocage.texte)+'"':'')+'>'+ jeton(p.id)+esc(p.nom)+
          (bloque ? '<span class="motif">'+esc(p.blocage.court)+'</span>' : '')+'</button>';
      }).join("") + '<button class="puce-choix puce-annule" data-act="fermer-panneau">Annuler</button>';
    }
    h += '</div>';
  }
  if (motifRefus && motifRefus.ep === x.id && motifRefus.j === j.id)
    h += '<div class="petit" role="alert" style="color:var(--alerte);margin-top:9px">'+esc(motifRefus.texte)+'</div>';

  if (ouvertPari){
    var mises = misesPossibles(x, j.id);
    h += '<div class="choix-liste paris">';
    if (!mises.length){
      h += '<span class="petit sourdine">Personne ne joue encore ce jeu. Inscrivez d\'abord un participant.</span>'+
           '<button class="puce-choix puce-annule" data-act="fermer-panneau">Fermer</button>';
    } else {
      h += '<span class="petit sourdine" style="width:100%;margin-bottom:2px">Qui va gagner ce jeu ? '+
           'Bon pronostic = +'+fmt(E.reglages.gainPari)+' points.</span>';
      h += mises.map(function(p){
        return '<button class="puce-choix'+(x.paris[j.id]===p.id?' actuel':'')+'" data-act="choisir-pari" '+
          'data-ep="'+x.id+'" data-j="'+j.id+'" data-p="'+p.id+'">'+ jeton(p.id)+esc(p.nom)+'</button>';
      }).join("") +
      (x.paris[j.id] ? '<button class="puce-choix puce-annule" data-act="annuler-pari" data-ep="'+x.id+'" data-j="'+j.id+'">Retirer la mise</button>' : '')+
      '<button class="puce-choix puce-annule" data-act="fermer-panneau">Annuler</button>';
    }
    h += '</div>';
  }
  return h + '</div>';
}

function chronoTexte(x){
  if (!x.debutA) return "";
  var fin = x.finA || Date.now();
  return dureeTexte(fin - x.debutA) + (x.finA ? "" : " en cours");
}

/* ---------- Vue : joueurs ---------- */
function vueJoueurs(){
  var relie = HOTE && direct.adresse;
  var h = entete("Autour de la table", "Qui est là.", relie
    ? (LIGNE ? "Chacun s'inscrit par l'invitation, ou vise le code à côté de son nom. Ensuite, il choisit ses parties et suit son score lui-même."
             : "Chacun vise son code avec l'appareil photo de son téléphone : il choisit ses parties et suit son score lui-même.")
    : null) + blocInvitation();
  h += '<div class="carte"><div class="rangee" style="gap:9px">'+
    '<input type="text" id="nouveau-joueur" data-focus="nouveau-joueur" placeholder="Nom du joueur" autocomplete="off">'+
    '<button class="btn primaire" data-act="joueur-ajoute" style="flex:0 0 auto">Ajouter</button></div></div>';
  if (!E.joueurs.length)
    return h + '<div class="carte"><div class="vide-etat"><strong>Personne autour de la table.</strong>Ajoutez au moins deux personnes pour commencer.'+
      '<div style="margin-top:18px"><button class="btn" data-act="exemple">Soirée d\'exemple</button></div></div></div>'+blocTelephones();

  if (relie) h += blocTelephones();
  h += '<div class="fiches">'+E.joueurs.map(function(j){
    var la = estConnecte(j.id);
    return '<div class="carte fiche-joueur">'+
      (relie ? '<button class="code-joueur" data-act="montrer-code" data-j="'+j.id+'" aria-label="Agrandir le code de '+esc(j.nom)+'">'+
        qrSVG(urlJoueur(j.id), "Code de "+j.nom)+'</button>' : '')+
      '<div class="fiche-champs"><div class="rangee" style="gap:10px">'+
        '<input type="color" value="'+esc(j.couleur)+'" data-act="joueur-couleur" data-j="'+j.id+'" aria-label="Couleur de '+esc(j.nom)+'">'+
        '<input type="text" value="'+esc(j.nom)+'" data-act="joueur-nom" data-j="'+j.id+'" data-focus="jn-'+j.id+'" aria-label="Nom"></div>'+
      '<input type="text" value="'+esc(j.cri||"")+'" maxlength="'+LONGUEUR_CRI+'" data-act="joueur-cri" data-j="'+j.id+'" data-focus="jc-'+j.id+'" '+
        'placeholder="Cri de ralliement (facultatif)" aria-label="Cri de ralliement de '+esc(j.nom)+'">'+
      '<div class="rangee entre">'+(relie ? '<span class="presence'+(la?' la':'')+'">'+(la ? 'téléphone relié' : 'pas encore relié')+'</span>' : '<span></span>')+
        '<button class="btn mini danger" data-act="joueur-retire" data-j="'+j.id+'">Retirer</button></div></div></div>';
  }).join("")+'</div>';
  return relie ? h : h + blocTelephones();
}

// Où en est le lien, et quoi faire quand il manque. Chaque cas dit la suite.
function blocTelephones(){
  if (HOTE && lien.etat === "releve")
    return '<div class="avis grave"><strong>Une autre fenêtre tient la soirée.</strong> Celle-ci ne reçoit plus les téléphones. '+
      '<button class="btn mini" style="margin-top:9px" data-act="reprendre-main">Reprendre ici</button></div>';
  if (HOTE && lien.etat === "refuse")
    return '<div class="avis grave"><strong>Ce lien d\'organisateur n\'est plus bon.</strong> Ouvrez le nouveau dans ce navigateur. '+
      'En attendant, la soirée est gardée ici.</div>';
  if (HOTE && LIGNE && lien.etat === "coupe")
    return '<div class="avis grave"><strong>Le lien avec le serveur est coupé.</strong> Vérifiez Internet, et ne fermez pas cette page. '+
      'Continuez à pointer : tout est gardé ici et repartira dès que le lien revient.</div>';
  if (HOTE && lien.etat === "coupe")
    return '<div class="avis grave"><strong>Le lien avec les téléphones est coupé.</strong> La fenêtre noire de Tourneo s\'est-elle fermée ? '+
      'Relancez-la : tout reprend où c\'était, rien n\'est perdu.</div>';
  if (HOTE && lien.etat === "ok" && !direct.adresse)
    return '<div class="avis grave"><strong>Aucun réseau trouvé.</strong> Branchez cet ordinateur au Wi-Fi de la maison et les codes apparaîtront.</div>';
  if (HOTE && LIGNE) return "";
  if (HOTE){
    if (lien.adresses.length < 2) return "";
    return '<div class="carte mince"><label class="champ" style="margin:0"><span class="nom">Adresse de cet ordinateur</span>'+
      '<select data-act="adresse">'+lien.adresses.map(function(a){
        return '<option'+(direct.adresse.indexOf("//"+a+":") !== -1 ? ' selected' : '')+'>'+esc(a)+'</option>'; }).join("")+'</select>'+
      '<span class="aide">Si les codes n\'ouvrent rien, essayez l\'autre adresse.</span></label></div>';
  }
  return '<div class="carte"><div class="etiq" style="margin-bottom:7px">Chacun son téléphone</div>'+
    '<p class="petit" style="margin:0 0 8px">Un code peut apparaître à côté de chaque nom : on le vise avec l\'appareil photo, et on choisit soi-même ses parties, '+
    'qui on encourage, et on suit son score en direct.</p>'+
    '<p class="petit sourdine" style="margin:0">Fermez cette page et double-cliquez sur <strong>tourneo.bat</strong>, dans le dossier de Tourneo. '+
    'Si une soirée est déjà commencée ici, exportez-la d\'abord (Réglages &#8594; Exporter), puis importez-la là-bas.</p></div>';
}

/* ---------- Vue : réglages ---------- */
function vueReglages(){
  var R = E.reglages;
  var h = entete("Réglages", "Comment ça compte.",
    "Quinze paramètres, tous facultatifs. Posez une façon de jouer et n'y revenez plus, ou réglez tout au détail.");
  h += '<div class="carte"><label class="champ"><span class="nom">Nom du tournoi</span>'+
    '<input type="text" value="'+esc(E.nom)+'" data-act="r-nom" data-focus="r-nom"></label></div>';

  var actif = profilActif();
  h += '<h2 class="titre">Façon de jouer</h2><div class="carte">'+
    '<p class="petit sourdine" style="margin-top:0">Trois jeux de règles complets, qui se tiennent. '+
    'Choisissez-en un, ajustez le détail ensuite : rien n\'est verrouillé, et <strong>Annuler</strong> revient en arrière.</p>'+
    '<div class="profils">'+ PROFILS.map(function(p){
      return '<button class="profil'+(actif === p.cle ? ' actif' : '')+'" data-act="profil" data-p="'+esc(p.cle)+'" '+
        'aria-pressed="'+(actif === p.cle)+'"><b>'+esc(p.nom)+'</b><span>'+esc(p.note)+'</span></button>';
    }).join("")+'</div>'+
    '<p class="petit sourdine" style="margin-bottom:0">'+(actif
      ? 'Ils ne touchent que l\'affiliation, les paris et le suspense. Le barème, le chronomètre et les avertissements restent comme vous les avez laissés.'
      : 'Vos réglages ne correspondent à aucun des trois. C\'est très bien aussi — ils sont là pour dépanner, pas pour enfermer.')+
    '</p></div>';

  h += '<h2 class="titre">Barème automatique</h2><div class="carte">'+
    '<div class="avis info">Points d\'un jeu = <strong>base + étendue &#215; (N &#8722; rang) &#247; (N &#8722; 1)</strong>, '+
    'où N est le nombre de participants réels. Le premier touche toujours le maximum, le dernier toujours la base. '+
    'Un jeu à trois joueurs ne rapporte donc pas plus facilement qu\'un jeu à huit.</div>'+
    '<div class="duo">'+
      '<label class="champ"><span class="nom">Prime de participation (base)</span>'+
      '<input type="number" step="any" value="'+esc(R.ptsBase)+'" data-act="r-num" data-k="ptsBase" data-focus="r-ptsBase">'+
      '<span class="aide">Ce que touche le dernier classé.</span></label>'+
      '<label class="champ"><span class="nom">Étendue</span>'+
      '<input type="number" step="any" value="'+esc(R.ptsEtendue)+'" data-act="r-num" data-k="ptsEtendue" data-focus="r-ptsEtendue">'+
      '<span class="aide">Écart entre le dernier et le premier. Maximum = '+esc(Number(R.ptsBase)+Number(R.ptsEtendue))+'.</span></label></div>'+
    '<label class="bascule"><input type="checkbox" data-act="r-bool" data-k="pointsEntiers"'+(R.pointsEntiers?' checked':'')+'>'+
    '<span><strong>Arrondir aux points entiers</strong><br><span class="petit sourdine">Recommandé. '+
    'Sans arrondi, six participants donnent 10 / 8,4 / 6,8 / 5,2 / 3,6 / 2 &#8212; illisible sur un téléviseur.</span></span></label>'+
    '<label class="champ"><span class="nom">Décimales affichées</span>'+
    '<input type="number" min="0" max="3" step="1" value="'+esc(R.decimales)+'" data-act="r-num" data-k="decimales" data-focus="r-decimales">'+
    '<span class="aide">Passez à 1 si vous baissez le taux d\'héritage sous 100 %.</span></label></div>';

  h += '<h2 class="titre">Affiliation</h2><div class="carte">'+
    '<label class="champ"><span class="nom">Taux d\'héritage (%)</span>'+
    '<input type="number" min="0" max="200" step="5" value="'+esc(R.tauxHeritage)+'" data-act="r-num" data-k="tauxHeritage" data-focus="r-tauxHeritage">'+
    '<span class="aide">Part des points du porteur que reçoit l\'affilié. À 100 %, suivre quelqu\'un rapporte autant que de jouer soi-même '+
    '&#8212; c\'est la capacité d\'accueil qui devient le seul frein.</span></label>'+
    '<label class="champ"><span class="nom">Bonus au porteur</span>'+
    '<input type="number" step="any" value="'+esc(R.bonusPorteur)+'" data-act="r-num" data-k="bonusPorteur" data-focus="r-bonusPorteur">'+
    '<span class="aide">Points accordés au porteur pour chaque affilié accueilli.</span></label><hr class="sep">'+
    '<label class="bascule"><input type="checkbox" data-act="r-bool" data-k="capaciteActive"'+(R.capaciteActive?' checked':'')+'>'+
    '<span><strong>Limiter le nombre d\'affiliés par porteur</strong><br><span class="petit sourdine">'+
    'Empêche tout le monde de se ranger derrière le meilleur joueur d\'un jeu.</span></span></label>'+
    (R.capaciteActive ? '<label class="champ"><span class="nom">Affiliés maximum par porteur, par jeu</span>'+
      '<input type="number" min="0" step="1" value="'+esc(R.capaciteAffilies)+'" data-act="r-num" data-k="capaciteAffilies" data-focus="r-capaciteAffilies">'+
      '<span class="aide">0 = illimité.</span></label>' : '')+'<hr class="sep">'+
    '<label class="bascule"><input type="checkbox" data-act="r-bool" data-k="plafondActif"'+(R.plafondActif?' checked':'')+'>'+
    '<span><strong>Plafonner le cercle d\'équipe</strong><br><span class="petit sourdine">'+
    'Limite le nombre de personnes distinctes avec qui on peut faire équipe dans la soirée. Force les noyaux à se former.</span></span></label>'+
    (R.plafondActif ? '<label class="champ"><span class="nom">Coéquipiers distincts maximum</span>'+
      '<input type="number" min="0" step="1" value="'+esc(R.plafondPartenaires)+'" data-act="r-num" data-k="plafondPartenaires" data-focus="r-plafondPartenaires">'+
      '<span class="aide">0 = illimité.</span></label>'+
      '<label class="bascule"><input type="checkbox" data-act="r-bool" data-k="plafondBidirectionnel"'+(R.plafondBidirectionnel?' checked':'')+'>'+
      '<span><strong>Compter les liens dans les deux sens</strong><br><span class="petit sourdine">'+
      'Activé : porter quelqu\'un consomme un lien chez le porteur aussi.</span></span></label>' : '')+'<hr class="sep">'+
    '<label class="bascule"><input type="checkbox" data-act="r-bool" data-k="affiliationObligatoire"'+(R.affiliationObligatoire?' checked':'')+'>'+
    '<span><strong>Signaler les joueurs sans camp</strong><br><span class="petit sourdine">'+
    'Avertit avant de lancer si quelqu\'un ne joue, ne suit ni ne parie.</span></span></label></div>';

  h += '<h2 class="titre">Départage</h2><div class="carte">'+
    '<div class="avis">En cas d\'égalité de points, l\'ordre se décide dans cet ordre : '+
    '<strong>jeux gagnés</strong>, puis <strong>meilleure manche</strong>, puis <strong>nombre de jeux disputés</strong>. '+
    'Le motif s\'affiche à côté du joueur, pour que personne ne croie à un tri au hasard. '+
    'Si tout est identique, l\'application le dit franchement plutôt que de trancher en silence.</div></div>';

  h += '<h2 class="titre">Paris de salon</h2><div class="carte">'+
    '<label class="bascule"><input type="checkbox" data-act="r-bool" data-k="parisActifs"'+(R.parisActifs?' checked':'')+'>'+
    '<span><strong>Activer les paris</strong><br><span class="petit sourdine">'+
    'Avant chaque jeu, n\'importe qui peut miser sur le vainqueur &#8212; y compris un joueur qui participe, tant qu\'il ne mise pas sur lui-même. '+
    'Ça donne quelque chose à faire aux spectateurs.</span></span></label>'+
    (R.parisActifs ? '<label class="champ"><span class="nom">Points d\'un bon pronostic</span>'+
      '<input type="number" step="any" min="0" value="'+esc(R.gainPari)+'" data-act="r-num" data-k="gainPari" data-focus="r-gainPari">'+
      '<span class="aide">Versés tels quels, sans pondération par le poids du jeu.</span></label>' : '')+'</div>';

  h += '<h2 class="titre">Suspense</h2><div class="carte">'+
    '<label class="bascule"><input type="checkbox" data-act="r-bool" data-k="aveugleActif"'+(R.aveugleActif?' checked':'')+'>'+
    '<span><strong>Sceller le classement en fin de soirée</strong><br><span class="petit sourdine">'+
    'Les points continuent d\'être comptés, mais le classement général disparaît des écrans jusqu\'à la révélation.</span></span></label>'+
    (R.aveugleActif ? '<label class="champ"><span class="nom">Sceller pendant les derniers jeux</span>'+
      '<input type="number" min="1" max="9" step="1" value="'+esc(R.aveugleDernieres)+'" data-act="r-num" data-k="aveugleDernieres" data-focus="r-aveugleDernieres">'+
      '<span class="aide">Le sceau s\'active quand il ne reste plus que ce nombre de jeux.</span></label>' : '')+
    (E.aveugleLeve ? '<div class="petit sourdine">Le sceau a été brisé pour cette soirée. '+
      '<button class="btn lien" data-act="resceller">Le remettre</button></div>' : '')+'</div>';

  h += '<h2 class="titre">Chronomètre</h2><div class="carte">'+
    '<label class="bascule"><input type="checkbox" data-act="r-bool" data-k="chronoActif"'+(R.chronoActif?' checked':'')+'>'+
    '<span><strong>Mesurer la durée de chaque jeu</strong><br><span class="petit sourdine">'+
    'Optionnel. Démarre au lancement, s\'arrête à la clôture. Sert surtout à corriger les poids d\'une soirée à l\'autre.</span></span></label></div>';

  h += blocAcces() + '<h2 class="titre">Données</h2><div class="carte">'+
    '<p class="petit sourdine" style="margin-top:0">'+(Stockage.dispo
      ? (LIGNE ? 'Tout est enregistré dans ce navigateur et sur votre serveur. Pour reprendre la soirée sur un autre appareil, entrez-y par votre mot de passe ou votre lien d\'organisateur. '+
                 'Gardez ce lien pour vous : quiconque l\'a peut tenir la soirée.'
               : 'Tout est enregistré dans ce navigateur au fil de la saisie. Exportez avant de changer d\'appareil.')
      : 'La sauvegarde locale est bloquée ici. Exportez régulièrement, ou téléchargez ce fichier et ouvrez-le directement.')+'</p>'+
    '<div class="rangee" style="gap:9px;flex-wrap:wrap">'+
      '<button class="btn" data-act="exporte">Exporter en JSON</button>'+
      '<button class="btn" data-act="importe">Importer un fichier</button>'+
      '<button class="btn danger pousse" data-act="reinit">Tout effacer</button></div>'+
    (LIGNE && HOTE ? '<hr class="sep"><div class="rangee" style="gap:9px;flex-wrap:wrap">'+
      '<button class="btn" data-act="copier" data-v="organisateur">Copier mon lien d\'organisateur</button>'+
      '<button class="btn pousse" data-act="quitter-appareil">Oublier la soirée sur cet appareil</button></div>' : '')+
    '<input type="file" id="fichier-import" accept="application/json,.json" hidden></div>';

  return h + '<div class="petit sourdine" style="text-align:center;padding:10px 0 20px">'+
    (LIGNE ? 'Tourneo &middot; la soirée vit dans ce navigateur et sur votre serveur, nulle part ailleurs.'
     : SERVEUR ? 'Tourneo &middot; les téléphones passent par votre Wi-Fi, rien ne sort de la maison.'
             : 'Tourneo &middot; fonctionne hors ligne, aucune donnée ne quitte l\'appareil.')+'</div>';
}
