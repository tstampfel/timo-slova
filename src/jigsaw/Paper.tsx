import { Drawn } from '../reward/RewardDrawings';
import type { Shape } from '../reward/pictures';

const disc = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** A quarter of a disc, in the top left corner of the picture. */
const corner = (r: number) => `M0 0H${r}A${r} ${r} 0 0 1 0 ${r}Z`;
/** With its bottom left corner at this point. */
const cloud = (x: number, y: number, size: number) =>
  `M${x} ${y}a${size} ${size} 0 0 1 ${size * 0.6} ${-size * 1.7}` +
  `a${size * 1.3} ${size * 1.3} 0 0 1 ${size * 2.4} 0a${size} ${size} 0 0 1 ${size * 0.6} ${size * 1.7}Z`;

// Light, so that the letter and its picture stay clear. Every piece of every cut has something of
// its own here, because most pictures leave a part of their box empty.
const SCENE: Shape[] = [
  { path: 'M0 0H360V330H0Z', fill: '#E4F4FB' },
  { path: corner(100), fill: '#FFF6D8' },
  { path: corner(62), fill: '#FFE39A' }, // the sun
  { path: cloud(138, 42, 15), fill: '#C3E2F1' },
  { path: cloud(282, 66, 20), fill: '#C3E2F1' },
  { path: 'M6 138q10 -14 20 0q10 -14 20 0', stroke: '#93BFD4', width: 6 }, // two birds
  { path: 'M10 172q7 -10 14 0q7 -10 14 0', stroke: '#93BFD4', width: 5 },
  { path: disc(338, 142, 17), fill: '#F8C4B4' }, // a balloon
  { path: 'M338 160q-8 14 0 26', stroke: '#F8C4B4', width: 4 },
  { path: 'M0 228Q90 196 190 240T360 232V330H0Z', fill: '#D3EED6' },
  { path: 'M0 292Q110 262 210 296T360 282V330H0Z', fill: '#B5DFBC' },
  { path: [disc(20, 262, 8), disc(48, 304, 8), disc(16, 316, 6)].join(''), fill: '#F7B9C6' },
  { path: [disc(150, 312, 7), disc(212, 316, 7)].join(''), fill: '#FFE39A' },
  { path: [disc(314, 262, 17), disc(338, 252, 22)].join(''), fill: '#9BCFA6' }, // a bush
];

/** What the picture of a puzzle is drawn on: a soft sky with hills. */
export function Paper() {
  return SCENE.map((shape) => <Drawn key={shape.path} {...shape} />);
}
