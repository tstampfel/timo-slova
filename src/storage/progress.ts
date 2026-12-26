import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Offer, Progress } from '../types';

const KEY = 'progress';
const DAMAGED_KEY = 'progress-damaged';

export function freshProgress(): Progress {
  return { version: 1, glyphs: {}, words: [], numbers: [], hand: 'right' };
}

/**
 * Missing or damaged data gives fresh progress; damaged data is first copied to another key.
 * Rejects when the storage cannot be read: the saved data may still be good, so the caller
 * must handle it and not save over it.
 */
export async function loadProgress(): Promise<Progress> {
  const saved = await AsyncStorage.getItem(KEY);
  if (saved === null) return freshProgress();
  const progress = parseProgress(saved);
  if (progress) return progress;
  try {
    await AsyncStorage.setItem(DAMAGED_KEY, saved);
  } catch {
    // The copy is only a safety net: without it the child can still play.
  }
  return freshProgress();
}

export async function saveProgress(progress: Progress): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(progress));
}

function parseProgress(text: string): Progress | undefined {
  try {
    const data: unknown = JSON.parse(text);
    // Progress saved before there were words has no list of them.
    const full = isRecord(data) ? { words: [], ...data } : data;
    if (!isProgress(full)) return undefined;
    const {
      lastOffer,
      lastDots,
      numberSeen,
      addingRight,
      takingRight,
      feedingRight,
      jigsawsDone,
      ...rest
    } = full;
    return {
      ...rest,
      // A broken one of these counts as none and costs nothing else.
      ...(lastOffer !== undefined && { lastOffer: goodOffers(lastOffer) }),
      ...(numberSeen !== undefined && { numberSeen: goodDates(numberSeen) }),
      ...(typeof lastDots === 'string' && { lastDots }),
      ...(isCount(addingRight) && { addingRight }),
      ...(isCount(takingRight) && { takingRight }),
      ...(isCount(feedingRight) && { feedingRight }),
      ...(isCount(jigsawsDone) && { jigsawsDone }),
    };
  } catch {
    return undefined;
  }
}

function isProgress(data: unknown): data is Progress {
  return (
    isRecord(data) &&
    data.version === 1 &&
    isRecord(data.glyphs) &&
    Object.values(data.glyphs).every(isGlyphProgress) &&
    isListOf('string', data.words) &&
    isListOf('number', data.numbers) &&
    (data.games === undefined || isListOf('string', data.games)) &&
    (data.robotParts === undefined || isListOf('string', data.robotParts)) &&
    (data.robotsAwake === undefined || isListOf('string', data.robotsAwake)) &&
    (data.hand === 'left' || data.hand === 'right')
  );
}

function isGlyphProgress(data: unknown): boolean {
  return (
    isRecord(data) &&
    typeof data.done === 'boolean' &&
    isListOf('number', data.missesPerStroke) &&
    isDate(data.lastSeen)
  );
}

function isDate(data: unknown): data is string {
  return typeof data === 'string' && !Number.isNaN(Date.parse(data));
}

/** Only the good dates. A number without one gets the date of its digits. */
function goodDates(data: unknown): Progress['numberSeen'] {
  if (!isRecord(data)) return undefined;
  return Object.fromEntries(
    Object.entries(data).filter((entry): entry is [string, string] => isDate(entry[1])),
  );
}

/** Only the good offers. A broken one counts as none and costs no other progress. */
function goodOffers(data: unknown): Progress['lastOffer'] {
  if (!isRecord(data)) return undefined;
  const { letters, numbers } = data;
  return {
    ...(isOffer(letters) && { letters }),
    ...(isOffer(numbers) && { numbers }),
  };
}

function isOffer(data: unknown): data is Offer {
  return isRecord(data) && typeof data.at === 'number' && typeof data.game === 'string';
}

function isCount(data: unknown): data is number {
  return typeof data === 'number' && Number.isInteger(data) && data >= 0;
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
}

function isListOf(type: 'string' | 'number', data: unknown): boolean {
  return Array.isArray(data) && data.every((item) => typeof item === type);
}
