import { countedAll, placeCog } from './counting';

// Timo's machine: see "Timo's machine" in docs/ARCHITECTURE.md.

export const MACHINE_COGS = 10;

export type Machine = {
  stage: 'placing' | 'countdown' | 'flight' | 'landed';
  cogs: number[]; // the pegs that hold a cog, in the order the child placed them
  loose: number[]; // the places in the row below that still hold a cog
  number: number; // what Timo says in the countdown
};

export function emptyMachine(): Machine {
  return {
    stage: 'placing',
    cogs: [],
    loose: Array.from({ length: MACHINE_COGS }, (_, place) => place),
    number: MACHINE_COGS,
  };
}

/**
 * Without a peg the cog goes on the first free one, without a place the last loose cog is used.
 * Returns the same machine when the peg is taken or the place is empty.
 */
export function placeOnMachine(machine: Machine, peg?: number, place?: number): Machine {
  let free = 0;
  while (machine.cogs.includes(free)) free++;
  const cogs = placeCog(machine.cogs, peg ?? free, MACHINE_COGS);
  if (cogs === machine.cogs) return machine;
  const { loose } = machine;
  const used = place ?? loose.at(-1)!;
  if (!loose.includes(used)) return machine;
  return { ...machine, cogs, loose: loose.filter((other) => other !== used) };
}

/** All ten cogs are in, so the red button is there. */
export function isReady({ cogs }: Machine): boolean {
  return countedAll(cogs, MACHINE_COGS);
}

export function pressStart(machine: Machine): Machine {
  if (machine.stage !== 'placing' || !isReady(machine)) return machine;
  return { ...machine, stage: 'countdown' };
}

/** The word or the flight is over. */
export function goOn(machine: Machine): Machine {
  const { stage, number } = machine;
  if (stage === 'countdown' && number > 0) return { ...machine, number: number - 1 };
  if (stage === 'countdown') return { ...machine, stage: 'flight' };
  if (stage === 'flight') return { ...machine, stage: 'landed' };
  return machine;
}

/** One more with every number, from "deset" to "jedan". */
export function yellowCogs({ stage, number }: Machine): number {
  if (stage === 'placing') return 0;
  return Math.min(MACHINE_COGS + 1 - number, MACHINE_COGS);
}
