import {
  blink,
  bounce,
  bounceAndTurn,
  comeCloser,
  drift,
  flash,
  flicker,
  lookAround,
  lookDown,
  type Move,
  puff,
  rock,
  swell,
  turn,
  twinkle,
  twitch,
  uncover,
  wave,
} from './moves';

// What each letter turns into. The owner approved the shapes: see issues #11, #53 and #54.
// A letter without a picture here still gets its reward, with the word alone.

/** All pictures are drawn in a box of this size. */
export const PICTURE = { width: 360, height: 330 };
export const LETTER_WIDTH = 28;

export type Shape = {
  path: string;
  fill?: string;
  stroke?: string;
  width?: number;
  cap?: 'butt' | 'round'; // round without it
};
export type Part = Shape | { move: Move; parts: Part[] };

export type Picture = {
  /**
   * Where the letter goes: the writing box, 0-100, is stretched over this. The child's own ink is
   * drawn here, so there is no letter among the parts. With `move` it moves like the part it is on.
   * `edge` is a wider line under the ink.
   */
  letter: {
    x: number;
    y: number;
    width: number;
    height: number;
    move?: Move;
    edge?: { color: string; width: number };
  };
  behind: Part[];
  inFront?: Part[]; // over the letter
};

const OUTLINE = '#34495A';

function oval(cx: number, cy: number, rx: number, ry = rx): string {
  return `M${cx - rx} ${cy} A${rx} ${ry} 0 0 1 ${cx + rx} ${cy} A${rx} ${ry} 0 0 1 ${cx - rx} ${cy} Z`;
}

function box(x: number, y: number, width: number, height: number, r: number): string {
  const corner = (toX: number, toY: number) => `A${r} ${r} 0 0 1 ${toX} ${toY}`;
  const [right, bottom] = [x + width, y + height];
  return [
    `M${x + r} ${y} H${right - r} ${corner(right, y + r)}`,
    `V${bottom - r} ${corner(right - r, bottom)}`,
    `H${x + r} ${corner(x, bottom - r)}`,
    `V${y + r} ${corner(x + r, y)} Z`,
  ].join(' ');
}

const iglu: Picture = {
  letter: { x: 105, y: 34, width: 150, height: 150 }, // the flagpole
  behind: [
    { path: 'M58 312 A122 122 0 0 1 302 312 Z', fill: '#EAF6FB', stroke: OUTLINE, width: 6 },
    {
      path: 'M72 262 H288 M102 220 H258 M180 190 V220 M136 220 V262 M224 220 V262 M104 262 V312 M256 262 V312',
      stroke: '#9CC4D8',
      width: 5,
    },
    {
      path: 'M136 312 V286 A44 44 0 0 1 224 286 V312 Z',
      fill: '#BFE4F2',
      stroke: OUTLINE,
      width: 6,
    },
    { path: 'M156 312 V290 A24 24 0 0 1 204 290 V312 Z', fill: '#12304A' },
    {
      move: wave(194, 62),
      parts: [{ path: 'M194 40 L262 62 L194 86 Z', fill: '#E5533D', stroke: OUTLINE, width: 5 }],
    },
  ],
};

const torta: Picture = {
  letter: { x: 45, y: 196, width: 270, height: 116 }, // the cake stand
  behind: [
    { path: 'M180 46 V84', stroke: '#FFFFFF', width: 12 },
    {
      move: flicker(180, 44),
      parts: [
        {
          path: 'M180 14 Q196 32 180 44 Q164 32 180 14 Z',
          fill: '#FFC533',
          stroke: '#E5533D',
          width: 4,
        },
      ],
    },
    { path: box(96, 84, 168, 96, 16), fill: '#C98A4B', stroke: OUTLINE, width: 6 },
    { path: 'M99 134 H261', stroke: '#FFF1C4', width: 12, cap: 'butt' },
    {
      path: 'M99 104 Q99 87 114 87 H246 Q261 87 261 104 V112 Q250 128 240 112 Q229 130 216 114 Q204 136 190 114 Q178 128 166 112 Q154 134 140 114 Q128 128 118 112 Q108 126 99 112 Z',
      fill: '#F7A8B8',
    },
    { path: oval(126, 80, 12), fill: '#E5533D', stroke: OUTLINE, width: 4 },
    { path: oval(234, 80, 12), fill: '#E5533D', stroke: OUTLINE, width: 4 },
  ],
};

