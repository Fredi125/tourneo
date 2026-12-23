/* ==========================================================================
   13. ACTIONS
   ========================================================================== */
function reindexerRangs(m){
  var cl = Object.keys(m.rangs).filter(function(j){ return m.rangs[j] > 0; })
                 .sort(function(a,b){ return m.rangs[a] - m.rangs[b]; });
  var neuf = {}, precedent = null, courant = 0;
  cl.forEach(function(j){
    if (m.rangs[j] !== precedent){ courant++; precedent = m.rangs[j]; }
    neuf[j] = courant;
  });
  m.rangs = neuf;
}
function prochainRangLibre(m){
  var pris = Object.keys(m.rangs).map(function(k){ return m.rangs[k]; }).filter(function(r){ return r>0; });
  return pris.length ? Math.max.apply(null, pris) + 1 : 1;
}
function fermerPanneaux(){ panneauOuvert = null; motifRefus = null; }

document.addEventListener("click", function(evt){
  if (SPECTATEUR) return;
  var o = evt.target.closest("[data-onglet]");
  if (o){
    E.onglet = o.getAttribute("data-onglet");
    fermerPanneaux(); epreuveOuverte = null; choixPreset = false;
    rendre(); window.scrollTo(0,0); return;
  }
  var b = evt.target.closest("[data-act]");
  if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") return;
  var a = b.getAttribute("data-act");
  if (a === "annuler"){ annuler(); return; }   // jamais empilé sur lui-même
  var avant = instantane();
  try { traiterClic(a, b); } finally { memoriser(avant, a); }
});

