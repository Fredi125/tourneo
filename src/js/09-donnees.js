/* ==========================================================================
   8. PICTOGRAMMES ET PRÉRÉGLAGES
   Dessins originaux sur une grille de 24. Aucun logo ni personnage sous
   licence : ce sont des familles de jeu, pas des marques.
   ========================================================================== */
var ICONES = {
  kart:      '<path d="M4 14.6h16"/><path d="M6.2 14.6 8 10.3A2 2 0 0 1 9.8 9h4.4a2 2 0 0 1 1.8 1.3l1.8 4.3"/><circle cx="7.6" cy="17" r="2.3"/><circle cx="16.4" cy="17" r="2.3"/><path d="M15.4 9V6.6h3"/>',
  bolide:    '<circle cx="15" cy="12" r="5.2"/><path d="M8.2 8.4 3.6 6M8.2 12H3M8.2 15.6 3.6 18"/>',
  ballon:    '<circle cx="12" cy="12" r="8.4"/><path d="m12 7.4 3.6 2.6-1.4 4.2H9.8L8.4 10z"/><path d="M12 3.6v3.8M4.4 9.8l4 .2M19.6 9.8l-4 .2M7.4 19.6l2.4-3.4M16.6 19.6l-2.4-3.4"/>',
  raquette:  '<ellipse cx="10.4" cy="9.4" rx="5.8" ry="6.4"/><path d="m8.6 15.2-2 5.2"/><circle cx="19" cy="16.6" r="2.1"/>',
  tennis:    '<ellipse cx="13.6" cy="8.4" rx="5" ry="5.8"/><path d="M13.6 14.2 10.8 21"/><circle cx="5.2" cy="16.4" r="2.2"/>',
  golf:      '<path d="M9 3.2v15.2"/><path d="M9 4 17.2 7 9 10z"/><ellipse cx="12" cy="19.6" rx="7.6" ry="2.1"/><circle cx="16.4" cy="17.1" r="1.6"/>',
  impact:    '<circle cx="12" cy="12" r="3.4"/><path d="M12 2.8v3.4M12 17.8v3.4M2.8 12h3.4M17.8 12h3.4M5.5 5.5 7.9 7.9M16.1 16.1l2.4 2.4M18.5 5.5l-2.4 2.4M7.9 16.1l-2.4 2.4"/>',
  epees:     '<path d="M4.6 4 15 14.4M19.4 4 9 14.4"/><path d="m13.4 15.6 3.4 3.4 2-2-3.4-3.4M10.6 15.6 7.2 19l-2-2 3.4-3.4"/>',
  poing:     '<path d="M6.4 8.6A4.2 4.2 0 0 1 10.6 4.4h3.6a5 5 0 0 1 5 5v2.8a2.6 2.6 0 0 1-2.6 2.6H6.4z"/><path d="M6.4 14.8h9.6v2.8a2.4 2.4 0 0 1-2.4 2.4H8.8a2.4 2.4 0 0 1-2.4-2.4z"/><path d="M6.4 9.6H5A1.6 1.6 0 0 0 3.4 11.2v1.6A1.6 1.6 0 0 0 5 14.4h1.4"/>',
  chateau:   '<path d="M4 20.4V9.2l1.9-1.4V4.6h2.5v2.4L12 4.6l3.6 2.4V4.6h2.5v3.2L20 9.2v11.2z"/><path d="M10 20.4V16h4v4.4"/><path d="M7.6 11.8h1.6M14.8 11.8h1.6"/>',
  vaisseau:  '<path d="M12 2.6 16.6 12v6.4L12 16.1 7.4 18.4V12z"/><path d="M7.4 12 3.3 15.2v3.5l4.1-2.3M16.6 12l4.1 3.2v3.5l-4.1-2.3"/><path d="M12 19.2v2.2"/>',
  hache:     '<path d="M9.6 7 18.6 20"/><path d="M9.6 7C7 5.5 4.2 6 2.6 8c1.4 2.4 4 3.6 6.6 3.2"/><path d="M9.6 7c2.6-1.5 5.4-1 7 1-1.4 2.4-4 3.6-6.6 3.2"/>',
  piece:     '<path d="M6.6 20.6h10.8"/><path d="M8.2 18.6h7.6l.9-6.8-3.1 2.3L12 9.2l-1.6 4.9-3.1-2.3z"/><circle cx="12" cy="6.2" r="1.9"/>',
  babyfoot:  '<path d="M3 7.4h18"/><path d="M12 7.4v3.3"/><path d="M9.7 10.7h4.6v4.5H9.7z"/><path d="M10.5 15.2 9 20.4M13.5 15.2 15 20.4"/><circle cx="18.6" cy="18" r="1.9"/>',
  cible:     '<circle cx="10.8" cy="13.2" r="7.8"/><circle cx="10.8" cy="13.2" r="4.4"/><circle cx="10.8" cy="13.2" r="1.3"/><path d="m13.4 10.6 6.6-6.6M17.4 3.2h3.4v3.4"/>',
  bille:     '<circle cx="9.4" cy="14.6" r="5.4"/><circle cx="9.4" cy="14.6" r="2"/><path d="m14.2 10.4 6.6-6.6"/>',
  poche:     '<path d="M4 19.8 8.6 6.6h9.6L20 19.8z"/><ellipse cx="12.7" cy="10.8" rx="1.9" ry="1.5"/><rect x="9.2" y="14.6" width="4.8" height="3.4" rx="1.2"/>',
  disque:    '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="7.7" r=".65"/><circle cx="15" cy="9" r=".65"/><circle cx="16.3" cy="12" r=".65"/><circle cx="15" cy="15" r=".65"/><circle cx="12" cy="16.3" r=".65"/><circle cx="9" cy="15" r=".65"/><circle cx="7.7" cy="12" r=".65"/><circle cx="9" cy="9" r=".65"/>',
  hexagone:  '<path d="m8.6 2.8 4.4 2.5v5.1l-4.4 2.5-4.4-2.5V5.3z"/><path d="m15.4 10.9 4.4 2.5v5.1l-4.4 2.5-4.4-2.5v-5.1z"/>',
  jetons:    '<ellipse cx="12" cy="7.6" rx="7" ry="3"/><path d="M5 7.6v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/><path d="M5 11.6v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4"/>',
  de:        '<rect x="3.8" y="3.8" width="16.4" height="16.4" rx="3.6"/><circle cx="8.8" cy="8.8" r="1.35" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none"/><circle cx="15.2" cy="15.2" r="1.35" fill="currentColor" stroke="none"/>',
  question:  '<rect x="4" y="3.4" width="16" height="17.2" rx="3.2"/><path d="M9.5 9.4a2.6 2.6 0 1 1 3.5 2.5c-.7.3-1 .9-1 1.6v.5"/><circle cx="12" cy="17" r="1.1" fill="currentColor" stroke="none"/>',
  note:      '<path d="M9.2 17.8V5.4l9.6-2v12"/><ellipse cx="6.6" cy="17.8" rx="2.6" ry="2.2"/><ellipse cx="16.2" cy="15.4" rx="2.6" ry="2.2"/>',
  micro:     '<rect x="9" y="2.6" width="6" height="11" rx="3"/><path d="M5.4 11.4a6.6 6.6 0 0 0 13.2 0"/><path d="M12 18v3.4M8.6 21.4h6.8"/>',
  danse:     '<circle cx="13.8" cy="4.6" r="2"/><path d="m13.2 8-3.6 2.8 1.8 3.4-2.6 6"/><path d="m11.4 14.2 4.4 1.6 1.6 4.4"/><path d="M9.6 10.8 5 12.2M13.2 8l4.4 2.4"/>',
  blocs:     '<rect x="3.6" y="3.6" width="6.6" height="6.6" rx="1.2"/><rect x="13.8" y="3.6" width="6.6" height="6.6" rx="1.2"/><rect x="3.6" y="13.8" width="6.6" height="6.6" rx="1.2"/><rect x="13.8" y="13.8" width="6.6" height="6.6" rx="1.2"/>',
  manette:   '<path d="M8.5 7.6h7a5.4 5.4 0 0 1 5.3 4.4l.8 4.4a2.6 2.6 0 0 1-4.8 1.9l-1.5-2.3H8.7l-1.5 2.3a2.6 2.6 0 0 1-4.8-1.9l.8-4.4a5.4 5.4 0 0 1 5.3-4.4z"/><path d="M6.2 12.4h3M7.7 10.9v3"/><circle cx="15.6" cy="11.9" r=".95" fill="currentColor" stroke="none"/><circle cx="17.8" cy="13.7" r=".95" fill="currentColor" stroke="none"/>',
  pion:      '<path d="M12 3.2a2.8 2.8 0 0 1 1.9 4.9l3.5 1.5a2 2 0 0 1 1.2 1.9v1.4h-4.2l1.4 6.6H8.2l1.4-6.6H5.4v-1.4a2 2 0 0 1 1.2-1.9l3.5-1.5A2.8 2.8 0 0 1 12 3.2z"/>',
  trophee:   '<path d="M8 4h8v5.4a4 4 0 0 1-8 0z"/><path d="M8 5.4H5.4v1.8A3 3 0 0 0 8.4 10.2M16 5.4h2.6v1.8a3 3 0 0 1-3 3"/><path d="M12 13.4v3.2M9 20.4h6l-.8-3.8H9.8z"/>',
  quilles: '<path d="M8.6 3.2a2 2 0 0 1 2 2c0 1.4-.7 2.2-.7 3.6 0 1.8 2 3.6 2 6.6 0 2.2-.6 4-1.3 5.4h-4c-.7-1.4-1.3-3.2-1.3-5.4 0-3 2-4.8 2-6.6 0-1.4-.7-2.2-.7-3.6a2 2 0 0 1 2-2z"/><path d="M7.2 8.8H10"/><circle cx="17.4" cy="17" r="3.8"/><circle cx="16.7" cy="15.7" r="0.7" fill="currentColor" stroke="none"/><circle cx="18.6" cy="16" r="0.7" fill="currentColor" stroke="none"/>',
  cartes: '<rect x="4" y="5.8" width="9.6" height="13.6" rx="1.9" transform="rotate(-9 8.8 12.6)"/><path d="m13.6 4.3 4.9.9a1.9 1.9 0 0 1 1.5 2.2l-1.9 10.3a1.9 1.9 0 0 1-2.2 1.5l-.9-.2"/><path d="m8.8 9.4 2 3.2-2 3.2-2-3.2z"/>',
  pique: '<path d="M12 3.4c2.6 3.4 7 5.6 7 9.4a3.6 3.6 0 0 1-6.2 2.5c.1 2.2.7 3.9 2 5.3H9.2c1.3-1.4 1.9-3.1 2-5.3A3.6 3.6 0 0 1 5 12.8c0-3.8 4.4-6 7-9.4z"/>',
  coeur: '<path d="M12 20.2C6.4 15.9 3.6 12.9 3.6 9.3A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.4 2.3c0 3.6-2.8 6.6-8.4 10.9z"/>',
  domino: '<rect x="7" y="2.8" width="10" height="18.4" rx="2.2"/><path d="M7 12h10"/><circle cx="9.8" cy="5.5" r="1.05" fill="currentColor" stroke="none"/><circle cx="12" cy="7.4" r="1.05" fill="currentColor" stroke="none"/><circle cx="14.2" cy="9.3" r="1.05" fill="currentColor" stroke="none"/><circle cx="9.8" cy="14.8" r="1.05" fill="currentColor" stroke="none"/><circle cx="14.2" cy="18.4" r="1.05" fill="currentColor" stroke="none"/>',
  dames: '<ellipse cx="9" cy="14.4" rx="5.6" ry="2.6"/><path d="M3.4 14.4v3.2c0 1.4 2.5 2.6 5.6 2.6s5.6-1.2 5.6-2.6v-3.2"/><ellipse cx="15" cy="6.4" rx="5.6" ry="2.6"/><path d="M9.4 6.4v3.1M20.6 6.4v3.2c0 1.3-2 2.4-4.6 2.6"/>',
  guitare: '<path d="M13.4 10.6 19.6 4.4M18 2.8l3.2 3.2"/><path d="M13.4 10.6c-1.3-1.3-3-1.3-4.1-.1-.8.8-.8 1.8-2 2.2-1.5.4-2.7.8-3.4 1.9-1 1.6-.6 3.5.7 4.8s3.2 1.8 4.8.8c1.1-.7 1.6-1.9 2-3.4.4-1.2 1.3-1.2 2.1-2 1.2-1.1 1.2-2.9-.1-4.2z"/><circle cx="8.8" cy="15.2" r="1.7"/>',
  planche: '<path d="M2.8 7.8c1.4.2 1.8 2.8 3.6 2.8h11.2c1.8 0 2.2-2.6 3.6-2.8"/><path d="M7.6 10.6v2.2M16.4 10.6v2.2"/><circle cx="7.6" cy="14.9" r="2"/><circle cx="16.4" cy="14.9" r="2"/>',
  rondelle: '<path d="M17.8 3 11.6 15.8a3.6 3.6 0 0 1-3.2 2H3.8"/><path d="M3.8 15.4v4.8"/><ellipse cx="17.6" cy="16.6" rx="3.4" ry="1.5"/><path d="M14.2 16.6v2.4c0 .8 1.5 1.5 3.4 1.5s3.4-.7 3.4-1.5v-2.4"/>',
  panier: '<rect x="4" y="3" width="16" height="10.8" rx="1.6"/><path d="M9.2 10.4V6.8h5.6v3.6"/><path d="M7.2 13.8h9.6"/><path d="m8.2 13.8 1.5 6.8h4.6l1.5-6.8M11 13.8l.5 6.8M13 13.8l-.5 6.8"/>',
  petanque: '<circle cx="8.6" cy="14" r="5.6"/><path d="M4.2 10.6c2.7 1.7 6.1 1.7 8.8 0M4.2 17.4c2.7-1.7 6.1-1.7 8.8 0"/><circle cx="17.8" cy="9.6" r="3.4"/><circle cx="17.6" cy="18" r="1.5"/>',
  fer: '<path d="M6 20.4H3.8C2.9 17 2.9 13.2 3.9 10a8.4 8.4 0 0 1 16.2 0c1 3.2 1 7 .1 10.4H18c-.8 0-1.3-.7-1.1-1.5.7-2.6.7-5.4.1-7.9a5.2 5.2 0 0 0-10 0c-.6 2.5-.6 5.3.1 7.9.2.8-.3 1.5-1.1 1.5z"/>',
  train: '<path d="M5 15.4V9.6h9.2V4.8h5v10.6"/><path d="M13 4.8h7.4M7 9.6V5.8h3v3.8"/><path d="M3.2 15.4h17.6"/><circle cx="7.2" cy="18.2" r="2.2"/><circle cx="12.5" cy="18.2" r="2.2"/><circle cx="18" cy="18.2" r="2.2"/>',
  lettres: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3"/><path d="m7.8 16.6 3.7-9.2h1l3.7 9.2M9.2 13.4h5.6"/>',
  maisons: '<path d="M2.8 11.2 8.4 5.8l5.6 5.4v8.6H2.8z"/><path d="m14 12.2 3-2.8 4.2 3.8v6.6H14"/><path d="M7 19.8v-4.2h2.8v4.2"/>',
  globe: '<circle cx="12" cy="12" r="8.8"/><path d="M3.2 12h17.6M12 3.2c2.6 2.4 3.8 5.4 3.8 8.8s-1.2 6.4-3.8 8.8c-2.6-2.4-3.8-5.4-3.8-8.8S9.4 5.6 12 3.2z"/>',
  tour: '<path d="M7 16.8h10v4H7zM7 12.8h10v4H7zM7 8.8h10v4H7z"/><path d="M10.4 16.8v4M13.6 16.8v4M10.4 8.8v4M13.6 8.8v4"/><path d="m8.2 5.6 9.2-2.2.7 2.8-6 1.5"/>',
  crayon: '<path d="m4 20 1.2-4.6L16.4 4.2a2.1 2.1 0 0 1 3 0l.4.4a2.1 2.1 0 0 1 0 3L8.6 18.8z"/><path d="m14.4 6.2 3.4 3.4M5.2 15.4l3.4 3.4"/>',
  loup: '<path d="M4.4 3.4 9 7.2h6l4.6-3.8.4 8.2-3.4 5.2-4.6 4-4.6-4L4 11.6z"/><path d="m8 11.2 2.2 1.4M16 11.2l-2.2 1.4M10.8 16.6h2.4L12 18z"/>',
  eclair: '<path d="M13.6 2.6 5.2 13.4h5.4l-1 8 8.8-11h-5.8z"/>',
  gemme: '<path d="M7 4.2h10l4 5.4L12 20.4 3 9.6z"/><path d="M3 9.6h18M8.6 9.6 12 20.4l3.4-10.8L12 4.2z"/>',
  feu: '<circle cx="10.2" cy="14.4" r="6.4"/><path d="m14.8 9.8 1.5-1.5c.4-1.8 1.6-2.5 3.1-2.1"/><path d="M20.2 2.8v1.2M22 6.6h-1.2M17.6 3.4l.7.9"/><path d="M6.8 13.6a3.6 3.6 0 0 1 2.8-2.8"/>',
  vague: '<path d="M2.6 19c2 0 2-1.4 4.2-1.4S9 19 11.2 19s2.2-1.4 4.4-1.4S18 19 21.4 19"/><path d="M2.8 14.4c3.6 0 4.2-8.8 10.8-8.8 3.8 0 6 2.4 6 4.9 0 1.8-1.2 3-2.8 3-1.4 0-2.4-.9-2.4-2.1 0-1 .7-1.7 1.6-1.8"/>',
  sablier: '<path d="M6.4 3.2h11.2M6.4 20.8h11.2"/><path d="M7.8 3.2v3.4c0 2.6 4.2 3.8 4.2 5.4s-4.2 2.8-4.2 5.4v3.4M16.2 3.2v3.4c0 2.6-4.2 3.8-4.2 5.4s4.2 2.8 4.2 5.4v3.4"/><path d="M9.8 18.2h4.4"/>',
  carreaux: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="1.6"/><path d="M12 3.6v16.8M3.6 12h16.8"/><path d="M12 7.2 16.8 12 12 16.8 7.2 12z"/>',
  pyramide: '<path d="M11 4 21 19.4H3z"/><path d="m11 4 3.4 15.4M7.4 11.4l5.6-.2"/>',
  voiturette: '<path d="M3 15.4v-3l3-.8 2.6-3.8h5.6l3.4 3.8 3.4 1v2.8z"/><path d="M11.4 7.8v3.8M6 11.6h11.6"/><circle cx="7.2" cy="15.8" r="2"/><circle cx="16.8" cy="15.8" r="2"/>',
  volant: '<path d="M8.6 14.8 4.4 5.4c1.6-1.2 3-.9 3.8 0 .8-1.4 3-1.6 3.8-.6.8-1 3-.8 3.8.6.8-.9 2.2-1.2 3.8 0l-4.2 9.4"/><path d="M12 14.6V4.8M6.4 9.8h11.2"/><path d="M8.6 14.8h6.8v2.4a3.4 3.4 0 0 1-6.8 0z"/>',
  fusee: '<path d="M12 2.6c3 2.4 4.4 5.6 4.4 9.2l-1 4.4H8.6l-1-4.4c0-3.6 1.4-6.8 4.4-9.2z"/><circle cx="12" cy="9.4" r="1.7"/><path d="M7.8 12.2 4.8 15v3.2l3.8-2M16.2 12.2l3 2.8v3.2l-3.8-2M10.6 18.8v2.4M13.4 18.8v2.4"/>',
  loupe: '<circle cx="10.2" cy="10.2" r="6.6"/><path d="m15.2 15.2 5.4 5.4"/><path d="M7 9.8a3.4 3.4 0 0 1 3.2-3"/>',
  navire: '<path d="M2.8 14.8h18.4l-2.4 5H5.2z"/><path d="M6.4 14.8v-3.4h9.2v3.4M9 11.4V7.8h4v3.6M11 7.8V3.8M13 9.4h5.4"/>'
};

