// What Timo says, by line ID. The owner checks these texts.
// Avoid forms that only fit a boy or a girl ("Uspio si", "sam").
// IDs are plain a-z, 0-9 and '-', because recording folders are named after them
// (see src/voice/recordings.ts).

import { privateGlyphs } from './privateGlyphs';

// Speed of the tablet voice; 1 is its normal speed.
export const RATE = 1; // every line without its own `rate`
// The single vowels are slower, so longer and clearer. 0.75 is a start value, to be judged in the
// first real test; only the vowel texts ("Iii") were chosen by ear.
export const VOWEL_RATE = 0.75;

export type VoiceLine = {
  text: string; // as shown on screen
  spoken?: string; // for the tablet voice, when it should not read `text`
  rate?: number; // own speed, only for the single vowels; without it RATE
  // When this sound line has a recording: the recording first, then `spoken` by the tablet voice,
  // heard as one sentence. Without the recording the line is said as if this was not here.
  withSound?: { sound: string; spoken: string };
  recordedOnly?: true; // the tablet voice never says it, so it is silent until recorded
};

/** The two lines of the private word: see content/words.ts. */
function privateLines(word: string): Record<string, VoiceLine> {
  const name = word.toLowerCase();
  return {
    'magic-private-start': { text: `Napiši riječ ${word}!`, spoken: `Napiši riječ: ${name}!` },
    'magic-private': { text: `${word[0]}${name.slice(1)}!` },
  };
}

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
  'sound-lj': { text: 'Lj', recordedOnly: true },
  'sound-nj': { text: 'Nj', recordedOnly: true },
  'sound-dzh': { text: 'Dž', recordedOnly: true },

  // A finished letter turns into a word. A consonant is its recorded sound and then "kao torta!",
  // or only "Torta!" while the sound is not recorded.
  'word-iglu': { text: 'I kao IGLU!', spoken: 'I kao iglu!' },
  'word-torta': {
    text: 'T kao TORTA!',
    spoken: 'Torta!',
    withSound: { sound: 'sound-t', spoken: 'kao torta!' },
  },
  'word-oko': { text: 'O kao OKO!', spoken: 'O kao oko!' },
  'word-auto': { text: 'A kao AUTO!', spoken: 'A kao auto!' },
  'word-macka': {
    text: 'M kao MAČKA!',
    spoken: 'Mačka!',
    withSound: { sound: 'sound-m', spoken: 'kao mačka!' },
  },
  'word-ekran': { text: 'E kao EKRAN!', spoken: 'E kao ekran!' },
  'word-uho': { text: 'U kao UHO!', spoken: 'U kao uho!' },
  'word-sunce': {
    text: 'S kao SUNCE!',
    spoken: 'Sunce!',
    withSound: { sound: 'sound-s', spoken: 'kao sunce!' },
  },
  'word-lopta': {
    text: 'L kao LOPTA!',
    spoken: 'Lopta!',
    withSound: { sound: 'sound-l', spoken: 'kao lopta!' },
  },
  'word-nos': {
    text: 'N kao NOS!',
    spoken: 'Nos!',
    withSound: { sound: 'sound-n', spoken: 'kao nos!' },
  },
  'word-vlak': {
    text: 'V kao VLAK!',
    spoken: 'Vlak!',
    withSound: { sound: 'sound-v', spoken: 'kao vlak!' },
  },
  'word-kuca': {
    text: 'K kao KUĆA!',
    spoken: 'Kuća!',
    withSound: { sound: 'sound-k', spoken: 'kao kuća!' },
  },
  'word-jabuka': {
    text: 'J kao JABUKA!',
    spoken: 'Jabuka!',
    withSound: { sound: 'sound-j', spoken: 'kao jabuka!' },
  },
  'word-raketa': {
    text: 'R kao RAKETA!',
    spoken: 'Raketa!',
    withSound: { sound: 'sound-r', spoken: 'kao raketa!' },
  },
  'word-pas': {
    text: 'P kao PAS!',
    spoken: 'Pas!',
    withSound: { sound: 'sound-p', spoken: 'kao pas!' },
  },
  'word-drvo': {
    text: 'D kao DRVO!',
    spoken: 'Drvo!',
    withSound: { sound: 'sound-d', spoken: 'kao drvo!' },
  },
  'word-brod': {
    text: 'B kao BROD!',
    spoken: 'Brod!',
    withSound: { sound: 'sound-b', spoken: 'kao brod!' },
  },
  'word-zmaj': {
    text: 'Z kao ZMAJ!',
    spoken: 'Zmaj!',
    withSound: { sound: 'sound-z', spoken: 'kao zmaj!' },
  },
  'word-gljiva': {
    text: 'G kao GLJIVA!',
    spoken: 'Gljiva!',
    withSound: { sound: 'sound-g', spoken: 'kao gljiva!' },
  },
  'word-cvijet': {
    text: 'C kao CVIJET!',
    spoken: 'Cvijet!',
    withSound: { sound: 'sound-c', spoken: 'kao cvijet!' },
  },
  'word-hobotnica': {
    text: 'H kao HOBOTNICA!',
    spoken: 'Hobotnica!',
    withSound: { sound: 'sound-h', spoken: 'kao hobotnica!' },
  },
  'word-foka': {
    text: 'F kao FOKA!',
    spoken: 'Foka!',
    withSound: { sound: 'sound-f', spoken: 'kao foka!' },
  },
  'word-carapa': {
    text: 'Č kao ČARAPA!',
    spoken: 'Čarapa!',
    withSound: { sound: 'sound-ch', spoken: 'kao čarapa!' },
  },
  'word-cevapi': {
    text: 'Ć kao ĆEVAPI!',
    spoken: 'Ćevapi!',
    withSound: { sound: 'sound-cj', spoken: 'kao ćevapi!' },
  },
  'word-sesir': {
    text: 'Š kao ŠEŠIR!',
    spoken: 'Šešir!',
    withSound: { sound: 'sound-sh', spoken: 'kao šešir!' },
  },
  'word-zaba': {
    text: 'Ž kao ŽABA!',
    spoken: 'Žaba!',
    withSound: { sound: 'sound-zh', spoken: 'kao žaba!' },
  },
  'word-dak': {
    text: 'Đ kao ĐAK!',
    spoken: 'Đak!',
    withSound: { sound: 'sound-dj', spoken: 'kao đak!' },
  },
  'word-ljuljacka': {
    text: 'LJ kao LJULJAČKA!',
    spoken: 'Ljuljačka!',
    withSound: { sound: 'sound-lj', spoken: 'kao ljuljačka!' },
  },
  'word-njuska': {
    text: 'NJ kao NJUŠKA!',
    spoken: 'Njuška!',
    withSound: { sound: 'sound-nj', spoken: 'kao njuška!' },
  },
  'word-dzep': {
    text: 'DŽ kao DŽEP!',
    spoken: 'Džep!',
    withSound: { sound: 'sound-dzh', spoken: 'kao džep!' },
  },

  // A magic word, before the child writes it, and after its letters have been sounded out
  'magic-tata-start': { text: 'Napiši riječ TATA!', spoken: 'Napiši riječ: tata!' },
  'magic-tata': { text: 'Tata!' },
  'magic-mama-start': { text: 'Napiši riječ MAMA!', spoken: 'Napiši riječ: mama!' },
  'magic-mama': { text: 'Mama!' },
  'magic-timo-start': { text: 'Napiši riječ TIMO!', spoken: 'Napiši riječ: timo!' },
  'magic-timo': { text: 'Timo!' },
  'magic-atom-start': { text: 'Napiši riječ ATOM!', spoken: 'Napiši riječ: atom!' },
  'magic-atom': { text: 'Atom!' },
  'magic-auto-start': { text: 'Napiši riječ AUTO!', spoken: 'Napiši riječ: auto!' },
  'magic-auto': { text: 'Auto!' },
  'magic-mamut-start': { text: 'Napiši riječ MAMUT!', spoken: 'Napiši riječ: mamut!' },
  'magic-mamut': { text: 'Mamut!' },
  'magic-sat-start': { text: 'Napiši riječ SAT!', spoken: 'Napiši riječ: sat!' },
  'magic-sat': { text: 'Sat!' },
  'magic-list-start': { text: 'Napiši riječ LIST!', spoken: 'Napiši riječ: list!' },
  'magic-list': { text: 'List!' },
  'magic-slon-start': { text: 'Napiši riječ SLON!', spoken: 'Napiši riječ: slon!' },
  'magic-slon': { text: 'Slon!' },
  'magic-lav-start': { text: 'Napiši riječ LAV!', spoken: 'Napiši riječ: lav!' },
  'magic-lav': { text: 'Lav!' },
  'magic-avion-start': { text: 'Napiši riječ AVION!', spoken: 'Napiši riječ: avion!' },
  'magic-avion': { text: 'Avion!' },
  'magic-kit-start': { text: 'Napiši riječ KIT!', spoken: 'Napiši riječ: kit!' },
  'magic-kit': { text: 'Kit!' },
  'magic-vuk-start': { text: 'Napiši riječ VUK!', spoken: 'Napiši riječ: vuk!' },
  'magic-vuk': { text: 'Vuk!' },
  'magic-vlak-start': { text: 'Napiši riječ VLAK!', spoken: 'Napiši riječ: vlak!' },
  'magic-vlak': { text: 'Vlak!' },
  'magic-jaje-start': { text: 'Napiši riječ JAJE!', spoken: 'Napiši riječ: jaje!' },
  'magic-jaje': { text: 'Jaje!' },
  'magic-krava-start': { text: 'Napiši riječ KRAVA!', spoken: 'Napiši riječ: krava!' },
  'magic-krava': { text: 'Krava!' },
  'magic-pas-start': { text: 'Napiši riječ PAS!', spoken: 'Napiši riječ: pas!' },
  'magic-pas': { text: 'Pas!' },
  'magic-medo-start': { text: 'Napiši riječ MEDO!', spoken: 'Napiši riječ: medo!' },
  'magic-medo': { text: 'Medo!' },
  'magic-riba-start': { text: 'Napiši riječ RIBA!', spoken: 'Napiši riječ: riba!' },
  'magic-riba': { text: 'Riba!' },
  'magic-robot-start': { text: 'Napiši riječ ROBOT!', spoken: 'Napiši riječ: robot!' },
  'magic-robot': { text: 'Robot!' },
  'magic-gol-start': { text: 'Napiši riječ GOL!', spoken: 'Napiši riječ: gol!' },
  'magic-gol': { text: 'Gol!' },
  'magic-zec-start': { text: 'Napiši riječ ZEC!', spoken: 'Napiši riječ: zec!' },
  'magic-zec': { text: 'Zec!' },
  'magic-ovca-start': { text: 'Napiši riječ OVCA!', spoken: 'Napiši riječ: ovca!' },
  'magic-ovca': { text: 'Ovca!' },
  'magic-macak-start': { text: 'Napiši riječ MAČAK!', spoken: 'Napiši riječ: mačak!' },
  'magic-macak': { text: 'Mačak!' },
  'magic-mis-start': { text: 'Napiši riječ MIŠ!', spoken: 'Napiši riječ: miš!' },
  'magic-mis': { text: 'Miš!' },
  'magic-muha-start': { text: 'Napiši riječ MUHA!', spoken: 'Napiši riječ: muha!' },
  'magic-muha': { text: 'Muha!' },
  'magic-fen-start': { text: 'Napiši riječ FEN!', spoken: 'Napiši riječ: fen!' },
  'magic-fen': { text: 'Fen!' },
  'magic-voce-start': { text: 'Napiši riječ VOĆE!', spoken: 'Napiši riječ: voće!' },
  'magic-voce': { text: 'Voće!' },
  'magic-puz-start': { text: 'Napiši riječ PUŽ!', spoken: 'Napiši riječ: puž!' },
  'magic-puz': { text: 'Puž!' },
  'magic-andeo-start': { text: 'Napiši riječ ANĐEO!', spoken: 'Napiši riječ: anđeo!' },
  'magic-andeo': { text: 'Anđeo!' },
  'magic-kralj-start': { text: 'Napiši riječ KRALJ!', spoken: 'Napiši riječ: kralj!' },
  'magic-kralj': { text: 'Kralj!' },
  'magic-konj-start': { text: 'Napiši riječ KONJ!', spoken: 'Napiši riječ: konj!' },
  'magic-konj': { text: 'Konj!' },
  'magic-dzip-start': { text: 'Napiši riječ DŽIP!', spoken: 'Napiši riječ: džip!' },
  'magic-dzip': { text: 'Džip!' },
  ...(privateGlyphs && privateLines(privateGlyphs.join(''))),

  // The robot friends: when one wakes up, before the child writes its name, and the name
  'robot-alive': { text: 'Robot je živ!' },
  'name-mimi-start': {
    text: 'Bok, ja sam MIMI! Napiši mi ime!',
    spoken: 'Bok, ja sam Mimi! Napiši mi ime!',
  },
  'name-mimi': { text: 'Mimi!' },
  'name-lulu-start': {
    text: 'Bok, ja sam LULU! Napiši mi ime!',
    spoken: 'Bok, ja sam Lulu! Napiši mi ime!',
  },
  'name-lulu': { text: 'Lulu!' },
  'name-kiko-start': {
    text: 'Bok, ja sam KIKO! Napiši mi ime!',
    spoken: 'Bok, ja sam Kiko! Napiši mi ime!',
  },
  'name-kiko': { text: 'Kiko!' },
  'name-robi-start': {
    text: 'Bok, ja sam ROBI! Napiši mi ime!',
    spoken: 'Bok, ja sam Robi! Napiši mi ime!',
  },
  'name-robi': { text: 'Robi!' },
  'name-zigi-start': {
    text: 'Bok, ja sam ZIGI! Napiši mi ime!',
    spoken: 'Bok, ja sam Zigi! Napiši mi ime!',
  },
  'name-zigi': { text: 'Zigi!' },
  'name-zuco-start': {
    text: 'Bok, ja sam ŽUĆO! Napiši mi ime!',
    spoken: 'Bok, ja sam Žućo! Napiši mi ime!',
  },
  'name-zuco': { text: 'Žućo!' },
  'name-njonjo-start': {
    text: 'Bok, ja sam NJONJO! Napiši mi ime!',
    spoken: 'Bok, ja sam Njonjo! Napiši mi ime!',
  },
  'name-njonjo': { text: 'Njonjo!' },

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
  'number-11': { text: 'jedanaest' },
  'number-12': { text: 'dvanaest' },
  'number-13': { text: 'trinaest' },
  'number-14': { text: 'četrnaest' },
  'number-15': { text: 'petnaest' },
  'number-16': { text: 'šesnaest' },
  'number-17': { text: 'sedamnaest' },
  'number-18': { text: 'osamnaest' },
  'number-19': { text: 'devetnaest' },
  'number-20': { text: 'dvadeset' },

  // Before counting. A full line for each number, never put together from pieces.
  'count-1': {
    text: 'Ovo je broj 1! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj jedan! Sad stavi toliko kotačića na ploču.',
  },
  'count-2': {
    text: 'Ovo je broj 2! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj dva! Sad stavi toliko kotačića na ploču.',
  },
  'count-3': {
    text: 'Ovo je broj 3! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj tri! Sad stavi toliko kotačića na ploču.',
  },
  'count-4': {
    text: 'Ovo je broj 4! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj četiri! Sad stavi toliko kotačića na ploču.',
  },
  'count-5': {
    text: 'Ovo je broj 5! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj pet! Sad stavi toliko kotačića na ploču.',
  },
  'count-6': {
    text: 'Ovo je broj 6! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj šest! Sad stavi toliko kotačića na ploču.',
  },
  'count-7': {
    text: 'Ovo je broj 7! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj sedam! Sad stavi toliko kotačića na ploču.',
  },
  'count-8': {
    text: 'Ovo je broj 8! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj osam! Sad stavi toliko kotačića na ploču.',
  },
  'count-9': {
    text: 'Ovo je broj 9! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj devet! Sad stavi toliko kotačića na ploču.',
  },
  'count-10': {
    text: 'Ovo je broj 10! Sad stavi toliko kotačića na ploču.',
    spoken: 'Ovo je broj deset! Sad stavi toliko kotačića na ploču.',
  },
  // From 11 on the child sees a full box of ten, and taps the other cogs or the second box.
  'count-11': {
    text: 'Ovo je broj 11! Dodirni još jedan kotačić!',
    spoken: 'Ovo je broj jedanaest! Dodirni još jedan kotačić!',
  },
  'count-12': {
    text: 'Ovo je broj 12! Dodirni ostale kotačiće!',
    spoken: 'Ovo je broj dvanaest! Dodirni ostale kotačiće!',
  },
  'count-13': {
    text: 'Ovo je broj 13! Dodirni ostale kotačiće!',
    spoken: 'Ovo je broj trinaest! Dodirni ostale kotačiće!',
  },
  'count-14': {
    text: 'Ovo je broj 14! Dodirni ostale kotačiće!',
    spoken: 'Ovo je broj četrnaest! Dodirni ostale kotačiće!',
  },
  'count-15': {
    text: 'Ovo je broj 15! Dodirni ostale kotačiće!',
    spoken: 'Ovo je broj petnaest! Dodirni ostale kotačiće!',
  },
  'count-16': {
    text: 'Ovo je broj 16! Dodirni ostale kotačiće!',
    spoken: 'Ovo je broj šesnaest! Dodirni ostale kotačiće!',
  },
  'count-17': {
    text: 'Ovo je broj 17! Dodirni ostale kotačiće!',
    spoken: 'Ovo je broj sedamnaest! Dodirni ostale kotačiće!',
  },
  'count-18': {
    text: 'Ovo je broj 18! Dodirni ostale kotačiće!',
    spoken: 'Ovo je broj osamnaest! Dodirni ostale kotačiće!',
  },
  'count-19': {
    text: 'Ovo je broj 19! Dodirni ostale kotačiće!',
    spoken: 'Ovo je broj devetnaest! Dodirni ostale kotačiće!',
  },
  'count-20': {
    text: 'Ovo je broj 20! Dodirni i drugu kutiju!',
    spoken: 'Ovo je broj dvadeset! Dodirni i drugu kutiju!',
  },
  // Once more, when nothing is tapped for a while
  'tap-one': { text: 'Dodirni još jedan kotačić!' },
  'tap-others': { text: 'Dodirni ostale kotačiće!' },
  'tap-box': { text: 'Dodirni i drugu kutiju!' },
  // When all of them are counted, and again when the number is written
  'tens-11': { text: 'Deset i još jedan: jedanaest!' },
  'tens-12': { text: 'Deset i još dva: dvanaest!' },
  'tens-13': { text: 'Deset i još tri: trinaest!' },
  'tens-14': { text: 'Deset i još četiri: četrnaest!' },
  'tens-15': { text: 'Deset i još pet: petnaest!' },
  'tens-16': { text: 'Deset i još šest: šesnaest!' },
  'tens-17': { text: 'Deset i još sedam: sedamnaest!' },
  'tens-18': { text: 'Deset i još osam: osamnaest!' },
  'tens-19': { text: 'Deset i još devet: devetnaest!' },
  'tens-20': { text: 'Dva puta deset: dvadeset!' },
  // Both digits of 10 are written.
  'ten-written': { text: 'Nula! Jedan i nula: deset!' },
  'count-zero': { text: 'Nula! Nema nijednog kotačića.' },

  // On the maps: the next letter or number, also one that was hard and comes back
  'next-letter': { text: 'Novo slovo! Dodirni ga!' },
  'next-number': { text: 'Novi broj! Dodirni ga!' },
  'again-letter': { text: 'Vježbajmo ovo slovo! Dodirni ga!' },
  'again-number': { text: 'Vježbajmo ovaj broj! Dodirni ga!' },

  // The games "Koliko ih je?", "Koji nedostaje?" and "Vlak do 20". They praise with the same full
  // line for each number, as above. Only the train has numbers from 10 on.
  'how-many': { text: 'Koliko ih je?' },
  'which-missing': { text: 'Koji nedostaje?' },
  'how-many-1': { text: 'Jedan! Bravo!' },
  'how-many-2': { text: 'Dva! Bravo!' },
  'how-many-3': { text: 'Tri! Bravo!' },
  'how-many-4': { text: 'Četiri! Bravo!' },
  'how-many-5': { text: 'Pet! Bravo!' },
  'how-many-6': { text: 'Šest! Bravo!' },
  'how-many-7': { text: 'Sedam! Bravo!' },
  'how-many-8': { text: 'Osam! Bravo!' },
  'how-many-9': { text: 'Devet! Bravo!' },
  'how-many-10': { text: 'Deset! Bravo!' },
  'how-many-11': { text: 'Jedanaest! Bravo!' },
  'how-many-12': { text: 'Dvanaest! Bravo!' },
  'how-many-13': { text: 'Trinaest! Bravo!' },
  'how-many-14': { text: 'Četrnaest! Bravo!' },
  'how-many-15': { text: 'Petnaest! Bravo!' },
  'how-many-16': { text: 'Šesnaest! Bravo!' },
  'how-many-17': { text: 'Sedamnaest! Bravo!' },
  'how-many-18': { text: 'Osamnaest! Bravo!' },
  'how-many-19': { text: 'Devetnaest! Bravo!' },
  'how-many-20': { text: 'Dvadeset! Bravo!' },

  // The game "Vlak do 20"
  'train-ask': { text: 'Koji broj nedostaje? Napiši ga!' },
  'train-whistle': { text: 'Tu-tuu!' },

  // On a map, when Timo offers a game
  'offer-game': { text: 'Idemo se igrati!' },

  // The game "Slušaj i napiši!". The sound of the letter follows.
  'listen-write': { text: 'Slušaj i napiši!' },

  // The game "Čarobna vrata". The sound of the letter follows; it is only heard, never shown.
  'door-code': { text: 'Tajna šifra! Napiši što čuješ!' },

  // The game "Stroj za zbrajanje". Its sums are added below.
  'sum-tap': { text: 'Dodirni brojeve!' },
  'sum-how-many': { text: 'Koliko je to?' },
  'sum-next-digit': { text: 'Još jedna brojka!' },

  // The game "Miš i sir". What the mouse takes is added below.
  'cheese-tap': { text: 'Dodirni sir i broji sa mnom!' },

  // The game "Autobus". Who gets in and out is added below.
  'bus-how-many': { text: 'Koliko ih je sad?' },

  // The game "Nahrani Timu". How many cogs he wants is added below. He praises with 'hungry-yum'.
  'feed-hungry': { text: 'Još sam gladan!' },
  'feed-too-many': {
    text: 'Ha-ha! Ne mogu više! Brojimo opet!',
    spoken: 'Ha ha! Ne mogu više! Brojimo opet!',
  },
  'feed-tap-done': { text: 'Kad završiš, dodirni Gotovo!' },

  // The game "Tko ima više?". The last line follows the question while the button "Isto" is there.
  'who-more': { text: 'Dodirni gdje ima VIŠE!', spoken: 'Dodirni gdje ima više!' },
  'who-less': { text: 'Dodirni gdje ima MANJE!', spoken: 'Dodirni gdje ima manje!' },
  'who-same': {
    text: 'Ako ih je isto, dodirni ISTO!',
    spoken: 'Ako ih je isto, dodirni isto!',
  },

  // The game "Ulovi slovo!". The sound of the letter follows; it is only heard, never shown.
  'catch-letter': { text: 'Koje slovo čuješ?' },

  // The game "Gladni robot". The sound of the letter follows the first line. The words of its
  // pictures are added below.
  hungry: { text: 'Gladan sam! Što počinje na' },
  'hungry-yum': { text: 'Njam, njam! Bravo!' },

  // The game "Složi riječ": at the first place, and at every other one when the child waits. They
  // never tell the word.
  'build-word': { text: 'Složi riječ! Dodirni prvo slovo!' },
  'build-next': { text: 'Koje slovo ide dalje?' },

  // The game "Slagalica"
  jigsaw: { text: 'Složi sliku! Koje je slovo?' },

  // The workshop: the part of the robot that hangs on the rope
  'part-legs': { text: 'Dodirni noge!' },
  'part-body': { text: 'Dodirni tijelo!' },
  'part-arms': { text: 'Dodirni ruke!' },
  'part-head': { text: 'Dodirni glavu!' },
  'part-antenna': { text: 'Dodirni antenu!' },

  // The game "Most za Timu". The sound of the letter or the number follows.
  'bridge-letter': { text: 'Napiši slovo, dobit ćeš dasku!' },
  'bridge-number': { text: 'Napiši broj, dobit ćeš dasku!' },

  // The game "Spoji točke". At each dot Timo says its number, and at the end what the picture is.
  'connect-dots': {
    text: 'Spoji točke! Kreni od broja 1!',
    spoken: 'Spoji točke! Kreni od broja jedan!',
  },
  // After three lines that reached nothing
  'dots-from-1': { text: 'Kreni od broja 1!', spoken: 'Kreni od broja jedan!' },
  'dots-from-2': { text: 'Kreni od broja 2!', spoken: 'Kreni od broja dva!' },
  'dots-from-3': { text: 'Kreni od broja 3!', spoken: 'Kreni od broja tri!' },
  'dots-from-4': { text: 'Kreni od broja 4!', spoken: 'Kreni od broja četiri!' },
  'dots-from-5': { text: 'Kreni od broja 5!', spoken: 'Kreni od broja pet!' },
  'dots-from-6': { text: 'Kreni od broja 6!', spoken: 'Kreni od broja šest!' },
  'dots-from-7': { text: 'Kreni od broja 7!', spoken: 'Kreni od broja sedam!' },
  'dots-from-8': { text: 'Kreni od broja 8!', spoken: 'Kreni od broja osam!' },
  'dots-from-9': { text: 'Kreni od broja 9!', spoken: 'Kreni od broja devet!' },
  'dots-from-10': { text: 'Kreni od broja 10!', spoken: 'Kreni od broja deset!' },
  'dots-from-11': { text: 'Kreni od broja 11!', spoken: 'Kreni od broja jedanaest!' },
  'dots-from-12': { text: 'Kreni od broja 12!', spoken: 'Kreni od broja dvanaest!' },
  'dots-from-13': { text: 'Kreni od broja 13!', spoken: 'Kreni od broja trinaest!' },
  'dots-from-14': { text: 'Kreni od broja 14!', spoken: 'Kreni od broja četrnaest!' },
  'dots-from-15': { text: 'Kreni od broja 15!', spoken: 'Kreni od broja petnaest!' },
  'dots-from-16': { text: 'Kreni od broja 16!', spoken: 'Kreni od broja šesnaest!' },
  'dots-from-17': { text: 'Kreni od broja 17!', spoken: 'Kreni od broja sedamnaest!' },
  'dots-from-18': { text: 'Kreni od broja 18!', spoken: 'Kreni od broja osamnaest!' },
  'dots-from-19': { text: 'Kreni od broja 19!', spoken: 'Kreni od broja devetnaest!' },
  'dots-house': { text: 'Bravo! To je kuća!' },
  'dots-fish': { text: 'Bravo! To je riba!' },
  'dots-star': { text: 'Bravo! To je zvijezda!' },
  'dots-boat': { text: 'Bravo! To je brod!' },
  'dots-rocket': { text: 'Bravo! To je raketa!' },
  'dots-butterfly': { text: 'Bravo! To je leptir!' },
  'dots-cat': { text: 'Bravo! To je mačka!' },
  'dots-castle': { text: 'Bravo! To je dvorac!' },
  'dots-tree': { text: 'Bravo! To je drvo!' },
  'dots-crown': { text: 'Bravo! To je kruna!' },

  // Timo's machine
  'machine-start': { text: 'Stavi deset kotačića!' },
  'machine-button': { text: 'Pritisni gumb!' },
  'machine-fly': { text: 'Polijećemo!' },
  'machine-landed': { text: 'Juhu! Bravo!' },
};

