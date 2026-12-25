import { bounce, type Move } from '../reward/moves';
import type { Part } from '../reward/pictures';

// What each word brings to life. Drawn by the owner, with final colours and line widths. At 0 ms
// every part is where it was drawn. The movements run once per frame on the UI thread.

/** All scenes are drawn in a box of this size. */
export const SCENE = { width: 420, height: 240 };

const OUTLINE = '#34495A';
const DARK = '#12304A';
const GOLD = '#E0A22E';
const YELLOW = '#FFC533';
const RED = '#E5533D';
const LIGHT_BLUE = '#BFE4F2';

function circle(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy} a${r} ${r} 0 0 1 ${2 * r} 0 a${r} ${r} 0 0 1 ${-2 * r} 0 Z`;
}

/** With its middle at x = 0. */
function box(y: number, width: number, height: number, r: number): string {
  const [across, down] = [width - 2 * r, height - 2 * r];
  const corner = (x: number, dy: number) => `a${r} ${r} 0 0 1 ${x} ${dy}`;
  return `M${-across / 2} ${y} h${across} ${corner(r, r)} v${down} ${corner(-r, r)} h${-across} ${corner(-r, -r)} v${-down} ${corner(r, -r)} Z`;
}

/** Stays where it is put. */
const place = (x: number, y: number, scale: number): Move => ({
  at: () => {
    'worklet';
    return { transform: [{ translateX: x }, { translateY: y }, { scale }] };
  },
});

/**
 * Both robots lean together, around a point between their feet, so their hands never let go. They
 * rise a little on the way, or the outer foot would sink below the edge.
 */
const sway: Move = {
  origin: { x: 230, y: 238 },
  at: (ms) => {
    'worklet';
    const lean = Math.sin(ms / 500);
    return { transform: [{ translateY: -3 * lean ** 2 }, { rotate: 0.03 * lean }] };
  },
};

const RISE_MS = 2400;

/** Rises by `height` and fades away, then shows again where it began. */
const rise = (x: number, y: number, scale: number, height: number): Move => ({
  at: (ms) => {
    'worklet';
    const t = (ms % RISE_MS) / RISE_MS;
    const up = Math.min(t / 0.8, 1);
    const back = t > 0.8 ? (t - 0.8) / 0.2 : 0;
    return {
      transform: [{ translateX: x }, { translateY: y - (back ? 0 : height * up) }, { scale }],
      opacity: back || 1 - up,
    };
  },
});

const FLIGHT_MS = 5000;
const REST_MS = 800;

/** Flies out on the right, comes in again on the left and rests for a moment. */
const fly: Move = {
  at: (ms) => {
    'worklet';
    const t = Math.max(((ms % FLIGHT_MS) - REST_MS) / (FLIGHT_MS - REST_MS), 0);
    const x = t < 0.5 ? 430 * (2 * t) ** 2 : -430 * (2 - 2 * t) ** 2;
    return { transform: [{ translateX: x }, { translateY: 3 * Math.sin(ms / 200) }] };
  },
};

const flame: Move = {
  origin: { x: 96, y: 120 }, // where it leaves the rocket
  at: (ms) => {
    'worklet';
    return { transform: [{ scaleX: 1 + 0.12 * Math.sin(ms / 70) }] };
  },
};

const look: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [{ translateX: -3 * (1 - Math.cos(ms / 600)) }] };
  },
};

const ORBIT_MS = 4000;

type Ring = { rx: number; ry: number; tilt: number }; // tilt in degrees, around the middle
const MIDDLE = { x: 210, y: 120 };

/** Runs along the ring. `from` is where it starts, as a part of the whole way round. */
const orbit = ({ rx, ry, tilt }: Ring, from: number): Move => ({
  at: (ms) => {
    'worklet';
    const angle = (ms / ORBIT_MS + from) * 2 * Math.PI;
    const turn = (tilt * Math.PI) / 180;
    const [x, y] = [rx * Math.cos(angle), ry * Math.sin(angle)];
    return {
      transform: [
        { translateX: MIDDLE.x + x * Math.cos(turn) - y * Math.sin(turn) },
        { translateY: MIDDLE.y + x * Math.sin(turn) + y * Math.cos(turn) },
      ],
    };
  },
});

function ringPath({ rx, ry, tilt }: Ring): string {
  const turn = (tilt * Math.PI) / 180;
  const [x, y] = [rx * Math.cos(turn), rx * Math.sin(turn)];
  const half = (sign: number) => `a${rx} ${ry} ${tilt} 0 1 ${sign * 2 * x} ${sign * 2 * y}`;
  return `M${MIDDLE.x - x} ${MIDDLE.y - y} ${half(1)} ${half(-1)} Z`;
}

const pulse: Move = {
  origin: { x: 210, y: 121 },
  at: (ms) => {
    'worklet';
    return { transform: [{ scale: 1 + 0.08 * Math.sin(ms / 260) }] };
  },
};

const COG =
  'M13.6 -3.5 L18.8 -2.7 L18.8 2.7 L13.6 3.5 L12.1 7.1 L15.2 11.4 L11.4 15.2 L7.1 12.1 L3.5 13.6 L2.7 18.8 L-2.7 18.8 L-3.5 13.6 L-7.1 12.1 L-11.4 15.2 L-15.2 11.4 L-12.1 7.1 L-13.6 3.5 L-18.8 2.7 L-18.8 -2.7 L-13.6 -3.5 L-12.1 -7.1 L-15.2 -11.4 L-11.4 -15.2 L-7.1 -12.1 L-3.5 -13.6 L-2.7 -18.8 L2.7 -18.8 L3.5 -13.6 L7.1 -12.1 L11.4 -15.2 L15.2 -11.4 L12.1 -7.1 Z';

/** The cog wheels of the ears, x to the left and right. */
const ears = (x: number): Part[] =>
  [-x, x].map((side) => ({
    move: place(side, 4, 1),
    parts: [{ path: COG, fill: GOLD, stroke: OUTLINE, width: 4 }],
  }));

const antenna = (from: number, to: number): Part[] => [
  { path: `M0 ${from} V${to}`, stroke: OUTLINE, width: 4, cap: 'butt' },
  { path: circle(0, to - 6, 8), fill: YELLOW, stroke: OUTLINE, width: 4 },
];

const eyeWhites = (y: number): Part[] =>
  [-22, 22].map((x) => ({ path: circle(x, y, 15), fill: '#FFFFFF', stroke: GOLD, width: 5 }));

const openEyes: Part[] = [
  ...eyeWhites(0),
  { path: `${circle(-20, 1, 7)} ${circle(20, 1, 7)}`, fill: DARK },
];
const closedEyes: Part[] = [
  { path: 'M-32 0 Q-22 -13 -12 0 M12 0 Q22 -13 32 0', stroke: DARK, width: 6 },
];

/** The robots of TATA and MAMA, standing, with the middle of the head at 0. */
const robot = (color: string, eyes: Part[], extra: Part[] = []): Part[] => [
  { path: 'M-18 96 V118 M18 96 V118', stroke: OUTLINE, width: 15 },
  { path: box(44, 76, 58, 13), fill: color, stroke: OUTLINE, width: 4 },
  ...ears(55),
  ...antenna(-36, -50),
  { path: box(-36, 108, 78, 16), fill: color, stroke: OUTLINE, width: 4 },
  ...eyes,
  { path: 'M-16 25 Q0 36 16 25', stroke: DARK, width: 6 },
  ...extra,
];

const HEART = 'M0 14 C-26 -4 -16 -24 0 -10 C16 -24 26 -4 0 14 Z';
const hearts = (redX: number, pinkX: number): Part[] => [
  { move: rise(redX, 62, 1.5, 34), parts: [{ path: HEART, fill: RED }] },
  { move: rise(pinkX, 30, 1, 15), parts: [{ path: HEART, fill: '#F7A8B8' }] },
];

const moustache: Part = {
  path: 'M0 17 Q-10 8 -26 18 Q-34 22 -36 14 Q-32 32 -14 28 Q-4 26 0 20 Q4 26 14 28 Q32 32 36 14 Q34 22 26 18 Q10 8 0 17 Z',
  fill: '#8A5A12',
};
const tata: Part[] = [
  {
    move: bounce(5, 240),
    parts: [
      { path: 'M142 178 Q196 214 246 186', stroke: OUTLINE, width: 13 }, // the arms
      { move: place(100, 88, 1.2), parts: robot('#9FB8C8', openEyes, [moustache]) },
      { move: place(282, 146, 0.74), parts: robot('#C3D0D8', openEyes) },
    ],
  },
  ...hearts(204, 244),
];

const bow: Part[] = [
  {
    path: 'M30 -38 L10 -50 V-26 Z M30 -38 L50 -50 V-26 Z',
    fill: RED,
    stroke: OUTLINE,
    width: 4,
  },
  { path: circle(30, -38, 6), fill: YELLOW, stroke: OUTLINE, width: 3 },
];
const mama: Part[] = [
  {
    move: sway,
    parts: [
      { path: 'M278 178 Q224 214 174 186', stroke: OUTLINE, width: 13 }, // the arms
      { move: place(320, 88, 1.2), parts: robot('#F2C9B8', openEyes, bow) },
      { move: place(138, 146, 0.74), parts: robot('#C3D0D8', closedEyes) },
    ],
  },
  ...hearts(216, 176),
];

const timo: Part[] = [
  {
    move: fly,
    parts: [
      {
        move: flame,
        parts: [
          {
            path: 'M96 88 Q30 92 14 120 Q30 148 96 152 Z',
            fill: YELLOW,
            stroke: RED,
            width: 6,
          },
        ],
      },
      {
        path: 'M150 56 L104 14 L88 40 L100 74 Z M150 184 L104 226 L88 200 L100 166 Z',
        fill: RED,
        stroke: OUTLINE,
        width: 5,
      },
      {
        path: 'M92 72 Q240 16 332 64 Q388 94 406 120 Q388 146 332 176 Q240 224 92 168 Z',
        fill: '#EAF6FB',
        stroke: OUTLINE,
        width: 5,
      },
      {
        path: 'M332 64 Q388 94 406 120 Q388 146 332 176 Q316 120 332 64 Z',
        fill: RED,
        stroke: OUTLINE,
        width: 5,
      },
      { path: circle(226, 120, 62), fill: LIGHT_BLUE, stroke: GOLD, width: 10 },
      {
        move: place(226, 126, 0.82),
        parts: [
          ...ears(52),
          ...antenna(-36, -46),
          { path: box(-36, 100, 76, 16), fill: '#C3D0D8', stroke: OUTLINE, width: 4 },
          ...eyeWhites(-2),
          {
            move: look,
            parts: [{ path: `${circle(-19, -1, 7)} ${circle(25, -1, 7)}`, fill: DARK }],
          },
          { path: 'M-18 22 Q0 38 18 22', stroke: DARK, width: 6 },
        ],
      },
    ],
  },
];

const RINGS: { ring: Ring; color: string; from: number }[] = [
  { ring: { rx: 180, ry: 50, tilt: 0 }, color: '#2E8FC0', from: 0 },
  { ring: { rx: 112, ry: 46, tilt: 62 }, color: RED, from: 0.5 },
  { ring: { rx: 112, ry: 46, tilt: -62 }, color: GOLD, from: 0.5 },
];
const NUCLEUS: [number, number, string][] = [
  [194, 106, RED],
  [226, 106, LIGHT_BLUE],
  [194, 136, LIGHT_BLUE],
  [226, 136, RED],
  [210, 121, YELLOW],
];
const atom: Part[] = [
  ...RINGS.map(({ ring, color }) => ({ path: ringPath(ring), stroke: color, width: 7 })),
  {
    move: pulse,
    parts: NUCLEUS.map(([x, y, fill]) => ({
      path: circle(x, y, 19),
      fill,
      stroke: OUTLINE,
      width: 4,
    })),
  },
  ...RINGS.map(({ ring, from }) => ({
    move: orbit(ring, from),
    parts: [{ path: circle(0, 0, 13), fill: '#7FE3D0', stroke: OUTLINE, width: 4 }],
  })),
];

const confettiBits = (move: Move, bits: [number, number, string][]): Part => ({
  move,
  parts: bits.map(([x, y, fill]) => ({
    path: `M${x - 9} ${y - 3} L${x + 5} ${y - 9} L${x + 9} ${y + 3} L${x - 5} ${y + 9} Z`,
    fill,
  })),
});

/** For the private word, which has no drawing of its own: Timo is happy, with confetti around him. */
const party: Part[] = [
  confettiBits(bounce(12, 420), [
    [50, 60, RED],
    [112, 104, YELLOW],
    [66, 176, '#7FE3D0'],
    [318, 58, '#7FE3D0'],
    [376, 120, RED],
    [312, 186, YELLOW],
  ]),
  confettiBits(bounce(12, 560), [
    [108, 36, '#2E8FC0'],
    [40, 122, '#F7A8B8'],
    [116, 210, RED],
    [372, 44, YELLOW],
    [324, 122, '#F7A8B8'],
    [370, 200, '#2E8FC0'],
  ]),
  {
    move: bounce(8, 240),
    parts: [
      { path: 'M172 158 Q138 146 136 112 M248 158 Q282 146 284 112', stroke: OUTLINE, width: 13 },
      { move: place(210, 90, 1.05), parts: robot('#C3D0D8', openEyes) },
    ],
  },
];

/** By word: see content/words.ts. */
export const scenes: Record<string, Part[]> = {
  TATA: tata,
  MAMA: mama,
  TIMO: timo,
  ATOM: atom,
  private: party,
};
