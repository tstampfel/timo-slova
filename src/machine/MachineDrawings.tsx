import { Circle, Group, Path, Rect } from '@shopify/react-native-skia';
import { type ReactNode, useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  type SharedValue,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Cog } from '../count/Cog';
import { pegCentres } from '../count/layout';
import { type Machine, MACHINE_COGS, yellowCogs } from '../engine/machine';
import { Drawn } from '../reward/RewardDrawings';
import type { Shape } from '../reward/pictures';
import type { Point } from '../types';
import {
  bigGear,
  cardMachine,
  cardPad,
  ear,
  flame,
  head,
  hose,
  lamps,
  pad,
  PEGS_FILL,
  plate,
  rocket,
  smallGear,
  smoke,
} from './drawings';
import { AWAY_MS, DOWN_MS, LOOSE_SCALE, loosePlace, MACHINE, PEGS, UP_MS } from './layout';

// Everything on the 1280 x 800 screen of the design.

const GROUND = '#7CC7A6';
const GREEN = '#1F8A6D';
const ROCKET = { x: 110, y: 266 };
const FLY_UP = 800; // so far that the flame is gone too

type AtProps = { x: number; y: number; scale?: number; children: ReactNode };
function At({ x, y, scale = 1, children }: AtProps) {
  return <Group transform={[{ translateX: x }, { translateY: y }, { scale }]}>{children}</Group>;
}

const Shapes = ({ of }: { of: Shape[] }) =>
  of.map((shape) => <Drawn key={shape.path} {...shape} />);

/** Stretched over the whole window. */
export function Landscape({ width, height }: { width: number; height: number }) {
  return (
    <Group transform={[{ scaleX: width / 1280 }, { scaleY: height / 800 }]}>
      <Rect x={0} y={0} width={1280} height={800} color="#BFE4F2" />
      <Path path="M0 562 Q330 460 760 540 T1280 522 V800 H0 Z" color="#9BD6BC" />
      <Rect x={0} y={680} width={1280} height={120} color={GROUND} />
    </Group>
  );
}

type BoardProps = {
  machine: Machine;
  carried?: number; // the place of the cog in the child's hand
  hand: SharedValue<Point>;
};

/** The machine with its cogs, and the loose ones below it. */
export function Board({ machine, carried, hand }: BoardProps) {
  const { cogs, loose } = machine;
  const yellow = yellowCogs(machine);
  // One step for every cog that is placed or turns yellow.
  const steps = useSharedValue(0);
  const step = cogs.length + yellow;
  useEffect(() => {
    steps.set(withTiming(step, { duration: 600, easing: Easing.out(Easing.quad) }));
  }, [steps, step]);
  const bigTurn = useDerivedValue(() => [{ rotate: (steps.get() * Math.PI) / 6 }]);
  const smallTurn = useDerivedValue(() => [{ rotate: Math.PI / 10 - (steps.get() * Math.PI) / 5 }]);
  const inHand = useDerivedValue(() => [
    { translateX: hand.get().x },
    { translateY: hand.get().y },
  ]);

  const pegs = pegCentres(MACHINE_COGS, PEGS);
  const lit = cogs.length > 0 ? lamps[(cogs.length - 1) % lamps.length] : undefined;
  return (
    <>
      <At {...MACHINE}>
        <Shapes of={hose} />
        <At x={150} y={6}>
          <Group transform={bigTurn}>
            <Drawn {...bigGear} />
          </Group>
        </At>
        <At x={238} y={-14}>
          <Group transform={smallTurn}>
            <Drawn {...smallGear} />
          </Group>
        </At>
        <Shapes of={plate} />
        {lamps.map((lamp) => (
          <At key={lamp.x} x={lamp.x} y={lamp.y}>
            {lamp === lit && <Circle r={25} color="#FFFBE0" />}
            <Circle r={15} color={lamp.color} />
            <Circle r={15} color="#34495A" style="stroke" strokeWidth={4} />
            {lamp === lit && <Circle r={7} color="#FFFFFF" />}
          </At>
        ))}
      </At>
      <At x={PEGS.x} y={PEGS.y}>
        {pegs.map(({ x, y }, peg) => {
          const order = cogs.indexOf(peg);
          return (
            <At key={peg} x={x} y={y}>
              {order < 0 ? (
                <Circle r={13} color="#8F6637" />
              ) : (
                <Cog color={order < yellow ? undefined : GREEN} hole={PEGS_FILL} />
              )}
            </At>
          );
        })}
      </At>
      {loose.map(
        (place) =>
          place !== carried && (
            <At key={place} {...loosePlace(place)} scale={LOOSE_SCALE}>
              <Cog color={GREEN} hole={GROUND} />
            </At>
          ),
      )}
      {carried !== undefined && (
        <Group transform={inHand}>
          <Cog color={GREEN} hole={PEGS_FILL} />
        </Group>
      )}
    </>
  );
}