const oko: Picture = {
  letter: { x: 45, y: 60, width: 270, height: 252 }, // the outline of the eye
  behind: [
    {
      path: 'M84 84 L62 56 M130 50 L120 18 M180 38 V6 M230 50 L240 18 M276 84 L298 56',
      stroke: OUTLINE,
      width: 10,
    },
    { path: oval(180, 186, 108, 126), fill: '#FFFFFF' },
    {
      move: lookAround,
      parts: [
        {
          move: blink(180, 190),
          parts: [
            { path: oval(180, 190, 62), fill: '#2E8FC0', stroke: OUTLINE, width: 6 },
            { path: oval(180, 190, 32), fill: '#12304A' },
            { path: oval(200, 168, 13), fill: '#FFFFFF' },
          ],
        },
      ],
    },
  ],
};

const auto: Picture = {
  letter: { x: 23.25, y: 34, width: 313.5, height: 278 }, // the sides of the road
  behind: [
    { path: 'M180 34 L64 312 H296 Z', fill: '#8FA6B5' },
    { path: 'M180 92 V112 M180 134 V162', stroke: '#FFFFFF', width: 8 },
    { path: box(124, 288, 26, 26, 7), fill: '#12304A' },
    { path: box(210, 288, 26, 26, 7), fill: '#12304A' },
    {
      move: bounce,
      parts: [
        {
          path: 'M136 260 L148 230 Q150 224 157 224 H203 Q210 224 212 230 L224 260 Z',
          fill: '#BFE4F2',
          stroke: OUTLINE,
          width: 5,
        },
        { path: box(116, 256, 128, 42, 14), fill: '#E5533D', stroke: OUTLINE, width: 5 },
        {
          move: flash,
          parts: [
            { path: oval(136, 276, 9), fill: '#FFC533', stroke: OUTLINE, width: 3 },
            { path: oval(224, 276, 9), fill: '#FFC533', stroke: OUTLINE, width: 3 },
          ],
        },
        { path: 'M162 280 Q180 292 198 280', stroke: '#12304A', width: 5 },
      ],
    },
  ],
};

