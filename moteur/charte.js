// Coordonnées de la grille Photoshop. Les boîtes de cache incluent la transparence.
export const charte = {
  page: { w:2480, h:3508, dpi:300, mm:[210,297] },
  couleurs: { or:'#b09560', texte:'#333333', blanc:'#ffffff', pied:'#4b4b4b' },
  polices: { M400:'Regular', M500:'Medium', M600:'SemiBold', M700:'Bold', G700:'Georgia Bold' },
  // Famille, corps en pt, couleur, approche en millièmes de cadratin
  styles: {
    reference:['M500',12,'or',50], pastille:['M500',9.67710357,'blanc',50],
    titre:['G700',18,'or'], publics:['M400',12,'texte'], publicsLongs:['M400',11,'texte'],
    etiquette:['M700',9,'or'], accroche:['M700',10,'or'], description:['M500',9,'texte'],
    indem:['M600',10,'or'], reserve:['M500',7,'texte'],
    objectifsTitre:['G700',10,'blanc',5], resumeTitre:['G700',16,'texte',5],
    corps:['M400',10,'texte'], inscription:['G700',11.3290715,'blanc',5],
    contact:['M400',11.3290715,'or',5], legales:['M400',7,'pied',5]
  },
  fond:'backgrounds/fond-commun.png',
  financeurs: { DPC:'logos/coin-odpc-ombre-891ae0ea.png', 'FIF PL':'logos/coin-fif-pl-ombre-c56c9399.png' },
  coin:[1930,0],
  macarons: {
    CV:['classe-virtuelle-place-dfd798f5.png',229,1094], PI:['pi-place-52afee95.png',226,1091],
    DPC:['fc-dpc-place-66d7d997.png',222,1088], AC:['epp-audit-place-19122e52.png',231,1095],
    FIFPL:['fif-pl-formation-continue-0dedc9d3.png',222,1088,210,210],
    VC:['Macaron EPP pour vignettes cliniques.png',231,1095,192,192]
  },
  image:{ cache:'decorations/masque-image-place-c12448af.png',x:188,y:1053 },
  entete:{
    reference:[1239.132,495.309,1860], basReference:516, margePublic:68.375, espaceTitrePublic:94.458,
    titreX:187.547, titreLarge:183.547, largeur:2105, pas:90, publicX:192.847,
    publicLargeur:2050, bas:1055, pasPublic:60, pasLong:55, ecartPastille:176.167,
    pastille:[190,437.488,48.21,460], cache:'decorations/pastille-place-556d26db.png'
  },
  infos:{
    axes:1130.029, largeurLabel:274, droite:2270, largeurDescription:910, pas:45,
    format:[1270.215,1324.943,1145.369,1328.796,1208.367,1318],
    duree:[1531.215,1320.943,1409.369,1319.796,1472.367,1582],
    tarif:[1795.215,1319.943,1680.369,1321.304,1734.867,1847], reserve:[1323.134,1780.336],
    surlignage:'decorations/surlignage-place-918f32ec.png', decalage:[-6,-34.37], margeFond:11
  },
  colonnes:{
    objectifTitre:[587.413,2002.035,780],resumeTitre:[1636.413,2002.035,1210],
    haut:2047, bas:3082, premiereBase:31.1, debut:190, retraitObjectifs:78,
    interligneObjectifs:12, centre:2565, minMarge:20, largeur:666.27, largeurEtendue:674.76,
    seuilLarge:84, retraitEtendu:76, xPuce:217, xPuceLarge:223, avancePuce:32,
    puce:'pictogrammes/puce-place-5cf6f0a1.png', resumeX:1073.142, resumeLarge:1066.07,
    espaceResume:59.668, fin:2289, pasResume:16
  },
  pied:{
    inscription:[684.717,3237.494,337], telephone:[1156.706,3239.226,374],
    courriel:[1731.056,3239.226,598], legales:[1240.965,3434.377,2190], interligne:11
  },
  typo:{ fauxGras:0.95, avanceGras:1.2, espaceMini:0.80, espaceMax:1.33, seuilCesure:6, bord:2, maxCesures:8 },
  export:{ qualite:0.88, dpiOptimise:150 }
};
export const px = pt => pt * charte.page.dpi / 72;