function traiterClic(a, b){
  var e = b.getAttribute("data-ep") ? jeuOuPropose(b.getAttribute("data-ep")) : null;
  var j, p, i, k, m, b2, champ, nom, c2, sans, blocage, arch, val, orphelins;

  switch(a){
    case "exemple": chargerExemple(); return;
    case "onglet-rang": ongletRang = b.getAttribute("data-v"); break;
    case "profil":
      p = PROFILS.filter(function(q){ return q.cle === b.getAttribute("data-p"); })[0];
      if (!p) return;
      Object.keys(p.reglages).forEach(function(c){ E.reglages[c] = p.reglages[c]; });
      break;
    case "personnaliser": personnalise = !personnalise; break;
    case "r-pas": pasReglage(E.reglages, b.getAttribute("data-k"), Number(b.getAttribute("data-s")) < 0 ? -1 : 1); break;
    case "r-inter": basculerReglage(E.reglages, b.getAttribute("data-k")); break;

    case "joueur-ajoute":
      champ = document.getElementById("nouveau-joueur");
      nom = (champ.value||"").trim();
      if (!nom){ champ.focus(); return; }
      E.joueurs.push({ id:id(), nom:nom, couleur:couleurLibre() });
      champ.value = "";
      rendre();
      c2 = document.getElementById("nouveau-joueur"); if (c2) c2.focus();
      return;
    case "portrait-ouvrir":
      portraitOuvert = portraitOuvert === b.getAttribute("data-j") ? null : b.getAttribute("data-j");
      break;
    case "portrait":
      j = trouverJoueur(b.getAttribute("data-j"));
      if (j) j.portrait = portraitPropre(b.getAttribute("data-val"));
      break;
    case "portrait-selfie": case "portrait-photo":
      nom = b.getAttribute("data-j");
      demanderPhoto(a === "portrait-selfie", function(d){
        var avant = instantane(), qui = trouverJoueur(nom);
        if (!d){ alert("Image illisible. Essayez un PNG, un JPEG ou un WebP."); return; }
        if (!qui) return;
        qui.portrait = deposerVue(d);
        garderImages(); rendre(); memoriser(avant, "portrait");
      });
      return;
    case "joueur-retire":
      j = trouverJoueur(b.getAttribute("data-j"));
      if (!j || !confirm("Retirer " + j.nom + " du tournoi ? Ses résultats seront effacés.")) return;
      E.joueurs = E.joueurs.filter(function(x){ return x.id !== j.id; });
      E.defis = E.defis.filter(function(d){ return d.de !== j.id && d.a !== j.id; });
      // Un défi pas encore joué n'a plus de sens à une seule personne.
      E.epreuves = E.epreuves.filter(function(x){
        return !(x.defi && x.statut === "a_venir" && (x.defi.de === j.id || x.defi.a === j.id)); });
      E.epreuves.forEach(function(x){
        if (enEquipes(x) && x.participants.indexOf(j.id) !== -1) laisserPartisans(x, j.id);
        x.participants = x.participants.filter(function(q){ return q !== j.id; });
        // Le gagnant d'un petit jeu qui s'en va ne laisse pas sa place aux autres.
        x.manches.forEach(function(mm){ delete mm.rangs[j.id]; if (!x.petit) reindexerRangs(mm); });
        x.abstentions = x.abstentions.filter(function(q){ return q !== j.id; });
        if (E.vote) delete E.vote.voix[j.id];
        delete x.camps[j.id];
        delete x.affiliations[j.id];
        delete x.paris[j.id];
        Object.keys(x.affiliations).forEach(function(q){ if (x.affiliations[q] === j.id) delete x.affiliations[q]; });
        Object.keys(x.paris).forEach(function(q){ if (x.paris[q] === j.id) delete x.paris[q]; });
      });
      oublierJoueurDesPropositions(j.id);
      break;

    case "epreuve-ajoute":
      champ = document.getElementById("nouvelle-epreuve");
      nom = (champ.value||"").trim();
      if (!nom){ champ.focus(); return; }
      nom = nom.slice(0, LONGUEUR_JEU);
      p = auProgramme(cleNom(nom));
      if (!p){ p = jeuDepuisNom(nom); E.epreuves.push(p); }
      champ.value = ""; chercheJeu = "";
      choixPreset = false; epreuveOuverte = p.id;
      break;
    case "ouvrir-preset": choixPreset = true; epreuveOuverte = null; chercheJeu = ""; bilanImages = null; imagesOuvertes = false; rendre(); window.scrollTo(0,0); return;
    case "fermer-preset": choixPreset = false; jeuTouche = ""; rendre(); window.scrollTo(0,0); return;
    case "ajouter-preset":
      nom = b.getAttribute("data-nom"); k = cleNom(nom);
      if (auProgramme(k)) return;
      jeuTouche = nom;
      // Quelqu'un en a déjà eu l'idée : on la retient, avec ses inscrits.
      p = E.propositions.filter(function(x){ return cleNom(x.nom) === k; })[0];
      if (p) retenirProposition(p.id); else E.epreuves.push(jeuDepuisNom(nom));
      break;
    case "retirer-preset":
      p = auProgramme(cleNom(b.getAttribute("data-nom")));
      if (!p || !retirable(p)) return;
      E.epreuves = E.epreuves.filter(function(x){ return x !== p; });
      break;
    case "cat-rayon": rayonVu = b.getAttribute("data-v"); consoleVue = ""; chercheJeu = ""; rendre(); hautDuCatalogue(); return;
    case "cat-console": consoleVue = b.getAttribute("data-v"); rendre(); hautDuCatalogue(); return;
    case "images-ouvrir": imagesOuvertes = !imagesOuvertes; bilanImages = null; rendre(); hautDuCatalogue(); return;
    case "images-dossier": case "images-fichiers": document.getElementById(a).click(); return;
    case "images-retirer":
      if (!confirm("Retirer toutes vos images ? Les jeux reprennent leur visuel de départ.")) return;
      retirerImages();
      break;
    case "ouvrir-epreuve": epreuveOuverte = e.id; choixPreset = false; break;
    case "fermer-epreuve": epreuveOuverte = null; break;
    case "deployer-jeu":
      jeuDeploye = e.id;
      rendre();
      c2 = document.getElementById("jeu-" + e.id);
      if (c2) c2.scrollIntoView({ behavior:"smooth", block:"start" });
      return;
    case "aller-jeu":
      E.onglet = "deroulement"; epreuveOuverte = null; choixPreset = false;
      jeuDeploye = e.id;
      rendre();
      c2 = document.getElementById("jeu-" + e.id);
      if (c2) c2.scrollIntoView({ behavior:"smooth", block:"start" });
      return;
    // blasonManuel : à partir d'ici, la reconnaissance par le nom se tait.
    case "ep-icone": e.icone = b.getAttribute("data-i"); e.image = ""; e.blasonManuel = true; break;
    case "ep-couverture": e.image = ""; e.blasonManuel = false; break;
    case "ep-image-choisir":
      c2 = document.getElementById("img-" + e.id);
      if (c2) c2.click();
      return;
    case "ep-image-vider": associer(e.nom, "b", ""); associer(e.nom, "e", ""); e.image = e.ecran = ""; garderImages(); break;
    case "ep-retire":
      if (!e || !confirm("Supprimer « " + e.nom + " » et ses résultats ?")) return;
      E.epreuves = E.epreuves.filter(function(x){ return x.id !== e.id; });
      epreuveOuverte = null;
      break;
    case "ep-monte":
      i = E.epreuves.indexOf(e);
      if (i>0){ E.epreuves.splice(i,1); E.epreuves.splice(i-1,0,e); }
      break;
    case "ep-descend":
      i = E.epreuves.indexOf(e);
      if (i<E.epreuves.length-1){ E.epreuves.splice(i,1); E.epreuves.splice(i+1,0,e); }
      break;
    case "bareme-auto": e.baremeManuel = barmeAutoPour(Math.max(e.participants.length, E.joueurs.length, 2)); break;
    case "bareme-plus":
      b2 = (e.baremeManuel && e.baremeManuel.length) ? e.baremeManuel.slice() : barmeAutoPour(Math.max(E.joueurs.length,2));
      b2.push(0); e.baremeManuel = b2;
      break;
    case "bareme-moins":
      b2 = (e.baremeManuel||[]).slice();
      if (b2.length>1){ b2.pop(); e.baremeManuel = b2; }
      break;

    /* déclarations */
    case "declare-joue":
      j = b.getAttribute("data-j");
      nom = declarerJoue(e, j);
      fermerPanneaux();
      if (nom) motifRefus = { ep:e.id, j:j, texte:nom };
      break;
    case "declare-passe":
      declarerPasse(e, b.getAttribute("data-j"));
      fermerPanneaux();
      break;
    case "passer-les-autres":
      E.joueurs.forEach(function(q){ if (roleDans(e, q.id) === "absent" && !e.paris[q.id]) declarerPasse(e, q.id); });
      fermerPanneaux();
      break;
    case "declare-vide":
      declarerVide(e, b.getAttribute("data-j"));
      fermerPanneaux();
      break;
    case "ouvrir-porteur":
      j = b.getAttribute("data-j");
      panneauOuvert = (panneauOuvert && panneauOuvert.type==="porteur" && panneauOuvert.ep===e.id && panneauOuvert.j===j)
        ? null : { type:"porteur", ep:e.id, j:j };
      motifRefus = null;
      break;
    case "ouvrir-pari":
      j = b.getAttribute("data-j");
      panneauOuvert = (panneauOuvert && panneauOuvert.type==="pari" && panneauOuvert.ep===e.id && panneauOuvert.j===j)
        ? null : { type:"pari", ep:e.id, j:j };
      motifRefus = null;
      break;
    case "fermer-panneau": fermerPanneaux(); break;
    case "pari-refus":
      j = b.getAttribute("data-j");
      nom = declarerPari(e, j, b.getAttribute("data-p"));
      motifRefus = nom ? { ep:e.id, j:j, texte:nom } : null;
      break;
    case "choisir-porteur":
    case "porteur-refus":
      j = b.getAttribute("data-j");
      motifRefus = null;
      nom = declarerSuit(e, j, b.getAttribute("data-p"));
      if (nom) motifRefus = { ep:e.id, j:j, texte:nom };
      else fermerPanneaux();
      break;
    case "choisir-pari":
      declarerPari(e, b.getAttribute("data-j"), b.getAttribute("data-p"));
      fermerPanneaux();
      break;
    case "annuler-pari":
      declarerPari(e, b.getAttribute("data-j"), null);
      fermerPanneaux();
      break;
    case "envie":
      j = b.getAttribute("data-j");
      declarerEnvie(e, j, e.envies.indexOf(j) === -1);
      break;
    case "apport":
      j = b.getAttribute("data-j");
      declarerApport(e, j, e.apporte.indexOf(j) === -1);
      break;

    /* avant la soirée */
    case "prop-ouvrir": brouillonJeu = brouillonJeu ? null : { j:"" }; motifJeu = ""; break;
    case "proposer":
      champ = document.getElementById("nouvelle-proposition");
      nom = champ ? champ.value : "";
      motifJeu = !brouillonJeu || !brouillonJeu.j ? "Dites d'abord de qui vient l'idée."
        : (cleNom(nom) ? proposer(brouillonJeu.j, nom, b.getAttribute("data-v") === "1") || "" : "Il manque le nom du jeu.");
      if (!motifJeu){ if (champ) champ.value = ""; brouillonJeu = null; }
      break;
    case "prop-panneau": propOuverte = propOuverte === e.id ? null : e.id; break;
    case "prop-retenir": retenirProposition(e.id); break;
    case "prop-ecarter": retirerProposition(e.id); break;
    case "prop-bascule": E.preparation = E.preparation === false; break;
    case "ouvrir-estrades": changerPlaces(e, e.participants.length); fermerPanneaux(); break;
    case "fermer-estrades": changerPlaces(e, 0); fermerPanneaux(); break;

    /* défis et prix */
    case "defi-ouvrir": brouillonDefi = brouillonDefi ? null : { de:"", a:"", jeu:"" }; motifDefi = ""; break;
    case "defi-lancer":
      p = brouillonDefi || {};
      motifDefi = !p.de || !p.a || !p.jeu ? "Choisissez qui défie qui, et à quoi." : (lancerDefi(p.de, p.a, p.jeu) || "");
      if (!motifDefi) brouillonDefi = null;
      break;
    case "defi-oui": motifDefi = repondreDefi(b.getAttribute("data-d"), true) || ""; break;
    case "defi-non": motifDefi = repondreDefi(b.getAttribute("data-d"), false) || ""; break;
    case "defi-retirer": retirerDefi(b.getAttribute("data-d")); motifDefi = ""; break;
    case "prix-remettre": E.prixRemis = !E.prixRemis; break;

    /* codes des téléphones */
    case "montrer-code": ouvrirCode(b.getAttribute("data-j")); return;
    case "reprendre-main": prendreLaMain(); return;

    /* en ligne */
    case "montrer-invitation": montrerCode("Inscris-toi", "Code d'invitation", urlInvitation()); return;
    case "invitation-bascule": basculerInvitation(); return;
    case "invitation-change": changerInvitation(); return;
    case "homonyme": trancherHomonyme(b.getAttribute("data-n"), b.getAttribute("data-v")); break;
    // Le lien d'organisateur ne s'affiche jamais : la télé montre cet écran.
    case "copier": copier(b.getAttribute("data-v") === "organisateur" ? lienOrganisateur() : b.getAttribute("data-v"), b); return;
    case "acces-changer": acces.ouvert = !acces.ouvert; acces.message = ""; break;
    case "acces-retirer":
      if (confirm("Retirer le mot de passe ?\n\nIl faudra votre lien secret pour entrer sur un nouvel appareil.")) choisirAcces("", "");
      return;
    case "quitter-appareil": quitterCetAppareil(); return;

    /* déroulement */
    case "statut":
      val = b.getAttribute("data-val");
      // Clôturer avec un porteur sans rang condamne ses affiliés à zéro,
      // sans que personne le voie passer. On le dit, on laisse trancher.
      if (val === "terminee"){
        // Une course oubliée ne se voit plus une fois le jeu replié.
        sans = e.petit ? [] : manchesSansResultat(e);
        if (sans.length && !confirm((sans.length > 1 ? "Les manches " + enumerer(sans.map(function(q){ return q + 1; })) + " n'ont aucun résultat"
              : "La manche " + (sans[0] + 1) + " n'a aucun résultat") + ".\n\nClôturer quand même ? Rien ne sera compté pour " + (sans.length > 1 ? "elles" : "elle") + ".")){
          mancheActive[e.id] = sans[0];       // autant y être
          break;
        }
        orphelins = porteursSansRang(e);
        if (orphelins.length && !confirm(
            "Ces porteurs n'ont aucun rang : leurs affiliés ne marqueront rien.\n\n" +
            orphelins.map(function(o){
              return nomDe(o.porteur) + " porte " +
                     o.affilies.map(function(x){ return nomDe(x); }).join(", ");
            }).join("\n") +
            "\n\nClôturer quand même ?")) return;
      }
      if (val === "declarations" && e.statut === "a_venir"){ ouvrirDeclarations(e); fermerPanneaux(); break; }
      if (val === "a_venir") e.envies = e.participants.slice();
      e.statut = val;
      if (e.statut === "terminee"){
        E.compteurFin = (E.compteurFin||0) + 1;
        e.rangFin = E.compteurFin;
        // Corriger un vieux résultat le refait passer en dernier pour la
        // télé, mais ne réécrit pas l'histoire de la soirée.
        if (!e.ordre) e.ordre = E.compteurFin;
        if (E.reglages.chronoActif && e.debutA && !e.finA) e.finA = Date.now();
      }
      if (e.statut === "en_jeu" && E.reglages.chronoActif) e.finA = 0;
      fermerPanneaux();
      break;
    case "lancer":
      if (E.reglages.affiliationObligatoire){
        sans = E.joueurs.filter(function(q){ return roleDans(e, q.id) === "absent" && !e.paris[q.id]; })
                        .map(function(q){ return q.nom; });
        if (sans.length && !confirm("Ces joueurs n'ont ni partie, ni porteur, ni pari et marqueront 0 :\n\n" +
            sans.join(", ") + "\n\nLancer quand même ?")) return;
      }
      e.statut = "en_jeu";
      if (E.reglages.chronoActif && !e.debutA) e.debutA = Date.now();
      fermerPanneaux();
      break;
    case "deverrouiller":
      if (!confirm("Rouvrir les déclarations ? Les rangs déjà saisis seront effacés.")) return;
      e.manches = manchesNeuves(e); delete mancheActive[e.id];
      e.statut = "declarations"; e.ordre = 0;
      e.debutA = 0; e.finA = 0;
      break;
    case "manche": mancheActive[e.id] = Number(b.getAttribute("data-k")); break;
    case "manche-plus":
      e.manches.push({ id:id(), rangs:{} });
      mancheActive[e.id] = e.manches.length - 1;
      break;
    case "manche-moins":
      if (e.manches.length <= 1) break;
      k = Number(b.getAttribute("data-k"));
      if (!confirm("Retirer la manche " + (k+1) + " et ses résultats ?")) return;
      e.manches.splice(k, 1);
      mancheActive[e.id] = Math.max(0, Math.min(k, e.manches.length - 1));
      break;
    case "manche-vider":
      k = Number(b.getAttribute("data-k"));
      if (e.manches[k]) e.manches[k].rangs = {};
      break;
    case "rang-suivant":
      j = b.getAttribute("data-j");
      m = mancheSaisie(e);
      if (m.rangs[j]){ delete m.rangs[j]; reindexerRangs(m); }
      else m.rangs[j] = prochainRangLibre(m);
      break;

    case "rang-autres":
      m = mancheSaisie(e); k = prochainRangLibre(m);
      e.participants.forEach(function(q){ if (!m.rangs[q]) m.rangs[q] = k; });
      break;

    /* équipes */
    case "ep-equipes": nom = changerEquipes(e, b.getAttribute("data-v")); if (nom) alert(nom); fermerPanneaux(); break;
    case "equipe-bouge": j = b.getAttribute("data-j"); changerDEquipe(e, j, (equipeDe(e, j) + 1) % e.equipes); break;
    case "equipe-rang": classerEquipe(e, mancheSaisie(e), Number(b.getAttribute("data-k"))); break;
    case "equipe-egalite": m = mancheSaisie(e); e.participants.forEach(function(q){ m.rangs[q] = 1; }); break;

    /* petits jeux */
    case "ep-petit": changerPetit(e, b.getAttribute("data-v")); fermerPanneaux(); break;
    case "vote-lancer": nom = lancerVote(); if (nom) alert(nom); votant = null; break;
    case "vote-fermer": E.vote = null; votant = null; break;
    case "vote-qui": j = b.getAttribute("data-j"); votant = votant === j ? null : j; break;
    case "vote-pour": if (votant) voter(votant, e.id); votant = null; break;
    case "vote-autre": remplacerChoix(e.id); break;
    case "vote-retenir": retenirVote(e); votant = null; jeuDeploye = e.id; fermerPanneaux(); break;
    case "petit-lancer":
      if (lancerPetit(e)) return;
      if (E.reglages.chronoActif && !e.debutA) e.debutA = Date.now();
      fermerPanneaux();
      break;
    case "petit-toucher": toucherPetit(e, mancheSaisie(e), b.getAttribute("data-j")); break;
    case "petit-rouvrir":
      if (calculerEpreuve(e).classee && !confirm("Changer qui joue ? Le résultat déjà noté sera effacé.")) return;
      rouvrirPetit(e);
      delete mancheActive[e.id];
      break;

    /* suspense, récap, ligue */
    case "reveler":
      if (!confirm("Révéler le classement général à tout le monde ? Le sceau ne se remet pas tout seul.")) return;
      E.aveugleLeve = true;
      break;
    case "resceller": E.aveugleLeve = false; break;
    case "recap": ouvrirRecap(); return;
    case "archiver":
      if (!confirm("Verser le classement dans la ligue, puis effacer les résultats de la soirée ?\n\n" +
                   "Les joueurs et les jeux sont conservés pour la prochaine fois.")) return;
      copieAvant();
      if (!archiverSoiree()){ alert("Rien à archiver : ajoutez des joueurs d'abord."); return; }
      // Les défis appartiennent à la soirée, pas au programme.
      E.epreuves = E.epreuves.filter(function(x){ return !x.defi; });
      E.defis = []; E.vote = null; E.prixRemis = false; E.soiree = id();
      E.propositions = []; E.preparation = true;
      E.epreuves.forEach(function(x){
        x.statut = "a_venir"; x.ordre = 0; x.participants = []; x.envies = []; x.apporte = []; x.abstentions = [];
        if (x.propose) x.propose = "";     // l'idée est à la maison ; ses auteurs repartent à zéro
        x.affiliations = {}; x.paris = {}; x.camps = {};
        x.manches = manchesNeuves(x); x.rangFin = 0; x.debutA = 0; x.finA = 0;
      });
      E.compteurFin = 0; E.aveugleLeve = false;
      mancheActive = {};
      ongletRang = "ligue";
      break;
    case "archive-retire":
      if (!confirm("Retirer cette soirée de la ligue ?")) return;
      arch = lireArchives().filter(function(s){ return s.id !== b.getAttribute("data-a"); });
      ecrireArchives(arch);
      break;

    case "photo-choisir": case "photo-renvoyer": case "album-vider": clicAlbum(a); return;
    case "souvenir": ouvrirSouvenir(b.getAttribute("data-j")); return;
    case "copies": ouvrirCopies(); break;
    case "copie-reprendre": reprendreCopie(b.getAttribute("data-q")); return;
    case "exporte": exporter(); return;
    case "importe": document.getElementById("fichier-import").click(); return;
    case "reinit":
      if (!confirm("Effacer entièrement la soirée en cours ? Les archives de ligue sont conservées.")) return;
      copieAvant();
      Stockage.effacer(CLE);
      E = etatVierge();
      fermerPanneaux(); epreuveOuverte = null; choixPreset = false; mancheActive = {};
      E.onglet = "reglages";
      break;
    default: return;
  }
  rendre();
}