/* Reconnaître un jeu à son nom. Un jeu tapé à la main, ou repris d'un
   fichier d'avant les pictogrammes, arrive sans blason. Plutôt que la
   manette générique, on regarde s'il est au catalogue sous un autre nom :
   « Fléchettes » retrouve la cible des dards, « FIFA » son ballon. */
var SYNONYMES = {
  "flechettes":"Dards", "darts":"Dards",
  "babyfoot":"Baby-foot", "kicker":"Baby-foot", "soccer sur table":"Baby-foot",
  "tennis de table":"Ping-pong", "pong":"Ping-pong",
  "tennis":"Mario Tennis", "golf":"Mario Golf", "mini golf":"Mario Golf",
  "echec":"Échecs", "chess":"Échecs",
  "pool":"Billard", "8-ball":"Billard", "snooker":"Billard",
  "poches":"Jeu de poches", "sacs de sable":"Jeu de poches", "cornhole":"Jeu de poches",
  "fifa":"EA Sports FC", "soccer":"EA Sports FC", "football":"EA Sports FC",
  "smash":"Super Smash Bros.", "smash bros":"Super Smash Bros.",
  "age of empires":"Age of Empires II", "aoe":"Age of Empires II",
  "warcraft":"Warcraft III", "starcraft II":"StarCraft",
  "colons de catane":"Catan", "catane":"Catan",
  "blind test":"Quiz musical", "quiz":"Quiz musical",
  "karaoke":"Karaoké", "dance":"Just Dance",
  "bowling":"Quilles", "boules":"Pétanque", "bocce":"Pétanque", "curling de table":"Shuffleboard", "rondelles":"Washer",
  "cribbage":"Crible", "president":"Trou de cul", "8 americain":"Huit américain", "crazy eights":"Huit américain", "gin":"Rami",
  "othello":"Dames", "connect 4":"Puissance 4", "battleship":"Bataille navale", "cluedo":"Clue", "yams":"Yahtzee",
  "ticket to ride":"Les Aventuriers du rail", "les loups-garous de thiercelieux":"Loup-garou", "werewolf":"Loup-garou",
  "charades":"Mimes", "taboo":"Tabou", "dessinez c'est gagne":"Pictionary", "air hockey":"Hockey sur table",
  "basket":"Paniers de basket", "goldeneye":"GoldenEye 007", "tetris 99":"Tetris", "mario kart 8":"Mario Kart", "rocket":"Rocket League"
};

