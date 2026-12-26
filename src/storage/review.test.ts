import AsyncStorage from '@react-native-async-storage/async-storage';

import { numbers as lessons } from '../../content/numbers';
import { pickNumbers } from '../engine/session';
import type { Progress } from '../types';
import type * as CurrentProgress from './currentProgress';
import { freshProgress, loadProgress, saveProgress } from './progress';

// Which numbers come back, with the real rules and the real saving.

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const TO_TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10];
const ALL = [...TO_TEN, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

// Two numbers of a session are joined with "+".
const OLD = '1 2+1 3+2 4+1 5+3 6+2 7+4 8+1 9+5 0+3 10+6 2+7 4+8 9+5 3+1 0+10'.split(' ');
const CYCLE = ['6+2', '7+4', '8+9', '5+3', '1+10'];

const LONGEST = 11; // sessions: 21 numbers, two in each

let app: typeof CurrentProgress;
let minute: number;
const now = () => new Date(Date.UTC(2030, 0, 1, 0, minute++));

function startApp() {
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    app = jest.requireActual('./currentProgress');
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  minute = 0;
  startApp();
});

/** One lesson, saved in the order of NumberLessonScreen. */
async function play(value: number) {
  if (value > 10) await app.keepNumberDates();
  for (const id of String(value)) await app.finishGlyph(id, [0], now());
  await app.finishNumber(value, now());
}

async function playSessions(count: number, available = ALL) {
  const offered = lessons.filter(({ value }) => available.includes(value));
  const sessions: number[][] = [];
  for (let i = 0; i < count; i++) {
    const session = pickNumbers(await app.currentProgress(), offered);
    for (const value of session) await play(value);
    sessions.push(session);
  }
  return sessions;
}

/** How often each number came, and the most sessions from one time to the next, or to the end. */
function waits(sessions: number[][], from = 0) {
  return ALL.map((value) => {
    const at = sessions.flatMap((session, i) => (i >= from && session.includes(value) ? [i] : []));
    const ends = [from - 1, ...at, sessions.length];
    const longest = Math.max(...ends.slice(1).map((end, i) => end - ends[i]));
    return { value, times: at.length, longest };
  });
}

function expectAllComeBack(sessions: number[][], from = 0) {
  const all = waits(sessions, from);
  const times = all.map((one) => one.times);
  expect(all.filter(({ longest }) => longest > LONGEST)).toEqual([]);
  expect(Math.max(...times) - Math.min(...times)).toBeLessThanOrEqual(2);
}

/** Progress from before the numbers had dates: only the digits have one. */
async function openOld(numbers: number[]) {
  const old: Progress = freshProgress();
  for (const value of numbers) {
    for (const id of String(value)) {
      old.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen: now().toISOString() };
    }
    old.numbers.push(value);
  }
  await saveProgress(old);
  startApp();
}

test('old progress with 0 to 10 finished, 300 sessions: every number comes back', async () => {
  await openOld(TO_TEN);
  const sessions = await playSessions(300);
  expect(sessions.slice(0, 10).map(([fresh]) => fresh)).toEqual(ALL.slice(11));
  // While 11 to 20 are new, one of 0 to 10 comes in each session.
  expect(new Set(sessions.slice(0, 11).map(([, review]) => review)).size).toBe(11);
  expectAllComeBack(sessions, 10);
});

test('0 to 20 finished in order, 420 sessions: every number comes back', async () => {
  for (const value of ALL) await play(value);
  const sessions = await playSessions(420);
  expectAllComeBack(sessions);
});

test('from zero, 300 sessions: every number comes back', async () => {
  const sessions = await playSessions(300);
  expectAllComeBack(sessions, 21);
});

test('without 11 to 20 the order is the old one, and no dates of numbers are saved', async () => {
  const sessions = await playSessions(300, TO_TEN);
  const text = sessions.map((session) => session.join('+'));
  // Written down from the code before 11 to 20 came.
  expect(text.slice(0, OLD.length)).toEqual(OLD);
  text.slice(OLD.length).forEach((session, i) => expect(session).toBe(CYCLE[i % 5]));
  expect(await loadProgress()).not.toHaveProperty('numberSeen');
});

test('leaving 11 after its first digit does not make 1 and 10 look fresh', async () => {
  await openOld([1, 10, 2, 3, 4, 5, 6, 7, 8, 9, 0]);
  const offered = lessons.filter(({ value }) => value <= 10);
  const before = pickNumbers(await app.currentProgress(), offered);
  expect(before).toEqual([1, 10]);
  await app.keepNumberDates();
  await app.finishGlyph('1', [0], now());
  startApp(); // also after a new start
  expect(pickNumbers(await app.currentProgress(), offered)).toEqual(before);
});

test('a lesson of 0 to 9 does not make the numbers with this digit look fresh', async () => {
  for (const value of ALL) await play(value);
  const { numberSeen } = await loadProgress();
  await play(1);
  const later = (await loadProgress()).numberSeen!;
  expect({ ...later, 1: numberSeen![1] }).toEqual(numberSeen);
  expect(later[1] > numberSeen![20]).toBe(true);
});
