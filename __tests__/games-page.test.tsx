import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExpoRoot, Stack } from 'expo-router';
import { act, type ComponentProps } from 'react';
import { AppState, type AppStateStatus, StyleSheet } from 'react-native';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import CatchLetterRoute from '../app/catch-letter';
import HowManyRoute from '../app/how-many';
import LetterGamesRoute from '../app/letter-games';
import LettersScreen from '../app/letters';
import NumberGamesRoute from '../app/number-games';
import NumbersScreen from '../app/numbers';
import WhichMissingRoute from '../app/which-missing';
import WordsScreen from '../app/words';
import type { CatchLetterScreen } from '../src/catch/CatchLetterScreen';
import type { HowManyScreen } from '../src/count/HowManyScreen';
import { GAMES } from '../src/games/games';
import type * as CurrentProgress from '../src/storage/currentProgress';
import { freshProgress, loadProgress, saveProgress } from '../src/storage/progress';
import type { Progress } from '../src/types';
import { LETTER_ORDER } from '../src/engine/session';
import { sayAll, stop } from '../src/voice';

// The real maps, pages, router and storage. Only the games, the drawings and the voice are
// replaced. The games are played in number-games.test.tsx, listen-write.test.tsx
// and catch-letter.test.tsx.
let mockGame: ComponentProps<typeof HowManyScreen> | undefined;
const mockOpened = jest.fn();
jest.mock('../src/count/HowManyScreen', () => ({
  HowManyScreen: (props: NonNullable<typeof mockGame>) => {
    mockGame = props;
    jest.requireActual('react').useEffect(mockOpened, []);
    return 'game:how-many';
  },
}));
jest.mock('../src/count/WhichMissingScreen', () => ({
  WhichMissingScreen: () => 'game:which-missing',
}));
let mockCatch: ComponentProps<typeof CatchLetterScreen>;
jest.mock('../src/catch/CatchLetterScreen', () => ({
  CatchLetterScreen: (props: typeof mockCatch) => {
    mockCatch = props;
    return 'game:catch-letter';
  },
}));
jest.mock('../src/word/WordScene', () => ({ WordScene: () => null }));
jest.mock('../src/timo/BobbingTimo', () => ({ BobbingTimo: () => null }));
jest.mock('../src/map/MachineCard', () => ({ MachineCard: () => 'machine' }));
jest.mock('../src/voice', () => ({ sayAll: jest.fn(async () => {}), stop: jest.fn() }));
const mockRecordings = new Map<string, number[]>();
jest.mock('../src/voice/recordings', () => ({
  get recordings() {
    return mockRecordings;
  },
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Circle: () => null,
  Group: () => null,
  Path: () => null,
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: ({ children }: { children?: React.ReactNode }) => children },
  Easing: { in: jest.fn(), out: jest.fn(), inOut: jest.fn(), quad: jest.fn() },
  cancelAnimation: jest.fn(),
  useAnimatedStyle: jest.fn(),
  useReducedMotion: () => false,
  useSharedValue: () => ({ get: jest.fn(), set: jest.fn() }),
  withDelay: jest.fn(),
  withRepeat: jest.fn(),
  withSequence: jest.fn(),
  withTiming: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The progress of a run is kept in memory, so every test starts the app again.
let mockRun: typeof CurrentProgress;
jest.mock('../src/storage/currentProgress', () => ({
  currentProgress: () => mockRun.currentProgress(),
  finishGame: (id: string) => mockRun.finishGame(id),
  gameOffered: (...args: Parameters<typeof mockRun.gameOffered>) => mockRun.gameOffered(...args),
}));

const routes: Record<string, { default: () => React.ReactNode }> = {
  './_layout.tsx': { default: () => <Stack screenOptions={{ headerShown: false }} /> },
  './letters.tsx': { default: LettersScreen },
  './numbers.tsx': { default: NumbersScreen },
  './letter-games.tsx': { default: LetterGamesRoute },
  './number-games.tsx': { default: NumberGamesRoute },
  './how-many.tsx': { default: HowManyRoute },
  './which-missing.tsx': { default: WhichMissingRoute },
  './catch-letter.tsx': { default: CatchLetterRoute },
  './words.tsx': { default: WordsScreen },
};
const context = Object.assign((id: string) => routes[id], {
  keys: () => Object.keys(routes),
  resolve: (id: string) => id,
  id: 'app',
});

let root: Root;
let mockAppState: ((state: AppStateStatus) => void)[];

async function open(location: string, saved: Partial<Progress>) {
  await saveProgress({ ...freshProgress(), ...saved });
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    mockRun = jest.requireActual('../src/storage/currentProgress');
  });
  root = createRoot();
  await act(async () => root.render(<ExpoRoot context={context} location={location} />));
  await wait(500);
}

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
// A space that does not break is read as a space: see BubbleText.
const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node.replaceAll('\u00A0', ' ') : node.children.map(text).join('');
const shown = () => text(root.container);
const find = (label: string) =>
  root.container.queryAll((node) => node.props.accessibilityLabel === label);
