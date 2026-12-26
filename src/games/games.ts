import type { Href } from 'expo-router';
import type { ComponentType } from 'react';

import { letters } from '../../content/letters';
import { words } from '../../content/words';
import { TwoAndOne } from '../adding/picture';
import { BridgePicture } from '../bridge/BridgePicture';
import { BuildPicture } from '../build/BuildPicture';
import { BusPicture } from '../bus/BusDrawings';
import { CatchPicture } from '../catch/CatchPicture';
import { DoorPicture } from '../door/DoorDrawings';
import { HouseOfDots } from '../dots/HouseOfDots';
import { addingOpen } from '../engine/adding';
import { bridgeOpen } from '../engine/bridge';
import { buildWordOpen } from '../engine/buildWord';
import { busOpen } from '../engine/bus';
import { catchLetterOpen } from '../engine/catchLetter';
import { connectDotsOpen } from '../engine/dots';
import { feedOpen } from '../engine/feedTimo';
import { gameToOffer, offerDue } from '../engine/gameOffer';
import { howManyOpen } from '../engine/howMany';
import { hungryOpen } from '../engine/hungryRobot';
import { jigsawOpen } from '../engine/jigsaw';
import { listenWriteOpen } from '../engine/listenWrite';
import { magicDoorOpen } from '../engine/magicDoor';
import { isDone, LETTER_ORDER, madeWords } from '../engine/session';
import { numberTrainOpen } from '../engine/numberTrain';
import { takingOpen } from '../engine/taking';
import { whichMissingOpen } from '../engine/whichMissing';
import { whoHasMoreOpen } from '../engine/whoHasMore';
import { FeedPicture } from '../feeding/FeedPicture';
import { FOODS } from '../hungry/foods';
import { HungryPicture } from '../hungry/HungryPicture';
import { JigsawPicture } from '../jigsaw/JigsawPicture';
import { MorePicture } from '../more/MorePicture';
import { MouseAndCheese } from '../taking/picture';
import { TrainPicture } from '../train/TrainDrawings';
import type { Progress } from '../types';
import { canSay } from '../voice/canSay';
import { CogsToCount, Loudspeaker, RowWithGap, Whale } from './pictures';

export type Game = {
  id: string; // as in Progress.games
  name: string;
  href: Href;
  Picture: ComponentType; // fits into 340 x 180
  isOpen: (progress: Progress) => boolean; // before that it has no card
  neverOffered?: true; // by Timo on the map
};

export type Section = 'letters' | 'numbers';

/** The games of the two pages "Igre", in the order of their cards. A new game is one entry here. */
export const GAMES: Record<Section, Game[]> = {
  letters: [
    {
      id: 'catch-letter',
      name: 'Ulovi slovo!',
      href: '/catch-letter',
      Picture: CatchPicture,
      isOpen: (progress) => catchLetterOpen(progress, letters, canSay),
    },
    {
      id: 'listen-write',
      name: 'Slušaj i napiši',
      href: '/listen-write',
      Picture: Loudspeaker,
      isOpen: (progress) => listenWriteOpen(progress, letters, canSay),
    },
    {
      id: 'words',
      name: 'Moje riječi',
      href: '/words',
      Picture: Whale,
      isOpen: (progress) => madeWords(progress, words).length > 0,
      neverOffered: true, // an album, not a game
    },
    {
      id: 'bridge-letters',
      name: 'Most za Timu',
      href: '/bridge/letters',
      Picture: BridgePicture,
      isOpen: (progress) => bridgeOpen('letters', progress),
    },
    {
      id: 'hungry-robot',
      name: 'Gladni robot',
      href: '/hungry-robot',
      Picture: HungryPicture,
      isOpen: (progress) => hungryOpen(progress, letters, FOODS),
    },
    {
      id: 'build-word',
      name: 'Složi riječ',
      href: '/build-word',
      Picture: BuildPicture,
      isOpen: (progress) => buildWordOpen(progress, words, letters),
    },
    {
      id: 'magic-door',
      name: 'Čarobna vrata',
      href: '/magic-door',
      Picture: DoorPicture,
      isOpen: (progress) => magicDoorOpen(progress, letters, canSay),
    },
    {
      id: 'jigsaw',
      name: 'Slagalica',
      href: '/jigsaw',
      Picture: JigsawPicture,
      isOpen: (progress) => jigsawOpen(progress, letters),
    },
  ],
  numbers: [
    {
      id: 'how-many',
      name: 'Koliko ih je?',
      href: '/how-many',
      Picture: CogsToCount,
      isOpen: howManyOpen,
    },
    {
      id: 'which-missing',
      name: 'Koji nedostaje?',
      href: '/which-missing',
      Picture: RowWithGap,
      isOpen: whichMissingOpen,
    },
    {
      id: 'adding',
      name: 'Stroj za zbrajanje',
      href: '/adding',
      Picture: TwoAndOne,
      isOpen: addingOpen,
    },
    {
      id: 'bridge-numbers',
      name: 'Most za Timu',
      href: '/bridge/numbers',
      Picture: BridgePicture,
      isOpen: (progress) => bridgeOpen('numbers', progress),
    },
    {
      id: 'connect-dots',
      name: 'Spoji točke',
      href: '/connect-dots',
      Picture: HouseOfDots,
      isOpen: connectDotsOpen,
    },
    {
      id: 'taking',
      name: 'Miš i sir',
      href: '/taking',
      Picture: MouseAndCheese,
      isOpen: takingOpen,
    },
    {
      id: 'number-train',
      name: 'Vlak do 20',
      href: '/number-train',
      Picture: TrainPicture,
      isOpen: numberTrainOpen,
    },
    {
      id: 'bus',
      name: 'Autobus',
      href: '/bus',
      Picture: BusPicture,
      isOpen: busOpen,
    },
    {
      id: 'feed-timo',
      name: 'Nahrani Timu',
      href: '/feed-timo',
      Picture: FeedPicture,
      isOpen: feedOpen,
    },
    {
      id: 'who-has-more',
      name: 'Tko ima više?',
      href: '/who-has-more',
      Picture: MorePicture,
      isOpen: whoHasMoreOpen,
    },
  ],
};

export type OpenGame = Game & { isNew: boolean }; // not played yet

/** What the page "Igre" shows. */
export function openGames(section: Section, progress: Progress): OpenGame[] {
  return GAMES[section]
    .filter(({ isOpen }) => isOpen(progress))
    .map((game) => ({ ...game, isNew: !progress.games?.includes(game.id) }));
}

/** The game Timo offers on the map in this visit, if one is due. */
export function dueGame(section: Section, progress: Progress): Game | undefined {
  const finished = finishedIn(section, progress);
  const last = progress.lastOffer?.[section];
  if (!offerDue(finished, last?.at)) return undefined;
  const games = openGames(section, progress).filter(({ neverOffered }) => !neverOffered);
  const ids = games.map(({ id }) => id);
  const offered = gameToOffer(ids, progress.games ?? [], last?.game);
  return games.find(({ id }) => id === offered);
}

/** How many letters or numbers are finished. */
export function finishedIn(section: Section, progress: Progress): number {
  if (section === 'numbers') return progress.numbers.length;
  return LETTER_ORDER.filter((id) => isDone(progress, id)).length;
}
