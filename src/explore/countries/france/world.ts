import { C } from '../../kit/palette';
import type { CountryWorld, Placement, Vec2 } from '../../types';

// Positions follow the real map, about 18 units a degree with 46.6° N, 2.4° E in the middle, nudged apart where it's crowded.

/** The Eiffel Tower, and its garden running south-east from it, as the real one does. */
const TOWER: Vec2 = [-4, -46.9];
/** A place in that garden: so far out from the tower, so far to the right as you walk up to it. */
const mars = (out: number, side: number): Vec2 => [TOWER[0] + out * 0.574 + side * 0.819, TOWER[1] + out * 0.819 - side * 0.574];
/** Facings there: from the tower, to the tower, and across the garden from its right and left. */
const M = { from: 145, to: 325, fromRight: 235, fromLeft: 55 };

/** A field: `n` rows of `across` pieces side by side. The rows run along the way it faces' width. */
const field = (model: string, [x, z]: Vec2, facing: number, across: number, n: number, wide: number, gap: number, scale = 1): Placement[] => {
  const a = (facing * Math.PI) / 180;
  return Array.from({ length: across * n }, (_, i) => {
    const [side, on] = [((i % across) - (across - 1) / 2) * wide, (Math.floor(i / across) - (n - 1) / 2) * gap];
    return { model, at: [x + Math.cos(a) * side + Math.sin(a) * on, z + Math.sin(a) * side - Math.cos(a) * on], facing, scale };
  });
};

/** One model in several places, each turned its own way. */
const each = (model: string, scale: number, ...places: Vec2[]): Placement[] => places.map((at, i) => ({ model, at, scale: scale * (1 + (i % 3) * 0.12), facing: i * 70 }));

