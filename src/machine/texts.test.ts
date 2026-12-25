import { voiceLines } from '../../content/voice-lines';
import { emptyMachine, goOn, type Machine, placeOnMachine, pressStart } from '../engine/machine';
import { machineBubble, machineLines } from './texts';

/** The machine at every step of the game. */
function wholeGame(): Machine[] {
  const steps = [emptyMachine()];
  for (let i = 0; i < 10; i++) steps.push(placeOnMachine(steps.at(-1)!));
  steps.push(pressStart(steps.at(-1)!));
  for (let i = 0; i < 12; i++) steps.push(goOn(steps.at(-1)!));
  return steps;
}

test('what Timo says from the first cog to the landing', () => {
  const said = wholeGame().map(machineLines);
  expect(said).toEqual([
    ['machine-start'],
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => [`number-${number}`]),
    ['number-10', 'machine-button'],
    ...[10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((number) => [`number-${number}`]),
    ['machine-fly'],
    ['machine-landed'],
  ]);
  for (const id of said.flat()) expect(voiceLines).toHaveProperty(id);
});

test('the bubble goes along', () => {
  const texts = wholeGame().map(machineBubble);
  expect(texts[0]).toBe('Stavi deset kotačića!');
  expect(texts[2]).toBe('Jedan, dva… Još!');
  expect(texts[10]).toBe('Pritisni gumb!');
  expect(texts[11]).toBe('Deset…');
  expect(texts[12]).toBe('Deset, devet…');
  expect(texts.slice(-3)).toEqual([
    'Tri, dva, jedan, nula…',
    'Tri, dva, jedan, nula… Polijećemo!',
    'Juhu! Bravo!',
  ]);
});
