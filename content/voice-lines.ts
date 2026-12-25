// What Timo says, by line ID. The owner checks these texts.
// Avoid forms that only fit a boy or a girl ("Uspio si", "sam").
// IDs are plain a-z, 0-9 and '-', because recording folders are named after them
// (see src/voice/recordings.ts).

// Speed of the tablet voice; 1 is its normal speed.
export const RATE = 1; // every line without its own `rate`
// The single vowels are slower, so longer and clearer. 0.75 is a start value, to be judged in the
// first real test; only the vowel texts ("Iii") were chosen by ear.
export const VOWEL_RATE = 0.75;

export type VoiceLine = {
  text: string; // as shown on screen
  spoken?: string; // for the tablet voice, when it should not read `text`
  rate?: number; // own speed, only for the single vowels; without it RATE
  recordedOnly?: true; // the tablet voice never says it, so it is silent until recorded
};

// The tablet voice reads a bare consonant as the letter name ("te" for T), and capitals
// letter by letter. So consonant sounds are recordedOnly, and words get a `spoken` text.
export const voiceLines: Record<string, VoiceLine> = {
  // Start of each step
  'step-watch': { text: 'Gledaj kako ja pišem!' },
  'step-trace': { text: 'Kreni od žute točke!' },
  'step-help': { text: 'Sad s manje pomoći!' },
  'step-alone': { text: 'Sad bez pomoći!' },
  'your-turn': { text: 'Sad ti!' },

  // A stroke went well
  bravo: { text: 'Bravo!' },
  great: { text: 'Odlično!' },
  super: { text: 'Super!' },
  'one-more': { text: 'Još jedna crta!' },

  // Help after a miss
  'help-start': { text: 'Kreni od žute točke!' },
  'help-direction': { text: 'Kreni na drugu stranu!' },
  'help-shape': { text: 'Skoro! Probaj još jednom.' },
  'help-coverage': { text: 'Još malo, do kraja!' },
  'help-together': { text: 'Idemo zajedno!' },

  // End of a letter
  'letter-done': { text: 'Bravo!' },

  // Sounds, not letter names. The tablet voice reads a vowel long, as the owner decided: "I" and
  // "O" are too short. If no spelling sounds right, make the line recordedOnly.
  'sound-i': { text: 'Iii', rate: VOWEL_RATE },
  'sound-t': { text: 'Ttt', recordedOnly: true },
  'sound-o': { text: 'Ooo', rate: VOWEL_RATE },
  'sound-a': { text: 'Aaa', rate: VOWEL_RATE },
  'sound-m': { text: 'Mmm', recordedOnly: true },
  'sound-e': { text: 'Eee', rate: VOWEL_RATE },
  'sound-u': { text: 'Uuu', rate: VOWEL_RATE },
  'sound-s': { text: 'Sss', recordedOnly: true },
  'sound-l': { text: 'Lll', recordedOnly: true },
  'sound-n': { text: 'Nnn', recordedOnly: true },
  'sound-v': { text: 'Vvv', recordedOnly: true },
  'sound-k': { text: 'Kkk', recordedOnly: true },
  'sound-j': { text: 'Jjj', recordedOnly: true },
  'sound-r': { text: 'Rrr', recordedOnly: true },
  'sound-p': { text: 'Ppp', recordedOnly: true },
  'sound-d': { text: 'Ddd', recordedOnly: true },
  'sound-b': { text: 'Bbb', recordedOnly: true },
  'sound-z': { text: 'Zzz', recordedOnly: true },
  'sound-g': { text: 'Ggg', recordedOnly: true },
  'sound-c': { text: 'Ccc', recordedOnly: true },
  'sound-h': { text: 'Hhh', recordedOnly: true },
  'sound-f': { text: 'Fff', recordedOnly: true },
  'sound-ch': { text: 'Ččč', recordedOnly: true },
  'sound-cj': { text: 'Ććć', recordedOnly: true },
  'sound-sh': { text: 'Ššš', recordedOnly: true },
  'sound-zh': { text: 'Žžž', recordedOnly: true },
  'sound-dj': { text: 'Đđđ', recordedOnly: true },
  'sound-lj': { text: 'Ljljlj', recordedOnly: true },
  'sound-nj': { text: 'Njnjnj', recordedOnly: true },
  'sound-dzh': { text: 'Dždždž', recordedOnly: true },

  // A finished letter turns into a word
  'word-iglu': { text: 'I kao IGLU!', spoken: 'I kao iglu!' },
  'word-torta': { text: 'T kao TORTA!', spoken: 'Torta!' },
  'word-oko': { text: 'O kao OKO!', spoken: 'O kao oko!' },
  'word-auto': { text: 'A kao AUTO!', spoken: 'A kao auto!' },
  'word-macka': { text: 'M kao MAČKA!', spoken: 'Mačka!' },
  'word-ekran': { text: 'E kao EKRAN!', spoken: 'E kao ekran!' },
  'word-uho': { text: 'U kao UHO!', spoken: 'U kao uho!' },
  'word-sunce': { text: 'S kao SUNCE!', spoken: 'Sunce!' },
  'word-lopta': { text: 'L kao LOPTA!', spoken: 'Lopta!' },
  'word-nos': { text: 'N kao NOS!', spoken: 'Nos!' },
  'word-vlak': { text: 'V kao VLAK!', spoken: 'Vlak!' },
  'word-kuca': { text: 'K kao KUĆA!', spoken: 'Kuća!' },
  'word-jabuka': { text: 'J kao JABUKA!', spoken: 'Jabuka!' },
  'word-raketa': { text: 'R kao RAKETA!', spoken: 'Raketa!' },
  'word-pas': { text: 'P kao PAS!', spoken: 'Pas!' },
  'word-drvo': { text: 'D kao DRVO!', spoken: 'Drvo!' },
  'word-brod': { text: 'B kao BROD!', spoken: 'Brod!' },
  'word-zmaj': { text: 'Z kao ZMAJ!', spoken: 'Zmaj!' },
  'word-gljiva': { text: 'G kao GLJIVA!', spoken: 'Gljiva!' },
  'word-cvijet': { text: 'C kao CVIJET!', spoken: 'Cvijet!' },
  'word-hobotnica': { text: 'H kao HOBOTNICA!', spoken: 'Hobotnica!' },
  'word-foka': { text: 'F kao FOKA!', spoken: 'Foka!' },
  'word-carapa': { text: 'Č kao ČARAPA!', spoken: 'Čarapa!' },
  'word-cevapi': { text: 'Ć kao ĆEVAPI!', spoken: 'Ćevapi!' },
  'word-sesir': { text: 'Š kao ŠEŠIR!', spoken: 'Šešir!' },
  'word-zaba': { text: 'Ž kao ŽABA!', spoken: 'Žaba!' },
  'word-djak': { text: 'Đ kao ĐAK!', spoken: 'Đak!' },
  'word-ljuljacka': { text: 'LJ kao LJULJAČKA!', spoken: 'Ljuljačka!' },
  'word-njuska': { text: 'NJ kao NJUŠKA!', spoken: 'Njuška!' },
  'word-dzep': { text: 'DŽ kao DŽEP!', spoken: 'Džep!' },

  // Numbers
  'number-0': { text: 'nula' },
  'number-1': { text: 'jedan' },
  'number-2': { text: 'dva' },
  'number-3': { text: 'tri' },
  'number-4': { text: 'četiri' },
  'number-5': { text: 'pet' },
  'number-6': { text: 'šest' },
  'number-7': { text: 'sedam' },
  'number-8': { text: 'osam' },
  'number-9': { text: 'devet' },
  'number-10': { text: 'deset' },
  'count-zero': { text: 'Nula! Nema nijednog kotačića.' },
};