const macka: Picture = {
  letter: { x: 75, y: 48, width: 210, height: 202 }, // the face, from ear to ear
  behind: [
    {
      path: 'M76 190 L119 46 L172 118 H188 L241 46 L284 190 Z',
      fill: '#F4A259',
      stroke: OUTLINE,
      width: 6,
    },
    { path: oval(180, 212, 128, 104), fill: '#F4A259', stroke: OUTLINE, width: 6 },
    { path: 'M112 150 L118 92 L150 142 Z M248 150 L242 92 L210 142 Z', fill: '#F7A8B8' },
    { path: oval(180, 272, 58, 34), fill: '#FFF1C4' },
    {
      move: twitch(180, 242),
      parts: [
        {
          path: 'M58 232 L14 222 M58 252 L16 260 M302 232 L346 222 M302 252 L344 260',
          stroke: OUTLINE,
          width: 6,
        },
      ],
    },
    {
      move: blink(180, 196),
      parts: [
        { path: oval(127, 196, 17, 21), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
        { path: oval(233, 196, 17, 21), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
        { path: oval(129, 199, 8, 13), fill: '#12304A' },
        { path: oval(231, 199, 8, 13), fill: '#12304A' },
      ],
    },
    {
      path: 'M180 268 V278 M156 276 Q160 292 180 280 Q200 292 204 276',
      stroke: '#12304A',
      width: 6,
    },
  ],
  inFront: [
    { path: 'M164 240 H196 L180 260 Z', fill: '#E5533D', stroke: OUTLINE, width: 4 }, // the nose
  ],
};

const ekran: Picture = {
  letter: { x: 91.67, y: 62, width: 158.33, height: 142 }, // on the screen
  behind: [
    { path: 'M150 246 H210 L220 296 H140 Z', fill: '#9FB1BC', stroke: OUTLINE, width: 6 },
    { path: box(104, 290, 152, 22, 11), fill: '#C3D0D8', stroke: OUTLINE, width: 6 },
    { path: box(38, 18, 284, 230, 22), fill: OUTLINE },
    { path: box(56, 36, 248, 194, 10), fill: '#EAF6FB' },
    {
      move: twinkle(84, 91),
      parts: [
        {
          path: 'M84 74 l5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1 Z',
          fill: '#FFC533',
        },
      ],
    },
    {
      move: swell(267, 167),
      parts: [
        { path: 'M258 150 L286 167 L258 184 Z', fill: '#E5533D', stroke: '#E5533D', width: 6 },
      ],
    },
  ],
};

const earWiggle = rock(182, 300, 0.035, 170);
const uho: Picture = {
  letter: { x: 39.14, y: 124, width: 285.71, height: 174, move: earWiggle }, // around the ear
  behind: [
    {
      move: earWiggle,
      parts: [
        {
          path: 'M98 130 Q98 26 182 26 Q266 26 266 130 V214 Q262 300 182 300 Q98 300 98 214 Z',
          fill: '#F6C9A4',
          stroke: OUTLINE,
          width: 6,
        },
        {
          path: 'M140 150 Q138 74 182 74 Q226 74 224 132 Q222 160 200 172 Q182 184 188 208',
          stroke: '#D98F6A',
          width: 12,
        },
      ],
    },
    {
      move: comeCloser,
      parts: [
        { path: 'M58 108 Q38 150 58 192 M30 88 Q2 150 30 212', stroke: '#FFC533', width: 10 },
      ],
    },
  ],
};

const sunce: Picture = {
  letter: { x: 87, y: 80, width: 184, height: 172 }, // on the sun
  behind: [
    {
      move: turn(180, 165),
      parts: [
        {
          path: 'M180 10 V34 M180 296 V320 M20 165 H48 M312 165 H340 M67 52 L87 72 M273 258 L293 278 M67 278 L87 258 M273 72 L293 52',
          stroke: '#FFC533',
          width: 16,
        },
      ],
    },
    { path: oval(180, 165, 112), fill: '#FFD65C', stroke: '#E0A22E', width: 6 },
  ],
  inFront: [
    {
      move: drift,
      parts: [
        {
          path: 'M246 300 Q230 300 230 284 Q230 268 248 268 Q254 248 276 250 Q296 252 298 270 Q316 270 316 286 Q316 300 300 300 Z',
          fill: '#FFFFFF',
          stroke: '#9CC4D8',
          width: 5,
        },
      ],
    },
  ],
};

const lopta: Picture = {
  letter: { x: -27, y: 34, width: 425, height: 278 }, // the ball is on its foot
  behind: [
    {
      move: bounceAndTurn(204, 208),
      parts: [
        { path: oval(204, 208, 86), fill: '#FFFFFF' },
        { path: 'M204 208 L204 122 A86 86 0 0 1 278.5 165 Z', fill: '#E5533D' },
        { path: 'M204 208 L278.5 251 A86 86 0 0 1 204 294 Z', fill: '#FFC533' },
        { path: 'M204 208 L129.5 251 A86 86 0 0 1 129.5 165 Z', fill: '#2E8FC0' },
        { path: oval(204, 208, 86), stroke: OUTLINE, width: 6 },
        { path: oval(204, 208, 15), fill: '#FFFFFF', stroke: OUTLINE, width: 5 },
      ],
    },
  ],
};

const noseTwitch = twitch(180, 56, 0.05);
const nos: Picture = {
  letter: { x: 126.67, y: 94, width: 106.67, height: 120, move: noseTwitch }, // on the nose
  behind: [
    { path: oval(180, 168, 150, 152), fill: '#F6C9A4', stroke: OUTLINE, width: 6 },
    { path: oval(88, 118, 20), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
    { path: oval(272, 118, 20), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
    {
      move: lookDown,
      parts: [
        { path: oval(93, 122, 10), fill: '#12304A' },
        { path: oval(267, 122, 10), fill: '#12304A' },
      ],
    },
    { path: 'M64 82 Q86 66 108 80 M252 80 Q274 66 296 82', stroke: '#8A5A12', width: 8 },
    {
      move: noseTwitch,
      parts: [
        {
          path: 'M150 56 Q180 40 210 56 L238 176 Q262 196 246 222 Q230 244 180 244 Q130 244 114 222 Q98 196 122 176 Z',
          fill: '#F2A285',
          stroke: '#D98F6A',
          width: 6,
        },
      ],
    },
    { path: 'M124 268 Q180 306 236 268', stroke: '#12304A', width: 8 },
  ],
};

const trainRock = rock(180, 296, 0.025, 380);
const vlak: Picture = {
  letter: { x: 73.75, y: 136, width: 212.5, height: 124, move: trainRock }, // on the front
  behind: [
    { path: 'M96 290 L64 324 M264 290 L296 324 M84 304 H276', stroke: '#8A5A12', width: 10 },
    {
      move: trainRock,
      parts: [
        {
          path: 'M74 96 Q74 18 180 18 Q286 18 286 96 V262 Q286 290 258 290 H102 Q74 290 74 262 Z',
          fill: '#FFC533',
          stroke: OUTLINE,
          width: 6,
        },
        {
          path: 'M98 100 Q98 50 172 48 V104 H98 Z M262 100 Q262 50 188 48 V104 H262 Z',
          fill: '#BFE4F2',
          stroke: OUTLINE,
          width: 5,
        },
        {
          move: flash,
          parts: [
            { path: oval(108, 242, 17), fill: '#FFFFFF', stroke: OUTLINE, width: 5 },
            { path: oval(252, 242, 17), fill: '#FFFFFF', stroke: OUTLINE, width: 5 },
          ],
        },
        { path: box(142, 282, 76, 20, 8), fill: OUTLINE },
      ],
    },
  ],
};

const smoke: Part[] = [0, 900, 1800].map((delay) => ({
  move: puff(263, 46, delay),
  parts: [{ path: oval(263, 46, 8), fill: '#FFFFFF', stroke: '#9CC4D8', width: 3 }],
}));
const kuca: Picture = {
  letter: { x: 69.4, y: 170, width: 136, height: 120 }, // on the wall
  behind: [
    ...smoke, // starts hidden behind the chimney
    { path: 'M246 78 V30 H280 V106 Z', fill: '#C98A4B', stroke: OUTLINE, width: 6 },
    { path: 'M62 136 H298 V312 H62 Z', fill: '#FFF1C4', stroke: OUTLINE, width: 6 },
    { path: 'M30 146 L180 24 L330 146 Z', fill: '#E5533D', stroke: OUTLINE, width: 6 },
    { path: oval(180, 98, 19), fill: '#FFC533', stroke: OUTLINE, width: 5 }, // with the light on
    {
      move: uncover,
      parts: [{ path: oval(180, 98, 19), fill: '#BFE4F2', stroke: OUTLINE, width: 5 }],
    },
    {
      path: 'M226 312 V222 Q226 198 250 198 Q274 198 274 222 V312 Z',
      fill: '#8A5A12',
      stroke: OUTLINE,
      width: 5,
    },
    { path: oval(264, 262, 4), fill: '#FFC533' },
  ],
};

const appleSwing = rock(190, 34, 0.04, 520);
const jabuka: Picture = {
  // The stalk.
  letter: {
    x: 60.36,
    y: 34,
    width: 209.09,
    height: 201.74,
    move: appleSwing,
    edge: { color: '#FFF1C4', width: 42 },
  },
  behind: [
    {
      move: appleSwing,
      parts: [
        {
          path: 'M180 104 Q132 72 90 100 Q44 134 58 208 Q74 292 130 314 Q158 322 180 308 Q202 322 230 314 Q286 292 302 208 Q316 134 270 100 Q228 72 180 104 Z',
          fill: '#F0705A',
          stroke: OUTLINE,
          width: 6,
        },
        {
          move: rock(206, 62, 0.1, 190),
          parts: [
            {
              path: 'M206 62 Q222 14 286 20 Q276 72 206 62 Z',
              fill: '#8CC66B',
              stroke: OUTLINE,
              width: 5,
            },
          ],
        },
        { path: 'M86 150 Q92 126 114 120', stroke: '#FFFFFF', width: 12 },
      ],
    },
  ],
};

/** By letter. The picture shows the first of the letter's words in content/letters.ts. */
export const pictures: Record<string, Picture> = {
  I: iglu,
  T: torta,
  O: oko,
  A: auto,
  M: macka,
  E: ekran,
  U: uho,
  S: sunce,
  L: lopta,
  N: nos,
  V: vlak,
  K: kuca,
  J: jabuka,
};
