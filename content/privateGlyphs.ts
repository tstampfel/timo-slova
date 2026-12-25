/// <reference types="expo/types/metro-require" />

// The letters of the private magic word, from a file that git ignores: see README.md. Without the
// file the search finds nothing, as with the recordings in src/voice/recordings.ts. The build has
// already checked the file, in checkPrivateWord.js.
const files = require.context('.', false, /^\.\/private-word\.json$/);

export const privateGlyphs: string[] | undefined = files.keys().map((key) => files(key))[0];
