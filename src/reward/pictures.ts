import {
  blink,
  bounce,
  bounceAndTurn,
  comeCloser,
  drift,
  dropAndReturn,
  flap,
  flash,
  flicker,
  greet,
  hop,
  hopTwice,
  liftOff,
  lookAround,
  lookAtLetter,
  lookDown,
  type Move,
  nod,
  puff,
  rock,
  swell,
  turn,
  twinkle,
  twitch,
  uncover,
  wave,
} from './moves';

// What each letter turns into. The owner approved the shapes: see issues #11, #53, #54, #78 and #79.
// A letter without a picture here still gets its reward, with the word alone.

/** All pictures are drawn in a box of this size. */
export const PICTURE = { width: 360, height: 330 };
export const LETTER_WIDTH = 28;

/**
 * How far the canvas goes past the space for the picture: to every edge of the 1280 x 800 screen or a
 * little further, because ink that was written far to the side starts there.
 */
export const SPILL = { left: 480, right: 88, top: 88, bottom: 208 };

export type Shape = {
  path: string;
  fill?: string;
  stroke?: string;
  width?: number;
  cap?: 'butt' | 'round'; // round without it
  dash?: number[]; // lengths of the dashes and the gaps
};
export type Part =
  | Shape
  | { move: Move; parts: Part[] }
  | { place: { x: number; y: number; scale: number }; parts: Part[] }; // drawn around 0, 0

/** The writing box, 0-100, is stretched over this. */
export type Place = { x: number; y: number; width: number; height: number };

export type Picture = {
  /**
   * Where the letter goes: the writing box, 0-100, is stretched over this. The child's own ink is
   * drawn here, so there is no letter among the parts. With `move` it moves like the part it is on.
   * `edge` is a wider line under the ink. `fill` is the colour inside the lines of the ink. Both
   * follow the ink, because a fixed shape would show as a second letter beside the ink.
   * `ownPlace` is for strokes that are further from the rest of the letter than on the card, by
   * their number in content/letters.ts: a mark, or the second letter of two.
   */
  letter: Place & {
    ownPlace?: Record<number, Place>;
    move?: Move;
    edge?: { color: string; width: number };
    fill?: string;
  };
  behind: Part[];
  inFront?: Part[]; // over the letter
};

const OUTLINE = '#34495A';

export function oval(cx: number, cy: number, rx: number, ry = rx): string {
  return `M${cx - rx} ${cy} A${rx} ${ry} 0 0 1 ${cx + rx} ${cy} A${rx} ${ry} 0 0 1 ${cx - rx} ${cy} Z`;
}

