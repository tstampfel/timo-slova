import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Progress } from '../types';

const KEY = 'progress';

export function freshProgress(): Progress {
  return { version: 1, glyphs: {}, words: [], numbers: [], hand: 'right' };
}

/**
 * Missing or damaged data gives fresh progress. Rejects when the storage cannot be read: the
 * saved data may still be good, so the caller must handle it and not save over it.
 */
export async function loadProgress(): Promise<Progress> {
  const saved = await AsyncStorage.getItem(KEY);
  try {
    const data: unknown = JSON.parse(saved ?? 'null');
    return isProgress(data) ? data : freshProgress();
  } catch {
    return freshProgress();
  }
}

export async function saveProgress(progress: Progress): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(progress));
}

function isProgress(data: unknown): data is Progress {
  return (
    isRecord(data) &&
    data.version === 1 &&
    isRecord(data.glyphs) &&
    Object.values(data.glyphs).every(isGlyphProgress) &&
    isListOf('string', data.words) &&
    isListOf('number', data.numbers) &&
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

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
}

function isListOf(type: 'string' | 'number', data: unknown): boolean {
  return Array.isArray(data) && data.every((item) => typeof item === type);
}
