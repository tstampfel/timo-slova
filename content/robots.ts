import type { Word } from '../src/types';

/** The robot friend of a world. The child writes its name like a magic word. */
export type NamedRobot = { world: string; name: Word };

// In the order of the worlds. A name has only letters of its own and earlier worlds. It is written
// like a magic word but is none: it is not saved, not in the album and never behind the star. The
// line that the robot says before the writing has the ID of `sound` with '-start'.
export const robots: NamedRobot[] = [
  { world: 'Raketa', name: { id: 'MIMI', glyphs: ['M', 'I', 'M', 'I'], sound: 'name-mimi' } },
  { world: 'Garaža', name: { id: 'LULU', glyphs: ['L', 'U', 'L', 'U'], sound: 'name-lulu' } },
  { world: 'Šuma', name: { id: 'KIKO', glyphs: ['K', 'I', 'K', 'O'], sound: 'name-kiko' } },
  { world: 'Farma', name: { id: 'ROBI', glyphs: ['R', 'O', 'B', 'I'], sound: 'name-robi' } },
  { world: 'Zmajevo brdo', name: { id: 'ZIGI', glyphs: ['Z', 'I', 'G', 'I'], sound: 'name-zigi' } },
  { world: 'Selo kapa', name: { id: 'ŽUĆO', glyphs: ['Ž', 'U', 'Ć', 'O'], sound: 'name-zuco' } },
  {
    world: 'Blizanci',
    name: { id: 'NJONJO', glyphs: ['NJ', 'O', 'NJ', 'O'], sound: 'name-njonjo' },
  },
];

/** The robot with this name, or nothing if the word is no name. */
export function robotNamed(id: string): NamedRobot | undefined {
  return robots.find(({ name }) => name.id === id);
}
