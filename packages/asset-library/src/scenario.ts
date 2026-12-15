import { isAdventure, type Campaign, type CampaignId, type Sheet } from '@tableverse/game-schema'

function unit(
  name: string,
  model: Sheet['model'],
  ability: Sheet['ability'],
  hp: number,
  speed: number,
  range: number,
  dice: number,
  armor: number,
  control: number,
  cost: number,
  skills = [2, 2, 2],
): Sheet {
  return { name, model, ability, hp, speed, range, dice, armor, control, cost, skills }
}
const ranks: Record<CampaignId, Sheet[]> = {
  citadels: [
    unit('Veilleur', 'azurePaladin', 'guard', 7, 2, 1, 4, 3, 3, 4),
    unit('Arpenteuse', 'ashWheel', 'dash', 4, 4, 1, 3, 5, 1, 2),
    unit('Oracle', 'seer', 'heal', 5, 3, 3, 2, 5, 2, 3),
    unit('Régente', 'ashRegent', 'focus', 5, 2, 4, 4, 4, 2, 5),
    unit('Titan', 'azureTitan', 'arc', 9, 2, 2, 5, 4, 3, 6),
  ],
  rift: [
    unit('Copilote', 'droid', 'heal', 5, 3, 2, 3, 4, 2, 3),
    unit('Luciole', 'azureDrone', 'dash', 4, 5, 2, 2, 5, 1, 3),
    unit('Manta', 'clubSkiff', 'fear', 5, 3, 4, 3, 5, 2, 4),
    unit('Moissonneur', 'ashCrawler', 'guard', 8, 2, 2, 4, 3, 2, 5),
    unit('Chimère', 'clubGalleon', 'arc', 6, 3, 3, 4, 4, 2, 5),
  ],
  briar: [
    unit('Sylve', 'druid', 'heal', 10, 3, 3, 2, 5, 1, 3, [1, 4, 3]),
    unit('Brune', 'warden', 'guard', 15, 3, 1, 4, 3, 2, 3, [5, 1, 2]),
    unit('Lys', 'swift', 'dash', 10, 5, 2, 3, 5, 1, 3, [3, 3, 2]),
    unit('Corneille', 'wizard', 'arc', 8, 3, 4, 3, 6, 1, 3, [1, 5, 2]),
    unit('Silex', 'bard', 'fear', 11, 3, 2, 3, 4, 2, 3, [2, 1, 5]),
  ],
  masque: [
    unit('La Souffleuse', 'bard', 'heal', 10, 3, 2, 3, 5, 2, 3, [1, 3, 5]),
    unit('Le Machiniste', 'tinkerer', 'guard', 14, 3, 1, 4, 3, 3, 3, [5, 3, 1]),
    unit('La Doublure', 'jester', 'dash', 10, 5, 2, 3, 5, 1, 3, [3, 2, 4]),
    unit('Le Parfumeur', 'alchemist', 'fear', 9, 4, 3, 3, 5, 2, 3, [1, 5, 3]),
    unit('La Costumière', 'sun', 'focus', 11, 3, 3, 3, 4, 2, 3, [3, 4, 2]),
  ],
}
function encounter(
  name: string,
  text: string,
  action: string,
  skill: number,
  alternative: string,
  other: number,
  dc: number,
  prize: number,
  success: string,
  alternatePrize: number,
  resolution: string,
) {
  return {
    name,
    text,
    action,
    skill,
    alternative,
    other,
    dc,
    prize,
    success,
    alternatePrize,
    resolution,
  }
}
const forest = [
  encounter(
    'La fontaine sans reflet',
    'Une enfant de mousse garde la clef dans ses mains closes. Elle attend depuis cent ans que quelqu’un lui dise son nom.',
    'Déchiffrer la margelle',
    1,
    'Lui inventer un nom',
    2,
    12,
    1,
    'Elle se nomme Pluie. Dans sa paume, la clef se change en une graine de lumière.',
    3,
    'Baptisée Écume, la petite gardienne glisse une étoile au creux de votre main.',
  ),
  encounter(
    'Le cerf de verre',
    'Ses bois ont poussé dans le portail. Un ruban rouge s’y agite comme une langue de feu.',
    'Soulever la grille',
    0,
    'Apaiser le cerf',
    2,
    13,
    2,
    'Le cerf passe la tête entre les barreaux et vous offre un fragment de ses bois.',
    1,
    'Le cerf s’incline et dépose une branche de cristal dans vos bras.',
  ),
  encounter(
    'Le moulin des ombres',
    'Une roue tourne à rebours. Les noms des disparus sont gravés sur ses pales. Un tour de plus et le vôtre y figurera.',
    'Bloquer la roue',
    0,
    'Inverser le sort',
    1,
    14,
    0,
    'La roue cède. Des lucioles portant les souvenirs des disparus s’élèvent du ruisseau.',
    2,
    'La roue repart dans le bon sens. Les noms effacés laissent sur vous un voile protecteur.',
  ),
]
const opera = [
  encounter(
    'La loge des glaces',
    'La cantatrice a disparu avant le dernier acte. Son miroir retient la couleur du masque de la dernière personne entrée.',
    'Polir le miroir',
    1,
    'Faire parler la coiffeuse',
    2,
    12,
    0,
    'Sous les lampes, une silhouette apparaît derrière le fauteuil vide.',
    1,
    'La coiffeuse raconte comment un passant a fui par le monte-charge. Elle vous confie sa bague.',
  ),
  encounter(
    'Les cintres',
    'Un accessoiriste a vu tomber une broche dans le filet. Le treuil est bloqué et le rideau va se lever.',
    'Hisser le filet',
    0,
    'Convaincre le régisseur',
    2,
    13,
    3,
    'Une broche émaillée tombe à vos pieds. Son motif est encore intact.',
    0,
    'Le régisseur abaisse les décors. Un bijou roule vers la trappe et révèle une fiole cachée.',
  ),
  encounter(
    'Le vestiaire',
    'Un manteau emprunté a été remis sur le mauvais crochet. Il porte une odeur que le valet reconnaîtrait entre mille.',
    'Comparer les flacons',
    1,
    'Réveiller le valet',
    0,
    14,
    1,
    'Le valet ouvre le registre des parfums, cachet après cachet.',
    3,
    'Le valet retrouve le flacon tombé dans sa poche. Son parfum vous redonne des forces.',
  ),
]
const stories: Record<CampaignId, [string, string]> = {
  citadels: [
    'Les cloches de la citadelle sonnent. Tenez la majorité autour des trois bastions. La bannière couronnée rapporte un point de plus.',
    'La couronne d’ambre a trouvé sa légion.',
  ],
  rift: [
    'Trois noyaux dérivent à la frontière des mondes. Ramenez-les au voisinage de votre porte sans les perdre dans la tempête.',
    'Les dernières coques basculent dans la faille avant sa fermeture.',
  ],
  briar: [
    'Les villageois se sont endormis debout. Libérez les trois sceaux de la forêt, puis abattez la Racine noire au centre.',
    'Au premier rayon, les dormeurs ouvrent les yeux. Pluie a fait pousser un arbre là où se trouvait la Racine.',
  ],
  masque: [
    'La soliste a disparu dans un théâtre fermé. Cherchez les témoins, comparez les indices du dossier et accusez sur la scène centrale.',
    'Une trappe s’ouvre sous la scène. La cantatrice reparaît, démasque son ravisseur et entame le dernier air.',
  ],
}
export function scenario(mode: CampaignId): Campaign {
  const rpg = isAdventure(mode),
    detective = mode === 'masque'
  const terrain = Array<number>(81).fill(0)
  const place = (t: number, ids: number[]) => ids.forEach((i) => (terrain[i] = t))
  if (rpg) {
    place(
      1,
      detective ? [12, 14, 20, 24, 30, 32, 48, 50, 56, 60] : [11, 15, 21, 23, 37, 43, 48, 50, 58],
    )
    place(2, detective ? [10, 17, 38, 42, 64, 70] : [3, 5, 19, 25, 29, 33, 55, 61, 66, 68])
    place(3, detective ? [31, 49] : [22, 47, 51])
    place(4, [57, 59])
    place(5, [9, 71])
  } else {
    place(1, mode === 'rift' ? [12, 23, 30, 50, 57, 68] : [12, 14, 21, 23, 37, 43, 57, 59, 66, 68])
    place(2, [10, 16, 28, 34, 46, 52, 64, 70])
    place(4, [13, 67])
    place(3, mode === 'rift' ? [22, 58] : [31, 49])
    if (mode === 'rift') place(5, [26, 54])
  }
  return structuredClone({
    mode,
    intro: stories[mode][0],
    ending: stories[mode][1],
    rounds: detective ? 9 : rpg ? 12 : mode === 'rift' ? 9 : 7,
    goal: detective ? 14 : rpg ? 18 : mode === 'rift' ? 12 : 16,
    actions: 2,
    advanced: true,
    contracts: !rpg,
    budget: mode === 'rift' ? 12 : 11,
    energy: rpg ? 3 : 2,
    director: false,
    notes:
      'Demandez à chacun ce que son personnage voudrait sauver. Utilisez une faveur pour soutenir le groupe ou une épreuve pour le pousser à agir.',
    terrain,
    bases: rpg ? [76, 75, 77, 67] : [72, 8, 0, 80],
    sites: rpg ? [18, 6, 62] : [20, 40, 60],
    throne: 40,
    foes: rpg ? [28, 16, 52] : [],
    roster: ranks[mode],
    enemy: detective
      ? unit('Masque errant', 'ghost', 'fear', 5, 2, 1, 2, 5, 1, 2)
      : unit('Ronce vive', 'spider', 'fear', 5, 2, 1, 2, 5, 1, 2),
    boss: unit('Racine noire', 'golem', 'arc', 12, 2, 2, 4, 4, 3, 6),
    scenes: detective ? opera : forest,
    suspects: ['Ariane', 'Clovis', 'Noor', 'Silas', ...(detective ? ['Isée', 'Valère'] : [])],
  })
}
