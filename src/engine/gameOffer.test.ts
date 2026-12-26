import { gameToOffer, offerDue } from './gameOffer';

test('an offer is due after two more finished letters or numbers', () => {
  expect(offerDue(6, 5)).toBe(false);
  expect(offerDue(7, 5)).toBe(true);
  expect(offerDue(9, 5)).toBe(true);
});

test('without an offer so far, the first one is due as soon as a game is open', () => {
  expect(offerDue(5, undefined)).toBe(true);
});

test('a game that was not played yet is offered first', () => {
  expect(gameToOffer(['a', 'b', 'c'], ['a', 'c'], 8)).toBe('b');
});

test('when all are played, the games take turns', () => {
  const offers = [6, 8, 10].map((finished) => gameToOffer(['a', 'b'], ['a', 'b'], finished));
  expect(offers).toEqual(['b', 'a', 'b']);
});

test('without an open game there is nothing to offer', () => {
  expect(gameToOffer([], [], 8)).toBeUndefined();
});