async function press(label: string) {
  await act(async () => find(label)[0].props.onClick());
  await wait(500);
}
const app = (state: AppStateStatus) =>
  act(async () => mockAppState.forEach((change) => change(state)));

const finished = (letters: string) =>
  Object.fromEntries(
    [...letters].map((id) => [
      id,
      { done: true, missesPerStroke: [0], lastSeen: '2030-01-01T10:00:00.000Z' },
    ]),
  );
const FIVE = [1, 2, 3, 4, 5];
const TO_ZERO = [...FIVE, 6, 7, 8, 9, 0];
const TO_TWENTY = [...TO_ZERO, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const LAST = { at: 5, game: 'how-many' };
const NEW = 'Nova igra';
const OFFER = 'Idemo se igrati!';
const HOW_MANY = 'Koliko ih je?';
const WHICH_MISSING = 'Koji nedostaje?';
const CATCH = 'Ulovi slovo!';
const LISTEN = 'Slušaj i napiši';
/** The number games that were played: all but these. */
const allBut = (...ids: string[]) =>
  GAMES.numbers.map(({ id }) => id).filter((id) => !ids.includes(id));
const offers = () =>
  jest.mocked(sayAll).mock.calls.filter(([[line]]) => line === 'offer-game').length;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockGame = undefined;
  mockRecordings.clear();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  await AsyncStorage.clear();
  mockAppState = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    mockAppState.push(listener);
    return { remove: () => mockAppState.splice(mockAppState.indexOf(listener), 1) } as never;
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

describe('the page', () => {
  test('a game that was not played yet has a star, until it was played once', async () => {
    await open('/numbers', { numbers: TO_ZERO, games: allBut('how-many') });
    await press('Igre');
    expect(find(HOW_MANY)).toHaveLength(1);
    expect(find(WHICH_MISSING)).toHaveLength(1);
    expect(find(NEW)).toHaveLength(1);

    await press(HOW_MANY);
    await act(async () => mockGame!.onDone());
    await act(async () => mockGame!.onLeave());
    expect(shown()).not.toContain('game:');
    expect(find(NEW)).toHaveLength(0);
  });

  test("the numbers map keeps Timo's machine and has no other game on it", async () => {
    await open('/numbers', { numbers: [...TO_ZERO, 10] });
    await press('Prethodna stranica'); // 11 is next, on the second page
    expect(shown()).toContain('machine');
    expect(find(HOW_MANY)).toHaveLength(0);
    expect(find(WHICH_MISSING)).toHaveLength(0);
    await press('Igre');
    expect(shown()).toContain('Igre s brojevima');
  });

  test('the album is no longer new once it was opened', async () => {
    await open('/letters', { glyphs: finished('ITA'), words: ['TATA'], games: ['jigsaw'] });
    await press('Igre');
    expect(find(NEW)).toHaveLength(1);
    await press('Moje riječi');
    await press('Natrag na igre');
    expect(find(NEW)).toHaveLength(0);
    expect((await loadProgress()).games).toEqual(['jigsaw', 'words']);
  });

  test('the first six number games fit on one page, in their order, each new one with its star', async () => {
    const names = [HOW_MANY, WHICH_MISSING, 'Stroj za zbrajanje', 'Most za Timu'];
    names.push('Spoji točke', 'Miš i sir');
    const secondPage = ['Vlak do 20', 'Autobus', 'Nahrani Timu', 'Tko ima više?'];
    expect(GAMES.numbers.map(({ name }) => name)).toEqual([...names, ...secondPage]);
    await open('/numbers', { numbers: TO_ZERO, addingRight: 6 });
    await press('Igre');
    const isCard = ({ props }: TestInstance) => names.includes(props.accessibilityLabel);
    const cards = root.container.queryAll(isCard);
    expect(cards.map(({ props }) => props.accessibilityLabel)).toEqual(names);
    for (const card of cards) {
      const stars = card.queryAll(({ props }) => props.accessibilityLabel === NEW);
      expect(stars).toHaveLength(1);
    }
    expect(find('Sljedeća stranica')).toHaveLength(1); // "Nahrani Timu" and "Tko ima više?" are open too

    // Where the cards and their stars are, by the styles they really have.
    const styleOf = (node: TestInstance) => StyleSheet.flatten(node.props.style);
    const page = styleOf(root.container.queryAll((n) => styleOf(n)?.flexWrap === 'wrap')[0]);
    const { width, height } = styleOf(cards[0]);
    const star = styleOf(find(NEW)[0]);
    const inRow = Math.floor((page.width + page.columnGap) / (width + page.columnGap));
    expect(inRow).toBe(3);
    const rows = Math.ceil(cards.length / inRow);
    expect(page.left + page.width - star.right).toBeLessThanOrEqual(1280);
    expect(page.top + rows * height + (rows - 1) * page.rowGap).toBeLessThanOrEqual(732);
    expect(page.top + star.top).toBeGreaterThanOrEqual(26 + 66); // below the title
  });

  test.each(GAMES.numbers.map(({ id }) => id))(
    'only %s is new when the others were played',
    async (id) => {
      const numbers = [...TO_ZERO, 10];
      const right = { addingRight: 6, takingRight: 6 };
      await open('/numbers', { numbers, ...right, games: allBut(id) });
      await press('Igre');
      if (GAMES.numbers.findIndex((game) => game.id === id) >= 6) await press('Sljedeća stranica');
      const { name } = GAMES.numbers.find((game) => game.id === id)!;
      expect(find(NEW)).toHaveLength(1);
      expect(find(name)[0].queryAll((n) => n.props.accessibilityLabel === NEW)).toHaveLength(1);
    },
  );

  test('with more than six games there are arrows', async () => {
    const real = GAMES.numbers.splice(0);
    const eight = ['1', '2', 'a', 'b', 'c', 'd', 'e', 'f'];
    GAMES.numbers.push(...eight.map((id) => ({ ...real[0], id, name: id })));
    await open('/numbers', { numbers: TO_ZERO });
    await press('Igre');
    expect(find('Prethodna stranica')).toHaveLength(0);
    expect(find('d')).toHaveLength(1);
    expect(find('e')).toHaveLength(0);
    await press('Sljedeća stranica');
    expect(find('Sljedeća stranica')).toHaveLength(0);
    expect(find('d')).toHaveLength(0);
    expect(find('f')).toHaveLength(1);
    await press('Prethodna stranica');
    expect(find('d')).toHaveLength(1);
    GAMES.numbers.splice(0, eight.length, ...real);
  });

  test('a double tap opens a game once, and a tap just after the page has opened does nothing', async () => {
    await open('/numbers', { numbers: FIVE });
    await act(async () => find('Igre')[0].props.onClick());
    const [card] = find(HOW_MANY);
    await act(async () => card.props.onClick());
    expect(mockGame).toBeUndefined();
    await wait(500);
    await act(async () => {
      card.props.onClick();
      card.props.onClick();
    });
    expect(mockOpened).toHaveBeenCalledTimes(1);
  });

  test('"Još jednom" gives the open game new rounds', async () => {
    await open('/numbers', { numbers: FIVE });
    await press('Igre');
    await press(HOW_MANY);
    const { tasks } = mockGame!;
    await act(async () => mockGame!.onAgain());
    expect(mockGame!.tasks).toHaveLength(3);
    expect(mockGame!.tasks).not.toBe(tasks);
    expect(mockOpened).toHaveBeenCalledTimes(1);
  });
});

describe('"Ulovi slovo!"', () => {
  beforeEach(() => ['sound-t', 'sound-m'].forEach((sound) => mockRecordings.set(sound, [1])));

  test('has a card from the 4th letter on, before "Slušaj i napiši"', async () => {
    await open('/letters', { glyphs: finished('ITA') });
    await press('Igre');
    expect(shown()).toContain('Igre sa slovima');
    expect(find(CATCH)).toHaveLength(0);
    await act(async () => root.unmount());
    await open('/letters', { glyphs: finished('ITAM') });
    await press('Igre');
    expect(find(CATCH)).toHaveLength(1);
    expect(find(LISTEN)).toHaveLength(0);
  });

  test('is the first card', async () => {
    await open('/letters', { glyphs: finished('ITAMO') });
    await press('Igre');
    expect(shown().indexOf(CATCH)).toBeGreaterThan(-1);
    expect(shown().indexOf(CATCH)).toBeLessThan(shown().indexOf(LISTEN));
  });

  test('has no card while fewer than three finished letters can be said', async () => {
    mockRecordings.clear();
    await open('/letters', { glyphs: finished('ITAM'), words: ['TATA'] }); // the album is open
    await press('Igre');
    expect(find('Moje riječi')).toHaveLength(1);
    expect(find(CATCH)).toHaveLength(0);
  });

  test('has the star until it was played once, and its house leads to the page', async () => {
    await open('/letters', { glyphs: finished('ITAM'), games: ['jigsaw'] });
    await press('Igre');
    await press(CATCH);
    await act(async () => mockCatch.onHome());
    await wait(500);
    expect(shown()).toContain('Igre sa slovima');
    expect(shown()).not.toContain('game:');
    expect(find(NEW)).toHaveLength(1); // left halfway

    await press(CATCH);
    await act(async () => mockCatch.onDone());
    await act(async () => mockCatch.onHome());
    expect(find(CATCH)).toHaveLength(1);
    expect(find(NEW)).toHaveLength(0);
  });

  test('is offered by Timo, and a tap on the offer opens it', async () => {
    await open('/letters', { glyphs: finished('ITAM') });
    await wait(8000);
    expect(offers()).toBe(1);
    expect((await loadProgress()).lastOffer).toEqual({ letters: { at: 4, game: 'catch-letter' } });
    await press(`${OFFER} ${CATCH}`);
    expect(shown()).toContain('game:catch-letter');
    expect(mockCatch.newGame()).toHaveLength(3);
  });
});

test('"Gladni robot" has a card from the 5th letter on, also without recordings', async () => {
  await open('/letters', { glyphs: finished('ITAM'), words: ['TATA'] }); // the album is open
  await press('Igre');
  expect(find('Gladni robot')).toHaveLength(0);
  await act(async () => root.unmount());
  await open('/letters', { glyphs: finished('ITAMO') });
  await press('Igre');
  expect(find('Gladni robot')).toHaveLength(1);
});

test('"Složi riječ" comes after the older games, from the 2nd finished word on', async () => {
  const BUILD = 'Složi riječ';
  await open('/letters', { glyphs: finished('ITAMO'), words: ['TATA'] });
  await press('Igre');
  expect(find(BUILD)).toHaveLength(0);
  await act(async () => root.unmount());
  await open('/letters', { glyphs: finished('ITAMO'), words: ['TATA', 'MAMA'] });
  await press('Igre');
  expect(find(BUILD)).toHaveLength(1);
  expect(GAMES.letters[5].name).toBe(BUILD);
});

describe('"Slagalica"', () => {
  const JIGSAW = 'Slagalica';

  test('has a card from the 3rd letter on, also without recordings', async () => {
    await open('/letters', { glyphs: finished('IT') });
    expect(find('Igre')).toHaveLength(0); // no game is open yet
    await act(async () => root.unmount());
    await open('/letters', { glyphs: finished('ITA') });
    await press('Igre');
    expect(find(JIGSAW)).toHaveLength(1);
  });

  test('is the last card, on the second page when all games are open', async () => {
    ['sound-t', 'sound-m'].forEach((sound) => mockRecordings.set(sound, [1]));
    expect(GAMES.letters.at(-1)!.name).toBe(JIGSAW);
    await open('/letters', { glyphs: finished('ITAMO'), words: ['TATA', 'MAMA'] });
    await press('Igre');
    expect(find(JIGSAW)).toHaveLength(0);
    await press('Sljedeća stranica');
    expect(find(JIGSAW)).toHaveLength(1);
  });

  test('is the first game that Timo offers', async () => {
    await open('/letters', { glyphs: finished('ITA') });
    await wait(8000);
    expect(find(`${OFFER} ${JIGSAW}`)).toHaveLength(1);
    expect((await loadProgress()).lastOffer).toEqual({ letters: { at: 3, game: 'jigsaw' } });
  });
});

describe('the offer', () => {
  test('comes after 8 seconds without a tap, once, and is saved then', async () => {
    await open('/numbers', { numbers: FIVE });
    await wait(7400);
    expect(offers()).toBe(0);
    expect(shown()).not.toContain(OFFER);
    expect((await loadProgress()).lastOffer).toBeUndefined();
    await wait(200);
    expect(offers()).toBe(1);
    expect(shown()).toContain(OFFER);
    expect((await loadProgress()).lastOffer).toEqual({ numbers: { at: 5, game: 'how-many' } });
    await wait(60_000);
    expect(offers()).toBe(1);
  });

  test('is "Nahrani Timu" with 1, 2 and 3 finished, and there is none before', async () => {
    await open('/numbers', { numbers: [1, 2] });
    await wait(60_000);
    expect(offers()).toBe(0);
    await act(async () => root.unmount());
    await open('/numbers', { numbers: [1, 2, 3] });
    await wait(8000);
    expect(offers()).toBe(1);
    expect(find(`${OFFER} Nahrani Timu`)).toHaveLength(1);
    expect((await loadProgress()).lastOffer).toEqual({ numbers: { at: 3, game: 'feed-timo' } });
  });

  test('a tap on it opens that game, first the one that was not played yet', async () => {
    await open('/numbers', { numbers: TO_ZERO, games: ['how-many'] });
    await wait(8000);
    await press(`${OFFER} ${WHICH_MISSING}`);
    expect(shown()).toContain('game:which-missing');
  });

  test('from the offered game the way back is the page, then the map without the offer', async () => {
    await open('/numbers', { numbers: FIVE });
    await wait(8000);
    await press(`${OFFER} ${HOW_MANY}`);
    await act(async () => mockGame!.onLeave());
    await wait(500);
    expect(shown()).toContain('Igre s brojevima');
    await press('Natrag na brojeve');
    expect(shown()).not.toContain('Igre s brojevima');
    expect(find('Igre')).toHaveLength(1);
    expect(shown()).not.toContain(OFFER);
    await wait(60_000);
    expect(offers()).toBe(1);
  });

  test.each([
    [6, 0],
    [7, 1],
  ])('after an offer at 5, with %i numbers there are %i', async (count, expected) => {
    await open('/numbers', { numbers: TO_ZERO.slice(0, count), lastOffer: { numbers: LAST } });
    await wait(60_000);
    expect(offers()).toBe(expected);
  });

  test('a game that was offered and not played gives way to another one', async () => {
    const played = allBut('how-many', 'which-missing');
    const saved = { numbers: TO_ZERO, games: played };
    await open('/numbers', { ...saved, lastOffer: { numbers: LAST } });
    await wait(8000);
    expect(find(`${OFFER} ${WHICH_MISSING}`)).toHaveLength(1);
  });

  test('a child who leaves the map in time gets it in the next visit', async () => {
    await open('/numbers', { numbers: FIVE });
    await wait(5000);
    await press('Igre');
    await wait(60_000);
    expect(offers()).toBe(0);
    await press('Natrag na brojeve');
    await wait(7000);
    expect(offers()).toBe(0);
    await wait(1000);
    expect(offers()).toBe(1);
  });

  test('is not said in the background', async () => {
    await open('/numbers', { numbers: FIVE });
    await app('background');
    await wait(60_000);
    expect(offers()).toBe(0);
    await app('active');
    jest.mocked(sayAll).mockReturnValueOnce(new Promise(() => {})); // he is still speaking
    await wait(8000);
    expect(offers()).toBe(1);
    jest.mocked(stop).mockClear();
    await app('background');
    expect(stop).toHaveBeenCalled();
    await app('active');
    await wait(60_000);
    expect(offers()).toBe(1);
  });

  test('the album is never offered, and letters are counted apart from numbers', async () => {
    await open('/letters', { glyphs: finished('IT'), words: ['TATA'] }); // only the album is open
    await wait(60_000);
    expect(offers()).toBe(0);
    await act(async () => root.unmount());
    await open('/letters', { glyphs: finished('ITAMO'), lastOffer: { numbers: LAST } });
    await wait(8000);
    expect(find(`${OFFER} ${CATCH}`)).toHaveLength(1);
    expect((await loadProgress()).lastOffer).toEqual({
      numbers: LAST,
      letters: { at: 5, game: 'catch-letter' },
    });
  });

  const spoken = () => jest.mocked(sayAll).mock.calls.map(([[line]]) => line);
  const touch = () =>
    act(async () => root.container.queryAll((n) => n.props.onTouchStart)[0].props.onTouchStart());
  const letters = (count: number) =>
    Object.assign({}, ...LETTER_ORDER.slice(0, count).map((id) => ({ [id]: finished('I').I })));
  const NEW_NUMBER = 'Novi broj!\nDodirni ga!';
  const NEW_LETTER = 'Novo slovo!\nDodirni ga!';

  test.each([
    ['/numbers', { numbers: FIVE }, 'next-number', NEW_NUMBER],
    ['/letters', { glyphs: finished('ITAMO') }, 'next-letter', NEW_LETTER],
  ])('on %s the bubble goes when the card comes, and never comes back', async (...args) => {
    const [map, saved, line, bubble] = args;
    await open(map, saved);
    expect(spoken()).toEqual([line]);
    expect(shown()).toContain(bubble);
    expect(shown()).not.toContain(OFFER);
    await wait(8000);
    for (let i = 0; i < 3; i++) {
      expect(shown()).not.toContain(bubble);
      expect(shown()).toContain(OFFER);
      expect(find('Kreni!')).toHaveLength(1);
      await touch();
      await app('background');
      await app('active');
      await wait(30_000);
    }
    expect(spoken()).toEqual([line, 'offer-game']);
  });

  test('a touch that stays on the map starts the 8 seconds again', async () => {
    await open('/numbers', { numbers: FIVE });
    await wait(7000);
    await touch();
    await wait(7900);
    expect(offers()).toBe(0);
    await wait(100);
    expect(offers()).toBe(1);
  });

  test.each([
    ['/numbers', { numbers: TO_TWENTY }],
    ['/letters', { glyphs: letters(LETTER_ORDER.length) }],
  ])('on %s it comes after 8 seconds also when nothing is yellow', async (map, saved) => {
    await open(map, saved);
    await wait(7400);
    expect(spoken()).toEqual([]);
    await wait(200);
    expect(spoken()).toEqual(['offer-game']);
    expect(shown()).toContain(OFFER);
    await wait(60_000);
    expect(spoken()).toEqual(['offer-game']);
  });

  test('with nothing yellow and no game due he says nothing', async () => {
    await open('/numbers', {
      numbers: TO_TWENTY,
      lastOffer: { numbers: { at: 21, game: 'how-many' } },
    });
    await wait(60_000);
    expect(spoken()).toEqual([]);
  });

  test('works on the second page of the numbers too, but not where the next number is not', async () => {
    await open('/numbers', { numbers: [...TO_ZERO, 10] });
    await press('Prethodna stranica');
    await wait(60_000);
    expect(offers()).toBe(0);
    await press('Sljedeća stranica');
    await wait(8000);
    expect(offers()).toBe(1);
    expect(find('Igre')).toHaveLength(1);
    expect(find('Broj 11')).toHaveLength(1);
  });

  test('is not made while another world is shown, but the card stays there', async () => {
    await open('/letters', { glyphs: finished('ITAMO') });
    await press('Svijet Raketa');
    await wait(60_000);
    expect(offers()).toBe(0);
    await press('Svijet Garaža');
    await wait(8000);
    expect(offers()).toBe(1);
    await press('Svijet Raketa');
    expect(shown()).toContain(OFFER);
  });
});
