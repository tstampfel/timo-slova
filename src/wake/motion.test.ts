import { ARM_UP, DANCE_MS, poseAt, WAVE_MS } from './motion';

const REST = { arm: 0, y: 0, lean: 0 };

test('it stands still while it sleeps', () => {
  expect(poseAt('asleep', 700)).toEqual(REST);
});

test('it lifts its arm, waves, and keeps it up', () => {
  expect(poseAt('waving', 0)).toEqual(REST);
  const arms = [400, 600, 800, 1000].map((ms) => poseAt('waving', ms).arm);
  expect(Math.max(...arms) - Math.min(...arms)).toBeGreaterThan(0.3);
  for (const arm of arms) expect(Math.abs(arm - ARM_UP)).toBeLessThan(0.5);
  expect(poseAt('waving', WAVE_MS).arm).toBeCloseTo(ARM_UP);
});

test('it dances for 3 seconds: hops, leans to both sides, and never sinks', () => {
  expect(DANCE_MS).toBe(3000);
  const poses = Array.from({ length: 60 }, (_, i) => poseAt('dancing', i * 50));
  expect(Math.min(...poses.map(({ y }) => y))).toBeLessThan(-20);
  expect(Math.max(...poses.map(({ y }) => y))).toBeLessThanOrEqual(0);
  expect(Math.min(...poses.map(({ lean }) => lean))).toBeLessThan(-0.1);
  expect(Math.max(...poses.map(({ lean }) => lean))).toBeGreaterThan(0.1);
});

// The stage changes by a timer, and the clock starts again a moment later.
test('nothing jumps from one stage to the next', () => {
  const same = (a: ReturnType<typeof poseAt>, b: ReturnType<typeof poseAt>) => {
    expect(a.arm).toBeCloseTo(b.arm);
    expect(a.y).toBeCloseTo(b.y);
    expect(a.lean).toBeCloseTo(b.lean);
  };
  same(poseAt('waving', WAVE_MS), poseAt('dancing', WAVE_MS));
  same(poseAt('dancing', WAVE_MS), poseAt('dancing', 0));
  same(poseAt('dancing', DANCE_MS), poseAt('greeting', DANCE_MS));
});

test('as the scene of its name it rests after a dance, and dances again', () => {
  expect(poseAt('dancing', DANCE_MS + 500)).toEqual({ arm: ARM_UP, y: 0, lean: 0 });
  expect(poseAt('dancing', 5250)).toEqual(poseAt('dancing', 250));
});
