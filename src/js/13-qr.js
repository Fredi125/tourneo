/* ==========================================================================
   12 bis. CODES QR
   Encodeur complet, pour ne dépendre de personne : mode octet, correction M,
   versions 1 à 6. C'est assez pour 106 caractères, et l'adresse d'un joueur
   en fait une quarantaine. Au-delà de la version 6, la norme ajoute des blocs
   d'information dont on n'a pas l'usage.
   ========================================================================== */
// Par version : octets de données, octets de correction par bloc, blocs.
var QR_VERSIONS = [null, [16,10,1], [28,16,1], [44,26,1], [64,18,2], [86,24,2], [108,16,4]];

// Corps de Galois GF(256), polynôme 0x11D.
var QR_EXP = [], QR_LOG = [];
(function(){
  var x = 1;
  for (var i = 0; i < 255; i++){ QR_EXP[i] = x; QR_LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
  for (i = 255; i < 512; i++) QR_EXP[i] = QR_EXP[i - 255];
})();
function qrMul(a, b){ return a && b ? QR_EXP[QR_LOG[a] + QR_LOG[b]] : 0; }

function qrCorrection(donnees, n){
  var gen = [1], i, j;
  for (i = 0; i < n; i++){
    var suivant = gen.concat(0);
    for (j = 0; j < gen.length; j++) suivant[j+1] ^= qrMul(gen[j], QR_EXP[i]);
    gen = suivant;
  }
  var reste = donnees.concat(new Array(n).fill(0));
  for (i = 0; i < donnees.length; i++){
    var c = reste[i];
    if (c) for (j = 0; j < gen.length; j++) reste[i+j] ^= qrMul(gen[j], c);
  }
  return reste.slice(donnees.length);
}

// Les octets à poser dans la grille : données, bourrage, correction, blocs
// entrelacés.
function qrOctets(octets, version){
  var v = QR_VERSIONS[version], bits = [], i, j;
  function ecrire(val, n){ for (var k = n-1; k >= 0; k--) bits.push((val >> k) & 1); }
  ecrire(4, 4); ecrire(octets.length, 8);
  octets.forEach(function(o){ ecrire(o, 8); });
  ecrire(0, Math.min(4, v[0]*8 - bits.length));
  while (bits.length % 8) bits.push(0);
  var d = [];
  for (i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i+8).join(""), 2));
  for (i = 0; d.length < v[0]; i++) d.push(i % 2 ? 0x11 : 0xEC);

  var parBloc = v[0] / v[2], blocs = [], corr = [], out = [];
  for (i = 0; i < v[2]; i++){
    blocs.push(d.slice(i*parBloc, (i+1)*parBloc));
    corr.push(qrCorrection(blocs[i], v[1]));
  }
  for (j = 0; j < parBloc; j++) blocs.forEach(function(b){ out.push(b[j]); });
  for (j = 0; j < v[1]; j++) corr.forEach(function(b){ out.push(b[j]); });
  return out;
}

var QR_MASQUES = [
  function(l,c){ return (l+c) % 2 === 0; },
  function(l){ return l % 2 === 0; },
  function(l,c){ return c % 3 === 0; },
  function(l,c){ return (l+c) % 3 === 0; },
  function(l,c){ return (Math.floor(l/2) + Math.floor(c/3)) % 2 === 0; },
  function(l,c){ return (l*c) % 2 + (l*c) % 3 === 0; },
  function(l,c){ return ((l*c) % 2 + (l*c) % 3) % 2 === 0; },
  function(l,c){ return ((l+c) % 2 + (l*c) % 3) % 2 === 0; }
];

// Note d'une grille : plus elle est basse, plus le code se lit facilement.
function qrPenalite(m){
  var n = m.length, note = 0, noirs = 0, l, c, k;
  function ligne(lire){
    var suite = 1, texte = "" + lire(0);
    for (var i = 1; i < n; i++){
      texte += lire(i);
      if (lire(i) === lire(i-1)){ suite++; if (suite === 5) note += 3; else if (suite > 5) note++; }
      else suite = 1;
    }
    for (i = 0; i + 11 <= n; i++){
      var s = texte.substr(i, 11);
      if (s === "10111010000" || s === "00001011101") note += 40;
    }
  }
  for (k = 0; k < n; k++){
    (function(k){ ligne(function(i){ return m[k][i]; }); ligne(function(i){ return m[i][k]; }); })(k);
  }
  for (l = 0; l < n; l++) for (c = 0; c < n; c++){
    noirs += m[l][c];
    if (l && c && m[l][c] === m[l-1][c] && m[l][c] === m[l][c-1] && m[l][c] === m[l-1][c-1]) note += 3;
  }
  return note + Math.floor(Math.abs(noirs*20 - n*n*10) / (n*n)) * 10;
}