// Comparaison indulgente : sans accents, sans ponctuation, sans espaces.
function cleNom(s){
  return String(s || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

var INDEX_NOMS = null;
function familleDuNom(nom){
  if (!INDEX_NOMS){
    INDEX_NOMS = {};
    PRESETS.forEach(function(f){
      f.jeux.forEach(function(g){ INDEX_NOMS[cleNom(g.nom)] = { icone:g.icone, teinte:f.teinte, cle:cleNom(g.nom) }; });
    });
    Object.keys(SYNONYMES).forEach(function(k){
      var cible = INDEX_NOMS[cleNom(SYNONYMES[k])];
      if (cible) INDEX_NOMS[cleNom(k)] = cible;
    });
  }
  return INDEX_NOMS[cleNom(nom)] || null;
}

function svgIcone(cle, taille){
  var d = ICONES[cle] || ICONES.manette;
  return '<svg viewBox="0 0 24 24" width="'+taille+'" height="'+taille+'" fill="none" stroke="currentColor" '+
         'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
}

/* Les consoles, dans l'ordre où on les feuillette. `archive` est le nom du
   dossier chez RetroArch, à la lettre : avec `boite`, c'est ce qui permet à
   outils/jaquettes.py de trouver la bonne jaquette sans deviner, et à un
   dossier RetroArch existant de s'appareiller tout seul. */
var CONSOLES = {
  n64:  { nom:"Nintendo 64", court:"N64",       archive:"Nintendo - Nintendo 64" },
  gc:   { nom:"GameCube",    court:"GameCube",  archive:"Nintendo - GameCube" },
  wii:  { nom:"Wii",         court:"Wii",       archive:"Nintendo - Wii" },
  wiiu: { nom:"Wii U",       court:"Wii U",     archive:"Nintendo - Wii U" },
  snes: { nom:"Super Nintendo", court:"SNES",   archive:"Nintendo - Super Nintendo Entertainment System" },
  nes:  { nom:"Nintendo",    court:"NES",       archive:"Nintendo - Nintendo Entertainment System" },
  ps1:  { nom:"PlayStation", court:"PS1",       archive:"Sony - PlayStation" },
  ps2:  { nom:"PlayStation 2", court:"PS2",     archive:"Sony - PlayStation 2" },
  dc:   { nom:"Dreamcast",   court:"Dreamcast", archive:"Sega - Dreamcast" },
  gen:  { nom:"Genesis",     court:"Genesis",   archive:"Sega - Mega Drive - Genesis" },
  xbox: { nom:"Xbox",        court:"Xbox",      archive:"Microsoft - Xbox" },
  pc:   { nom:"PC et consoles récentes", court:"PC", archive:"" }
};
// Ce qu'on montre d'abord quand on n'a encore rien choisi.
var VEDETTES = ["Mario Kart", "Super Smash Bros.", "GoldenEye 007", "Mario Party", "Mario Tennis", "Tekken 3",
                "Mario Kart 64", "Super Smash Bros. Melee", "Rocket League", "Street Fighter II Turbo", "Just Dance", "Halo"];
var PRESETS = [
  { cat:"Course & sport", rayon:"Sport", teinte:"#DC4E41", jeux:[
    { nom:"Mario Kart", icone:"kart", poids:1, manches:3, console:"wiiu", boite:"Mario Kart 8 (USA)" },
    { nom:"Rocket League", icone:"bolide", poids:1, manches:2, console:"pc" },
    { nom:"EA Sports FC", icone:"ballon", poids:1, manches:1, console:"pc" },
    { nom:"Mario Tennis", icone:"tennis", poids:1, manches:2, console:"n64", boite:"Mario Tennis (USA)" },
    { nom:"Mario Golf", icone:"golf", poids:1, manches:1, console:"n64", boite:"Mario Golf (USA)" },
    { nom:"Mario Kart 64", icone:"kart", poids:1, manches:3, console:"n64", boite:"Mario Kart 64 (USA)" },
    { nom:"Diddy Kong Racing", icone:"voiturette", poids:1, manches:3, console:"n64", boite:"Diddy Kong Racing (USA) (En,Fr)" },
    { nom:"F-Zero X", icone:"bolide", poids:1, manches:3, console:"n64", boite:"F-Zero X (USA)" },
    { nom:"Wave Race 64", icone:"vague", poids:1, manches:3, places:2, console:"n64", boite:"Wave Race 64 - Kawasaki Jet Ski (USA)" },
    { nom:"Excitebike 64", icone:"voiturette", poids:1, manches:3, console:"n64", boite:"Excitebike 64 (USA)" },
    { nom:"1080 Snowboarding", icone:"planche", poids:1, manches:3, places:2, console:"n64", boite:"1080 Snowboarding (Japan, USA) (En,Ja)" },
    { nom:"Snowboard Kids", icone:"planche", poids:1, manches:3, console:"n64", boite:"Snowboard Kids (USA)" },
    { nom:"Star Wars Racer", icone:"bolide", poids:1, manches:3, places:2, console:"n64", boite:"Star Wars Episode I - Racer (USA)" },
    { nom:"NFL Blitz", icone:"ballon", poids:1, manches:1, console:"n64", boite:"NFL Blitz (USA)" },
    { nom:"Mario Kart: Double Dash!!", icone:"kart", poids:1, manches:3, console:"gc", boite:"Mario Kart - Double Dash!! (USA)" },
    { nom:"F-Zero GX", icone:"bolide", poids:1, manches:3, console:"gc", boite:"F-Zero GX (USA)" },
    { nom:"Kirby Air Ride", icone:"bolide", poids:1, manches:3, console:"gc", boite:"Kirby Air Ride (USA)" },
    { nom:"Mario Power Tennis", icone:"tennis", poids:1, manches:2, console:"gc", boite:"Mario Power Tennis (USA)" },
    { nom:"Mario Golf: Toadstool Tour", icone:"golf", poids:1, manches:1, console:"gc", boite:"Mario Golf - Toadstool Tour (USA)" },
    { nom:"Super Mario Strikers", icone:"ballon", poids:1, manches:2, console:"gc", boite:"Super Mario Strikers (USA)" },
    { nom:"Super Monkey Ball 2", icone:"bolide", poids:1, manches:3, console:"gc", boite:"Super Monkey Ball 2 (USA)" },
    { nom:"Mario Kart Wii", icone:"kart", poids:1, manches:3, console:"wii", boite:"Mario Kart Wii (USA)" },
    { nom:"Wii Sports", icone:"tennis", poids:1, manches:3, console:"wii", boite:"Wii Sports (USA)" },
    { nom:"Wii Sports Resort", icone:"vague", poids:1, manches:3, console:"wii", boite:"Wii Sports Resort (USA)" },
    { nom:"Mario Strikers Charged", icone:"ballon", poids:1, manches:2, console:"wii", boite:"Mario Strikers Charged (USA)" },
    { nom:"Super Mario Kart", icone:"kart", poids:1, manches:3, places:2, console:"snes", boite:"Super Mario Kart (USA)" },
    { nom:"NBA Jam", icone:"panier", poids:1, manches:2, console:"snes", boite:"NBA Jam - Tournament Edition (USA)" },
    { nom:"Ice Hockey", icone:"rondelle", poids:1, manches:2, places:2, console:"nes", boite:"Ice Hockey (USA)" },
    { nom:"Crash Team Racing", icone:"kart", poids:1, manches:3, console:"ps1", boite:"CTR - Crash Team Racing (USA)" },
    { nom:"Tony Hawk's Pro Skater 2", icone:"planche", poids:1, manches:2, console:"ps1", boite:"Tony Hawk's Pro Skater 2 (USA)" },
    { nom:"Micro Machines V3", icone:"voiturette", poids:1, manches:3, console:"ps1", boite:"Micro Machines V3 (USA)" },
    { nom:"Gran Turismo 2", icone:"bolide", poids:1, manches:3, places:2, console:"ps1", boite:"Gran Turismo 2 (USA) (Arcade Mode)" },
    { nom:"Burnout 3", icone:"bolide", poids:1, manches:3, console:"ps2", boite:"Burnout 3 - Takedown (USA)" },
    { nom:"Gran Turismo 3", icone:"bolide", poids:1, manches:3, places:2, console:"ps2", boite:"Gran Turismo 3 - A-Spec (USA) (v1.00)" },
    { nom:"NBA Street Vol. 2", icone:"panier", poids:1, manches:2, console:"ps2", boite:"NBA Street Vol. 2 (USA)" },
    { nom:"Virtua Tennis", icone:"tennis", poids:1, manches:2, console:"dc", boite:"Virtua Tennis (USA)" },
    { nom:"NHL '94", icone:"rondelle", poids:1, manches:2, places:2, console:"gen", boite:"NHL '94 (USA, Europe)" },
    { nom:"Micro Machines 2", icone:"voiturette", poids:1, manches:3, console:"gen", boite:"Micro Machines 2 - Turbo Tournament (Europe)" },
    { nom:"Sonic the Hedgehog 2", icone:"bolide", poids:1, manches:3, places:2, console:"gen", boite:"Sonic The Hedgehog 2 (World)" },
    { nom:"Trackmania", icone:"bolide", poids:1, manches:3, console:"pc" },
    { nom:"NHL", icone:"rondelle", poids:1, manches:1, console:"pc" },
    { nom:"Ping-pong", icone:"raquette", poids:1, manches:1 },
    { nom:"Badminton", icone:"volant", poids:1, manches:1 },
    { nom:"Paniers de basket", icone:"panier", poids:1, manches:2 },
    { nom:"Hockey sur table", icone:"rondelle", poids:1, manches:2 },
    { nom:"Mini-putt", icone:"golf", poids:1, manches:2 }
  ]},
  { cat:"Combat & tir", rayon:"Combat", teinte:"#E0731A", jeux:[
    { nom:"Super Smash Bros.", icone:"impact", poids:1, manches:3, console:"n64", boite:"Super Smash Bros. (USA)" },
    { nom:"Soul Calibur", icone:"epees", poids:1, manches:2, places:2, console:"dc", boite:"Soulcalibur (USA)" },
    { nom:"Tekken", icone:"poing", poids:1, manches:2, places:2, console:"ps2", boite:"Tekken 5 (USA)" },
    { nom:"GoldenEye 007", icone:"fusee", poids:1, manches:3, console:"n64", boite:"GoldenEye 007 (USA)" },
    { nom:"Perfect Dark", icone:"fusee", poids:1, manches:3, console:"n64", boite:"Perfect Dark (USA)" },
    { nom:"Star Fox 64", icone:"fusee", poids:1, manches:3, console:"n64", boite:"Star Fox 64 (USA)" },
    { nom:"Bomberman 64", icone:"feu", poids:1, manches:3, console:"n64", boite:"Bomberman 64 (USA)" },
    { nom:"Pokémon Stadium", icone:"eclair", poids:1, manches:2, places:2, console:"n64", boite:"Pokemon Stadium (USA)" },
    { nom:"Pokémon Stadium 2", icone:"eclair", poids:1, manches:3, console:"n64", boite:"Pokemon Stadium 2 (USA)" },
    { nom:"WWF No Mercy", icone:"poing", poids:1, manches:2, console:"n64", boite:"WWF No Mercy (USA)" },
    { nom:"Conker's Bad Fur Day", icone:"feu", poids:1, manches:2, console:"n64", boite:"Conker's Bad Fur Day (USA)" },
    { nom:"Mortal Kombat Trilogy", icone:"poing", poids:1, manches:2, places:2, console:"n64", boite:"Mortal Kombat Trilogy (USA)" },
    { nom:"Super Smash Bros. Melee", icone:"impact", poids:1, manches:3, console:"gc", boite:"Super Smash Bros. Melee (USA)" },
    { nom:"Soulcalibur II", icone:"epees", poids:1, manches:2, places:2, console:"gc", boite:"SoulCalibur II (USA)" },
    { nom:"TimeSplitters 2", icone:"fusee", poids:1, manches:3, console:"gc", boite:"TimeSplitters 2 (USA)" },
    { nom:"Super Smash Bros. Brawl", icone:"impact", poids:1, manches:3, console:"wii", boite:"Super Smash Bros. Brawl (USA)" },
    { nom:"Punch-Out!!", icone:"poing", poids:1, manches:2, places:2, console:"wii", boite:"Punch-Out!! (USA) (En,Fr,Es)" },
    { nom:"Super Smash Bros. Wii U", icone:"impact", poids:1, manches:3, console:"wiiu", boite:"Super Smash Bros. for Wii U (USA) (En,Fr,Es)" },
    { nom:"Street Fighter II Turbo", icone:"impact", poids:1, manches:2, places:2, console:"snes", boite:"Street Fighter II Turbo (USA)" },
    { nom:"Mortal Kombat II", icone:"poing", poids:1, manches:2, places:2, console:"snes", boite:"Mortal Kombat II (USA)" },
    { nom:"Killer Instinct", icone:"eclair", poids:1, manches:2, places:2, console:"snes", boite:"Killer Instinct (USA)" },
    { nom:"Super Bomberman 2", icone:"feu", poids:1, manches:3, console:"snes", boite:"Super Bomberman 2 (USA)" },
    { nom:"Tekken 3", icone:"poing", poids:1, manches:2, places:2, console:"ps1", boite:"Tekken 3 (USA)" },
    { nom:"Worms Armageddon", icone:"feu", poids:1, manches:2, console:"ps1", boite:"Worms Armageddon (USA)" },
    { nom:"Tekken Tag Tournament", icone:"poing", poids:1, manches:2, places:2, console:"ps2", boite:"Tekken Tag Tournament (USA) (v1.00)" },
    { nom:"Soulcalibur III", icone:"epees", poids:1, manches:2, places:2, console:"ps2", boite:"Soulcalibur III (USA)" },
    { nom:"Power Stone 2", icone:"epees", poids:1, manches:3, console:"dc", boite:"Power Stone 2 (USA)" },
    { nom:"Marvel vs. Capcom 2", icone:"eclair", poids:1, manches:2, places:2, console:"dc", boite:"Marvel vs. Capcom 2 (USA)" },
    { nom:"Mortal Kombat", icone:"poing", poids:1, manches:2, places:2, console:"gen", boite:"Mortal Kombat (World)" },
    { nom:"Halo", icone:"fusee", poids:1, manches:2, console:"xbox", boite:"Halo - Combat Evolved (USA)" },
    { nom:"Halo 2", icone:"fusee", poids:1, manches:2, console:"xbox", boite:"Halo 2 (USA, Europe) (En,Ja,Fr,De,Es,It,Zh,Ko)" },
    { nom:"Dead or Alive 3", icone:"poing", poids:1, manches:2, places:2, console:"xbox", boite:"Dead or Alive 3 (USA) (En,Ja)" },
    { nom:"Street Fighter 6", icone:"impact", poids:1, manches:2, places:2, console:"pc" },
    { nom:"Call of Duty", icone:"fusee", poids:1, manches:2, console:"pc" },
    { nom:"Gang Beasts", icone:"poing", poids:1, manches:3, console:"pc" },
    { nom:"Brawlhalla", icone:"epees", poids:1, manches:2, console:"pc" }
  ]},
  { cat:"Stratégie", rayon:"Stratégie", teinte:"#6D5BD0", jeux:[
    { nom:"Age of Empires II", icone:"chateau", poids:2, manches:1, console:"pc" },
    { nom:"StarCraft", icone:"vaisseau", poids:2, manches:1, console:"pc" },
    { nom:"Warcraft III", icone:"hache", poids:2, manches:1, console:"pc" },
    { nom:"StarCraft 64", icone:"vaisseau", poids:1, manches:1, places:2, console:"n64", boite:"StarCraft 64 (USA)" },
    { nom:"Échecs", icone:"piece", poids:1, manches:3, places:2 },
    { nom:"Dames", icone:"dames", poids:1, manches:2, places:2 },
    { nom:"Backgammon", icone:"dames", poids:1, manches:2, places:2 },
    { nom:"Puissance 4", icone:"dames", poids:1, manches:3, places:2 },
    { nom:"Bataille navale", icone:"navire", poids:1, manches:1, places:2 },
    { nom:"Stratego", icone:"chateau", poids:1, manches:1, places:2 },
    { nom:"Risk", icone:"globe", poids:2, manches:1 },
    { nom:"Carcassonne", icone:"chateau", poids:1, manches:1 },
    { nom:"7 Wonders", icone:"pyramide", poids:1, manches:1 }
  ]},
  { cat:"Adresse & réflexes", rayon:"Adresse", teinte:"#2E9E68", jeux:[
    { nom:"Baby-foot", icone:"babyfoot", poids:1, manches:2 },
    { nom:"Dards", icone:"cible", poids:1, manches:2 },
    { nom:"Billard", icone:"bille", poids:1, manches:1, places:2 },
    { nom:"Jeu de poches", icone:"poche", poids:1, manches:2 },
    { nom:"Crokinole", icone:"disque", poids:1, manches:2 },
    { nom:"Tetris", icone:"blocs", poids:1, manches:3, console:"n64", boite:"New Tetris, The (USA)" },
    { nom:"Quilles", icone:"quilles", poids:1, manches:2 },
    { nom:"Pétanque", icone:"petanque", poids:1, manches:2 },
    { nom:"Fers", icone:"fer", poids:1, manches:2 },
    { nom:"Mölkky", icone:"quilles", poids:1, manches:2 },
    { nom:"Washer", icone:"poche", poids:1, manches:2 },
    { nom:"Shuffleboard", icone:"disque", poids:1, manches:2 },
    { nom:"Jenga", icone:"tour", poids:1, manches:3 },
    { nom:"Dr. Mario 64", icone:"blocs", poids:1, manches:3, console:"n64", boite:"Dr. Mario 64 (USA)" },
    { nom:"Tetris Attack", icone:"blocs", poids:1, manches:3, places:2, console:"snes", boite:"Tetris Attack (USA) (En,Ja)" },
    { nom:"Dr. Mario", icone:"blocs", poids:1, manches:3, places:2, console:"nes", boite:"Dr. Mario (Japan, USA) (En)" },
    { nom:"Boom Blox", icone:"tour", poids:1, manches:3, console:"wii", boite:"Boom Blox (USA) (En,Fr,Es)" },
    { nom:"ChuChu Rocket!", icone:"blocs", poids:1, manches:3, console:"dc", boite:"ChuChu Rocket! (USA) (En,Ja,Fr,De,Es)" }
  ]},
  { cat:"Table", rayon:"Table", teinte:"#2F7FD1", jeux:[
    { nom:"Catan", icone:"hexagone", poids:2, manches:1 },
    { nom:"Mario Party", icone:"de", poids:2, manches:1, console:"n64", boite:"Mario Party (USA)" },
    { nom:"Trivial Pursuit", icone:"question", poids:1, manches:1 },
    { nom:"Monopoly", icone:"maisons", poids:2, manches:1 },
    { nom:"Les Aventuriers du rail", icone:"train", poids:2, manches:1 },
    { nom:"Scrabble", icone:"lettres", poids:1, manches:1 },
    { nom:"Boggle", icone:"lettres", poids:1, manches:3 },
    { nom:"Azul", icone:"carreaux", poids:1, manches:1 },
    { nom:"Splendor", icone:"gemme", poids:1, manches:1 },
    { nom:"Clue", icone:"loupe", poids:1, manches:1 },
    { nom:"Codenames", icone:"loupe", poids:1, manches:2 },
    { nom:"Rummikub", icone:"domino", poids:1, manches:2 },
    { nom:"Dominos", icone:"domino", poids:1, manches:3 },
    { nom:"Qwirkle", icone:"carreaux", poids:1, manches:1 },
    { nom:"Yahtzee", icone:"de", poids:1, manches:1 },
    { nom:"Toc", icone:"pion", poids:1, manches:1 },
    { nom:"Serpents et échelles", icone:"de", poids:1, manches:1 },
    { nom:"Quiz maison", icone:"question", poids:1, manches:3 },
    { nom:"Mario Party 2", icone:"de", poids:2, manches:1, console:"n64", boite:"Mario Party 2 (USA)" },
    { nom:"Mario Party 3", icone:"de", poids:2, manches:1, console:"n64", boite:"Mario Party 3 (USA)" },
    { nom:"Mario Party 4", icone:"de", poids:2, manches:1, console:"gc", boite:"Mario Party 4 (USA)" },
    { nom:"Mario Party 5", icone:"de", poids:2, manches:1, console:"gc", boite:"Mario Party 5 (USA)" },
    { nom:"Mario Party 6", icone:"de", poids:2, manches:1, console:"gc", boite:"Mario Party 6 (USA)" },
    { nom:"Mario Party 7", icone:"de", poids:2, manches:1, console:"gc", boite:"Mario Party 7 (USA)" },
    { nom:"Mario Party 8", icone:"de", poids:2, manches:1, console:"wii", boite:"Mario Party 8 (USA)" },
    { nom:"Mario Party 9", icone:"de", poids:2, manches:1, console:"wii", boite:"Mario Party 9 (USA)" },
    { nom:"Wii Party", icone:"de", poids:2, manches:1, console:"wii", boite:"Wii Party (USA)" },
    { nom:"Mario Party 10", icone:"de", poids:2, manches:1, console:"wiiu", boite:"Mario Party 10 (USA) (En,Fr,Es)" },
    { nom:"Crash Bash", icone:"de", poids:1, manches:3, console:"ps1", boite:"Crash Bash (USA)" },
    { nom:"Buzz!", icone:"question", poids:1, manches:2, console:"ps2", boite:"Buzz! The Mega Quiz (USA)" }
  ]},
  { cat:"Cartes", rayon:"Cartes", teinte:"#14899B", jeux:[
    { nom:"Poker", icone:"jetons", poids:2, manches:1 },
    { nom:"UNO", icone:"cartes", poids:1, manches:3 },
    { nom:"500", icone:"pique", poids:1, manches:1 },
    { nom:"Huit américain", icone:"coeur", poids:1, manches:3 },
    { nom:"Trou de cul", icone:"cartes", poids:1, manches:3 },
    { nom:"Skip-Bo", icone:"cartes", poids:1, manches:1 },
    { nom:"Phase 10", icone:"cartes", poids:1, manches:1 },
    { nom:"Crible", icone:"pique", poids:1, manches:2, places:2 },
    { nom:"Dame de pique", icone:"pique", poids:1, manches:1 },
    { nom:"Rami", icone:"coeur", poids:1, manches:2 },
    { nom:"Blackjack", icone:"jetons", poids:1, manches:3 },
    { nom:"Dobble", icone:"cartes", poids:1, manches:3 },
    { nom:"Exploding Kittens", icone:"cartes", poids:1, manches:2 },
    { nom:"Love Letter", icone:"coeur", poids:1, manches:2 },
    { nom:"Mille Bornes", icone:"cartes", poids:1, manches:1 }
  ]},
  { cat:"Ambiance", rayon:"Ambiance", teinte:"#C2418B", jeux:[
    { nom:"Quiz musical", icone:"note", poids:1, manches:3 },
    { nom:"Karaoké", icone:"micro", poids:1, manches:1 },
    { nom:"Just Dance", icone:"danse", poids:1, manches:2, console:"wii", boite:"Just Dance (USA)" },
    { nom:"Time's Up !", icone:"sablier", poids:1, manches:3 },
    { nom:"Tabou", icone:"sablier", poids:1, manches:2 },
    { nom:"Pictionary", icone:"crayon", poids:1, manches:2 },
    { nom:"Mimes", icone:"danse", poids:1, manches:2 },
    { nom:"Dixit", icone:"crayon", poids:1, manches:1 },
    { nom:"Loup-garou", icone:"loup", poids:1, manches:2 },
    { nom:"Guitar Hero", icone:"guitare", poids:1, manches:3, console:"ps2", boite:"Guitar Hero (USA)" },
    { nom:"Guitar Hero II", icone:"guitare", poids:1, manches:3, console:"ps2", boite:"Guitar Hero II (USA)" },
    { nom:"SingStar", icone:"micro", poids:1, manches:2, console:"ps2", boite:"SingStar Rocks! (USA)" },
    { nom:"Dance Dance Revolution", icone:"danse", poids:1, manches:3, console:"ps1", boite:"Dance Dance Revolution (USA)" },
    { nom:"Bishi Bashi Special", icone:"sablier", poids:1, manches:3, console:"ps1", boite:"Bishi Bashi Special (Europe)" },
    { nom:"WarioWare", icone:"sablier", poids:1, manches:3, console:"gc", boite:"WarioWare, Inc. - Mega Party Game$! (USA)" },
    { nom:"WarioWare: Smooth Moves", icone:"sablier", poids:1, manches:3, console:"wii", boite:"WarioWare - Smooth Moves (USA) (En,Fr,Es)" },
    { nom:"Rayman contre les lapins crétins", icone:"eclair", poids:1, manches:3, console:"wii", boite:"Rayman Raving Rabbids TV Party (USA)" },
    { nom:"Nintendo Land", icone:"danse", poids:1, manches:3, console:"wiiu", boite:"Nintendo Land (USA) (En,Fr,Es)" },
    { nom:"Fuzion Frenzy", icone:"eclair", poids:1, manches:3, console:"xbox", boite:"Fuzion Frenzy (USA)" },
    { nom:"Jackbox", icone:"micro", poids:1, manches:3, console:"pc" }
  ]}
];
