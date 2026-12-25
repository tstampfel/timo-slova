const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

// Plain JavaScript, because metro.config.js runs it before every build.

const FILE = 'content/private-word.json';
// The letters of content/letters.ts, which plain JavaScript cannot read. A test keeps them the same.
const LETTERS = 'A B C Č Ć D DŽ Đ E F G H I J K L LJ M N NJ O P R S Š T U V Z Ž'.split(' ');
// More small cards would touch the speaker at the top of src/word/WordScreen.tsx.
const MOST_LETTERS = 6;

/** Stops the build when the private word is there but cannot be played. Never shows the word. */
function checkPrivateWord(root) {
  const file = join(root, FILE);
  if (!existsSync(file)) return;
  const problem = findProblem(readFileSync(file, 'utf8'));
  if (problem) throw new Error(`${FILE}: ${problem} See content/private-word.example.json.`);
}

function findProblem(text) {
  let glyphs;
  try {
    glyphs = JSON.parse(text);
  } catch {
    // Not passed on: the message of JSON.parse shows a part of the file.
  }
  if (!Array.isArray(glyphs)) return 'this is not a list of letters.';
  if (glyphs.length === 0) return 'there are no letters in the list.';
  if (glyphs.length > MOST_LETTERS) {
    return `the word is too long for the screen, it can have at most ${MOST_LETTERS} letters.`;
  }
  const wrong = glyphs.findIndex((glyph) => !LETTERS.includes(glyph));
  if (wrong >= 0) return `letter ${wrong + 1} is not a capital letter that the app has.`;
}

module.exports = { checkPrivateWord, LETTERS, MOST_LETTERS };
