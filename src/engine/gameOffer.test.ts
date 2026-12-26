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
  expect(gameToOffer(['a', 'b', 'c'], ['a', 'c'], undefined)).toBe('b');
  expect(gameToOffer(['a', 'b', 'c'], ['a', 'c'], 'a')).toBe('b');
});

test('the last offered game is not offered again while another one is open', () => {
  expect(gameToOffer(['a', 'b'], ['b'], 'a')).toBe('b'); // also when it was not played
  expect(gameToOffer(['a'], [], 'a')).toBe('a');
});

test('when all are played, the games take turns', () => {
  const all = ['a', 'b', 'c'];
  const offers: string[] = [];
  for (let i = 0; i < 4; i++) offers.push(gameToOffer(all, all, offers.at(-1))!);
  expect(offers).toEqual(['a', 'b', 'c', 'a']);
});

test('a last offered game that is not open any more is passed over', () => {
  expect(gameToOffer(['a', 'b'], ['a', 'b'], 'gone')).toBe('a');
});

test('without an open game there is nothing to offer', () => {
  expect(gameToOffer([], [], 'a')).toBeUndefined();
});
