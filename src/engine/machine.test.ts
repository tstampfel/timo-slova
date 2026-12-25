import {
  emptyMachine,
  goOn,
  isReady,
  type Machine,
  placeOnMachine,
  pressStart,
  yellowCogs,
} from './machine';

const withCogs = (count: number): Machine =>
  Array.from({ length: count }).reduce<Machine>((now) => placeOnMachine(now), emptyMachine());
const counting = () => pressStart(withCogs(10));

test('it starts with empty pegs and ten loose cogs', () => {
  expect(emptyMachine()).toEqual({
    stage: 'placing',
    cogs: [],
    loose: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    number: 10,
  });
});

test('ten cogs make it ready, nine do not', () => {
  expect(isReady(withCogs(9))).toBe(false);
  expect(isReady(withCogs(10))).toBe(true);
});

test('a cog goes on the given peg and leaves its place in the row', () => {
  const machine = placeOnMachine(emptyMachine(), 7, 2);
  expect(machine.cogs).toEqual([7]);
  expect(machine.loose).toEqual([0, 1, 3, 4, 5, 6, 7, 8, 9]);
});

test('without a peg it goes on the first free one, without a place the last loose cog is used', () => {
  const machine = placeOnMachine(placeOnMachine(emptyMachine(), 0));
  expect(machine.cogs).toEqual([0, 1]);
  expect(machine.loose).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});

test('a cog whose place was emptied by another finger is still one of the loose cogs', () => {
  const machine = placeOnMachine(placeOnMachine(emptyMachine(), 0, 9), 1, 9);
  expect(machine.cogs).toEqual([0, 1]);
  expect(machine.loose).toHaveLength(8);
});

test('a peg that is taken and an eleventh cog change nothing', () => {
  const one = placeOnMachine(emptyMachine(), 3);
  expect(placeOnMachine(one, 3)).toBe(one);
  const full = withCogs(10);
  expect(placeOnMachine(full)).toBe(full);
});

test('the button only works when the machine is ready, and only once', () => {
  const nine = withCogs(9);
  expect(pressStart(nine)).toBe(nine);
  const started = counting();
  expect(started.stage).toBe('countdown');
  expect(pressStart(started)).toBe(started);
});

test('it counts from ten to nought, then flies, then lands and stays there', () => {
  const steps = [counting()];
  for (let i = 0; i < 13; i++) steps.push(goOn(steps.at(-1)!));
  expect(steps.slice(0, 11).map(({ stage, number }) => [stage, number])).toEqual(
    [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((number) => ['countdown', number]),
  );
  expect(steps.slice(11).map(({ stage }) => stage)).toEqual(['flight', 'landed', 'landed']);
});

test('one more cog is yellow with every number, and all of them stay yellow', () => {
  expect(yellowCogs(withCogs(10))).toBe(0);
  let machine = counting();
  const yellow = [yellowCogs(machine)];
  for (let i = 0; i < 12; i++) yellow.push(yellowCogs((machine = goOn(machine))));
  expect(yellow).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10]);
});