/** The ID of a sum. The word keeps 1 + 11 and 11 + 1 apart: Android drops every '-' from the names. */
export const sumLine = (first: number, second: number) => `sum-${first}-plus-${second}`;

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

/**
 * The start and the answer for every sum of the game "Stroj za zbrajanje", with full sentences as
 * above. `words` are the words of the numbers from 0 on. The same words fit both sentences: "jedan" is
 * right for one cog and for the number 1.
 */
export function sumLines(words: string[]): Record<string, VoiceLine> {
  const lines: Record<string, VoiceLine> = {};
  for (let first = 1; first < words.length; first++) {
    for (let second = 1; first + second < words.length; second++) {
      const start = capital(words[first]);
      lines[`${sumLine(first, second)}-ask`] = {
        text: `${first} i još ${second}. Dodirni brojeve!`,
        spoken: `${start} i još ${words[second]}. Dodirni brojeve!`,
      };
      lines[sumLine(first, second)] = {
        text: `${start} plus ${words[second]} je ${words[first + second]}!`,
      };
    }
  }
  return lines;
}

/** "Sir" after a number from 1 to 20, also as what the mouse has eaten: 1 sir, 2 sira, 5 sireva. */
const CHEESE: Record<number, string> = { 1: 'sir', 2: 'sira', 3: 'sira', 4: 'sira' };
const cheese = (count: number) => CHEESE[count] ?? 'sireva';

