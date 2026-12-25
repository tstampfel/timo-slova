import { bounce, drift, flap, flash, hop, hopTwice, type Move, nod, rock } from '../reward/moves';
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

function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy} a${rx} ${ry} 0 0 1 ${2 * rx} 0 a${rx} ${ry} 0 0 1 ${-2 * rx} 0 Z`;
}

function circle(cx: number, cy: number, r: number): string {
  return ellipse(cx, cy, r, r);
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

/** The one ride of the car, the train and the plane. After it they stay where they were drawn. */
export const RIDE = { start: 400, length: 3600 };

/** How far to the right of its place it is: out on the right, and in again from the left. */
export function rideAt(ms: number): number {
  'worklet';
  const t = Math.min(Math.max((ms - RIDE.start) / RIDE.length, 0), 1);
  return t < 0.5 ? 430 * (2 * t) ** 2 : -430 * (2 - 2 * t) ** 2;
}

const BUMP_MS = 350;

/** Rides, and bounces once when it stops. */
const drive: Move = {
  at: (ms) => {
    'worklet';
    const t = Math.min(Math.max((ms - RIDE.start - RIDE.length) / BUMP_MS, 0), 1);
    const up = t < 1 ? 8 * Math.sin(t * Math.PI) : 0;
    return { transform: [{ translateX: rideAt(ms) }, { translateY: -up }] };
  },
};

const roll: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [{ translateX: rideAt(ms) }] };
  },
};

/** Goes on a little up and down after the ride. */
const flyIn: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [{ translateX: rideAt(ms) }, { translateY: 5 * Math.sin(ms / 450) }] };
  },
};

/** Turns as far as it rolls. The cross on the hub is not in the drawing: without it nobody sees it. */
const wheel = (cx: number, cy: number, r: number, hub: number): Part => ({
  move: {
    origin: { x: cx, y: cy },
    at: (ms) => {
      'worklet';
      return { transform: [{ rotate: rideAt(ms) / r }] };
    },
  },
  parts: [
    { path: circle(cx, cy, r), fill: OUTLINE },
    { path: circle(cx, cy, hub), fill: '#C3D0D8' },
    {
      path: `M${cx - hub} ${cy} H${cx + hub} M${cx} ${cy - hub} V${cy + hub}`,
      stroke: OUTLINE,
      width: hub / 4,
      cap: 'butt',
    },
  ],
});

const outlined = (path: string, fill: string): Part => ({ path, fill, stroke: OUTLINE, width: 5 });

const auto: Part[] = [
  { path: 'M0 214 H420 V240 H0 Z', fill: '#8FA6B5' },
  {
    path: 'M20 227 H70 M120 227 H170 M220 227 H270 M320 227 H370',
    stroke: '#FFFFFF',
    width: 5,
  },
  {
    move: drive,
    parts: [
      outlined('M116 116 L148 58 Q154 48 166 48 H250 Q262 48 270 58 L308 116 Z', LIGHT_BLUE),
      { path: 'M208 50 V114', stroke: OUTLINE, width: 5 },
      outlined('M58 190 V136 Q58 114 82 114 H318 Q364 118 366 152 V190 Z', RED),
      outlined(circle(350, 148, 10), YELLOW),
      { path: 'M222 136 H244', stroke: OUTLINE, width: 5 },
      wheel(126, 190, 28, 13),
      wheel(300, 190, 28, 13),
    ],
  },
];

const TAIL = 'M310 168 Q372 168 362 112';
const MANE = '#C9702E';
const lav: Part[] = [
  { path: 'M0 206 H420 V240 H0 Z', fill: '#B7DF8C' },
  {
    move: rock(310, 168, 0.14, 330),
    parts: [
      { path: TAIL, stroke: OUTLINE, width: 16 },
      { path: TAIL, stroke: YELLOW, width: 8 },
      outlined(circle(361, 102, 15), MANE),
    ],
  },
  outlined(
    'M176 212 V164 Q176 134 214 134 H274 Q318 134 318 178 V212 H288 V188 H214 V212 Z',
    YELLOW,
  ),
  {
    move: rock(154, 120, 0.08, 200), // the head, on the neck
    parts: [
      outlined(
        'M140 18 Q164 4 184 22 Q212 20 218 48 Q242 64 230 90 Q240 118 214 132 Q204 160 176 154 Q154 172 132 156 Q102 160 94 134 Q68 122 78 94 Q64 68 88 50 Q94 20 122 24 Q130 18 140 18 Z',
        MANE,
      ),
      outlined(circle(154, 90, 48), '#FFD65C'),
      { path: `${circle(136, 82, 6)} ${circle(172, 82, 6)} M144 98 H164 L154 109 Z`, fill: DARK },
      { path: 'M154 109 Q152 122 138 118 M154 109 Q156 122 170 118', stroke: OUTLINE, width: 5 },
    ],
  },
];

const ELEPHANT = '#A9BCC8';
const TUSK = 'M106 140 Q104 160 122 164';
const slon: Part[] = [
  { path: 'M0 206 H420 V240 H0 Z', fill: '#B7DF8C' },
  { path: 'M350 104 Q378 116 372 146', stroke: OUTLINE, width: 5 },
  outlined(
    [170, 214, 284, 322].map((x) => `M${x} 150 H${x + 30} V212 H${x} Z`).join(' '),
    ELEPHANT,
  ),
  outlined('M156 166 Q148 56 256 56 Q358 58 356 166 Q256 184 156 166 Z', ELEPHANT),
  {
    move: rock(190, 110, 0.06, 420), // the head with the trunk, on the neck
    parts: [
      outlined(
        'M110 48 Q170 34 180 94 Q178 142 128 142 Q100 142 96 166 Q92 196 62 194 Q44 192 44 172 Q58 178 64 164 Q58 58 110 48 Z',
        ELEPHANT,
      ),
      {
        move: flap(154, 62, -0.22, 500),
        parts: [outlined('M150 56 Q222 34 226 96 Q220 150 170 138 Q142 112 150 56 Z', '#C3D0D8')],
      },
      { path: TUSK, stroke: OUTLINE, width: 15 },
      { path: TUSK, stroke: '#FFFFFF', width: 6 },
      { path: circle(106, 92, 6), fill: DARK },
      { path: circle(96, 114, 8), fill: '#F7A8B8' },
    ],
  },
];

/** Lifts the head and lowers it again. */
const lift: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [{ translateY: -7 * Math.sin(ms / 800) ** 2 }] };
  },
};

/** A quick shake, then a break. */
const quickShake = (x: number, y: number, angle: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    const t = Math.max((ms % 1700) - 1100, 0) / 600;
    return { transform: [{ rotate: angle * Math.sin(t * Math.PI) * Math.sin(ms / 45) }] };
  },
});

const WOLF = '#8FA6B5';
const vuk: Part[] = [
  { path: circle(352, 48, 26), fill: '#FFF1C4' },
  { path: 'M0 206 H420 V240 H0 Z', fill: '#B7DF8C' },
  {
    move: rock(312, 154, 0.1, 380),
    parts: [outlined('M308 140 Q372 128 384 176 Q386 196 366 190 Q340 186 306 166 Z', WOLF)],
  },
  outlined('M190 160 H214 V212 H190 Z M284 160 H308 V212 H284 Z', WOLF),
  outlined('M176 176 Q172 118 226 118 H290 Q326 120 322 176 Q250 192 176 176 Z', WOLF),
  {
    move: lift,
    parts: [
      { move: quickShake(112, 62, 0.16), parts: [outlined('M88 74 L92 14 L136 50 Z', WOLF)] },
      { move: quickShake(184, 62, 0.16), parts: [outlined('M208 74 L204 14 L160 50 Z', WOLF)] },
      outlined(
        'M148 40 Q214 44 216 98 L194 128 Q176 164 148 166 Q120 164 102 128 L80 98 Q82 44 148 40 Z',
        WOLF,
      ),
      {
        path: 'M148 92 Q176 96 184 122 Q172 158 148 160 Q124 158 112 122 Q120 96 148 92 Z',
        fill: '#F7FAFB',
      },
      { path: `${circle(118, 88, 6)} ${circle(178, 88, 6)} M139 116 H157 L148 126 Z`, fill: DARK },
      { path: 'M148 126 Q146 137 134 134 M148 126 Q150 137 162 134', stroke: OUTLINE, width: 5 },
    ],
  },
];

const spout: Move = {
  origin: { x: 179, y: 58 }, // where the water leaves the whale
  at: (ms) => {
    'worklet';
    return { transform: [{ scaleY: 1 - 0.2 * (1 - Math.cos(ms / 320)) }] };
  },
};

/** Down and up again, never higher than it was drawn, or its belly would leave the water. */
const swim: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [{ translateY: 4 * (1 - Math.cos(ms / 600)) }] };
  },
};

const WHALE = '#7FB9DC';
const SEA = '#2E8FC0';
const kit: Part[] = [
  {
    move: swim,
    parts: [
      {
        move: spout,
        parts: [{ path: 'M178 58 Q176 22 146 26 M178 58 Q180 22 210 26', stroke: SEA, width: 9 }],
      },
      {
        move: rock(334, 143, 0.1, 380),
        parts: [
          outlined(
            'M318 140 Q332 104 306 82 Q340 74 356 98 Q374 70 406 82 Q392 124 350 146 Z',
            WHALE,
          ),
        ],
      },
      outlined(
        'M46 148 Q50 66 168 66 Q256 66 300 122 Q318 140 350 128 Q358 186 292 208 H112 Q48 204 46 148 Z',
        WHALE,
      ),
      outlined('M50 166 Q120 190 214 176 Q206 206 180 208 H112 Q58 204 50 166 Z', '#EAF6FB'),
      { path: circle(104, 130, 8), fill: DARK },
      { path: circle(82, 152, 9), fill: '#F7A8B8' },
    ],
  },
  {
    path: 'M0 206 Q26 190 52 206 T104 206 T156 206 T208 206 T260 206 T312 206 T364 206 T420 204 V240 H0 Z',
    fill: SEA,
  },
];

/** Rises a little and fades, then comes out of the chimney, `x` and `y` away, to its place again. */
const smoke = (x: number, y: number, every: number): Move => ({
  at: (ms) => {
    'worklet';
    const t = (ms % every) / every;
    if (t < 0.3) return { transform: [{ translateY: -20 * t }], opacity: 1 - t / 0.3 };
    const left = (1 - t) / 0.7;
    return {
      transform: [{ translateX: x * left }, { translateY: y * left }],
      opacity: Math.min(2 * (1 - left), 1),
    };
  },
});

const vlak: Part[] = [
  { path: 'M0 218 H420', stroke: '#8A5A12', width: 10, cap: 'butt' },
  {
    move: roll,
    parts: [
      { move: smoke(4, 40, 2400), parts: [{ path: circle(336, 26, 13), fill: '#C3D0D8' }] },
      { move: smoke(36, 48, 3100), parts: [{ path: circle(304, 18, 10), fill: '#C3D0D8' }] },
      { path: 'M130 176 H254', stroke: OUTLINE, width: 10, cap: 'butt' },
      outlined('M22 96 H126 V186 H22 Z', YELLOW),
      outlined('M38 112 H66 V142 H38 Z M82 112 H110 V142 H82 Z', LIGHT_BLUE),
      outlined('M150 96 H222 V186 H150 Z', '#2E8FC0'),
      outlined('M170 112 H202 V142 H170 Z', LIGHT_BLUE),
      outlined('M328 108 L322 54 H358 L352 108 Z', OUTLINE),
      outlined('M300 104 H374 Q396 108 396 146 V186 H300 Z', RED),
      outlined('M246 66 H308 V186 H246 Z', RED),
      outlined('M236 56 H318 V70 H236 Z', YELLOW),
      outlined('M260 84 H294 V118 H260 Z', LIGHT_BLUE),
      outlined(circle(380, 128, 8), '#FFF1C4'),
      ...[48, 102, 186, 272, 322, 370].map((x) => wheel(x, 196, 17, 8)),
    ],
  },
];

/** Slides out on the left and in again on the right. `from` and `to` are the sides of the cloud. */
const slide = (from: number, to: number): Move => ({
  at: (ms) => {
    'worklet';
    const round = SCENE.width + to - from;
    const gone = (ms / 28) % round;
    return { transform: [{ translateX: gone < to ? -gone : round - gone }] };
  },
});

const cloud = (path: string): Part => ({ path, fill: '#FFFFFF', stroke: '#C3D0D8', width: 5 });
const avion: Part[] = [
  {
    move: slide(30, 121),
    parts: [
      cloud(
        'M34 196 Q30 172 56 174 Q66 152 90 166 Q116 160 114 186 Q122 200 100 202 H48 Q36 202 34 196 Z',
      ),
    ],
  },
  {
    move: slide(302, 379),
    parts: [
      cloud(
        'M306 60 Q304 42 322 42 Q332 26 350 38 Q372 34 372 52 Q378 64 360 66 H318 Q308 66 306 60 Z',
      ),
    ],
  },
  {
    move: flyIn,
    parts: [
      outlined('M92 118 L62 58 H94 L138 102 Z', RED),
      outlined('M200 100 L176 48 H206 L252 100 Z', '#8FA6B5'),
      outlined(
        'M82 128 Q86 98 130 98 H296 Q356 100 368 132 Q362 160 298 160 H140 Q88 156 82 128 Z',
        '#F7FAFB',
      ),
      outlined('M318 102 Q352 108 362 126 H318 Z', LIGHT_BLUE),
      outlined('M190 136 H254 L204 206 H170 Z', RED),
      ...[150, 180, 210, 240, 270].map((x) => outlined(circle(x, 120, 8), LIGHT_BLUE)),
    ],
  },
];

const GRASS: Part = { path: 'M0 206 H420 V240 H0 Z', fill: '#B7DF8C' };
const PINK = '#F7A8B8';
const ORANGE = '#F4813D';

const line = (path: string, stroke = OUTLINE, width = 5): Part => ({ path, stroke, width });
/** A round bar with an outline: a tail, a horn or an arm. */
const bar = (path: string, color: string, outer: number, inner: number): Part[] => [
  line(path, OUTLINE, outer),
  line(path, color, inner),
];

/** The mouth goes from side to side. */
const chew = (width: number): Move => ({
  at: (ms) => {
    'worklet';
    return { transform: [{ translateX: width * Math.sin(ms / 220) }] };
  },
});

const COW_LEGS = [184, 222, 304, 326].map((x) => `M${x} 158 h20 v54 h-20 Z`).join(' ');
const krava: Part[] = [
  GRASS,
  {
    move: rock(340, 104, 0.14, 380),
    parts: [line('M340 104 Q372 120 362 164'), { path: circle(361, 170, 9), fill: OUTLINE }],
  },
  outlined('M262 170 Q264 194 284 194 Q304 194 304 170 Z', PINK),
  outlined(COW_LEGS, '#FFFFFF'),
  outlined('M170 172 Q164 84 226 84 H308 Q352 86 350 172 Q258 186 170 172 Z', '#FFFFFF'),
  {
    path: 'M236 88 Q230 124 262 124 Q290 122 284 88 Z M348 128 Q316 124 318 150 Q322 170 348 168 Z',
    fill: OUTLINE,
  },
  ...bar('M92 54 Q70 46 76 20 M178 54 Q200 46 194 20', '#FFF1C4', 15, 6),
  outlined(
    'M90 66 Q50 54 42 78 Q56 100 90 88 Z M180 66 Q220 54 228 78 Q214 100 180 88 Z',
    '#FFFFFF',
  ),
  outlined('M135 44 Q188 44 184 96 L176 150 H94 L86 96 Q82 44 135 44 Z', '#FFFFFF'),
  { path: 'M144 47 Q184 48 181 96 Q176 112 158 104 Q142 88 144 47 Z', fill: OUTLINE },
  {
    move: chew(5),
    parts: [
      outlined(ellipse(135, 142, 52, 30), PINK),
      { path: `${circle(117, 136, 6)} ${circle(153, 136, 6)}`, fill: '#B4566C' },
      line('M118 156 Q135 164 152 156'),
    ],
  },
  { path: circle(110, 92, 6), fill: DARK },
  { path: circle(162, 92, 8), fill: '#FFFFFF' },
  { path: circle(162, 92, 5), fill: DARK },
];

/** One flap of an ear, then a break. */
const flapOnce = (x: number, y: number, angle: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    const t = Math.min(Math.max((ms % 2400) - 500, 0) / 600, 1);
    return { transform: [{ rotate: angle * Math.sin(t * Math.PI) }] };
  },
});

const pant: Move = {
  origin: { x: 150, y: 128 }, // where the tongue leaves the mouth
  at: (ms) => {
    'worklet';
    return { transform: [{ scaleY: 1 + 0.18 * Math.sin(ms / 110) }] };
  },
};

const DOG = '#C98A4B';
const DOG_EAR = '#8A5A2B';
const pas: Part[] = [
  GRASS,
  { move: rock(312, 146, 0.2, 90), parts: bar('M312 146 Q352 136 350 92', DOG, 20, 10) },
  outlined('M190 160 H214 V212 H190 Z M284 160 H308 V212 H284 Z', DOG),
  outlined('M176 176 Q172 120 226 120 H290 Q326 122 322 176 Q250 190 176 176 Z', DOG),
  { move: place(149, 0, 1), parts: [outlined(box(30, 130, 122, 54), '#E3B27A')] },
  {
    move: flapOnce(98, 44, 0.4),
    parts: [outlined('M100 40 Q58 42 58 100 Q60 128 84 122 Q102 100 100 40 Z', DOG_EAR)],
  },
  {
    move: flapOnce(200, 44, -0.4),
    parts: [outlined('M198 40 Q240 42 240 100 Q238 128 214 122 Q196 100 198 40 Z', DOG_EAR)],
  },
  { path: `${circle(124, 82, 6)} ${circle(174, 82, 6)}`, fill: DARK },
  { move: pant, parts: [outlined('M140 128 Q149 154 160 128 Z', PINK)] },
  { path: ellipse(149, 104, 13, 9), fill: DARK },
  line('M149 112 Q147 130 128 126 M149 112 Q151 130 170 126'),
  line('M108 150 Q149 170 192 150', RED, 12),
  outlined(circle(150, 166, 9), YELLOW),
];

const BEAR = '#A8703A';
const BEAR_LIGHT = '#E3B27A';
const medo: Part[] = [
  GRASS,
  {
    move: rock(210, 212, 0.04, 420),
    parts: [
      outlined('M118 212 Q108 120 210 118 Q312 120 302 212 Z', BEAR),
      { path: 'M162 212 Q160 150 210 148 Q260 150 258 212 Z', fill: BEAR_LIGHT },
      outlined(`${circle(146, 42, 26)} ${circle(274, 42, 26)}`, BEAR),
      { path: `${circle(146, 42, 12)} ${circle(274, 42, 12)}`, fill: BEAR_LIGHT },
      outlined(ellipse(210, 88, 82, 66), BEAR),
      { path: ellipse(210, 112, 38, 30), fill: BEAR_LIGHT },
      { path: `${circle(176, 80, 6)} ${circle(244, 80, 6)} M201 98 H219 L210 108 Z`, fill: DARK },
      line('M210 108 Q208 119 196 116 M210 108 Q212 119 224 116'),
      outlined('M306 156 H376 Q388 184 374 210 H308 Q294 184 306 156 Z', YELLOW), // the honey
      outlined('M300 146 H382 V160 H300 Z', RED),
      { path: 'M326 184 Q341 172 356 184 Q354 200 341 200 Q328 200 326 184 Z', fill: '#FFF1C4' },
      ...bar('M286 150 Q312 158 312 182', BEAR, 30, 20), // the arm around it
    ],
  },
];

const bubble = (x: number, y: number, r: number, height: number): Part => ({
  move: rise(x, y, 1, height),
  parts: [{ path: circle(0, 0, r), fill: '#FFFFFF', stroke: SEA, width: 4 }],
});
const riba: Part[] = [
  { path: 'M0 0 H420 V240 H0 Z', fill: LIGHT_BLUE },
  { path: 'M0 214 Q105 196 210 214 T420 212 V240 H0 Z', fill: '#FFD65C' },
  line('M356 214 Q342 184 358 160 Q374 138 360 112 M382 214 Q374 190 386 172', '#4FA35B', 9),
  {
    move: drift,
    parts: [
      {
        move: rock(270, 118, 0.14, 180),
        parts: [outlined('M264 116 Q300 66 334 66 Q318 116 334 170 Q300 168 264 120 Z', YELLOW)],
      },
      outlined('M150 72 Q184 26 232 48 L224 86 Z', YELLOW),
      outlined(
        'M66 122 Q104 58 180 60 Q250 64 284 118 Q250 176 180 180 Q104 182 66 122 Z',
        '#F4813D',
      ),
      line('M142 66 Q170 120 142 176'),
      outlined('M180 116 Q216 104 220 132 Q200 152 180 134 Z', YELLOW),
      outlined(circle(112, 108, 13), '#FFFFFF'),
      { path: circle(110, 109, 6), fill: DARK },
      line('M80 138 Q94 146 104 138'),
    ],
  },
  bubble(50, 84, 9, 26),
  bubble(36, 54, 6, 22),
  bubble(54, 30, 8, 18),
];

/** Blinks. The white one under it hides what is behind the lamp. */
const lamp = (path: string, color: string): Part[] => [
  outlined(path, '#FFFFFF'),
  { move: flash, parts: [outlined(path, color)] },
];

/** The robots of ROBOT, with the middle of the head above 0. */
const toyRobot = (color: string, top: string): Part[] => [
  line('M0 -62 V-84'),
  ...lamp(circle(0, -90, 9), top),
  { path: 'M-24 84 V104 M24 84 V104', stroke: OUTLINE, width: 16, cap: 'butt' },
  outlined('M-44 104 H-8 V116 H-44 Z M8 104 H44 V116 H8 Z', '#8FA6B5'),
  outlined(box(10, 92, 76, 14), color),
  ...lamp(circle(0, 48, 17), YELLOW),
  { path: circle(0, 48, 5), fill: OUTLINE },
  outlined(box(-62, 112, 72, 20), color),
  { path: box(-48, 84, 44, 14), fill: DARK },
  { path: `${circle(-18, -28, 9)} ${circle(18, -28, 9)}`, fill: LIGHT_BLUE },
  line('M-10 -13 Q0 -6 10 -13', LIGHT_BLUE, 4),
];
const robots: Part[] = [
  { path: 'M0 206 H420 V240 H0 Z', fill: '#C3D0D8' },
  {
    move: rock(260, 142, 0.16, 170), // the raised arm, at the shoulder
    parts: [
      line('M260 142 Q296 134 300 96', OUTLINE, 13),
      line('M288 88 Q300 66 314 88', OUTLINE, 9),
    ],
  },
  line('M160 142 Q134 156 138 180', OUTLINE, 13),
  { move: place(210, 105, 0.97), parts: toyRobot('#C3D0D8', RED) },
  {
    move: hop(18, 300),
    parts: [{ move: place(74, 153, 0.5), parts: toyRobot(PINK, YELLOW) }],
  },
  {
    move: hop(18, 1700),
    parts: [{ move: place(352, 153, 0.5), parts: toyRobot(WHALE, YELLOW) }],
  },
];

const HOP_SLOWNESS = 260;

/**
 * The ears of the rabbit reach the top edge, so they fold as much as it hops. They also tilt, a
 * little later than the hop.
 */
const earFollows = (x: number, angle: number): Move => ({
  origin: { x, y: 66 },
  at: (ms) => {
    'worklet';
    const up = Math.abs(Math.sin(ms / HOP_SLOWNESS));
    const later = Math.sin(Math.max(ms - 120, 0) / HOP_SLOWNESS) ** 2;
    return { transform: [{ rotate: angle * later }, { scaleY: 1 - 0.22 * up }] };
  },
});

const RABBIT = '#E8D5C0';
const zec: Part[] = [
  GRASS,
  {
    move: bounce(12, HOP_SLOWNESS),
    parts: [
      outlined(circle(316, 168, 22), '#FFFFFF'),
      outlined('M150 210 Q148 122 230 122 Q312 126 312 210 Z', RABBIT),
      {
        move: earFollows(152, -0.16),
        parts: [
          outlined('M138 66 Q112 -6 138 6 Q164 10 166 62 Z', RABBIT),
          { path: 'M144 54 Q132 16 142 20 Q152 24 154 54 Z', fill: PINK },
        ],
      },
      {
        move: earFollows(200, 0.16),
        parts: [
          outlined('M186 62 Q188 10 214 6 Q240 -6 214 66 Z', RABBIT),
          { path: 'M198 54 Q200 24 210 20 Q220 16 208 54 Z', fill: PINK },
        ],
      },
      outlined(ellipse(176, 104, 60, 54), RABBIT),
      { path: `${circle(154, 96, 6)} ${circle(198, 96, 6)}`, fill: DARK },
      { path: 'M167 110 H185 L176 120 Z', fill: RED },
      line('M176 120 Q174 131 162 128 M176 120 Q178 131 190 128'),
      outlined('M168 131 H184 V145 H168 Z', '#FFFFFF'),
      outlined(`${ellipse(184, 208, 30, 11)} ${ellipse(268, 208, 30, 11)}`, RABBIT),
    ],
  },
  line('M60 128 L44 98 M62 126 L66 92 M66 128 L88 104', '#4FA35B', 9),
  outlined('M46 130 Q64 116 84 130 Q82 176 66 206 Q48 176 46 130 Z', '#F4813D'),
];

const puffUp: Move = {
  origin: { x: 248, y: 122 },
  at: (ms) => {
    'worklet';
    return { transform: [{ scale: 1 + 0.04 * Math.sin(ms / 500) ** 2 }] };
  },
};

const SKIN = '#F9D9C2';
const SHEEP_LEGS = [176, 214, 268, 304].map((x) => `M${x} 164 h14 v48 h-14 Z`).join(' ');
const ovca: Part[] = [
  GRASS,
  outlined(SHEEP_LEGS, OUTLINE),
  {
    move: puffUp,
    parts: [
      outlined(
        'M160 104 Q158 74 190 76 Q206 50 236 66 Q264 48 286 70 Q320 62 326 94 Q354 106 340 134 Q346 164 314 168 Q296 190 268 176 Q240 194 214 176 Q184 188 172 164 Q142 156 154 130 Q142 112 160 104 Z',
        '#FFFFFF',
      ),
    ],
  },
  {
    move: nod,
    parts: [
      outlined(
        'M84 92 Q48 88 46 110 Q62 124 88 110 Z M176 92 Q212 88 214 110 Q198 124 172 110 Z',
        SKIN,
      ),
      outlined('M130 62 Q178 62 176 110 Q172 158 130 160 Q88 158 84 110 Q82 62 130 62 Z', SKIN),
      outlined(
        'M88 80 Q78 58 100 54 Q108 34 130 42 Q154 32 162 54 Q184 60 172 80 Q158 92 144 80 Q130 92 116 80 Q102 92 88 80 Z',
        '#FFFFFF',
      ),
      { path: `${circle(112, 106, 6)} ${circle(148, 106, 6)}`, fill: DARK },
      { path: 'M121 122 H139 L130 132 Z', fill: '#B4566C' },
      {
        move: chew(3),
        parts: [line('M130 132 Q128 143 116 140 M130 132 Q132 143 144 140')],
      },
    ],
  },
];

/** Closes the eyes slowly and opens them again, then a break. */
const slowBlink: Move = {
  origin: { x: 194, y: 84 },
  at: (ms) => {
    'worklet';
    const t = Math.min(Math.max((ms % 3200) - 500, 0) / 1400, 1);
    return { transform: [{ scaleY: 1 - 0.92 * Math.sin(t * Math.PI) ** 2 }] };
  },
};

const CAT = '#F4A259';
const CAT_TAIL = 'M286 196 Q364 206 362 140';
const CAT_TAIL_END = 'M362 140 Q360 108 338 116';
const curl = flap(362, 140, -0.5, 700);
const macak: Part[] = [
  { path: 'M0 206 H420 V240 H0 Z', fill: CAT },
  // Both outlines are under both colours, so the tail has no line where it bends.
  line(CAT_TAIL, OUTLINE, 24),
  { move: curl, parts: [line(CAT_TAIL_END, OUTLINE, 24)] },
  line(CAT_TAIL, CAT, 14),
  { move: curl, parts: [line(CAT_TAIL_END, CAT, 14)] },
  outlined('M150 210 Q140 116 214 116 Q300 118 304 210 Z', CAT),
  line('M282 146 L262 152 M294 170 L270 174', MANE, 7),
  line('M176 206 V178 M214 206 V178'),
  outlined('M128 72 L122 12 L170 42 Z M260 72 L266 12 L218 42 Z', CAT),
  outlined(ellipse(194, 92, 76, 62), CAT),
  line('M180 34 V54 M194 32 V58 M208 34 V54', MANE, 7),
  {
    move: slowBlink,
    parts: [
      outlined(`${circle(164, 84, 13)} ${circle(224, 84, 13)}`, '#B7DF8C'),
      { path: `${circle(164, 84, 5)} ${circle(224, 84, 5)}`, fill: DARK },
    ],
  },
  { path: 'M185 104 H203 L194 114 Z', fill: RED },
  line('M194 114 Q192 125 180 122 M194 114 Q196 125 208 122'),
  line('M142 108 L104 100 M142 118 L106 124 M246 108 L284 100 M246 118 L282 124'),
];

const MOUSE = '#A9BCC8';
const mis: Part[] = [
  { path: 'M0 206 H420 V240 H0 Z', fill: DOG },
  line('M280 196 Q340 210 350 170 Q356 142 384 152', PINK, 8),
  outlined('M112 208 Q112 108 206 104 Q300 108 298 208 Z', MOUSE),
  outlined(`${circle(120, 76, 38)} ${circle(228, 76, 38)}`, MOUSE),
  { path: `${circle(120, 76, 22)} ${circle(228, 76, 22)}`, fill: PINK },
  outlined('M174 72 Q232 76 226 124 Q214 162 174 164 Q134 162 122 124 Q116 76 174 72 Z', '#C3D0D8'),
  { path: `${circle(152, 112, 6)} ${circle(196, 112, 6)}`, fill: DARK },
  {
    move: bounce(3, 130), // it sniffs
    parts: [
      { path: circle(174, 136, 9), fill: RED },
      line(
        'M174 145 Q166 156 156 150 M174 145 Q182 156 192 150 M138 134 L100 128 M138 144 L102 150 M210 134 L248 128 M210 144 L246 150',
      ),
    ],
  },
  {
    move: hopTwice,
    parts: [
      outlined('M28 206 L30 168 L98 150 L104 206 Z', YELLOW),
      { path: `${circle(56, 188, 7)} ${circle(84, 176, 6)}`, fill: GOLD },
    ],
  },
];

const mamut: Part[] = [
  { path: 'M0 206 H420 V240 H0 Z', fill: '#EAF6FB' },
  outlined([176, 222, 292, 330].map((x) => `M${x} 150 h30 v62 h-30 Z`).join(' '), DOG_EAR),
  outlined(
    'M150 176 L160 104 Q190 48 262 60 Q364 68 372 150 L372 184 L354 172 L338 188 L318 174 L298 190 L278 174 L256 190 L236 174 L214 190 L194 174 L172 188 Z',
    BEAR,
  ),
  {
    move: rock(190, 110, 0.06, 420), // the head with the trunk, on the neck
    parts: [
      outlined(
        'M88 44 Q112 6 150 24 Q196 40 188 96 Q184 140 136 142 Q110 142 106 168 Q100 200 70 198 Q48 196 50 174 Q66 180 72 164 Q62 84 88 44 Z',
        BEAR,
      ),
      outlined('M96 40 Q104 10 134 10 Q164 10 172 40 L156 32 L144 46 L130 32 L116 46 Z', '#6E4520'),
      outlined('M156 72 Q206 60 206 104 Q198 138 166 128 Q146 104 156 72 Z', DOG_EAR),
      ...bar('M118 136 Q112 186 152 176 Q166 170 164 156', '#FFF1C4', 19, 9),
      { path: circle(108, 86, 6), fill: DARK },
      { path: circle(98, 110, 8), fill: PINK },
    ],
  },
];

/** Once around, then it stays where it was drawn. */
const longHand: Move = {
  origin: { x: 210, y: 116 },
  at: (ms) => {
    'worklet';
    return { transform: [{ rotate: 2 * Math.PI * Math.min(ms / 4000, 1) }] };
  },
};

const sat: Part[] = [
  { path: 'M0 206 H420 V240 H0 Z', fill: DOG },
  {
    move: quickShake(210, 214, 0.05), // it stands on its feet
    parts: [
      ...bar('M160 186 L144 210 M260 186 L276 210', YELLOW, 18, 8),
      outlined('M112 66 Q112 22 158 26 Z M308 66 Q308 22 262 26 Z', YELLOW),
      line('M210 14 V32', OUTLINE, 9),
      outlined(circle(210, 116, 88), RED),
      outlined(circle(210, 116, 68), '#FFFFFF'),
      line('M210 58 V68 M210 164 V174 M152 116 H162 M258 116 H268'),
      { move: longHand, parts: [line('M210 116 V76', DARK, 8)] },
      line('M210 116 L238 132', DARK, 8),
      outlined(circle(210, 116, 8), YELLOW),
    ],
  },
];

/** Sways to both sides and is a little lower on the way, then comes up to its place again. */
const floatDown: Move = {
  origin: { x: 150, y: 110 },
  at: (ms) => {
    'worklet';
    const side = Math.sin(ms / 700);
    return {
      transform: [
        { translateX: 10 * side },
        { translateY: 5 * (1 - Math.cos(ms / 700)) },
        { rotate: 0.07 * side },
      ],
    };
  },
};

const list: Part[] = [
  GRASS,
  line('M340 206 V96 M340 130 L306 98 M340 116 L376 82', DOG_EAR, 14),
  outlined(circle(300, 82, 20), CAT),
  outlined(circle(342, 64, 28), RED),
  outlined(circle(384, 70, 20), YELLOW),
  {
    move: floatDown,
    parts: [
      outlined('M66 186 Q42 92 116 54 Q168 28 232 40 Q248 104 206 148 Q152 202 66 186 Z', ORANGE),
      line(
        'M44 208 Q104 150 204 66 M108 152 L106 106 M108 152 L158 158 M150 113 L150 72 M150 113 L196 116',
      ),
    ],
  },
];

/** Down behind the egg and up again, then a break. It is drawn at its highest. */
const duck: Move = {
  at: (ms) => {
    'worklet';
    const t = Math.min(Math.max((ms % 3200) - 300, 0) / 1800, 1);
    return { transform: [{ translateY: 50 * Math.sin(t * Math.PI) ** 2 }] };
  },
};

const jaje: Part[] = [
  GRASS,
  {
    move: duck,
    parts: [
      outlined('M136 126 Q136 34 210 34 Q284 34 284 126 Z', '#FFD65C'),
      outlined('M200 36 Q194 14 208 18 Q212 4 222 20 Q232 18 224 36 Z', ORANGE),
      { path: `${circle(186, 82, 6)} ${circle(234, 82, 6)}`, fill: DARK },
      outlined('M198 92 H222 L210 108 Z', ORANGE),
      { path: `${circle(168, 98, 8)} ${circle(252, 98, 8)}`, fill: PINK },
    ],
  },
  // In front of the chick.
  outlined(
    'M120 122 L142 104 L164 126 L187 104 L210 126 L233 104 L256 126 L278 104 L300 122 Q306 212 210 214 Q114 212 120 122 Z',
    '#FFF7E6',
  ),
  {
    path: `${circle(164, 166, 10)} ${circle(218, 184, 12)} ${circle(258, 154, 9)}`,
    fill: LIGHT_BLUE,
  },
];

/** The one shot: the ball rolls out on the left, is kicked, and is in the goal, where it was drawn. */
export const SHOT = { start: 300, kick: 1200, goal: 2100, shake: 800 };
const BALL = 40;

const shoot: Move = {
  origin: { x: 214, y: 172 },
  at: (ms) => {
    'worklet';
    const out = Math.min(Math.max((ms - SHOT.start) / (SHOT.kick - SHOT.start), 0), 1);
    const back = Math.min(Math.max((ms - SHOT.kick) / (SHOT.goal - SHOT.kick), 0), 1);
    const x = -260 * (out ** 2 - back);
    return { transform: [{ translateX: x }, { rotate: x / BALL }] };
  },
};

/** When the ball is in. The ends of the net stay behind the posts. */
const netShake: Move = {
  at: (ms) => {
    'worklet';
    const left = 1 - Math.min(Math.max((ms - SHOT.goal) / SHOT.shake, 0), 1);
    const x = left < 1 ? 4 * left * Math.sin((ms - SHOT.goal) / 35) : 0;
    return { transform: [{ translateX: x }] };
  },
};

const gol: Part[] = [
  { path: 'M0 190 H420 V240 H0 Z', fill: '#7CC7A6' },
  {
    move: netShake,
    parts: [
      {
        path: 'M104 60 V190 M136 54 V190 M168 54 V190 M200 54 V190 M232 54 V190 M264 54 V190 M296 54 V190 M328 54 V190 M84 84 H346 M84 114 H346 M84 144 H346 M84 172 H346',
        stroke: '#A9BCC8',
        width: 4,
        cap: 'butt',
      },
    ],
  },
  ...bar('M78 192 V46 H350 V192', '#FFFFFF', 22, 12),
  {
    move: shoot,
    parts: [
      outlined(circle(214, 172, BALL), '#FFFFFF'),
      { path: 'M214 152 L233 166 L226 188 H202 L195 166 Z', fill: OUTLINE },
      line('M214 152 V133 M233 166 L252 159 M226 188 L238 204 M202 188 L190 204 M195 166 L176 159'),
    ],
  },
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
  AUTO: auto,
  MAMUT: mamut,
  SAT: sat,
  LIST: list,
  SLON: slon,
  LAV: lav,
  AVION: avion,
  KIT: kit,
  VUK: vuk,
  VLAK: vlak,
  JAJE: jaje,
  KRAVA: krava,
  PAS: pas,
  MEDO: medo,
  RIBA: riba,
  ROBOT: robots,
  GOL: gol,
  ZEC: zec,
  OVCA: ovca,
  MAČAK: macak,
  MIŠ: mis,
  private: party,
};