document.addEventListener("change", function(evt){
  var el = evt.target;
  if (SPECTATEUR) return;
  if (el.id === "fichier-import"){ importer(el); return; }
  if (el.id === "images-dossier" || el.id === "images-fichiers"){ importerDossier(el.files || []); return; }
  var a = el.getAttribute ? el.getAttribute("data-act") : null;
  if (!a) return;
  var avant = instantane();
  try { traiterChangement(a, el); } finally { memoriser(avant, a); }
});

function traiterChangement(a, el){
  var e = el.getAttribute("data-ep") ? ep(el.getAttribute("data-ep")) : null;
  var j, r, b2, m, nom;

  switch(a){
    case "ep-image": importerImage(el.files && el.files[0], e.nom); el.value = ""; return;
    case "ep-teinte": e.teinte = el.value; e.image = ""; e.blasonManuel = true; break;
    case "joueur-nom":
      j = trouverJoueur(el.getAttribute("data-j"));
      if (j) j.nom = el.value.trim() || j.nom;
      break;
    case "joueur-couleur":
      j = trouverJoueur(el.getAttribute("data-j"));
      if (j) j.couleur = el.value;
      break;
    case "joueur-cri":
      j = trouverJoueur(el.getAttribute("data-j"));
      if (j) j.cri = texteCourt(el.value, LONGUEUR_CRI);
      break;
    case "ep-places":
      nom = changerPlaces(e, el.value);
      if (nom) alert(nom);
      break;
    case "defi-champ":
      if (brouillonDefi) brouillonDefi[el.getAttribute("data-k")] = el.value;
      motifDefi = "";
      break;
    case "prop-champ": if (brouillonJeu) brouillonJeu.j = el.value; motifJeu = ""; break;
    case "adresse": Stockage.ecrire(CLE_ADRESSE, el.value); choisirAdresse(); break;
    case "ep-nom": e.nom = el.value.trim() || e.nom; break;
    case "ep-poids": e.poids = nombre(el.value); break;
    case "ep-cumul": e.cumul = el.value; break;
    case "ep-mode":
      e.mode = el.value;
      if (e.mode === "manuel" && (!e.baremeManuel || !e.baremeManuel.length))
        e.baremeManuel = barmeAutoPour(Math.max(e.participants.length, E.joueurs.length, 2));
      break;
    case "ep-bareme":
      r = Number(el.getAttribute("data-r"));
      b2 = (e.baremeManuel && e.baremeManuel.length) ? e.baremeManuel.slice() : barmeAutoPour(Math.max(E.joueurs.length,2));
      b2[r-1] = nombre(el.value);
      e.baremeManuel = b2;
      break;
    case "rang-select":
      j = el.getAttribute("data-j");
      m = mancheSaisie(e);
      if (Number(el.value) > 0) m.rangs[j] = Number(el.value); else delete m.rangs[j];
      break;
    case "r-nom": E.nom = el.value.trim() || "Tournoi maison"; break;
    default: return;
  }
  rendre();
}