export const eatenLine = (eaten: number) => `mouse-ate-${eaten}`;
export const takingLine = (all: number, eaten: number) => `taking-${all}-minus-${eaten}`;

/** The question and the answer for everything the mouse can take in "Miš i sir", as `sumLines`. */
export function takingLines(words: string[]): Record<string, VoiceLine> {
  const lines: Record<string, VoiceLine> = {};
  for (let all = 1; all < words.length; all++) {
    lines[eatenLine(all)] = {
      text: `Miš je pojeo ${all} ${cheese(all)}. Koliko ih je ostalo?`,
      spoken: `Miš je pojeo ${words[all]} ${cheese(all)}. Koliko ih je ostalo?`,
    };
    for (let eaten = 1; eaten <= all; eaten++) {
      lines[takingLine(all, eaten)] = {
        text: `${capital(words[all])} minus ${words[eaten]} je ${words[all - eaten]}!`,
      };
    }
  }
  return lines;
}

/** What Timo says at a stop of "Autobus": below 0 they get out. */
export const busLine = (change: number) => `bus-${change > 0 ? 'in' : 'out'}-${Math.abs(change)}`;

/** Getting in and out, with the right form after each number: 1 ulazi, 2 ulaze, 5 ulazi. */
export function busLines(words: string[]): Record<string, VoiceLine> {
  const lines: Record<string, VoiceLine> = {};
  for (let count = 1; count < words.length; count++) {
    const few = count >= 2 && count <= 4;
    lines[busLine(count)] = { text: `${capital(words[count])} ${few ? 'ulaze' : 'ulazi'}!` };
    lines[busLine(-count)] = { text: `${capital(words[count])} ${few ? 'izlaze' : 'izlazi'}!` };
  }
  return lines;
}