/* La grille de 0 et de 1, sans marge. `masque` ne sert qu'aux tests : en
   temps normal on essaie les huit et on garde le plus lisible. */
function qrMatrice(texte, masque){
  var octets = unescape(encodeURIComponent(texte)).split("").map(function(ch){ return ch.charCodeAt(0); });
  var version = 1;
  while (version <= 6 && octets.length > QR_VERSIONS[version][0] - 2) version++;
  if (version > 6) throw new Error("Texte trop long pour un code QR : " + octets.length + " octets.");
  var n = 17 + 4*version, m = [], fixe = [], i, j;
  for (i = 0; i < n; i++){ m.push(new Array(n).fill(0)); fixe.push(new Array(n).fill(false)); }
  function poser(l, c, v){ if (l >= 0 && c >= 0 && l < n && c < n){ m[l][c] = v ? 1 : 0; fixe[l][c] = true; } }

  // Repères des trois coins, avec leur liseré blanc.
  [[0,0],[0,n-7],[n-7,0]].forEach(function(o){
    for (var l = -1; l <= 7; l++) for (var c = -1; c <= 7; c++){
      var d = Math.max(Math.abs(l-3), Math.abs(c-3));
      poser(o[0]+l, o[1]+c, d !== 2 && d <= 3);
    }
  });
  if (version > 1){
    var p = n - 7;
    for (i = -2; i <= 2; i++) for (j = -2; j <= 2; j++) poser(p+i, p+j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  }
  for (i = 8; i < n-8; i++){ poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }

  // Format : correction M (00) et numéro du masque, protégés par un code BCH.
  function format(num){
    var f = num, r = f << 10;
    for (var k = 14; k >= 10; k--) if ((r >> k) & 1) r ^= 0x537 << (k-10);
    var b = ((f << 10) | r) ^ 0x5412;
    function bit(k){ return (b >> k) & 1; }
    for (k = 0; k <= 5; k++) poser(k, 8, bit(k));
    poser(7, 8, bit(6)); poser(8, 8, bit(7)); poser(8, 7, bit(8));
    for (k = 9; k < 15; k++) poser(8, 14-k, bit(k));
    for (k = 0; k < 8; k++) poser(8, n-1-k, bit(k));
    for (k = 8; k < 15; k++) poser(n-15+k, 8, bit(k));
    poser(n-8, 8, 1);
  }
  format(0);   // réserve la place avant de poser les données

  var flux = qrOctets(octets, version), k = 0, monte = true;
  for (var col = n-1; col > 0; col -= 2){
    if (col === 6) col--;
    for (i = 0; i < n; i++){
      var l = monte ? n-1-i : i;
      for (j = 0; j < 2; j++){
        if (fixe[l][col-j]) continue;
        m[l][col-j] = k < flux.length*8 ? (flux[k >> 3] >> (7 - (k & 7))) & 1 : 0;
        k++;
      }
    }
    monte = !monte;
  }

  function masquer(num){
    for (var l = 0; l < n; l++) for (var c = 0; c < n; c++)
      if (!fixe[l][c] && QR_MASQUES[num](l, c)) m[l][c] ^= 1;
  }
  if (masque === undefined){
    var mieux = Infinity;
    for (i = 0; i < 8; i++){
      masquer(i); format(i);
      var note = qrPenalite(m);
      if (note < mieux){ mieux = note; masque = i; }
      masquer(i);   // le masque est son propre inverse
    }
  }
  masquer(masque); format(masque);
  return m;
}

/* Le dessin, marge réglementaire de quatre modules comprise : sans elle, bien
   des téléphones ne trouvent pas le code. Un seul tracé, donc léger. */
function qrSVG(texte, titre){
  var m = qrMatrice(texte), n = m.length + 8, d = "";
  m.forEach(function(ligne, l){
    for (var c = 0; c < ligne.length; c++){
      if (!ligne[c]) continue;
      var debut = c;
      while (c + 1 < ligne.length && ligne[c+1]) c++;
      d += "M"+(debut+4)+" "+(l+4)+"h"+(c-debut+1)+"v1h-"+(c-debut+1)+"z";
    }
  });
  return '<svg class="qr" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges" role="img" aria-label="'+esc(titre)+'">'+
         '<path class="qr-fond" d="M0 0h'+n+'v'+n+'h-'+n+'z"/><path class="qr-encre" d="'+d+'"/></svg>';
}