// Changer de rayon remonte au début de la liste, pas en haut de la page : la
// barre de recherche reste sous le doigt.
function hautDuCatalogue(){
  montrerPuces();
  var b = document.querySelector(".cat-barre");
  if (b && b.getBoundingClientRect().top < document.querySelector("header.appbar").offsetHeight + 32) window.scrollTo(0, window.scrollY + document.getElementById("cat-resultats").getBoundingClientRect().top - b.getBoundingClientRect().bottom - 8);
}
// Les résultats suivent la frappe, sans redessiner la page sous le clavier.
document.addEventListener("input", function(evt){
  if (SPECTATEUR || evt.target.id !== "nouvelle-epreuve") return;
  chercheJeu = evt.target.value;
  document.getElementById("cat-resultats").innerHTML = resultatsCatalogue();
});
document.addEventListener("keydown", function(evt){
  if (SPECTATEUR || evt.key !== "Enter" || evt.target.id !== "nouvelle-epreuve") return;
  var seul = document.querySelectorAll("#cat-resultats .jeu-cat:not(.pris)"), t = cleNom(chercheJeu);
  if (!t) return;
  var b = seul.length && (seul.length === 1 || cleNom(seul[0].getAttribute("data-nom")) === t) ? seul[0] : document.querySelector("#cat-resultats .creer-jeu");
  if (b){ b.click(); if (seul.length){ chercheJeu = ""; rendre(); } } else evt.target.blur();
});