export function box(x: number, y: number, width: number, height: number, r: number): string {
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
      move: bounce(5, 240),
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

const raketa: Picture = {
  letter: { x: 109.5, y: 112, width: 135.5, height: 132, move: liftOff }, // on the body
  behind: [
    {
      move: liftOff,
      parts: [
        {
          move: flicker(180, 268),
          parts: [
            {
              path: 'M150 268 Q152 312 180 326 Q208 312 210 268 Z',
              fill: '#FFC533',
              stroke: '#E5533D',
              width: 6,
            },
          ],
        },
        {
          path: 'M112 176 L62 250 L68 286 L122 262 Z M248 176 L298 250 L292 286 L238 262 Z',
          fill: '#E5533D',
          stroke: OUTLINE,
          width: 6,
        },
        {
          path: 'M180 6 C246 58 266 150 246 270 H114 C94 150 114 58 180 6 Z',
          fill: '#EAF6FB',
          stroke: OUTLINE,
          width: 6,
        },
        {
          path: 'M180 6 C206 26 225 52 237 82 H123 C135 52 154 26 180 6 Z',
          fill: '#E5533D',
          stroke: OUTLINE,
          width: 6,
        },
      ],
    },
  ],
};

const headTilt = rock(180, 300, 0.05, 700);
const pas: Picture = {
  // The patch around the eye. The bowl of the approved P reaches lower than the one that is
  // written, so this puts the bowl around the eye and the end of the stem under the nose.
  letter: { x: 133.65, y: 91, width: 178.26, height: 158, move: headTilt },
  behind: [
    {
      move: headTilt,
      parts: [
        {
          move: flap(84, 90, 0.22, 330),
          parts: [
            {
              path: 'M92 72 Q34 60 28 134 Q26 196 62 206 Q88 200 92 150 Z',
              fill: '#8A5A12',
              stroke: OUTLINE,
              width: 6,
            },
          ],
        },
        {
          move: flap(276, 90, -0.22, 330),
          parts: [
            {
              path: 'M268 72 Q326 60 332 134 Q334 196 298 206 Q272 200 268 150 Z',
              fill: '#8A5A12',
              stroke: OUTLINE,
              width: 6,
            },
          ],
        },
        {
          path: 'M180 40 C264 40 290 96 284 170 C278 250 238 306 180 306 C122 306 82 250 76 170 C70 96 96 40 180 40 Z',
          fill: '#F0C987',
          stroke: OUTLINE,
          width: 6,
        },
        {
          move: rock(180, 284, 0.16, 260),
          parts: [
            {
              path: 'M164 284 V304 Q164 322 180 322 Q196 322 196 304 V284 Z',
              fill: '#F0705A',
              stroke: OUTLINE,
              width: 4,
            },
          ],
        },
        {
          path: 'M180 262 V276 M140 270 Q156 292 180 278 Q204 292 220 270',
          stroke: '#12304A',
          width: 6,
        },
        { path: oval(128, 130, 17, 21), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
        { path: oval(216, 130, 17, 21), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
        { path: oval(131, 134, 10), fill: '#12304A' },
        { path: oval(213, 134, 10), fill: '#12304A' },
      ],
    },
  ],
  inFront: [
    { move: headTilt, parts: [{ path: oval(180, 244, 28, 19), fill: '#12304A' }] }, // the nose
  ],
};

const crownSway = rock(180, 228, 0.035, 800);
const apple = (x: number, y: number): Shape => ({
  path: oval(x, y, 15),
  fill: '#E5533D',
  stroke: OUTLINE,
  width: 4,
});
const drvo: Picture = {
  letter: { x: 101, y: 56, width: 150, height: 138, move: crownSway }, // in the crown
  behind: [
    {
      path: 'M150 218 L142 316 H222 L212 218 Z',
      fill: '#A8703A',
      stroke: OUTLINE,
      width: 6,
    },
    {
      move: crownSway,
      parts: [
        {
          path: 'M180 10 Q230 4 256 42 Q312 50 316 106 Q340 156 296 194 Q270 240 216 228 Q180 250 144 228 Q88 240 64 194 Q20 156 44 106 Q48 50 104 42 Q130 4 180 10 Z',
          fill: '#C9E89A',
          stroke: '#5FAE5A',
          width: 6,
        },
        apple(80, 128),
        apple(180, 122),
        { move: dropAndReturn(170), parts: [apple(284, 128)] },
      ],
    },
  ],
};

const boatRock = rock(180, 300, 0.04, 650);
const brod: Picture = {
  letter: { x: 77, y: 29, width: 229, height: 200, move: boatRock, fill: '#FFF1C4' }, // the sails
  behind: [
    {
      move: boatRock,
      parts: [
        { path: 'M132 18 V6 L96 14 L132 26 Z', fill: '#E5533D', stroke: '#E5533D', width: 4 },
        {
          path: 'M56 240 H310 Q300 300 252 304 H118 Q70 300 56 240 Z',
          fill: '#E5533D',
          stroke: OUTLINE,
          width: 6,
        },
        { path: oval(130, 270, 11), fill: '#FFF1C4', stroke: OUTLINE, width: 4 },
        { path: oval(182, 270, 11), fill: '#FFF1C4', stroke: OUTLINE, width: 4 },
        { path: oval(234, 270, 11), fill: '#FFF1C4', stroke: OUTLINE, width: 4 },
      ],
    },
  ],
  inFront: [
    {
      move: drift, // the sea does not rock with the boat
      parts: [
        {
          path: 'M14 306 Q42 286 70 306 T126 306 T182 306 T238 306 T294 306 T346 306',
          stroke: '#2E8FC0',
          width: 14,
        },
      ],
    },
  ],
};

const kiteSway = rock(180, 136, 0.06, 700);
const tailWave = rock(180, 264, 0.2, 330);
const zmaj: Picture = {
  letter: { x: 99, y: 80.5, width: 164, height: 98.5, move: kiteSway }, // on the kite
  behind: [
    {
      move: kiteSway,
      parts: [
        {
          move: tailWave,
          parts: [
            { path: 'M180 262 Q214 284 190 302 Q168 316 196 326', stroke: OUTLINE, width: 5 },
          ],
        },
        {
          path: 'M180 8 L314 128 L180 264 L46 128 Z',
          fill: '#FFC533',
          stroke: OUTLINE,
          width: 6,
        },
        { path: 'M180 8 L314 128 H46 Z', fill: '#FFD65C' },
        { path: 'M180 8 V264 M46 128 H314', stroke: '#E0A22E', width: 5, cap: 'butt' },
        { path: 'M180 8 L314 128 L180 264 L46 128 Z', stroke: OUTLINE, width: 6 },
        {
          move: tailWave,
          parts: [
            {
              path: 'M204 284 L182 272 V298 Z M204 284 L228 276 V300 Z',
              fill: '#E5533D',
              stroke: OUTLINE,
              width: 4,
            },
            {
              path: 'M176 312 L154 302 V326 Z M176 312 L200 304 V326 Z',
              fill: '#2E8FC0',
              stroke: OUTLINE,
              width: 4,
            },
          ],
        },
      ],
    },
  ],
};

const capDots: Part[] = [
  [180, 58, 25],
  [96, 94, 19],
  [264, 94, 19],
  [140, 124, 12],
  [222, 124, 12],
].map(([x, y, r]) => ({
  move: twinkle(x, y),
  parts: [{ path: oval(x, y, r), fill: '#FFFFFF' }],
}));
const gljiva: Picture = {
  letter: { x: 115, y: 182.5, width: 124.5, height: 114.5 }, // on the stem, which stays still
  behind: [
    {
      path: 'M116 150 Q124 220 104 286 Q104 318 180 318 Q256 318 256 286 Q236 220 244 150 Z',
      fill: '#FFF1C4',
      stroke: OUTLINE,
      width: 6,
    },
    {
      move: hopTwice,
      parts: [
        {
          path: 'M180 8 C278 8 334 74 336 134 Q336 160 300 160 H60 Q24 160 24 134 C26 74 82 8 180 8 Z',
          fill: '#E5533D',
          stroke: OUTLINE,
          width: 6,
        },
        ...capDots,
      ],
    },
  ],
};

const flowerSway = rock(180, 318, 0.035, 800);
const petals: Shape[] = [
  [264, 128],
  [239, 187],
  [180, 212],
  [121, 187],
  [96, 128],
  [121, 69],
  [180, 44],
  [239, 69],
].map(([x, y]) => ({ path: oval(x, y, 36), fill: '#F7A8B8', stroke: OUTLINE, width: 5 }));
const cvijet: Picture = {
  letter: { x: 109, y: 70, width: 140, height: 116, move: flowerSway }, // in the middle
  behind: [
    {
      move: flowerSway, // the flower is on the stem, so it goes along
      parts: [
        { path: 'M180 210 V318', stroke: '#5FAE5A', width: 16 },
        {
          path: 'M180 300 Q116 306 100 254 Q164 246 180 300 Z M180 300 Q244 306 260 254 Q196 246 180 300 Z',
          fill: '#8CC66B',
          stroke: OUTLINE,
          width: 5,
        },
        { move: turn(180, 128), parts: petals },
        { path: oval(180, 128, 80), fill: '#FFD65C', stroke: OUTLINE, width: 5 },
      ],
    },
  ],
};

const tentacles = [
  { path: 'M100 170 Q70 250 24 236', move: rock(100, 170, 0.1, 420) },
  { path: 'M262 170 Q290 250 336 236', move: rock(262, 170, -0.1, 420) },
  { path: 'M112 190 Q104 300 52 306', move: rock(112, 190, 0.1, 540) },
  { path: 'M248 190 Q256 300 308 306', move: rock(248, 190, -0.1, 540) },
];
// All outlines are under all colours, so there is no line where two tentacles meet.
const tentacleLines = (stroke: string, width: number): Part[] =>
  tentacles.map(({ path, move }) => ({ move, parts: [{ path, stroke, width }] }));
const hobotnica: Picture = {
  letter: { x: 116.67, y: 156, width: 126.67, height: 152 }, // two more tentacles, which stay still
  behind: [
    ...tentacleLines(OUTLINE, 38),
    ...tentacleLines('#B59BE0', 27),
    {
      path: 'M180 6 C260 6 296 66 290 128 Q288 212 180 216 Q72 212 70 128 C64 66 100 6 180 6 Z',
      fill: '#B59BE0',
      stroke: OUTLINE,
      width: 6,
    },
    {
      move: blink(180, 84),
      parts: [
        { path: oval(134, 84, 23), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
        { path: oval(226, 84, 23), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
        { path: oval(138, 88, 12), fill: '#12304A' },
        { path: oval(222, 88, 12), fill: '#12304A' },
      ],
    },
    { path: 'M156 116 Q180 136 204 116', stroke: '#12304A', width: 7 },
  ],
};

const foka: Picture = {
  letter: { x: 114, y: 168.5, width: 133, height: 122.5 }, // on the belly, which stays still
  behind: [
    {
      move: flap(100, 270, 0.35, 260),
      parts: [
        {
          path: 'M84 250 Q30 252 18 304 Q70 322 112 292 Z',
          fill: '#7F96A6',
          stroke: OUTLINE,
          width: 6,
        },
      ],
    },
    {
      move: flap(260, 270, -0.35, 260),
      parts: [
        {
          path: 'M276 250 Q330 252 342 304 Q290 322 248 292 Z',
          fill: '#7F96A6',
          stroke: OUTLINE,
          width: 6,
        },
      ],
    },
    {
      path: 'M180 54 C236 54 246 100 246 132 C280 180 290 316 180 316 C70 316 80 180 114 132 C114 100 124 54 180 54 Z',
      fill: '#A9BECB',
      stroke: OUTLINE,
      width: 6,
    },
    {
      move: bounce(20, 380),
      parts: [
        { path: oval(180, 28, 25), fill: '#E5533D', stroke: OUTLINE, width: 5 },
        { path: 'M157 20 Q180 34 203 20', stroke: '#FFC533', width: 7, cap: 'butt' },
      ],
    },
    { path: oval(150, 98, 11), fill: '#12304A' },
    { path: oval(210, 98, 11), fill: '#12304A' },
    { path: oval(153, 94, 4), fill: '#FFFFFF' },
    { path: oval(213, 94, 4), fill: '#FFFFFF' },
    { path: oval(180, 68, 14, 9), fill: '#12304A' },
    {
      path: 'M132 118 L94 110 M132 128 L96 132 M228 118 L266 110 M228 128 L264 132',
      stroke: OUTLINE,
      width: 5,
    },
  ],
};

const TOE_SEAM = { x: 252, y: 268 };
const carapa: Picture = {
  // On the leg, which stays still.
  letter: {
    x: 108.6,
    y: 124,
    width: 118.3,
    height: 108,
    ownPlace: { 1: { x: 75.4, y: 92.2, width: 171.4, height: 153.8 } }, // the mark
  },
  behind: [
    // The approved sock goes on under the toe. Here it ends there, or it would show as a second
    // toe when the red one wiggles.
    {
      path: 'M92 14 H234 V178 Q236 204 262 218 L274 225 Q256 270 268 318 H152 Q92 312 92 240 Z',
      fill: '#FFD65C',
      stroke: OUTLINE,
      width: 6,
    },
    { path: 'M92 14 H234 V46 H92 Z', fill: '#E5533D', stroke: OUTLINE, width: 6 },
    {
      move: rock(TOE_SEAM.x, TOE_SEAM.y, 0.06, 300),
      parts: [
        {
          path: 'M262 218 L312 246 Q340 266 326 296 Q314 318 278 318 H252 Q230 262 262 218 Z',
          fill: '#E5533D',
          stroke: OUTLINE,
          width: 6,
        },
      ],
    },
  ],
};

const cevapi = [
  { path: 'M70 118 V196', grill: 'M62 134 L78 126 M62 160 L78 152 M62 186 L78 178' },
  { path: 'M118 268 H168' },
  { path: 'M196 268 H246' },
  { path: 'M290 118 V196', grill: 'M282 134 L298 126 M282 160 L298 152 M282 186 L298 178' },
].map((one, i) => ({ ...one, move: hop(10, 1000 + i * 450) }));
const cevapiPlate: Picture = {
  // In the middle of the plate.
  letter: {
    x: 119.5,
    y: 108,
    width: 126.8,
    height: 116,
    ownPlace: { 1: { x: 86.7, y: 78.2, width: 183.3, height: 153.8 } }, // the mark
  },
  behind: [
    { path: oval(180, 176, 170, 144), fill: '#FFFFFF', stroke: OUTLINE, width: 6 },
    { path: oval(180, 172, 136, 112), fill: '#EAF6FB' },
    // All outlines are under all colours, because two of them touch.
    ...cevapi.map(({ move, path }) => ({ move, parts: [{ path, stroke: OUTLINE, width: 40 }] })),
    ...cevapi.map(({ move, path, grill }) => ({
      move,
      parts: [
        { path, stroke: '#A8703A', width: 29 },
        ...(grill ? [{ path: grill, stroke: '#6E4520', width: 5 }] : []),
      ],
    })),
  ],
};

const hatGreets = greet(180, 284);
const sesir: Picture = {
  // On the hat.
  letter: {
    x: 103,
    y: 90,
    width: 152,
    height: 126,
    move: hatGreets,
    ownPlace: { 1: { x: 94.6, y: 56.8, width: 171.4, height: 146.2 } }, // the mark
  },
  behind: [
    {
      move: hatGreets,
      parts: [
        {
          path: 'M84 256 V60 Q84 14 180 14 Q276 14 276 60 V256 Z',
          fill: '#F4A259',
          stroke: OUTLINE,
          width: 6,
        },
        { path: 'M84 222 H276 V262 H84 Z', fill: '#E5533D', stroke: OUTLINE, width: 6 },
        {
          path: 'M180 252 Q344 252 346 284 Q344 316 180 316 Q16 316 14 284 Q16 252 180 252 Z',
          fill: '#F4A259',
          stroke: OUTLINE,
          width: 6,
        },
      ],
    },
  ],
};

const frogHop = hop(18, 1600);
const zaba: Picture = {
  // On the belly, with the mark between the eyes.
  letter: {
    x: 99,
    y: 124,
    width: 160,
    height: 104,
    move: frogHop,
    ownPlace: { 1: { x: 92.6, y: 86.2, width: 171.4, height: 153.8 } }, // the mark
  },
  behind: [
    {
      move: frogHop,
      parts: [
        { path: oval(88, 66, 50), fill: '#B7DF8C', stroke: OUTLINE, width: 6 },
        { path: oval(272, 66, 50), fill: '#B7DF8C', stroke: OUTLINE, width: 6 },
        {
          path: 'M180 66 C290 60 342 128 338 206 C334 284 270 314 180 314 C90 314 26 284 22 206 C18 128 70 60 180 66 Z',
          fill: '#B7DF8C',
          stroke: OUTLINE,
          width: 6,
        },
        {
          move: blink(180, 66),
          parts: [
            { path: oval(88, 66, 28), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
            { path: oval(272, 66, 28), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
            { path: oval(94, 68, 14), fill: '#12304A' },
            { path: oval(266, 68, 14), fill: '#12304A' },
          ],
        },
        { path: 'M74 238 Q180 322 286 238', stroke: '#12304A', width: 8 },
        { path: oval(66, 206, 16), fill: '#F7A8B8' },
        { path: oval(294, 206, 16), fill: '#F7A8B8' },
      ],
    },
  ],
};

const COG =
  'M13.6 -3.5 L18.8 -2.7 L18.8 2.7 L13.6 3.5 L12.1 7.1 L15.2 11.4 L11.4 15.2 L7.1 12.1 L3.5 13.6 L2.7 18.8 L-2.7 18.8 L-3.5 13.6 L-7.1 12.1 L-11.4 15.2 L-15.2 11.4 L-12.1 7.1 L-13.6 3.5 L-18.8 2.7 L-18.8 -2.7 L-13.6 -3.5 L-12.1 -7.1 L-15.2 -11.4 L-11.4 -15.2 L-7.1 -12.1 L-3.5 -13.6 L-2.7 -18.8 L2.7 -18.8 L3.5 -13.6 L7.1 -12.1 L11.4 -15.2 L15.2 -11.4 L12.1 -7.1 Z';
const cog: Shape = { path: COG, fill: '#E0A22E', stroke: OUTLINE, width: 4 };
const TIN = { fill: '#C3D0D8', stroke: OUTLINE, width: 4 };
const robotBody: Part[] = [
  { path: 'M-18 96 V118 M18 96 V118', stroke: OUTLINE, width: 15 },
  { path: box(-38, 44, 76, 58, 13), ...TIN },
];
const robotHead: Part[] = [
  { place: { x: -55, y: 4, scale: 1 }, parts: [cog] },
  { place: { x: 55, y: 4, scale: 1 }, parts: [cog] },
  { path: 'M0 -36 V-50', stroke: OUTLINE, width: 4 },
  { path: oval(0, -56, 8), fill: '#FFC533', stroke: OUTLINE, width: 4 },
  { path: box(-54, -36, 108, 78, 16), ...TIN },
  { path: oval(-22, 0, 15), fill: '#FFFFFF', stroke: '#E0A22E', width: 5 },
  { path: oval(22, 0, 15), fill: '#FFFFFF', stroke: '#E0A22E', width: 5 },
  { path: 'M-16 25 Q0 36 16 25', stroke: '#12304A', width: 6 },
];
const robotPupils: Part[] = [
  { path: oval(-20, 1, 7), fill: '#12304A' },
  { path: oval(20, 1, 7), fill: '#12304A' },
];

const dak: Picture = {
  letter: { x: 115.6, y: 172, width: 129, height: 114 }, // on the book, which stays still
  behind: [
    { path: 'M96 150 Q48 178 64 232 M264 150 Q312 178 296 232', stroke: OUTLINE, width: 15 },
    {
      place: { x: 180, y: 86, scale: 1.25 },
      parts: [
        ...robotBody,
        { move: nod, parts: [...robotHead, { move: lookAtLetter, parts: robotPupils }] },
      ],
    },
    {
      path: 'M180 160 Q124 132 60 146 V304 Q124 290 180 318 Q236 290 300 304 V146 Q236 132 180 160 Z',
      fill: '#FFF1C4',
      stroke: OUTLINE,
      width: 6,
    },
    { path: 'M72 164 V286 M288 164 V286', stroke: '#E0A22E', width: 6 },
  ],
};

const swing = rock(180, 30, 0.08, 650);
const ljuljacka: Picture = {
  // The ropes. Each letter has a place of its own, so that both hang from the bar to the seat.
  letter: {
    x: 94.5,
    y: 46,
    width: 125,
    height: 206,
    move: swing,
    ownPlace: { 1: { x: 124.9, y: 46, width: 145.5, height: 180.9 } }, // the J
  },
  behind: [
    { path: 'M34 318 L84 30 M326 318 L276 30', stroke: '#8A5A12', width: 16 },
    { path: 'M52 30 H308', stroke: '#A8703A', width: 22 },
    {
      move: swing,
      parts: [
        { path: box(92, 272, 176, 24, 10), fill: '#E5533D', stroke: OUTLINE, width: 5 },
        {
          place: { x: 181, y: 132, scale: 0.72 },
          parts: [...robotBody, ...robotHead, ...robotPupils],
        },
      ],
    },
  ],
};

const snoutWiggle = rock(180, 196, 0.045, 280);
const njuska: Picture = {
  letter: { x: 129.4, y: 156, width: 99.2, height: 80.4, move: snoutWiggle }, // in the snout
  behind: [
    {
      move: flap(99, 90, -0.14, 330),
      parts: [{ path: 'M66 116 L52 24 L132 64 Z', fill: '#F29BAE', stroke: OUTLINE, width: 6 }],
    },
    {
      move: flap(261, 90, 0.14, 330),
      parts: [{ path: 'M294 116 L308 24 L228 64 Z', fill: '#F29BAE', stroke: OUTLINE, width: 6 }],
    },
    { path: oval(180, 180, 154, 138), fill: '#F9C3CF', stroke: OUTLINE, width: 6 },
    { path: oval(120, 96, 16, 20), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
    { path: oval(240, 96, 16, 20), fill: '#FFFFFF', stroke: OUTLINE, width: 4 },
    { path: oval(122, 101, 9), fill: '#12304A' },
    { path: oval(238, 101, 9), fill: '#12304A' },
    {
      move: snoutWiggle,
      parts: [
        { path: oval(180, 196, 132, 74), fill: '#F29BAE', stroke: OUTLINE, width: 6 },
        { path: oval(78, 196, 11, 19), fill: '#B4566C' },
        { path: oval(282, 196, 11, 19), fill: '#B4566C' },
      ],
    },
    { path: 'M136 288 Q180 312 224 288', stroke: '#12304A', width: 7 },
  ],
};

const dzep: Picture = {
  // On the pocket, which stays still.
  letter: {
    x: 110.6,
    y: 162,
    width: 94.1,
    height: 86,
    ownPlace: {
      2: { x: 114.4, y: 176, width: 123.6, height: 74 }, // the Z
      3: { x: 95.7, y: 136.2, width: 142.9, height: 130.8 }, // and its mark
    },
  },
  behind: [
    { path: 'M226 92 L262 12 L286 22 L262 104 Z', fill: '#FFC533', stroke: OUTLINE, width: 5 },
    { path: 'M262 12 L286 22 L284 2 Z', fill: '#E5533D', stroke: OUTLINE, width: 5 },
    {
      move: dropAndReturn(82),
      parts: [
        {
          place: { x: 112, y: 60, scale: 0.72 },
          parts: [...robotBody, ...robotHead, ...robotPupils],
        },
      ],
    },
    {
      path: 'M34 90 H326 V236 Q320 270 180 322 Q40 270 34 236 Z',
      fill: '#BCD6F2',
      stroke: OUTLINE,
      width: 6,
    },
    { path: 'M34 90 H326 V124 H34 Z', fill: '#8FB6E0', stroke: OUTLINE, width: 6 },
    {
      path: 'M52 142 V228 Q60 254 180 300 Q300 254 308 228 V142',
      stroke: '#E0A22E',
      width: 5,
      dash: [14, 10],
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
  R: raketa,
  P: pas,
  D: drvo,
  B: brod,
  Z: zmaj,
  G: gljiva,
  C: cvijet,
  H: hobotnica,
  F: foka,
  Č: carapa,
  Ć: cevapiPlate,
  Š: sesir,
  Ž: zaba,
  Đ: dak,
  LJ: ljuljacka,
  NJ: njuska,
  DŽ: dzep,
};