/** The pad, the smoke and the rocket. Set `flying` to false and it stands on the pad at once. */
export function Launch({ machine, flying }: { machine: Machine; flying: boolean }) {
  const { stage } = machine;
  const still = useReducedMotion();
  const counted = yellowCogs(machine) / MACHINE_COGS; // 0 to 1

  const cloud = useSharedValue(0);
  const size = stage === 'countdown' || stage === 'flight' ? 0.25 + 0.75 * counted : 0;
  useEffect(() => {
    cloud.set(withTiming(size, { duration: 500 }));
  }, [cloud, size]);
  const cloudSize = useDerivedValue(() => [{ scale: cloud.get() }]);

  const shake = useSharedValue(0); // -1 to 1
  const shaking = stage === 'countdown' && !still;
  useEffect(() => {
    if (!shaking) return;
    shake.set(
      withSequence(
        withTiming(-1, { duration: 30 }),
        withRepeat(withTiming(1, { duration: 60 }), -1, true),
      ),
    );
    return () => {
      cancelAnimation(shake);
      shake.set(0);
    };
  }, [shake, shaking]);

  const up = useSharedValue(0); // 1 is out of the screen
  const seen = useSharedValue(1);
  useEffect(() => {
    if (!flying) return;
    // Without motion it fades instead, and this has to run although the tablet asks for less.
    const [value, there, back] = still ? [seen, 0, 1] : [up, 1, 0];
    const always = ReduceMotion.Never;
    value.set(
      withSequence(
        always,
        withTiming(there, {
          duration: UP_MS,
          easing: Easing.in(Easing.quad),
          reduceMotion: always,
        }),
        withDelay(
          AWAY_MS,
          withTiming(back, {
            duration: DOWN_MS,
            easing: Easing.out(Easing.quad),
            reduceMotion: always,
          }),
          always,
        ),
      ),
    );
    return () => {
      cancelAnimation(value);
      value.set(back);
    };
  }, [flying, still, up, seen]);

  const amount = 1 + 4 * counted;
  const place = useDerivedValue(() => [
    { translateX: ROCKET.x + shake.get() * amount },
    { translateY: ROCKET.y - up.get() * FLY_UP },
  ]);

  return (
    <>
      <At x={70} y={668}>
        <Shapes of={pad} />
      </At>
      <Group transform={cloudSize} origin={{ x: 234, y: 746 }}>
        <At x={64} y={640}>
          <Drawn {...smoke} />
        </At>
      </Group>
      <Group transform={place} opacity={seen}>
        {flying && <Drawn {...flame} />}
        <Rocket />
      </Group>
    </>
  );
}

function Rocket() {
  return (
    <>
      <Shapes of={rocket} />
      <At x={120} y={232} scale={0.84}>
        {[-52, 52].map((x) => (
          <At key={x} x={x} y={4}>
            <Drawn {...ear} />
          </At>
        ))}
        <Shapes of={head} />
      </At>
    </>
  );
}

/** The picture for the numbers map, 200 x 200. */
export function CardPicture() {
  return (
    <>
      <At x={16} y={20} scale={0.34}>
        <Rocket />
      </At>
      <Shapes of={cardMachine} />
      <At x={148} y={110} scale={0.62}>
        <Drawn {...smallGear} fill="#E0A22E" />
      </At>
      <Drawn {...cardPad} />
    </>
  );
}