/* --- import / export --- */
function exporter(){
  // La ligue part avec la soirée : le fichier sert aussi à déménager, et le
  // navigateur range à part ce qu'on ouvre en double-cliquant et ce que sert
  // le relais. Sans elle, passer de l'un à l'autre effacerait l'historique.
  var tout = Object.assign({}, E, { archives:lireArchives(), images:lireImages() });
  var blob = new Blob([JSON.stringify(tout, null, 2)], { type:"application/json" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = (E.nom || "tourneo").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") +
               "-" + new Date().toISOString().slice(0,10) + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 1500);
}
function importer(input){
  var f = input.files && input.files[0];
  if (!f) return;
  var fr = new FileReader();
  var avant = instantane();
  fr.onload = function(){
    try {
      var o = JSON.parse(fr.result);
      if (!o || !Array.isArray(o.joueurs)) throw new Error("format");
      copieAvant();
      reprendreArchives(o.archives);
      reprendreImages(o.images);
      delete o.archives; delete o.images;
      E = etatDepuis(o);
      fermerPanneaux(); epreuveOuverte = null; choixPreset = false; mancheActive = {};
      E.onglet = "classement";
      rendre();
      memoriser(avant, "importe");
    } catch(err){
      alert("Ce fichier n'est pas un tournoi exportable. Choisissez un JSON produit par « Exporter ».");
    }
  };
  fr.readAsText(f);
  input.value = "";
}

/* --- soirée d'exemple --- */
function chargerExemple(){
  if (E.joueurs.length && !confirm("Remplacer le contenu actuel par la soirée d'exemple ?")) return;
  copieAvant();
  E = etatVierge();
  ["Fred","Marie","Tommy","Sophie","Ludo","Ariane"].forEach(function(n,i){
    E.joueurs.push({ id:id(), nom:n, couleur:PALETTE[i % PALETTE.length], portrait:":"+PERSONNAGES[i][0] });
  });
  ["Mario Kart","Baby-foot","Catan","Dards","Super Smash Bros.","Quiz musical"].forEach(function(nom){
    E.epreuves.push(jeuDepuisNom(nom));
  });
  fermerPanneaux(); epreuveOuverte = null; choixPreset = false; mancheActive = {};
  E.onglet = "tournoi";
  rendre();
}
