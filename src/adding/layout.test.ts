import { cardBox } from '../canvas/ink';
import { COG_ROW, type CogPlace, cogRow, FUNNEL, heap, pile, PILE, RIM, WRITING } from './layout';

const COG = 83; // wide, before it is scaled

const edges = ({ x, y, scale }: CogPlace) => {
  const half = (COG * scale) / 2;
  return { left: x - half, right: x + half, top: y - half, bottom: y + half };
};

/** Every cog is inside, can be seen whole, and there are as many as asked for. */
function expectTidy(cogs: CogPlace[], count: number, width: number, height: number) {
  expect(cogs).toHaveLength(count);
  for (const [i, cog] of cogs.entries()) {
    const { left, right, top, bottom } = edges(cog);
    expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(width);
    expect(bottom).toBeLessThanOrEqual(height);
    for (const other of cogs.slice(0, i)) {
      expect(Math.hypot(cog.x - other.x, cog.y - other.y)).toBeGreaterThan(COG * cog.scale);
    }
  }
}

test.each(Array.from({ length: 19 }, (_, i) => i + 1))('%i cogs fit above a funnel', (count) => {
  expectTidy(heap(count), count, FUNNEL.width, RIM);
});

test.each(Array.from({ length: 20 }, (_, i) => i + 1))(
  '%i cogs fit in the row and beside the machine',
  (count) => {
    expectTidy(cogRow(count), count, COG_ROW.width, COG_ROW.height);
    expectTidy(pile(count), count, PILE.width, PILE.height);
  },
);

test('what the child needs ends above 732, and there is room to write', () => {
  expect(WRITING.top + WRITING.height).toBeLessThan(732);
  expect(PILE.top + PILE.height).toBeLessThan(732);
  expect(WRITING.top).toBeGreaterThanOrEqual(FUNNEL.top + FUNNEL.height);
  const { left, right } = cardBox(WRITING);
  expect(left).toBeLessThan(-70);
  expect(right).toBeGreaterThan(170);
});
