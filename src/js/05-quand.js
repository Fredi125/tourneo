/* ==========================================================================
   5 decies. QUAND, ET OÙ
   Les invités reçoivent le lien des jours d'avance. `E.quand` est l'heure du
   mur, « 2027-01-02T19:30 », sans fuseau : tout le monde se rend au même salon.
   ========================================================================== */
var JOURS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
var MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
var LONGUEUR_OU = 90, DUREE_SOIREE = 5;    // heures, pour bloquer la soirée au calendrier

function dateDe(q){
  var m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(String(q || ""));
  if (!m || Number(m[1]) < 2020 || Number(m[1]) > 2199) return null;
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  return d.getDate() === Number(m[3]) && d.getHours() === Number(m[4]) ? d : null;
}
function quandPropre(q){ return dateDe(q) ? String(q).slice(0, 16) : ""; }
// « samedi 2 janvier, 19 h 30 »
function direQuand(q){
  var d = dateDe(q);
  if (!d) return "";
  return JOURS[d.getDay()]+" "+(d.getDate() === 1 ? "1er" : d.getDate())+" "+MOIS[d.getMonth()]+", "+d.getHours()+"\u00A0h"+    // l'heure ne se coupe pas en bout de ligne
    (d.getMinutes() ? "\u00A0"+("0"+d.getMinutes()).slice(-2) : "");
}
function joursAvant(q, ici){
  var d = dateDe(q), n = ici || new Date();
  return !d ? null : Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
}
function dansCombien(q, ici){
  var n = joursAvant(q, ici);
  return n === null || n < 0 ? "" : n === 0 ? (dateDe(q).getHours() >= 17 ? "C'est ce soir !" : "C'est aujourd'hui !") : n === 1 ? "C'est demain !" : "Dans "+n+" jours";
}
// Une soirée passée ou commencée n'a plus rien à annoncer.
function soireeAnnoncee(){ return !!E.quand && !soireeCommencee() && joursAvant(E.quand) >= 0; }

/* Le fichier de calendrier. L'écran principal l'écrit, le serveur de Fred le
   remet tel quel : servi comme un vrai .ics, un iPhone propose de l'ajouter. */
function fichierCalendrier(){
  var d = dateDe(E.quand);
  if (!d) return "";
  function propre(t){ return String(t).replace(/([\\;,])/g, "\\$1").replace(/\s+/g, " "); }
  function deux(n){ return ("0"+n).slice(-2); }
  var maintenant = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tourneo//FR", "METHOD:PUBLISH", "BEGIN:VEVENT",
    "UID:"+E.soiree+"@tourneo", "DTSTAMP:"+maintenant,
    "DTSTART:"+d.getFullYear()+deux(d.getMonth() + 1)+deux(d.getDate())+"T"+deux(d.getHours())+deux(d.getMinutes())+"00",
    "DURATION:PT"+DUREE_SOIREE+"H", "SUMMARY:"+propre(E.nom || "Tournoi maison")]
    .concat(E.ou ? ["LOCATION:"+propre(E.ou)] : [], direct.adresse ? ["URL:"+direct.adresse+"/"] : [], ["END:VEVENT", "END:VCALENDAR", ""])
    .map(plierLigne).join("\r\n");
}
// La norme coupe à 75 octets ; un accent en compte deux.
function plierLigne(l){
  var out = "", n = 0;
  l.split("").forEach(function(c){
    var k = c.charCodeAt(0) < 128 ? 1 : 3;
    if (n + k > 73){ out += "\r\n "; n = 1; }
    out += c; n += k;
  });
  return out;
}

/* Sur l'invitation et sur la page de chacun, jusqu'à ce que ça commence. */
function telQuand(cle, moi){
  if (!soireeAnnoncee()) return "";
  return '<section class="carte tel-carte tel-quand"><span class="etiq">'+esc(dansCombien(E.quand))+'</span><b>'+esc(direQuand(E.quand))+'</b>'+
    (E.ou ? '<span class="ou">'+esc(E.ou)+'</span>' : '')+
    (LIGNE && cle ? '<a class="btn" href="/api/agenda/'+esc(cle)+'.ics">Mettre à mon calendrier</a>' : '')+(moi ? telReponse(moi) : '')+'</section>';
}
function champsQuand(){
  var n = joursAvant(E.quand);
  return '<div class="deux-champs"><label class="champ"><span class="nom">Quand ?</span>'+
      '<input type="datetime-local" data-act="r-quand" data-focus="r-quand" value="'+esc(E.quand)+'"></label>'+
    '<label class="champ"><span class="nom">Où ?</span><input type="text" data-act="r-ou" data-focus="r-ou" maxlength="'+LONGUEUR_OU+'" value="'+esc(E.ou)+'" placeholder="Une adresse, ou « chez nous »" autocomplete="off"></label></div>'+
    '<p class="petit'+(n !== null && n < 0 ? '" style="margin:0;color:var(--alerte)' : ' sourdine" style="margin:0')+'">'+(n === null ? "Vos invités verront la date sur l'invitation."
      : n < 0 ? "Cette date est passée : vos invités ne la voient plus." : "Vos invités voient : "+esc(direQuand(E.quand))+(E.ou ? ", "+esc(E.ou) : "")+".")+'</p>';
}
