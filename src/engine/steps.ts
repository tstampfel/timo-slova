// The rules that "Stroj za zbrajanje" and "Miš i sir" share: which tasks a game has, and when the
// next step opens. They are described under "Numbers" in docs/ARCHITECTURE.md.

const TASKS = 4;
const OF_THE_STEP = 3; // the other one is easier
const RIGHT_FOR_NEXT = 6;

/** For each step, whether a task is new in it. */
export type Steps<Task> = ((task: Task) => boolean)[];

/** `right` is the saved count of right tasks: 6 for each step that is over. */
export function stepOf(steps: Steps<never>, right: number): number {
  return Math.min(Math.floor(right / RIGHT_FOR_NEXT), steps.length - 1);
}

/** The saved count after one more right task. Only a new task of the step brings the next one. */
export function afterRight<Task>(steps: Steps<Task>, right: number, task: Task): number {
  const step = stepOf(steps, right);
  return step < steps.length - 1 && steps[step](task) ? right + 1 : right;
}

/** The tasks of one game, the easier one first. `possible` are all with finished numbers. */
export function pickTasks<Task>(
  steps: Steps<Task>,
  right: number,
  possible: Task[],
  isSame: (a: Task, b: Task) => boolean,
  random: () => number,
): Task[] {
  const step = stepOf(steps, right);
  const all = shuffled(possible, random);
  const fresh = all.filter(steps[step]);
  // From the step before, and only if these are too few, from the ones before it.
  const easier = steps
    .slice(0, step)
    .reverse()
    .flatMap((isIn) => all.filter((task) => isIn(task) && !steps[step](task)));
  const picked: Task[] = [];
  const add = (from: Task[], upTo: number) => {
    for (const task of from) {
      if (picked.length < upTo && !picked.some((one) => isSame(one, task))) picked.push(task);
    }
  };
  add(fresh, OF_THE_STEP);
  add(easier, TASKS);
  add(fresh, TASKS); // there may be nothing easier
  return picked.reverse();
}

export function shuffled<T>(list: T[], random: () => number): T[] {
  const left = [...list];
  return list.map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
}
