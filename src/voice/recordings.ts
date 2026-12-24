/// <reference types="expo/types/metro-require" />

import { groupByLine } from './pick';

// Recordings live in assets/voice/<line ID>/, for example assets/voice/bravo/1.m4a.
// File names in one folder must differ in more than the extension and use a-z and 0-9:
// Android drops the rest, so 1.m4a next to 1.mp3 would break the build.
// That folder is git-ignored, so the search starts in assets/, which is always there.
const files = require.context('../../assets', true, /^\.\/voice\/[^/]+\/[^/]+\.(m4a|mp3|wav)$/);

/** Playable sources by line ID. Lines without a recording are missing. */
export const recordings = new Map(
  [...groupByLine(files.keys())].map(([id, paths]) => [
    id,
    paths.map((path) => files(path) as number),
  ]),
);