/** What Timo asks for in "Nahrani Timu": 1 zupčanik, and the same form for every other number. */
export function feedLines(words: string[]): Record<string, VoiceLine> {
  const lines: Record<string, VoiceLine> = {};
  for (let count = 1; count < words.length; count++) {
    const cogs = count === 1 ? 'zupčanik' : 'zupčanika';
    lines[`feed-${count}`] = {
      text: `Daj mi ${count} ${cogs}!`,
      spoken: `Daj mi ${words[count]} ${cogs}!`,
    };
  }
  return lines;
}

// From the numbers that have a word, so new numbers bring their sums and what the mouse takes.
const numberWords: string[] = [];
while (voiceLines[`number-${numberWords.length}`]) {
  numberWords.push(voiceLines[`number-${numberWords.length}`].text);
}
Object.assign(
  voiceLines,
  sumLines(numberWords),
  takingLines(numberWords),
  busLines(numberWords),
  feedLines(numberWords),
);

// Only the word of each letter, "Torta!", for the game "Gladni robot": "T kao TORTA!" would tell the
// sound. A magic word has such a line already.
for (const [id, { text }] of Object.entries(voiceLines)) {
  const name = id.replace(/^word-/, '');
  if (name === id || voiceLines[`magic-${name}`]) continue;
  const word = text.replace(/^.* kao /, '');
  voiceLines[`picture-${name}`] = { text: `${word[0]}${word.slice(1).toLowerCase()}` };
}
