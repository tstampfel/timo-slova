import { numbers } from '../../content/numbers';
import { voiceLines } from '../../content/voice-lines';
import { bubbleText, countLines } from '../count/texts';
import { isReady, type Machine, MACHINE_COGS } from '../engine/machine';

const WORDS_SHOWN = 4; // of the countdown

/** What Timo says at each step: voice line IDs, said in order. */
export function machineLines(machine: Machine): string[] {
  const placed = machine.cogs.length;
  switch (machine.stage) {
    case 'placing':
      if (placed === 0) return ['machine-start'];
      if (isReady(machine)) return [numbers[placed].sound, 'machine-button'];
      return countLines(MACHINE_COGS, placed);
    case 'countdown':
      return [numbers[machine.number].sound];
    case 'flight':
      return ['machine-fly'];
    case 'landed':
      return ['machine-landed'];
  }
}

export function machineBubble(machine: Machine): string {
  const placed = machine.cogs.length;
  switch (machine.stage) {
    case 'placing':
      if (placed === 0) return voiceLines['machine-start'].text;
      if (isReady(machine)) return voiceLines['machine-button'].text;
      return bubbleText(MACHINE_COGS, placed);
    case 'countdown':
      return countdown(machine.number);
    case 'flight':
      return `${countdown(0)} ${voiceLines['machine-fly'].text}`;
    case 'landed':
      return voiceLines['machine-landed'].text;
  }
}

/** The last words so far: "Tri, dva, jedan, nula…" */
function countdown(number: number): string {
  const said = numbers
    .filter(({ value }) => value >= number && value < number + WORDS_SHOWN && value <= MACHINE_COGS)
    .sort((a, b) => b.value - a.value)
    .map(({ sound }) => voiceLines[sound].text)
    .join(', ');
  return `${said[0].toUpperCase()}${said.slice(1)}…`;
}