const world: CountryWorld = {
  id: 'FRA',
  slug: 'france',
  tagline: 'Castles, cheese, lavender and a little car to see them in.',
  // A café waltz: a major scale with its sixth and seventh, without the fourth.
  music: { scale: [0, 2, 4, 7, 9, 11], root: 60, tempo: 108, bar: 3, voice: 'accordion' },
  ambience: [
    // Provence; Alsace and Normandy; Brittany's bay and the Camargue.
    { kind: 'cicadas', at: [52, 51], radius: 34 },
    { kind: 'bells', at: [44, -34], radius: 28 },
    { kind: 'bells', at: [-32, -34], radius: 28 },
    { kind: 'gulls', at: [-68, -36], radius: 34 },
    { kind: 'gulls', at: [28, 58], radius: 24 },
  ],
  atmosphere: {
    // Keep the warm Impressionist palette in the open interior.
    base: { sky: ['#f5e8db', '#ffe6bd', '#e2daf1', '#9ab7eb'], fog: [67, 260], clouds: [1.08, 1], sun: 0.94 },
    regions: [
      // Channel and Atlantic air over Brittany and Normandy.
      { at: [-63, -39], radius: 51, air: { sky: ['#d2e0e8', '#e8eced', '#bccedd', '#a1b8d1'], fog: [37, 153], clouds: [0.69, 1.03], sun: 0.54 } },
      // Soft late-summer light around Paris and over the Loire.
      { at: [3, -28], radius: 41, air: { sky: ['#f5e9dd', '#ffe8c2', '#dbdef2', '#92b3e8'], fog: [72, 275], clouds: [1.11, 1], sun: 0.96 } },
      // Cooler haze around Mont Blanc, with the near ridges still clear.
      { at: [57, 13], radius: 35, air: { sky: ['#cedfe9', '#e7ebf1', '#b4c9e1', '#91add4'], fog: [42, 168], clouds: [0.76, 1], sun: 0.63 } },
      // Clear, warm Mediterranean light over Provence and the Camargue.
      { at: [44, 53], radius: 41, air: { sky: ['#f6e5cf', '#ffe7b8', '#c1ddf4', '#82ace7'], fog: [92, 316], clouds: [1.48, 1.08], sun: 1 } },
    ],
  },
  scenery: {
    // The sun stays southwest of the map so the original exhibit fronts catch the light.
    sun: { at: [-85, 90, 100], light: '#ffe2b0' },
    ambient: { above: '#f3f0ff', below: '#f2e4e6' },
    clouds: { top: '#fffaee', foot: '#e4cbe6' },
    shores: 'chalk',
    sails: { hull: '#5b7fae', sail: '#cf7a5c' },
    // The Montgolfier brothers' blue and gold, and the flag's colours.
    balloons: [['#4a68c8', '#4a68c8', '#f3cb62', '#4a68c8', '#f3cb62'], ['#fff3dc', '#5878d4', '#fff3dc', '#ffffff', '#ee7269'], ['#4a68c8', '#f3cb62'], ['#fff3dc', '#5878d4', '#fff3dc', '#ffffff', '#ee7269']],
  },
  weather: [
    { kind: 'snow', at: [58, 13.6], radius: 20 },
    { kind: 'shower', at: [-72, -30], radius: 18, rainbow: [-128, -78] },
    { kind: 'petals', at: [52, 51], radius: 17, color: '#a78be0' },
  ],
  // prettier-ignore
  outline: [
    // Dunkirk, the Ardennes, Alsace.
    [-3, -78], [6, -78], [22, -67], [34, -58], [49, -52], [70, -43], [68, -30], [63, -16], [55, -5],
    // The Alps, the Riviera, the Rhône's delta.
    [59, 2], [69, 9], [70, 22], [65, 34], [66, 48], [57, 58], [44, 64], [32, 65], [20, 62], [10, 64],
    // The Pyrenees, the Atlantic.
    [8, 76], [-10, 75], [-32, 73], [-52, 62], [-49, 44], [-46, 27], [-49, 12], [-53, -2], [-62, -13],
    // Brittany's nose, the bay of Mont-Saint-Michel, the Cotentin.
    [-76, -20], [-90, -24], [-83, -30], [-91, -36], [-78, -42], [-62, -38], [-52, -37], [-49.5, -44], [-54, -58], [-45, -60], [-40, -50],
    [-32, -49], [-27, -55], [-18, -67.5],
  ],
  ground: {
    base: C.mint,
    patches: [
      { at: mars(29.5, 0), radius: 24, color: '#bfe8b4' },
      // Wheat of the Beauce and the north.
      { at: [-20, -29], radius: 12, color: '#f4ebc0' },
      { at: [12, -69], radius: 14, color: '#f0ecc4' },
      // Normandy and Brittany.
      { at: [-38, -42], radius: 16, color: '#b4e6b0' },
      { at: [-74, -31], radius: 17, color: '#d8ebc9' },
      // Champagne, Alsace, Burgundy.
      { at: [28, -48], radius: 13, color: '#dcecb8' },
      { at: [58, -30], radius: 15, color: '#d3ecb4' },
      { at: [38, -10], radius: 14, color: '#e2ecb6' },
      // Snow.
      { at: [58, 12], radius: 19, color: C.snow },
      { at: [60, 28], radius: 12, color: C.snow },
      { at: [-22, 73], radius: 17, color: '#eef4f0' },
      // Auvergne, the Dordogne, the pine coast.
      { at: [13, 13], radius: 15, color: '#b9e3b0' },
      { at: [-14, 20], radius: 17, color: '#aedcb0' },
      { at: [-45, 44], radius: 15, color: '#f1ebcc' },
      { at: [-34, 2], radius: 13, color: '#dcefc0' },
      // Provence, and the stony hills across the Rhône.
      { at: [51, 47], radius: 17, color: '#ebe2ee' },
      { at: [9, 44], radius: 16, color: '#ecebc6' },
      { at: [24, 56], radius: 12, color: '#f3ecd2' },
    ],
    rivers: [
      // The Seine, round behind the tower to the Channel.
      { points: [[28, -42], [22, -51], [12, -59], [1, -60], [-10.2, -55.7], [-17, -51], [-22.6, -51.6], [-29, -57]], width: 3 },
      // The Loire, down from Auvergne and past the castle.
      { points: [[13, 21], [10.5, 14], [5, 8], [-1, -4], [-8, -14], [-16, -20.5], [-28, -21], [-42, -16.4], [-54, -12], [-66, -9]], width: 3 },
      // The Rhône.
      { points: [[50, -3], [46.4, 3], [42, 9.2], [37.4, 16], [34, 24], [35.4, 34], [37, 44], [33.6, 54], [31, 67]], width: 3 },
      // The Gardon, through the aqueduct.
      { points: [[4, 36.6], [10, 38.7], [16, 40.7], [22, 42.9], [28.6, 47], [36, 49.6]], width: 2.6 },
      // The Garonne.
      { points: [[-8, 61], [-10.4, 55], [-14, 50.5], [-20, 44], [-29, 37.6], [-38, 31.4], [-48, 24]], width: 2.8 },
    ],
    roads: [
      // Through the garden, round its pool, under the tower and over the river.
      { points: [mars(65.5, 0), mars(57.5, 0), mars(50.5, 0), mars(46.5, 0)] },
      { points: [mars(46.5, 0), mars(44.9, 3), mars(41.9, 4.4), mars(27.1, 4.4), mars(24.1, 3), mars(22.5, 0)], width: 2.2 },
      { points: [mars(46.5, 0), mars(44.9, -3), mars(41.9, -4.4), mars(27.1, -4.4), mars(24.1, -3), mars(22.5, 0)], width: 2.2 },
      { points: [mars(22.5, 0), mars(17.5, 0), mars(0, 0), mars(-10.8, 0), mars(-15, 0), mars(-19, 2), [-8, -67.6], [0, -69.4], [9, -69], [18, -62.5], [28, -53], [34, -45], [36, -34]] },
      // West to Normandy, and on to the end of Brittany.
      { points: [mars(17.5, 0), [-1, -30], [-10, -30], [-20, -33.6], [-31, -36.4], [-40, -40.4], [-46, -42.4]] },
      { points: [[-41, -40.6], [-46, -33], [-56, -30], [-67, -32], [-77, -31]] },
      // Lorraine, Alsace, and back past the bakery.
      { points: [[36, -34], [36.6, -24], [35.4, -13], [33.4, -5], mars(57.5, 0)] },
      { points: [[36, -30], [46, -28], [55, -32], [61, -28], [57, -18], [47, -9], [40, -5.4], [33.6, -5.6]] },
      // Down the Rhône to the Camargue.
      { points: [mars(65.5, 0), [29.6, 13], [27, 23], [26, 32], [27.4, 39.6], [28.4, 46.8], [29.2, 52], [28, 56]] },
      // Round by the Alps and Provence.
      { points: [mars(65.5, 0), [40.4, 12], [44.4, 15.2], [45.4, 19.6], [43.4, 24.8], [43.4, 30], [48, 36], [51, 40.2], [48.6, 43], [43, 42.2], [36.6, 39.6], [31.6, 37.6], [28.6, 35], [26.4, 31]] },
      { points: [[50.8, 41.8], [54, 46], [53, 52]], width: 2.4 },
      // Over the Loire to the castle, and up to Brittany's road.
      { points: [[29.6, 3], [20, 4.4], [10, 1.2], [1.8, 2], [-8, 5], [-19, 5.4], [-29, 7], [-36, 2], [-39, -8], [-42, -16.4], [-45, -25], [-47, -32.6]] },
      // The caves, the cheese, the mountains and the pine coast.
      { points: [[26.4, 29], [16, 26.6], [6, 30.4], [-5, 33.4], [-14, 33.4], [-22, 31.4], [-30.2, 26.6]] },
      { points: [[-3, 33.2], [-4.6, 40], [-7, 46], [-14, 50.5], [-20, 54.6], [-27, 57], [-36, 56], [-42, 48], [-39, 40], [-34, 34.4], [-30.2, 29], [-30.4, 22], [-31.4, 14], [-29, 7]] },
    ],
  },
  spawn: { at: mars(61, 0), facing: M.to },
  exhibits: [
    {
      id: 'eiffel-tower',
      kind: 'place',
      model: 'eiffel-tower',
      at: TOWER,
      facing: M.from,
      scale: 0.64,
      reach: 6,
      title: 'Eiffel Tower',
      place: 'Paris',
      text: 'Built for the 1889 World’s Fair, this iron tower was only meant to be temporary and was due to come down in 1909. It was spared partly because it proved so useful for radio.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Eiffel_Tower' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Paris_-_Eiffelturm_und_Marsfeld2.jpg/960px-Paris_-_Eiffelturm_und_Marsfeld2.jpg',
        width: 960,
        height: 988,
        alt: 'The Eiffel Tower above the long green Champ de Mars, with Paris all around',
        author: 'Wladyslaw (Taxiarchos228)',
        licence: { name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:Paris_-_Eiffelturm_und_Marsfeld2.jpg',
      },
    },
    {
      id: 'mont-saint-michel',
      kind: 'place',
      model: 'mont-saint-michel',
      at: [-57.4, -45],
      facing: 105,
      reach: 6,
      title: 'Mont-Saint-Michel',
      place: 'Normandy coast',
      text: 'An abbey crowns this little rocky island. Pilgrims once crossed to it on foot at low tide, but the sea could come back and drown the unlucky ones.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Mont-Saint-Michel' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Mont_St_Michel_3%2C_Brittany%2C_France_-_July_2011.jpg/960px-Mont_St_Michel_3%2C_Brittany%2C_France_-_July_2011.jpg',
        width: 960,
        height: 681,
        alt: 'Mont-Saint-Michel and its abbey rising behind a river and green marsh',
        author: 'David Iliff',
        licence: { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:Mont_St_Michel_3,_Brittany,_France_-_July_2011.jpg',
      },
    },
    {
      id: 'chambord',
      kind: 'place',
      model: 'chambord',
      at: [-23, -8.4],
      facing: 195,
      title: 'Château de Chambord',
      place: 'Loire Valley',
      text: 'King Francis I had this huge castle built as a hunting lodge. At its heart are two spiral staircases twisted together, so people can climb them without their paths ever meeting.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Château_de_Chambord' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Ch%C3%A2teau_de_Chambord._France.jpg/960px-Ch%C3%A2teau_de_Chambord._France.jpg',
        width: 960,
        height: 575,
        alt: 'The pale Château de Chambord with its round towers and crowded roof of chimneys and turrets',
        author: 'Ввласенко',
        licence: { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:Ch%C3%A2teau_de_Chambord._France.jpg',
      },
    },
    {
      id: 'pont-du-gard',
      kind: 'place',
      model: 'pont-du-gard',
      at: [16, 40.7],
      facing: 108.5,
      title: 'Pont du Gard',
      place: 'Near Nîmes',
      text: 'Nearly 2,000 years ago, Romans built this bridge to carry water, not people, on its way to the city of Nîmes. Its big stones were cut to fit so well that they needed hardly any mortar.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Pont_du_Gard' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Pont_du_Gard_SE_Provence.jpg/960px-Pont_du_Gard_SE_Provence.jpg',
        width: 960,
        height: 640,
        alt: 'The three tiers of stone arches of the Pont du Gard across a river valley',
        author: 'Wolfgang Moroder',
        licence: { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:Pont_du_Gard_SE_Provence.jpg',
      },
    },
    {
      id: 'mont-blanc',
      kind: 'nature',
      model: 'mont-blanc',
      at: [58, 13.6],
      facing: 268,
      scale: 0.72,
      reach: 8,
      title: 'Mont Blanc',
      place: 'Alps, on the border with Italy',
      text: 'This snowy giant in the Alps, on the border with Italy, wears a cap of ice all year. Jacques Balmat and Michel-Gabriel Paccard made the first recorded climb to the top in 1786.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Mont_Blanc' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/Chamonix_valley_from_la_Fl%C3%A9g%C3%A8re%2C2010_07.JPG/960px-Chamonix_valley_from_la_Fl%C3%A9g%C3%A8re%2C2010_07.JPG',
        width: 960,
        height: 640,
        alt: 'Snow-covered Mont Blanc high above the Chamonix valley',
        author: 'Ximonic, Simo Räsänen',
        licence: { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:Chamonix_valley_from_la_Fl%C3%A9g%C3%A8re,2010_07.JPG',
      },
    },
    {
      id: 'camargue',
      kind: 'nature',
      model: 'camargue',
      at: [20.6, 54.4],
      facing: 95,
      title: 'Camargue horses',
      place: 'Rhône delta',
      text: 'Small white horses live in half-wild herds in these marshes. Surprisingly, their foals are born dark and slowly turn pale as they grow up.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Camargue_horse' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Camargue_suckling.JPG/960px-Camargue_suckling.JPG',
        width: 960,
        height: 718,
        alt: 'A white Camargue horse grazing while its dark foal suckles',
        author: 'TwoWings',
        licence: { name: 'Public domain', url: 'https://en.wikipedia.org/wiki/Public_domain' },
        source: 'https://commons.wikimedia.org/wiki/File:Camargue_suckling.JPG',
      },
    },
    {
      id: 'baguette',
      kind: 'food',
      model: 'bakery',
      at: [42.2, -17.6],
      facing: 194,
      title: 'Baguette',
      place: 'Burgundy',
      text: 'French law says a “traditional” baguette is made from wheat flour, water, yeast and salt, with only tiny amounts of a few other flours allowed. In 2022 UNESCO listed the craft as living heritage.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Baguette' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Baguettes%2C.jpg/500px-Baguettes%2C.jpg',
        width: 500,
        height: 625,
        alt: 'Two golden baguettes poking out of a paper bag',
        author: 'Abdellah zou',
        licence: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:Baguettes,.jpg',
      },
    },
    {
      id: 'roquefort',
      kind: 'food',
      model: 'roquefort',
      at: [2.4, 46.6],
      facing: 280,
      title: 'Roquefort',
      place: 'Aveyron',
      text: 'This blue cheese is made from sheep’s milk and must ripen in the caves of one village. A legend says a shepherd left his lunch in a cave and came back months later to find it turned blue.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Roquefort' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Wikicheese_-_Roquefort_-_20150417_-_003.jpg/960px-Wikicheese_-_Roquefort_-_20150417_-_003.jpg',
        width: 960,
        height: 640,
        alt: 'A wedge of ivory Roquefort cheese speckled with blue-green mould on a slate',
        author: 'Thesupermat',
        licence: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:Wikicheese_-_Roquefort_-_20150417_-_003.jpg',
      },
    },
    {
      id: 'joan-of-arc',
      kind: 'person',
      model: 'joan-of-arc',
      at: [41.4, -36.8],
      facing: 205,
      title: 'Joan of Arc',
      place: 'Domrémy, Lorraine',
      text: 'A farming family’s daughter, Joan was about 17 when she joined the army that freed the city of Orléans in 1429. Captured later, she was burned in 1431 and declared a saint in 1920.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Joan_of_Arc' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Miniature_de_Jeanne_D%27arc._-_Archives_Nationales_-_AE-II-2490.jpg/500px-Miniature_de_Jeanne_D%27arc._-_Archives_Nationales_-_AE-II-2490.jpg',
        width: 500,
        height: 591,
        alt: 'A painted miniature, probably from the late 1800s, showing Joan of Arc in armour with a banner',
        author: 'Unknown artist',
        licence: { name: 'Public domain', url: 'https://en.wikipedia.org/wiki/Public_domain' },
        source: 'https://commons.wikimedia.org/wiki/File:Miniature_de_Jeanne_D%27arc._-_Archives_Nationales_-_AE-II-2490.jpg',
      },
    },
    {
      id: 'marie-curie',
      kind: 'person',
      model: 'marie-curie',
      at: [-17, -38.8],
      facing: 175,
      title: 'Marie Curie',
      place: 'Near Paris',
      text: 'Born in Warsaw, this scientist moved to Paris and won Nobel Prizes in both physics and chemistry. Her papers from the 1890s are still so radioactive that they are kept in lead-lined boxes.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Marie_Curie' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Marie_Curie_1903.jpg/500px-Marie_Curie_1903.jpg',
        width: 500,
        height: 620,
        alt: 'Black and white portrait of Marie Curie in profile, 1903',
        author: 'Nobel Foundation',
        licence: { name: 'Public domain', url: 'https://en.wikipedia.org/wiki/Public_domain' },
        source: 'https://commons.wikimedia.org/wiki/File:Marie_Curie_1903.jpg',
      },
    },
    {
      id: 'tour-de-france',
      kind: 'culture',
      model: 'tour-de-france',
      at: [-27.4, 64.6],
      facing: 0,
      title: 'Tour de France',
      place: 'Pyrenees',
      text: 'In this famous bicycle race, the overall leader has worn a yellow jersey since 1919. The newspaper that organised the race back then, L’Auto, was printed on yellow paper.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Yellow_jersey' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/20e_%C3%A9tape_Tour_de_France_2026_-_Pied_du_T%C3%A9l%C3%A9graphe_-_Groupe_maillot_jaune_2.JPG/960px-20e_%C3%A9tape_Tour_de_France_2026_-_Pied_du_T%C3%A9l%C3%A9graphe_-_Groupe_maillot_jaune_2.JPG',
        width: 960,
        height: 760,
        alt: 'Riders around the yellow jersey starting a mountain climb in the 2026 Tour, in the Alps',
        author: 'Florian Pépellin',
        licence: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:20e_%C3%A9tape_Tour_de_France_2026_-_Pied_du_T%C3%A9l%C3%A9graphe_-_Groupe_maillot_jaune_2.JPG',
      },
    },
    {
      id: 'lascaux',
      kind: 'culture',
      model: 'lascaux',
      at: [-14, 24.4],
      facing: 180,
      title: 'Lascaux cave',
      place: 'Dordogne',
      text: 'In 1940 a dog poking at a hole helped its teenage owner find a cave full of animals painted at least 17,000 years ago. The real cave is closed to protect them, so visitors see copies.',
      source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Lascaux' },
      photo: {
        src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/40/Lascaux_II.jpg/960px-Lascaux_II.jpg',
        width: 960,
        height: 638,
        alt: 'Painted horses and other animals in Lascaux II, a replica of the cave',
        author: 'Jack Versloot',
        licence: { name: 'CC BY 2.0', url: 'https://creativecommons.org/licenses/by/2.0/' },
        source: 'https://commons.wikimedia.org/wiki/File:Lascaux_II.jpg',
      },
    },
  ],
  rides: [
    { mover: 'little-car', at: mars(55.6, 3.9), facing: M.to },
    { mover: 'little-car', at: [-36.8, -34.4], facing: 290 },
    { mover: 'little-car', at: [23.3, 33.4], facing: 80 },
  ],
  // By position, not by latitude: these are little scenes, each put together by eye.
  props: [
    // The Champ de Mars: lawns and clipped trees in straight lines, houses looking on.
    { model: 'pool', at: mars(34.5, 0), facing: M.from },
    ...[21.5, 28, 34.5, 41].flatMap((out) => [-7.6, 7.6].map((side) => ({ model: 'tree-deep', at: mars(out, side), scale: 1.15, facing: out * 9 }))),
    ...[24, 29, 39, 44].flatMap((out, i) => [-6.6, 6.6].map((side) => ({ model: i % 2 ? 'daisies' : 'marigolds', at: mars(out, side), scale: 1.5, facing: M.from }))),
    ...[17.5, 22.9, 28.3, 33.7].map((out) => ({ model: 'paris-house', at: mars(out, 13), facing: M.fromRight })),
    ...[23.9, 29.3, 34.7].map((out) => ({ model: 'paris-house', at: mars(out, -13), facing: M.fromLeft })),
    { model: 'lamp', at: mars(46.1, 6.8), facing: 55 },
    { model: 'lamp', at: mars(46.1, -6.8), facing: 235 },
    { model: 'bench', at: mars(31.3, 7.7), facing: M.fromRight },
    { model: 'bench', at: mars(31.3, -7.7), facing: M.fromLeft },
    { model: 'signpost', at: mars(53.5, -3.6), facing: 145 },
    { model: 'market', at: mars(41.9, -11.8), facing: 70 },
    { model: 'tree-lilac', at: mars(50.1, -8.2), scale: 1.35, facing: 40 },
    { model: 'tree-lilac', at: mars(49.5, 7.8), scale: 1.3, facing: 200 },
    { model: 'bush-flower', at: mars(46.5, 10.6), scale: 1.2 },
    { model: 'bush-flower', at: mars(52.1, -6), scale: 1.2, facing: 90 },
    ...each('bush', 1.3, mars(9, 9), mars(9, -9), mars(10.6, -8)),
    // The Seine's quays.
    { model: 'paris-house', at: [-19, -58], facing: 150 },
    { model: 'boat', at: [4.6, -60.4], facing: 95 },
    { model: 'bench', at: [-14.6, -45.8], facing: 0 },

    // Marie Curie's quiet square.
    { model: 'paris-house', at: [-24, -42], facing: 140 },
    { model: 'bench', at: [-12.6, -35.4], facing: 230 },
    { model: 'tree-lilac', at: [-20.2, -44], scale: 1.3 },
    { model: 'tree-deep', at: [-13.2, -42], scale: 1.2 },
    { model: 'marigolds', at: [-19.2, -36.4], scale: 1.4 },
    { model: 'marigolds', at: [-14.8, -36], scale: 1.4, facing: 90 },
    // Sunflowers beside the road west.
    ...field('sunflowers', [-26, -25.4], 175, 3, 2, 2.4, 1.9),

    // The north: a farm in the wheat.
    { model: 'house', at: [2, -74.8], facing: 170 },
    { model: 'haystack', at: [7, -74.4], scale: 0.9 },
    { model: 'haystack', at: [5.4, -64.6], scale: 0.8, facing: 80 },
    { model: 'fence', at: [1.2, -64.8], facing: 8 },
    ...each('marigolds', 1.5, [11, -65], [12.6, -63.8], [10.2, -63.4]),
    // Champagne.
    ...field('vines', [42, -50.6], 330, 1, 2, 5.4, 2.4),

    // Normandy: an orchard, hay, a farm.
    ...[-35, -31.6, -28.2].flatMap((x, i) => [-45.4, -42].map((z) => ({ model: 'tree-fruit', at: [x, z + i * 0.3] as const, scale: 1.2 + (i % 2) * 0.15, facing: i * 50 + z }))),
    { model: 'timber-house', at: [-33.4, -30.4], facing: 10 },
    { model: 'haystack', at: [-38, -31.6], scale: 0.85 },
    // Its cows graze by the road from Paris, and one is after the apples.
    { model: 'normandy-cow', at: [-26.8, -31], facing: 60 },
    { model: 'normandy-cow', at: [-23.4, -29.4], facing: 285 },
    { model: 'normandy-cow', at: [-38.4, -44.6], facing: 80 },
    { model: 'fence', at: [-29.4, -39.2], facing: 15 },
    { model: 'fence', at: [-26, -38.2], facing: 15 },
    { model: 'signpost', at: [-50, -35.6], facing: 160 },
    // The sands of the bay.
    { model: 'boat', at: [-54, -36.2], facing: 60 },
    { model: 'rock', at: [-48.4, -49.4], scale: 1.1 },

    // Brittany: a fishing village, old stones standing in rows, the light at the end.
    { model: 'lighthouse', at: [-84, -34], facing: 100, scale: 1.1 },
    { model: 'house', at: [-70.4, -37], facing: 170 },
    { model: 'house', at: [-62.6, -35.8], facing: 190, scale: 0.92 },
    { model: 'boat', at: [-76, -37.4], facing: 30 },
    { model: 'bench', at: [-79.4, -27.2], facing: 210 },
    ...[-70, -66.6, -63.2].flatMap((x, i) => [-26.4, -23].map((z) => ({ model: 'rock', at: [x, z + i * 0.8] as const, scale: 1.3 + (i % 2) * 0.3, facing: i * 60 + z }))),
    ...each('rock', 1.2, [-84, -28.4], [-87, -36]),

    // The Loire: a boat by the castle, its park, a village over the river.
    { model: 'boat', at: [-24, -21], facing: 88 },
    { model: 'house', at: [-49.4, -21.4], facing: 60 },
    { model: 'bench', at: [-18.6, 1], facing: 180 },
    ...each('cypress', 1.15, [-34.4, -9], [-33.8, -5.4], [-11.6, -5], [-12.4, -8.6]),
    { model: 'marigolds', at: [-31.2, 0], scale: 1.4 },
    { model: 'marigolds', at: [-20.6, 1.4], scale: 1.4 },
    { model: 'haystack', at: [-41.6, 8], scale: 0.9 },
    { model: 'hill', at: [-42, 17], scale: 0.75 },

    // Joan's village.
    { model: 'house', at: [46.6, -39.6], facing: 205 },
    { model: 'well', at: [31, -36.6] },
    { model: 'tree-lilac', at: [39.4, -42.6], scale: 1.3 },
    // Alsace: painted houses on a street, vines on the slope behind.
    { model: 'timber-house', at: [51, -37.4], facing: 160 },
    { model: 'timber-house-blue', at: [57, -38], facing: 185 },
    { model: 'timber-house', at: [64, -34.6], facing: 225 },
    { model: 'timber-house-blue', at: [65, -21.4], facing: 290 },
    { model: 'timber-house', at: [51.2, -22.8], facing: 20 },
    { model: 'pots', at: [54.2, -37], facing: 170 },
    { model: 'bunting', at: [58.7, -30.9], scale: 1.05, facing: 116 },
    ...field('vines', [49.4, -18.4], 145, 1, 2, 5.4, 2.4),
    { model: 'signpost', at: [32.2, -13.2], facing: 200 },

    // Auvergne's old volcanoes.
    { model: 'hill', at: [19.4, 13.8], scale: 1.05, facing: 30 },
    { model: 'hill', at: [3.4, 18], scale: 0.85, facing: 200 },
    { model: 'house', at: [10.8, 8], facing: 340 },
    { model: 'fence', at: [12, 23.6], facing: 350 },

    // The Alps, along the border, and a chalet in the snow.
    { model: 'mountain', at: [65, 28], scale: 0.7, facing: 90 },
    { model: 'mountain', at: [64.6, 38], scale: 0.6, facing: 200 },
    { model: 'mountain', at: [58, -2], scale: 0.62, facing: 40 },
    { model: 'house', at: [51.4, 26], facing: 280 },
    { model: 'fence', at: [47.2, 10.4], facing: 130 },

    // Provence: lavender in long rows, cypresses, a farmhouse, sunflowers.
    ...field('lavender', [59.4, 48.6], 96, 2, 5, 4.8, 1.6),
    ...field('lavender', [46.8, 53.4], 84, 2, 6, 4.8, 1.6),
    ...field('sunflowers', [42, 36.6], 30, 2, 2, 2.4, 1.9),
    { model: 'house-sand', at: [57.6, 41], facing: 240 },
    ...each('cypress', 1.3, [53.2, 36.2], [55, 37.2], [60.8, 41.6], [52.6, 57.4], [54.6, 56.8], [44, 61], [47.4, 61.4]),

    // The aqueduct's dry hills, and the delta.
    { model: 'hill', at: [11.4, 55.6], scale: 0.7 },
    ...each('cypress', 1.2, [22.4, 37.4], [8, 34.8], [10, 34]),

    // Roquefort's hills.
    { model: 'house-sand', at: [-1.6, 54.4], facing: 330 },
    { model: 'hill', at: [3, 67], scale: 0.9, facing: 40 },

    // The Dordogne: the cave's hill, in the woods.
    { model: 'hill', at: [-14, 15], scale: 0.9 },
    { model: 'tree-deep', at: [-18, 10.4], scale: 1.5, facing: 40 },
    { model: 'tree', at: [-11, 9.6], scale: 1.45, facing: 200 },
    ...each('rock', 1.3, [-15.2, 9.3], [-13.2, 9.9], [-20, 13]),
    ...each('bush', 1.4, [-16.8, 9], [-12.6, 8.6], [-9, 11.4]),
    { model: 'house', at: [-24, 24.2], facing: 190 },
    { model: 'signpost', at: [-8.4, 30.4], facing: 180 },

    // The Pyrenees behind the race, bunting over the road.
    { model: 'mountain', at: [-13, 73], scale: 0.85, facing: 30 },
    { model: 'mountain', at: [-28, 78], facing: 140 },
    { model: 'mountain', at: [-43, 70], scale: 0.8, facing: 260 },
    { model: 'bunting', at: [-34, 56.7], scale: 1.05, facing: 279 },
    { model: 'house', at: [-38, 61], facing: 20 },
    { model: 'fence', at: [-19.6, 60.4], facing: 340 },

    // The pine coast, and Bordeaux's vines.
    ...field('vines', [-28, 46], 130, 1, 2, 5.4, 2.4),

    // Bridges, wide enough for a car to take at speed.
    { model: 'bridge', at: [-10.2, -55.7], facing: 325, scale: 1.3 },
    { model: 'bridge', at: [28.4, 46.9], facing: 170, scale: 1.3 },
    { model: 'bridge', at: [40.1, 11.8], facing: 127, scale: 1.3 },
    { model: 'bridge', at: [36.6, 39.6], facing: 293, scale: 1.3 },
    { model: 'bridge', at: [2, 2], facing: 257, scale: 1.3 },
    { model: 'bridge', at: [-42, -16.4], facing: 340, scale: 1.3 },
    { model: 'bridge', at: [-14, 50.5], facing: 238, scale: 1.3 },
    { model: 'bridge', at: [-33.9, 34.3], facing: 41, scale: 1.3 },
  ],
  scatter: [
    // Woods.
    { models: ['tree-deep', 'tree', 'tree-deep', 'tree-fruit'], at: [-15, 20], radius: 13.9, count: 12, scale: [1.1, 1.8] },
    { models: ['tree-deep', 'tree'], at: [-16, -10], radius: 15.5, count: 8, scale: [1.1, 1.6] },
    { models: ['tree', 'tree-deep'], at: mars(1.5, 16), radius: 9, count: 5, scale: [1.1, 1.5] },
    { models: ['tree', 'tree-deep', 'bush'], at: [44, -44], radius: 13.2, count: 5, scale: [1.1, 1.6] },
    { models: ['tree', 'tree-fruit', 'bush'], at: [22, -56], radius: 12, count: 4, scale: [1, 1.5] },
    { models: ['tree', 'tree-fruit'], at: [-3, -70], radius: 10.6, count: 3, scale: [1, 1.4] },
    { models: ['tree-fruit', 'tree'], at: [-44, -48], radius: 10.7, count: 3, scale: [1.1, 1.5] },
    { models: ['tree', 'tree-deep', 'bush'], at: [-30, -28], radius: 11, count: 3, scale: [1.1, 1.6] },
    { models: ['pine', 'pine', 'bush'], at: [-70, -30], radius: 18.8, count: 10, scale: [0.9, 1.3] },
    { models: ['tree', 'tree-lilac', 'bush'], at: [-54, -22], radius: 11, count: 5, scale: [1, 1.4] },
    { models: ['tree', 'tree-fruit', 'bush'], at: [-39, 4], radius: 15, count: 6, scale: [1, 1.5] },
    { models: ['tree', 'tree-deep', 'bush'], at: [9, 12], radius: 17, count: 7, scale: [1, 1.5] },
    { models: ['tree', 'tree-lilac'], at: [24, -30], radius: 10.2, count: 4, scale: [1.1, 1.5] },
    { models: ['tree', 'tree-fruit', 'bush'], at: [44, -8], radius: 11.6, count: 4, scale: [1, 1.4] },
    { models: ['pine', 'tree-deep'], at: [58, -22], radius: 13, count: 6, scale: [1.1, 1.7] },
    { models: ['pine-snow'], at: [48, 12], radius: 11.3, count: 14, scale: [1, 1.7] },
    { models: ['pine-snow', 'pine', 'pine'], at: [50, 30], radius: 12.6, count: 8, scale: [1, 1.6] },
    { models: ['tree', 'bush', 'bush'], at: [32, 27], radius: 9, count: 8, scale: [1, 1.4] },
    { models: ['cypress', 'tree', 'bush'], at: [51, 49], radius: 14.3, count: 4, scale: [1, 1.4] },
    { models: ['cypress', 'cypress', 'tree', 'bush'], at: [11, 45], radius: 16.2, count: 14, scale: [1, 1.5] },
    { models: ['pine', 'pine', 'rock'], at: [-24, 65], radius: 15, count: 10, scale: [1, 1.6] },
    { models: ['pine', 'pine', 'pine', 'bush'], at: [-41, 44], radius: 15.5, count: 14, scale: [0.9, 1.35] },
    { models: ['tree', 'tree-fruit'], at: [-15, 42], radius: 12, count: 5, scale: [1, 1.5] },
    // Flowers and grass.
    { models: ['daisies', 'marigolds'], at: mars(51.5, 0), radius: 13, count: 10, scale: [1.2, 1.8] },
    { models: ['daisies'], at: [-28, -36], radius: 20, count: 8, scale: [1.2, 1.8] },
    { models: ['daisies', 'marigolds'], at: [-14, 30], radius: 24, count: 7, scale: [1.2, 1.8] },
    { models: ['daisies'], at: [12, 6], radius: 16, count: 6, scale: [1.2, 1.8] },
    { models: ['grass'], at: mars(49.5, 0), radius: 18, count: 20, scale: [1.2, 2] },
    { models: ['grass'], at: [-42, -32], radius: 28, count: 26, scale: [1.2, 2] },
    { models: ['grass'], at: [-20, 28], radius: 32, count: 28, scale: [1.2, 2] },
    { models: ['grass'], at: [24, 38], radius: 20, count: 20, scale: [1.2, 2] },
    { models: ['grass'], at: [40, -28], radius: 28, count: 18, scale: [1.2, 2] },
  ],
};

export default world;
