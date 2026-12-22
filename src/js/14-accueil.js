/* ==========================================================================
   L'ACCUEIL — en ligne, pour qui arrive sans lien ni clé
   Un champ pour le code de la soirée, et un aperçu de ce qui attend. Les
   aperçus ne sont pas des images : c'est l'application qui se dessine sur une
   soirée inventée, avec le même moteur. Ils ne vieilliront pas.
   ========================================================================== */
var accueil = { code:"", message:"", envoi:false };

function soireeModele(){
  var noms = ["Ariane", "Bruno", "Carmen", "Dorval", "Ema"];
  function jeu(nom, plus){ return Object.assign(jeuDepuisNom(nom, "x-"+cleNom(nom)), plus); }
  function fini(nom, rangs, suivis, rang){
    var r = {};
    rangs.forEach(function(j, i){ r["m"+j] = i + 1; });
    return jeu(nom, { statut:"terminee", participants:Object.keys(r), affiliations:suivis, manches:[{ id:"r", rangs:r }], rangFin:rang, ordre:rang, poids:1 });
  }
  var e = etatDepuis({
    nom:"Une soirée d'exemple", soiree:"modele", compteurFin:3,
    joueurs:noms.map(function(n, i){ return { id:"m"+i, nom:n, couleur:PALETTE[i], cri:"", portrait:[":renard", ":hibou", ":licorne", ":ours", ":grenouille"][i] }; })
  });
  e.epreuves = [
    fini("Mario Kart", [0, 2, 1, 3], { m4:"m0" }, 1),
    fini("Dards", [1, 0, 4], { m2:"m1", m3:"m0" }, 2),
    fini("Catan", [0, 4, 3, 1], { m2:"m4" }, 3),
    jeu("Tekken", { statut:"declarations", participants:["m0", "m1"], affiliations:{ m2:"m1", m4:"m0" } }),
    jeu("Billard", { statut:"en_jeu", participants:["m2", "m3"], affiliations:{ m0:"m2", m1:"m3", m4:"m2" } })
  ];
  e.propositions = [
    jeu("Super Smash Bros.", { propose:"m1", envies:["m1", "m0", "m3"], apporte:["m1"] }),
    jeu("Quiz musical", { propose:"m2", envies:["m2", "m4"], apporte:[] })
  ];
  return e;
}

// `inert` : on regarde, on ne touche pas. Un bouton d'exemple qui répondrait
// à moitié serait pire qu'une image.
function apercu(html, classe){
  return '<div class="apercu '+(classe||"")+'" inert aria-hidden="true"><div>'+html+'</div></div>';
}
function vueAccueil(){
  E = soireeModele();                              // un téléphone ne sauvegarde rien
  direct.bravos = { "x-billard":{ m2:17, m3:12 } };
  var moi = trouverJoueur("m4");
  function volet(repere, titre, sous, html, classe){
    return '<section class="volet '+(classe||"")+'"><div>'+entete(repere, titre, sous)+'</div>'+html+'</section>';
  }
  return '<section class="accueil-tete"><div><span class="sigle">Tourneo</span>'+
      '<h1>Tout le monde joue, même ceux qui regardent<span>.</span></h1>'+
      '<p>Jeux vidéo, dards, jeux de table : une seule soirée, un seul classement. Tu passes ton tour ? '+
        'Encourage quelqu\'un, et ses points deviennent les tiens.</p>'+
      '<form id="form-code" class="carte"><label class="nom" for="accueil-code">Le code de ta soirée</label>'+
        '<div class="rangee"><input type="text" id="accueil-code" value="'+esc(accueil.code)+'" maxlength="12" placeholder="&bull;&bull;&bull;&bull;" '+
          'autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" aria-describedby="accueil-aide">'+
        '<button class="btn primaire" type="submit">'+(accueil.envoi ? "Un instant" : "Rejoindre")+'</button></div>'+
        '<p id="accueil-aide" class="aide'+(accueil.message ? ' grave' : '')+'"'+(accueil.message ? ' role="alert"' : '')+'>'+
          esc(accueil.message || "4 caractères, donnés par l'organisateur. Tu as plutôt reçu un lien d'invitation\u00A0? Ouvre-le, il fait la même chose.")+'</p></form></div>'+
    apercu(telChoix(ep("x-tekken"), moi), "de-telephone")+'</section>'+

    volet("Avant la soirée", "Chacun propose ses jeux.", "Dis ce que tu apportes et ce que tu veux jouer. Pas de compte à créer, ton téléphone suffit.",
      apercu('<div class="tel-liste">'+E.propositions.map(function(x){ return telJeuPropose(x, moi); }).join("")+'</div>', "de-telephone"))+
    volet("Pendant", "Tout le salon a son camp.", "Un duel se joue à deux, mais personne ne reste assis. Tes encouragements montent en direct sur la télé.",
      apercu(telEnJeu(ep("x-billard"), moi), "de-telephone"), "inverse")+
    volet("À la fin", "Un seul classement.", "Trois manches de course ou une partie de cartes : chaque jeu se compte à sa juste valeur, et le podium se met à jour tout seul.",
      apercu(vueCeSoir(), "d-ecran"), "large")+

    '<footer class="accueil-pied"><span>Tourneo &middot; pas de compte, pas de publicité, rien à installer.</span>'+
      '<button class="btn lien" data-inv="admin">Je suis l\'organisateur</button></footer>';
}

function codePropre(t){ return String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4); }
function rejoindre(){
  if (accueil.envoi) return;
  function dire(texte){
    accueil.envoi = false; accueil.message = texte;
    rendreTelephone();
    var c = document.getElementById("accueil-code"); if (c){ c.focus(); c.select(); }
  }
  if (accueil.code.length < 4){ dire("Il faut les 4 caractères."); return; }
  accueil.envoi = true; accueil.message = "";
  appel("/api/invite/code", { code:accueil.code }).then(function(r){
    if (!r.ok){ dire(r.texte); return; }
    location.hash = "#i=" + r.invitation;            // la page se recharge sur l'invitation
  }).catch(function(){ dire("Ça n'a pas passé. " + CONSEIL_LIEN); });
}
document.addEventListener("submit", function(e){
  if (e.target.id !== "form-code") return;
  e.preventDefault(); rejoindre();
});
// Au quatrième caractère, il n'y a plus rien à décider : on entre.
document.addEventListener("input", function(e){
  if (e.target.id !== "accueil-code") return;
  var avant = accueil.code;
  accueil.code = e.target.value = codePropre(e.target.value);
  if (accueil.code.length === 4 && accueil.code !== avant) rejoindre();
});
