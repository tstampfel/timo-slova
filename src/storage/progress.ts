import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Progress } from '../types';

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
    return isProgress(full) ? full : undefined;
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
    (data.offeredAt === undefined || isOffers(data.offeredAt)) &&
    (data.hand === 'left' || data.hand === 'right')
  );
}

function isGlyphProgress(data: unknown): boolean {
  return (
    isRecord(data) &&
    typeof data.done === 'boolean' &&
    isListOf('number', data.missesPerStroke) &&
    typeof data.lastSeen === 'string' &&
    !Number.isNaN(Date.parse(data.lastSeen))
  );
}

function isOffers(data: unknown): boolean {
  return (
    isRecord(data) &&
    [data.letters, data.numbers].every((n) => n === undefined || typeof n === 'number')
  );
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
}

function isListOf(type: 'string' | 'number', data: unknown): boolean {
  return Array.isArray(data) && data.every((item) => typeof item === type);
}
