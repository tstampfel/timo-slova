import type { Transforms3d } from '@shopify/react-native-skia';

// How the parts of the reward pictures move. Everything here runs once per frame on the UI thread.
// At 0 ms every part is where its path says, so a picture without motion is the drawing itself.

export type Moved = { transform: Transforms3d; opacity?: number };
export type Move = {
  origin?: { x: number; y: number }; // what it turns, tilts or stretches around
  at: (ms: number) => Moved;
};

/** 0, then up to 1 and back to 0 at the end of every period. */
function pulse(ms: number, every: number, length: number): number {
  'worklet';
  const since = (ms % every) - (every - length);
  return since > 0 ? Math.sin((since / length) * Math.PI) : 0;
}

/** A flag on a pole: the pole side stays, the free side swings. */
export const wave = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    return {
      transform: [
        { skewY: 0.2 * Math.sin(ms / 260) },
        { scaleX: 1 - 0.12 * pulse(ms, 1100, 1100) },
      ],
    };
  },
});

export const flicker = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    return {
      transform: [
        { skewX: 0.14 * Math.sin(ms / 170) },
        { scaleY: 1 + 0.1 * Math.sin(ms / 90) * Math.sin(ms / 370) },
      ],
    };
  },
});

export const blink = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    return { transform: [{ scaleY: 1 - 0.92 * pulse(ms, 2800, 260) }] };
  },
});

export const lookAround: Move = {
  at: (ms) => {
    'worklet';
    return {
      transform: [{ translateX: 24 * Math.sin(ms / 800) }, { translateY: 8 * Math.sin(ms / 1300) }],
    };
  },
};

/** Up and down all the time, like a ball. A higher `slowness` takes longer. */
export const bounce = (height: number, slowness: number): Move => ({
  at: (ms) => {
    'worklet';
    return { transform: [{ translateY: -height * Math.abs(Math.sin(ms / slowness)) }] };
  },
});

/** Up and down twice, then a break. */
export const hopTwice: Move = {
  at: (ms) => {
    'worklet';
    const up = pulse(ms, 2600, 450) + pulse(ms + 450, 2600, 450);
    return { transform: [{ translateY: -9 * up }] };
  },
};

/** One hop, then a break. A smaller `delay` hops earlier; parts can hop one after another. */
export const hop = (height: number, delay: number): Move => ({
  at: (ms) => {
    'worklet';
    // It starts at `delay`, so nothing is in the air at 0 ms.
    return { transform: [{ translateY: -height * pulse(ms + 2350 - delay, 2800, 450) }] };
  },
});

/** Two quick flashes, then a break. */
export const flash: Move = {
  at: (ms) => {
    'worklet';
    const off = pulse(ms, 1800, 300) + pulse(ms + 400, 1800, 300);
    return { transform: [], opacity: 1 - 0.75 * off };
  },
};

export const twitch = (x: number, y: number, amount = 0.35): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    const shake = pulse(ms, 1700, 600) * Math.sin(ms / 35);
    return { transform: [{ scaleY: 1 + amount * shake }] };
  },
});

/** Ahead for a moment, then down again in time for the next twitch. */
export const lookDown: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [{ translateY: -7 * pulse(ms + 600, 1700, 1100) }] };
  },
};

/** Down to what is under it and up again, with `nod` in the middle. */
export const lookAtLetter: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [{ translateY: 4 * Math.min(1.6 * pulse(ms, 3200, 1800), 1) }] };
  },
};

/** Two nods, then a break. */
export const nod: Move = {
  at: (ms) => {
    'worklet';
    const down = pulse(ms + 900, 3200, 500) + pulse(ms + 400, 3200, 500);
    return { transform: [{ translateY: 6 * down }] };
  },
};

export const twinkle = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    const dim = pulse(ms, 900, 900);
    return { transform: [{ scale: 1 - 0.3 * dim }], opacity: 1 - 0.5 * dim };
  },
});

export const swell = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    return { transform: [{ scale: 1 + 0.2 * pulse(ms, 1200, 1200) }] };
  },
});

/** Tilts to one side and the other. A higher `slowness` takes longer. */
export const rock = (x: number, y: number, angle: number, slowness: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    return { transform: [{ rotate: angle * Math.sin(ms / slowness) }] };
  },
});

export const turn = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    return { transform: [{ rotate: ms / 4000 }] };
  },
});

export const drift: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [{ translateX: 8 * Math.sin(ms / 900) }] };
  },
};

/** To the right again and again, seen only on the way. */
export const comeCloser: Move = {
  at: (ms) => {
    'worklet';
    const t = (ms / 1300 + 0.5) % 1;
    return { transform: [{ translateX: 18 * (t - 0.5) }], opacity: Math.sin(t * Math.PI) };
  },
};

export const bounceAndTurn = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    return {
      transform: [{ translateY: -28 * Math.abs(Math.sin(ms / 320)) }, { rotate: ms / 900 }],
    };
  },
});

/** Rises, grows and fades, again and again. It waits for `delay` ms where it is drawn. */
export const puff = (x: number, y: number, delay: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    const t = (Math.max(ms - delay, 0) % 2700) / 2700;
    return {
      transform: [{ translateX: 5 * Math.sin(t * 6) }, { translateY: -64 * t }, { scale: 1 + t }],
      opacity: 1 - t * t,
    };
  },
});

/** Gone for a while, so that what is under it shows. */
export const uncover: Move = {
  at: (ms) => {
    'worklet';
    return { transform: [], opacity: 1 - Math.min(1.6 * pulse(ms, 3600, 2600), 1) };
  },
};

/** Shakes and lifts a little, then comes down again. */
export const liftOff: Move = {
  at: (ms) => {
    'worklet';
    return {
      transform: [
        { translateX: 1.5 * Math.sin(ms / 45) },
        { translateY: -12 * Math.sin(ms / 800) ** 2 },
      ],
    };
  },
};

/** A hat that is lifted, tilted a little and put down again. */
export const greet = (x: number, y: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    const up = pulse(ms, 3400, 1400) ** 2;
    return { transform: [{ translateY: -26 * up }, { rotate: 0.07 * up }] };
  },
});

/** Swings out by `angle` and back, never to the other side: an ear or a flipper. */
export const flap = (x: number, y: number, angle: number, slowness: number): Move => ({
  origin: { x, y },
  at: (ms) => {
    'worklet';
    return { transform: [{ rotate: angle * Math.sin(ms / slowness) ** 2 }] };
  },
});

/** Falls, lies there for a moment and goes back up. */
export const dropAndReturn = (distance: number): Move => ({
  at: (ms) => {
    'worklet';
    const t = ms % 4400;
    const fallen = Math.min(Math.max((t - 1200) / 500, 0), 1);
    const back = Math.min(Math.max((t - 2500) / 1000, 0), 1);
    const down = fallen ** 2 - (1 - Math.cos(back * Math.PI)) / 2;
    return { transform: [{ translateY: distance * down }] };
  },
});
