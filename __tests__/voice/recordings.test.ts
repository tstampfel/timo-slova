import { voiceLines } from '../../content/voice-lines';
import { groupByLine, pickNext } from '../../src/voice/pick';

test('groups recordings by the folder named after the line', () => {
  expect(
    groupByLine(['./voice/bravo/1.m4a', './voice/bravo/2.m4a', './voice/super/a.mp3']),
  ).toEqual(
    new Map([
      ['bravo', ['./voice/bravo/1.m4a', './voice/bravo/2.m4a']],
      ['super', ['./voice/super/a.mp3']],
    ]),
  );
});

test('no files means no recordings', () => {
  expect(groupByLine([]).size).toBe(0);
});

test('never picks the last recording again when there are several', () => {
  for (const random of [0, 0.3, 0.5, 0.7, 0.999]) {
    for (const last of [0, 1, 2]) {
      const next = pickNext(3, last, () => random);
      expect(next).not.toBe(last);
      expect([0, 1, 2]).toContain(next);
    }
  }
});

test('can pick every recording the first time, and every other one after that', () => {
  const rolls = [0, 0.4, 0.999];
  expect(rolls.map((r) => pickNext(3, undefined, () => r))).toEqual([0, 1, 2]);
  expect([0, 0.999].map((r) => pickNext(3, 1, () => r)).sort()).toEqual([0, 2]);
});

test('repeats the only recording', () => {
  expect(pickNext(1, 0)).toBe(0);
});

// Android builds resource names from asset paths and drops everything but a-z, 0-9 and _.
// Two IDs that differ only in dropped characters (č and ć, a-b and ab) would break the build.
test('line IDs stay different as Android resource names', () => {
  const ids = Object.keys(voiceLines);
  for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  expect(new Set(ids.map((id) => id.replaceAll('-', ''))).size).toBe(ids.length);
});

test('every line has a text', () => {
  for (const { text } of Object.values(voiceLines)) expect(text.trim()).not.toBe('');
});

// The tablet voice may read a bare consonant as the letter name, and capitals letter by letter.
test('the tablet voice never gets a bare consonant or a word in capitals', () => {
  for (const { text, spoken = text, recordedOnly } of Object.values(voiceLines)) {
    if (recordedOnly) continue;
    expect(spoken).not.toMatch(/^[^aeiou\s]+(\s|$)/i);
    expect(spoken).not.toMatch(/\p{Lu}{2}/u);
  }
});
