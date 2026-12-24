import type { Mood } from '../types';
import { approach, approachPose, atRest, GAZE_REACH, gazeAt } from './motion';
import { POSES, type Pose } from './poses';

const FRAME_MS = 1000 / 60;
const MOODS = Object.keys(POSES) as Mood[];
const CHANGES = MOODS.flatMap((from) =>
  MOODS.filter((to) => to !== from).map((to) => [from, to] as const),
);

/** Every pose shown on the way from one to the other, one per frame. */
function frames(from: Pose, to: Pose): Pose[] {
  const shown = [from];
  while (shown[shown.length - 1] !== to && shown.length < 1000) {
    shown.push(approachPose(shown[shown.length - 1], to, FRAME_MS));
  }
  return shown;
}

test('approach gets closer every frame, never overshoots and ends on the target itself', () => {
  const target = [100, -40];
  let shown = [0, 0];
  let count = 0;
  while (shown !== target && count++ < 1000) {
    const next = approach(shown, target, FRAME_MS);
    expect(next[0]).toBeGreaterThan(shown[0]);
    expect(next[0]).toBeLessThanOrEqual(100);
    expect(next[1]).toBeLessThan(shown[1]);
    expect(next[1]).toBeGreaterThanOrEqual(-40);
    shown = next;
  }
  expect(shown).toBe(target);
});

test('approach takes the same time at any frame rate', () => {
  const twoShort = approach(approach([0], [100], 8), [100], 8);
  expect(twoShort[0]).toBeCloseTo(approach([0], [100], 16)[0]);
});

test('approach does not move when no time has passed', () => {
  expect(approach([3], [100], 0)).toEqual([3]);
});

test.each(CHANGES)('%s to %s moves in small steps and is over within a second', (from, to) => {
  const shown = frames(POSES[from], POSES[to]);
  expect(shown.length).toBeGreaterThan(10);
  expect(shown.length).toBeLessThan(60);
  for (const part of Object.keys(POSES[from]) as (keyof Pose)[]) {
    POSES[from][part].forEach((start, i) => {
      const whole = Math.abs(POSES[to][part][i] - start);
      for (let frame = 1; frame < shown.length; frame++) {
        const step = Math.abs(shown[frame][part][i] - shown[frame - 1][part][i]);
        expect(step).toBeLessThanOrEqual(whole * 0.25);
      }
    });
  }
});

test('a mood that changes halfway goes on from where he is', () => {
  const halfway = frames(POSES.idle, POSES.cheer)[4];
  const next = approachPose(halfway, POSES.sleepy, FRAME_MS);
  const jump = Math.abs(next.leftArm[5] - halfway.leftArm[5]);
  expect(jump).toBeLessThan(Math.abs(POSES.sleepy.leftArm[5] - halfway.leftArm[5]) * 0.25);
});

test.each(MOODS)('%s: may stop only when asleep and the change has finished', (to) => {
  for (const from of MOODS) {
    const shown = frames(POSES[from], POSES[to]);
    const arrived = shown.pop()!;
    expect(shown.some((pose) => atRest(pose, POSES[to]))).toBe(false);
    expect(atRest(arrived, POSES[to])).toBe(to === 'sleepy');
  }
});

test('raised claws swing past his sides, not through his body', () => {
  for (const mood of ['cheer', 'encourage'] as const) {
    for (const { leftClaw, rightClaw } of frames(POSES.idle, POSES[mood])) {
      // 0 points right, 90 down and 180 left.
      expect(Math.cos((leftClaw[2] * Math.PI) / 180)).toBeLessThan(0.01);
      expect(Math.cos((rightClaw[2] * Math.PI) / 180)).toBeGreaterThan(-0.01);
    }
  }
});

test('the eyes look towards the point', () => {
  const box = { pageX: 100, pageY: 50, width: 480 }; // twice the design's size
  // The middle between the eyes is at 120, 104 in the design, so at 340, 258 here.
  expect(gazeAt({ x: 340, y: 258 }, box)).toEqual([0, 0]);

  const right = gazeAt({ x: 1200, y: 258 }, box);
  expect(right[0]).toBeCloseTo(GAZE_REACH);
  expect(right[1]).toBeCloseTo(0);

  const downLeft = gazeAt({ x: 40, y: 558 }, box);
  expect(downLeft[0]).toBeLessThan(0);
  expect(downLeft[1]).toBeCloseTo(-downLeft[0]);
});

test('the pupils never leave the white of the eye', () => {
  const box = { pageX: 0, pageY: 0, width: 240 };
  for (let x = -2000; x <= 2000; x += 50) {
    for (let y = -2000; y <= 2000; y += 50) {
      expect(Math.hypot(...gazeAt({ x, y }, box))).toBeLessThanOrEqual(GAZE_REACH + 1e-9);
    }
  }
  // White is 18.5 with a 3 wide outline on its edge, the pupil 9.5.
  expect(GAZE_REACH).toBeLessThanOrEqual(18.5 - 1.5 - 9.5);
});
