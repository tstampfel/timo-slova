import { bounce, flap, type Move, rock } from '../reward/moves';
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

/** A quick shake of an ear, then a break. */
const earShake = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    const t = Math.max((ms % 1700) - 1100, 0) / 600;
    return { transform: [{ rotate: 0.16 * Math.sin(t * Math.PI) * Math.sin(ms / 45) }] };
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
      { move: earShake(112, 62), parts: [outlined('M88 74 L92 14 L136 50 Z', WOLF)] },
      { move: earShake(184, 62), parts: [outlined('M208 74 L204 14 L160 50 Z', WOLF)] },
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
  SLON: slon,
  LAV: lav,
  AVION: avion,
  KIT: kit,
  VUK: vuk,
  VLAK: vlak,
  private: party,
};
