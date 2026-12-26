# Timo: architecture

An offline Android tablet game that teaches young children to handwrite Croatian letters, words and numbers. The child teaches Timo, a robot who crash-landed and lost all his letters. Every letter written lights a lamp on Timo; every word written comes alive.

## Decisions

- Expo SDK 58, React Native, TypeScript. Android tablet, landscape.
- Installed from a laptop over USB. Never published to a store. No EAS.
- Built for one tablet: no profiles, settings, parents' screen or support for other devices.
- Everything Timo says and everything on screen is in Croatian.
- Two sections from the start screen: Slova (letters) and Brojevi (numbers). Same steps, checker, canvas and Timo; separate maps and progress.
- Fully offline. No backend, login, ads, analytics or AI model.
- Progress stays on the tablet: Android cloud backup is off.
- Capital print letters first, taught by sound ("mmm", not "em").
- Handwriting is checked with geometry, not machine learning.
- Timo is drawn in code with Skia, not Rive.
- Timo is a tin toy robot: riveted metal plates, cog wheels, spring antenna, hose arms, claw hands. His cogs turn all the time, faster when he thinks or cheers, and stop when he sleeps.
- Timo speaks with the tablet's offline Croatian voice at normal pitch. No voice service. A file in `assets/voice/` still wins. See Voice.
- Microphone permission stays off (`recordAudioAndroid: false` in the expo-audio plugin).
- No "wrong" sound, no timer, no lives. A miss gives more help.
- Keep it simple: no state library, no database, no game engine.

## Learning loop

| Step | Croatian label | What happens |
| --- | --- | --- |
| watch | Gledaj | Timo draws the letter stroke by stroke and says its sound |
| trace | Prati | Wide path, numbered start dot, direction arrow |
| help | Pomozi | Faint shadow and start dots only |
| alone | Sam | Empty writing line |

Letters: Timo says the sound and a word ("M kao MAČKA!") and the letter turns into a picture. A tap on the picture, or on the word if there is no picture, says the word and plays the movement again; taps while Timo speaks do nothing. A session is one new letter and one review letter; the star on the map opens a word. 5-10 minutes in all.

Numbers: see Numbers. A session is one new number and one review number.

### The letters map

- The yellow letter, "Kreni!" or a tap on Timo starts the whole session. A tap on a green letter plays only that letter, Gledaj to Sam, then back to the map.
- The current world is the one of the first letter of the session. Its card always has a yellow frame. The card of the shown world is dark.
- A tap on a world card shows that world, if it has a finished letter or is the current one. The other worlds are closed: pale, and a tap does nothing.
- Any world but the current one shows only its finished letters, without Timo and a yellow letter. The dots count the shown world. The star and the button "Igre" stay.
- After a tap that opens something, the map takes no other tap until it is shown again, except on the house. The numbers map does the same: `src/map/useLeaveFor.ts`.
- After a picked letter the map shows the world it was picked in, also when the current world has changed. After a session, or from the start screen, it shows the current world.
- A picked letter is saved like any other: its misses and date are new, and it stays finished. Stopped in the middle, nothing is saved. So it can become hard, or stop being hard, and the next session follows the rules below.

### The next letter

After a lesson that finished a new letter or number, its map shows what happened, step by step. The times are in `src/map/useShow.ts`.

1. The finished one turns green with a small bounce.
2. The road fills on to the next letter. The numbers map has no road, so nothing happens there; it turns to the other page with step 3, if the next number is there. At the end of a world the card of the next world bounces instead, and the map moves there.
3. The next one pops up: yellow, bigger than the others, with stars, and it pulses.
4. Timo hops to it, on the numbers map in his place, and says "Novo slovo! Dodirni ga!" or "Novi broj! Dodirni ga!".
5. When he has landed, his bubble comes and "Kreni!" pops up. In the bubble each sentence starts on a new line.

- The next letter, Timo and "Kreni!" all start the session, also before the show is over. Only a tap in the first half second does nothing.
- Without a tap Timo waves and says it again after 8 seconds and once more 12 seconds later, then he is quiet. A tap that stays on the map starts the wait for the next line again.
- Opened normally, the map has everything at once and Timo says it once. It is the same after a lesson that finished nothing new, and when the app was closed in between: the map compares with its last visit, and nothing is saved for this.
- A hard letter that comes back is not new, so Timo says "Vježbajmo ovo slovo! Dodirni ga!".
- With no new one left there is no "Kreni!" and no invitation. A game that is due is still offered.
- When a game is due, Timo offers it in place of the repeats: see "The page Igre". `src/map/useInvitation.ts` alone decides what he says on both maps.
- `src/map/layout.ts` has the places on both maps. Its test checks what must not touch.

### What a session contains

A glyph is hard if any entry in its `missesPerStroke` is 4 or more. The entries are always from the latest lesson, so one better lesson clears it.

- No hard letter: the new letter, then the finished letter seen longest ago. The first session has only the new letter.
- One hard letter: the hard one, then the new one.
- Two or more hard letters: the two seen longest ago, and no new letter.
- No new letter is left to offer: two review letters, hard ones first, then the ones seen longest ago.
- A tie goes by letter order. The new letter is the first one in letter order that is not done, started or not, and has a checked stroke order: see "Stroke order".
- The star on the letters map opens the word: the first one in the word list that is not made yet and has all its letters done. When all of these are made, the one made longest ago, so they go round. Without a possible word there is no star.

Numbers follow the same rules, separately from letters and without a word. A number is done when it has been counted; written but not counted, it starts again. 10 is hard if 1 or 0 is hard, and counts as last seen on the older date of the two.

From the first writing of 11 to 20 on, every number from 0 to 20 has its own date for review, in `Progress.numberSeen`: when it was finished last. Digits are shared, so by their dates 1, 2, 10, 11 and 20 would hardly ever come back.

- Before a digit of 11 to 20 is written, each finished number without its own date gets the one of its digits as it is then (`keepNumberDates`). So old progress goes on in its order, and a lesson of 11 to 20 never makes 0 to 10 look fresh, nor the other way round.
- Until then there are no such dates, and the order of 0 to 10 is the one of the digits, as it always was.
- Hard still goes by the digits, for all numbers. The games use the dates of the digits.
- `src/storage/review.test.ts` plays hundreds of sessions: with all numbers finished and none hard, each comes back after 11 sessions at the latest.

### A magic word

- The child writes the whole word, letter by letter, with the same card and checker as in Sam. The help after a miss is that of Sam too: see Writing alone. Misses do not change the progress of the letters.
- The speaker says the word to write again. It does nothing while Timo speaks, and changes nothing on the card.
- Until the word is finished its scene is pale and still. After each letter Timo says its sound and its small card pops.
- Then the word is sounded out on large cards: each letter with its sound (its card pops and turns yellow), then the whole word with all cards. The cards follow the sounds; a missing sound still lights its card for 0.6 seconds. See `src/word/useSounding.ts`.
- Then the scene comes alive, in colour and moving, with the big confetti, and Timo says "Bravo!".
- A tap on the finished word sounds it out again, letters and whole word, without the confetti and "Bravo!". Taps while Timo speaks do nothing; Dalje comes back afterwards.
- A word left halfway starts again.
- One private word can come from `content/private-word.json`, which git ignores. It comes after ATOM in the word list and has a general scene. Its ID is always `private`, also in the saved progress, so a changed word counts as made if the old one was. `metro.config.js` checks the file before every build; no message shows the word.

### The workshop

The child builds one robot friend in each world. Every finished letter of the world brings the next part.

| Letters in the world | Parts, in this order |
| --- | --- |
| 5 | legs, body, arms, head, antenna |
| 4 | legs, body, arms, head with antenna |
| 3 | body with legs, arms, head with antenna |

- After the reward of a new letter the workshop opens, and then the session goes on: the robot if it got its last part, the review letter, then the map. A repeated letter brings no part and opens no workshop.
- The part hangs on a rope and its place on the robot is dashed. Timo names it, "Dodirni glavu!". A tap, and it flies there. The next waiting part comes down at once. After the last one Timo says "Bravo!", then Dalje comes.
- `Progress.robotParts` has the letters whose part is on. It is saved with the tap, so leaving at any moment loses nothing: a finished letter that is not in the list has its part waiting. Progress from before the robots has no list, so all its parts wait.
- The card on the letters map shows the robot of the shown world and how many parts it has. While something waits in the workshop it pulses, and the card of that world has a yellow dot: a part, or a complete robot that still sleeps. A tap opens the workshop with all waiting parts of the world, or the waking of the sleeping robot. Without either the child only looks: "Tvoj robot", and Timo says nothing.
- `RobotFriend` in `src/robot/` draws the robot of a world with any of its parts. The rules are in `src/robot/parts.ts`.

### A robot wakes up

- Each world has one robot friend with a name: `content/robots.ts`. A name has only letters of its own and earlier worlds.
- After the last part, Dalje in the workshop leads to `/robot/<world>`, if the robot is not awake yet. An address of a robot without all its parts leads to the map. The face lights up ("Robot je živ!"), it waves, dances for 3 seconds with the big confetti, and says "Bok, ja sam MIMI! Napiši mi ime!". Then the child writes the name on the screen of the magic words.
- The robot is awake when it has danced: its world goes to `Progress.robotsAwake`. If the child leaves before that, a tap on the card of the map shows the waking again from its beginning. The name may stay unwritten. It is not offered again by itself, and one left in the middle starts again from its first letter.
- When no part waits, a tap on a complete robot in the workshop opens the same address: one that sleeps wakes up, and one that is awake only gets its name written again. Its face is lit there and on the card of the map.
- The ways out: after a new letter Dalje goes on with the session, so the review letter follows, and the house ends the session as in a lesson. After the last part in a workshop opened from the map both lead to the map, and after a tap on the robot both lead back to the workshop.
- A name is not a magic word: writing it saves nothing, it is not in the album and never behind the star.
- The robots that are awake stand on the start screen on both sides of Timo. A tap: it hops and says its name.
- With reduced motion the robot stands still, but its face lights up.

### The page Igre

- Each map has one button, "Igre", in the top right corner as soon as one of its games is open. It opens a page with one card for each open game, `/letter-games` or `/number-games`. A game that is not open has no card. Timo's machine stays on the numbers map.
- All games are in one list, `src/games/games.ts`: a new game is one entry there, with its name, picture, route and the rule when it opens.
- A game that was not played to the end yet has a star, and its card pops in. "Moje riječi" is an album: its star goes away once it was opened.
- 6 cards on a page, with the arrows of "Moje riječi".
- In the bubbles of the newer games and on the maps each sentence starts on a new line, and no word stands alone on the last line: `src/ui/BubbleText.tsx`. The bubble of "Vlak do 20" has only one line.
- After the last round of a game there is "Dalje" and the round arrow "Još jednom", white on dark blue, which starts a new game (in "Most za Timu" only the arrow). "Dalje" and the house lead to the page, and the house there to the map.
- "Idemo se igrati!": after 8 seconds on the map without a tap Timo offers one game, once in a visit, and the button bounces. Then he says nothing more in that visit. His speech bubble goes away, and the card of the offer pops in once and stays until the child taps it or leaves the map. It opens the game itself. While another world is shown he makes no offer. It is due when a game is open and at least 2 more letters (or numbers) are finished than at the last offer, saved in `Progress.lastOffer`. It counts as made when it is spoken.
- He offers the first game that was not played yet; when all were played, they take turns. The same game never comes twice in a row while another one is open. The album is never offered.

### Moje riječi

- The album of the finished words, `/words`. Its card is on the page "Igre" as soon as one word is finished.
- One card for each finished word, in the order of `content/words.ts`: its scene in colour, standing still, and the word. Unfinished words are not shown. The private word has a card only while its file is there.
- 8 cards on a page. An arrow is there only if there is a page that way. No swiping.
- A tap opens the word, to be written again as from the star. Dalje and the house then lead back to the same page of the album; from the star they lead to the map. The house of the album leads to the page "Igre".
- A picked word counts as the one made last, so the star brings it later.

### Slušaj i napiši

- Open when 5 letters are finished and Timo can say at least three of them.
- Timo can say a vowel with the tablet voice, and a consonant only with a recording. A letter he cannot say is not asked.
- Three rounds with three different finished letters, hard ones first.
- Timo says "Slušaj i napiši!" and the sound. The bubble shows only the sentence, never the letter or its sound. A tap on Timo plays the sound again; while he speaks it does nothing.
- The card takes ink only when the sentence and the sound are over, or after 3 seconds without speech, so nobody can miss a letter that was not heard. After that it stays open, also while the sound is said again.
- The child writes on an empty card, without the dot and arrow. The place, the size and the direction are free: see Writing alone. Right: the sentence of the letter, "O kao OKO!", and Dalje.
- The help after a miss is that of Writing alone.
- No confetti and no reward screen. Only that it was played is saved, as in the number games: see Numbers. They share the screen, `src/count/GameScreen.tsx`.

### Ulovi slovo!

- Hearing a sound and finding its letter. Its card is the first one on the page "Igre" of the letters, and the house leads back there.
- It opens with 4 finished letters, if Timo can say at least three of them. A letter he cannot say is on no balloon.
- Three rounds with three different letters, hard ones first. Six balloons float 14 up and back, two of them with the right letter. With few letters a wrong one comes twice.
- Never in one round: near sounds (`src/engine/nearSounds.ts`, for all games with sounds), and LJ, NJ or DŽ with L, N, J, D or Ž.
- Timo says "Koje slovo čuješ?" and the sound. The bubble shows only the sentence. The loudspeaker says only the sound again; while Timo speaks it does nothing.
- The balloons take taps when the question was heard, or after 3 seconds without speech. Every tapped balloon says its sound, and until that is over no other takes a tap.
- A right one pops with the small confetti. After the second one: "Bravo!", and the next round comes by itself. The confetti plays to its end over the change of round. After the third round: the round arrow "Još jednom" and the house, also after the background.
- A wrong one wobbles and says its own sound, then the asked one comes once more. After the 2nd wrong tap in a round the right balloons glow until the round ends.
- Only that it was played is saved. A wrong tap makes no letter hard. With reduced motion the balloons stand still.

### Gladni robot

- Hearing which word starts with a sound. Open when 5 letters are finished.
- The robot friend of the current world is hungry, with an open mouth, and holds its letter. "Gladan sam! Što počinje na" and the sound. The letter is on the screen, so one without a recording can be asked too.
- Four rounds with four different finished letters, hard ones first. Three pictures each: the scenes of the magic words and the reward pictures, never the private word. Only the asked letter must be finished. No two of the three start with the same or with near sounds (`src/engine/nearSounds.ts`). LJ, NJ and DŽ are one letter.
- Some pictures look like another word, such as the pig of NJUŠKA. They are never a wrong picture, and the right one only when their letter has no other. See `src/hungry/foods.ts`.
- A reward picture is shown without its letter, which would tell the answer. A plain shape is there where the letter was a part of the thing, such as the mast of the ship.
- The pictures take taps when the question was heard, or after 3 seconds without speech. A tap says the word first, and until it is said no other tap counts.
- The right one then flies into the mouth, the robot chews and laughs: "Njam, njam! Bravo!". The next round comes by itself, when he has laughed. After the last one: "Još jednom" and the house.
- A wrong one shakes: "Skoro! Probaj još jednom." and the sound once more. After the 2nd miss the right one glows until the round ends.
- After the background the question is asked again. A picture that was already given is not eaten again: the next round or the end is there.
- Only that it was played is saved. With reduced motion nothing shakes, flies or hops.

### Složi riječ

- Which letters a word has, and in what order. Open with 2 finished magic words of 3 to 5 cards. A word counts only if all its letters are finished and there is a wrong letter for it. The private word never counts: it has no picture of its own that tells which word it is. LJ, NJ and DŽ are one card.
- Two words in a game: first a shortest one, then a longer one, if there is one. "Još jednom" leaves out the words of the game before, as long as there are enough others, so the shortest of the others comes first then, and it may have more than 3 cards. Nothing of this is saved. See `buildRounds` in `src/engine/buildWord.ts`.
- The scene is in colour and still. Below it are the empty places, and below them the letters, mixed, with one wrong one: a finished letter that is not in the word, has no near sound to one in it, and does not look like a part of LJ, NJ or DŽ, or the other way round (the rules of "Ulovi slovo!").
- "Složi riječ! Dodirni prvo slovo!" The cards take taps when that was heard, or after 3 seconds without speech. The word is not said before the end, and the bubble never shows it.
- A right card says its sound and flies into its place. Either card of a letter that is in the word twice is right. Until its sound is over, and for at least the 0.5 s of the flight, no other card takes a tap. A letter without a recording is silent.
- Timo asks "Koje slovo ide dalje?" only when the child has not tapped for 2 seconds after the sound. A tap cuts the question off, but the question never cuts off a sound. Without a tap for 8 seconds he asks once more at each place, also at the first one.
- A wrong card shakes and says its sound: "Skoro! Probaj još jednom." After the 2nd miss at a place the right card glows, or both of them, until one is there.
- When the last card has said its sound, the word is sounded out as in "A magic word", on the same screen (`WordDone` with `inGame`), but the bubble says only "Bravo!". Then "Dalje", and after the second word "Još jednom" in its place.
- After the background the question of now is asked again. A word that was finished is sounded out.
- Only that it was played is saved. A wrong card makes no letter hard, and the word does not count as made again. With reduced motion nothing shakes or flies.

### Čarobna vrata

- Writing letters from memory. Open with 6 finished letters, if Timo can say at least three of them. The rules are in `src/engine/magicDoor.ts`.
- A closed door has a secret code of three letters: those of "Slušaj i napiši", all different, hard ones first.
- "Tajna šifra! Napiši što čuješ!" and the sound. Neither the bubble nor the screen shows the letter or its sound; the letter is seen only with the help after a miss. When the card takes ink, and the writing and the help, are as in "Slušaj i napiši".
- The speaker says the sound again, but not while Timo speaks. When nothing is written for 8 seconds he says it once more, once for each letter, but never in the middle of a line: then the 8 seconds begin again after it. The same holds in the games with `src/count/ResultGame.tsx`.
- Each letter flies to its place on the door as the child wrote it, also one drawn together. After its sentence, "O kao OKO!", the next one comes by itself.
- After the third the door opens, the code turns yellow and rises above it, and something comes out: the moving scene of a finished word, or a dancing robot friend. "Slon! Bravo!" Only then comes "Još jednom". The card is hidden, but stays mounted.
- What may come out: the finished words, never the private one, and the robots that are awake, so the door gives away no robot. Only if that makes fewer than two, also the complete robots that still sleep, and only then those of all worlds with a finished letter.
- Never the same twice in a row, also when the game is left and opened again. This is kept only while the app is open. It counts when it has come out.
- Only that it was played is saved, when the third letter is written. A miss makes no letter hard. With reduced motion everything is at its place at once. After the background the door stays open: the second before something comes out starts again, or Timo says again what came out, if he was not finished.

### Slagalica

- The picture of a finished letter, with the letter in it, as a jigsaw. Open with 3 finished letters.
- Two puzzles in a game: a hard letter first, if there is one, then the one not seen for the longest time. "Još jednom" takes other letters, as long as there are enough. See `src/engine/jigsaw.ts`.
- 4 pieces (2 x 2). After 6 finished puzzles 6 pieces (2 rows of 3), after 12 there are 9 (3 x 3). `Progress.jigsawsDone` counts them, each when its last piece is in.
- The board shows the picture faintly, with dashed places. Behind every picture is a soft sky with hills (`src/jigsaw/Paper.tsx`), so that no piece is empty and no two look the same. The loose pieces lie on the right, turned by up to 6 degrees. A touched one stands straight; the child never turns a piece.
- One gesture for both ways. A finger on a piece, also on its knobs or just beside it, picks it up. Moved by more than 20 it is dragged, and snaps in when its middle is within 25 % of a piece's width from its place. Lifted before that it was a tap: the piece stays picked, larger and with a yellow edge, until a place is tapped.
- A tap on a place may be as long as the child likes. But a hand may rest on the board: a finger that is down for more than 0.7 seconds when another one lands is no tap when it lifts, and does not change what the other one does. Two fingers that land within 0.7 seconds of each other belong together, however long they press: the one on the right place counts.
- At a wrong place it glides back: "Skoro! Probaj još jednom." The bubble says that until the next piece is in its place. After the 2nd miss with a piece its place glows. No miss is saved. Let go beside the board it glides back too, but that is no miss.
- A piece is never lost: it stays in sight at the edge of the screen, a second finger takes nothing while one moves a piece, and it glides back when Android cancels the touch or the app goes to the background.
- The pieces take touches half a second after the puzzle has opened, also while Timo speaks. Without a touch for 8 seconds he asks once more. The bubble never names the letter.
- With the last piece the lines fade, the letter glows, and the picture comes to life as in the reward: "Z kao ZMAJ!" Then "Dalje", and after the second puzzle "Još jednom" in its place.
- The UI thread moves the pieces (`src/jigsaw/useHand.ts`, with its rules in `hand.ts`); React hears only of a piece that was taken or let go. All pieces are in one canvas, and Skia draws the touched one last. The `zIndex` of a view would make Android take the other views off the screen for a moment, and `elevation` does not lift a view above later ones in React Native. The picture on the pieces is recorded once for a puzzle (`useStillPicture.tsx`), because the canvas is drawn again in every frame of a move; until it is recorded the pieces draw it themselves. With reduced motion nothing glides.

### Most za Timu

- One screen for both sections, `/bridge/letters` and `/bridge/numbers`, each with its own ID for the star and the offer. Open when 5 letters, or 5 numbers without the 10, are finished. 10 is left out: it needs two digits on the card.
- The list: all finished ones, hard ones first, then the ones seen longest ago. A visit starts with the first five. "Još jednom" goes on with the next five, and the list goes round: at its end the five are filled up from the front, and the next game goes on after those. Never the same one twice in a game. Nothing of this is saved, so a new visit starts from the front.
- The five are asked in a mixed order. One that is not hard comes first, if there is one. "Još jednom" never starts with the one that ended the game before; then another one that is not hard comes first, else any other. See `nextBridge` in `src/engine/bridge.ts`.
- Timo stands on one side of a river, a robot friend on the other: the finished robot of the current world, with the numbers that of the first world.
- Timo says "Napiši slovo, dobit ćeš dasku!" (or "broj") and the sound. The letter is big on the card until he has asked, and at least 2 s, but never in the bubble. So a consonant without a recording can be asked too.
- The child may write while the letter is there: it goes away at the first touch, and that line counts. A resting hand is not a touch.
- The speaker says the sound again and shows the letter for 2 s, as often as the child likes. It is no miss. Lines already written stay, and the letter is light behind them. It does nothing while Timo speaks or the child draws.
- The writing and the help are those of Writing alone. Each letter, also one drawn together, flies from the card as a plank into the bridge. After "Bravo!" the next one comes by itself, without "Dalje".
- After the fifth plank the card is hidden, but stays mounted. Timo walks over; each plank lights up and sounds when he is on it, in the order of writing. A missing sound is a pause of 0.6 s. Then the high-five, "Bravo!" and only "Još jednom"; the house leads to the page "Igre".
- After the background he goes on from the plank he was on. With reduced motion he is at each place at once. See `src/bridge/useCrossing.ts`.

## Letter order

| World | Letters | Example words |
| --- | --- | --- |
| 1 | I T A M O | MAMA, TATA, TIMO, ATOM |
| 2 | E U S L | AUTO, MAMUT, SAT, LIST, STOL, SOL, METLA |
| 3 | N V K J | SLON, LAV, AVION, KIT, VUK, VLAK, JAJE, SOVA |
| 4 | R P D B | KRAVA, PAS, MEDO, RIBA, ROBOT, PATKA, BROD |
| 5 | Z G C H F | GOL, ZEC, OVCA, MUHA, FEN, ZMAJ, KRUH, CVIJET |
| 6 | Č Ć Š Ž Đ | MAČAK, VOĆE, MIŠ, PUŽ, ANĐEO, ŽABA, KUĆA, ĐAK |
| 7 | LJ NJ DŽ | KRALJ, KONJ, DŽIP, DŽEP, LJULJAČKA |

## Numbers

Each number up to 9 is written with the same four steps, then counted: write 3, Timo says "Tri!", then place three cogs while Timo counts "jedan, dva, tri".

| Stage | Numbers | Game it unlocks |
| --- | --- | --- |
| 1 | 1 2 3 4 5 | Koliko ih je? Count and write the number |
| 2 | 6 7 8 9 0 | Koji nedostaje? Write the missing number |
| 3 | 10 | Count to ten and start Timo's machine |
| 4 | 11 12 13 14 15 | None. They are counted from a full box of ten |
| 5 | 16 17 18 19 20 | None |

- 10 is written as the digits 1 and 0, each with only the last two steps, Pomozi and Sam. The finished 1 stays to the left of the 0. Then Timo says "Nula! Jedan i nula: deset!" and "Bravo!".
- The yellow number on the map, or a tap on Timo, starts the whole session. With no new number left there is no yellow one, and Timo starts the practice. A finished number is played alone.
- The board has 5 pegs for 1-5 and 10 pegs for 6-10. Counting ends by itself at the right amount. Extra taps do nothing.
- For 0 the board stays empty: "Nula! Nema nijednog kotačića."

### 11 to 20

They open one after the other when 10 is finished. The idea: a full box of ten and some more.

1. Counting comes first, on a screen of its own (`src/count/TensScreen.tsx`). "Ovo je broj 13! Dodirni ostale kotačiće!" and "deset": the box counts as ten at once. Each tapped cog says the next number, "jedanaest", "dvanaest", "trinaest". Then "Deset i još tri: trinaest!" and Dalje. For 20 one tap counts the whole second box: "Dva puta deset: dvadeset!".
2. Without a tap for 8 seconds Timo asks once more, once for each number.
3. Then the two digits are written as those of 10, each with only Pomozi and Sam. The card takes no ink in the first half second, because Dalje was at its place. The 0 of 20 stands further to the right, so that the 2 keeps its size (`besideFirst`).
4. Then the sentence once more, "Bravo!" and the confetti. The number is finished now, before Dalje. Left earlier, nothing of the number is saved, only its written digits, and it starts again with the box.

- They are hard when one of their digits is hard, as 10 is. Their dates for review are under "What a session contains".
- The numbers map has a second page for them, with an arrow, as soon as 10 is finished. The map opens on the page of the next number; without a new one, on the page of the number that Timo starts with. After a lesson it turns when the next number pops up. After a number played alone it stays on its page.
- On the other page Timo and "Kreni!" still start the session, but he does not say "Dodirni ga!" and offers no game.
- Koliko ih je?, Koji nedostaje? and Most za Timu stay at one digit, Tko ima više? at ten balls, and Timo's machine at ten cogs. Stroj za zbrajanje, Miš i sir and Vlak do 20 use 11 to 20 as soon as they are finished, for all their numbers. Autobus stays at 10 passengers, and Nahrani Timu at 10 cogs. Spoji točke has up to 20 dots.

### Koliko ih je?

- Open when 1-5 are done.
- Three rounds with three different finished numbers from 1 to 9. 10 is left out: it needs two digits on the card.
- The board shows the cogs. The child writes the digit without the dot and arrow. Right: "Tri! Bravo!" and Dalje.
- After any miss Timo counts the cogs aloud and one lights up per number. Each number takes at least 0.7 seconds, also when it cannot be heard, and at most 2. Then comes the help of Writing alone.
- Only that it was played is saved, in `Progress.games`. The misses and `lastSeen` of the digits stay as they were.

### Koji nedostaje?

- Open when 0-9 are all done.
- A row of five numbers from 0 to 9 with one missing, always one of the middle three. No 10 or more.
- Three rounds with three different numbers missing, in three different places.
- The child writes the digit without the dot and arrow. It moves into the gap, Timo reads the row and each number lights up as he says it. Then "Pet! Bravo!" and Dalje.
- After any miss Timo reads the row up to the gap and stops. Then comes the help of Writing alone.
- The rest is as in "Koliko ih je?": the time for each number and what is saved. Neither game has confetti.

### Stroj za zbrajanje

- Open when 1-5 are done. Four sums in a game, never the same one twice; 2 + 3 and 3 + 2 never come in one game, but both orders come over time. No 0, and the numbers and the result are always finished ones. The rules are in `src/engine/adding.ts`.
- "3 i još 2. Dodirni brojeve!" When a funnel is not tapped yet and nothing happens for 8 seconds, Timo says "Dodirni brojeve!" once more, at most once for each sum. The 8 seconds begin when he has finished talking or counting, and again after a tap. A tap anywhere on a funnel or its cogs drops its cogs one by one, and Timo counts. The other funnel counts on. Either may be first, and a tap while cogs fall is remembered. Until the last cog is counted the writing card is closed. Only then he asks "Koliko je to?".
- The bubble does not show the numbers that Timo counts, so it never shows the result.
- The child writes the result: see Writing alone. A result with two digits is written digit by digit on the same card, and the first one moves to the left, as in the lesson of 10. Right: "Tri plus dva je pet!", the machine rattles and gives out that many cogs.
- After any miss the cogs show in a row and Timo counts them. Then comes the help of Writing alone.
- The steps: results up to 5, up to 10, up to 20. 6 right sums of a step open the next one, over all games together. Above 10 the first 6 are all 10 + something. A step never closes again, and without the finished numbers for it the game goes on with the easier sums.
- In the first step all four sums count. Later a game begins with an easier one from the step before, and the other three are new. If there are fewer than three new ones, because few numbers are finished, sums from the step before fill up. Only the new ones count for the next step.
- A sum is right with at most one miss on each line. From the second miss on, the dot shows the answer: then the sum is done, but does not count.
- Saved are that it was played and `Progress.addingRight`, the right sums: 6 for each step that is over. A broken one starts again from 0.
- The sentences for all sums are made in `content/voice-lines.ts` from the words of the numbers, so new numbers bring their own.

### Miš i sir

- Taking away. Open when the first step of "Stroj za zbrajanje" is done: 6 right sums. The rules are in `src/engine/taking.ts`.
- "Dodirni sir i broji sa mnom!" One tap anywhere on the table, and Timo counts all the pieces; each one glows with its number. Without a tap he says it once more after 8 seconds, as for the sums.
- Then the mouse comes by itself. It takes the last piece first, one by one, and each leaves a dashed place. Timo is quiet and has no bubble. The mouse then waits beside the table.
- Only now he asks "Miš je pojeo 2 sira. Koliko ih je ostalo?", the card opens and "5 − 2" stands beside it. Until then the card is hidden, but stays mounted.
- Right: "Pet minus dva je tri!", and the mouse rubs its belly.
- After any miss Timo counts the pieces that are left. They glow one by one, and then until the answer is right. Then comes the help of Writing alone. With nothing left there is nothing to count.
- The steps: up to 5 pieces, up to 10, up to 20. All three numbers are always finished ones, so 0 is left only when 0 is finished.
- Four rounds, never the same one twice. The easier one, what counts as right and when a step opens are as for the sums: `src/engine/steps.ts`. The writing is shared too: `src/count/result.ts` and `src/count/ResultGame.tsx`.
- Saved are that it was played and `Progress.takingRight`, as `addingRight`.
- The sentences are made in `content/voice-lines.ts`, with the right form for 1 to 20: 1 sir, 2 sira, 5 sireva.
- The mouse and the cheese are those of the word MIŠ, from `src/word/scenes.ts`. With reduced motion the mouse is at each place at once.
- After the background the mouse goes on with the piece it was going to.

### Autobus

- Telling plus from minus. Open when the first step of both "Stroj za zbrajanje" and "Miš i sir" is done. The rules are in `src/engine/bus.ts`.
- One ride has four stops. The result of a stop is the start of the next one. 1 to 3 get in or out, with at least one stop of each kind, and never the same sum twice in a ride. In the bus are always 1 to 10, and only finished numbers.
- The bus stays at its place and the world drives past. It has two rows of five seats. The passengers are small round robots, each with its own colour; the last ones get out, so the others keep their seats.
- At a stop Timo says "Jedan ulazi!" or "Dva izlaze!", and they get in or out one by one through the door. Only then he asks "Koliko ih je sad?" and the card opens. Until then it is hidden, but stays mounted. When nothing is written for 8 seconds he asks once more, once for each stop.
- The sum is beside the card from his first words on: plus in green with an arrow into the bus, minus in red with an arrow out of it.
- Right: the sentence of the sum, the same line as in the other two games, and Dalje.
- After any miss Timo counts the ones in the bus. They glow one by one, and then until the number is right. Then comes the help of Writing alone.
- After the fourth stop the bus drives on to the sea by itself, when the sentence is said. All wave, "Bravo!", and only then come "Još jednom" and "Dalje".
- Only that it was played is saved, when the last number is written. There are no steps.
- The writing is shared with the other two: `src/count/result.ts` and `src/count/ResultGame.tsx`.
- With reduced motion the bus and the passengers are at each place at once, and the raised arms stand still. After the background the current way takes its whole time again.

### Nahrani Timu

- Giving an amount, the other way round from "Koliko ih je?". Open when 1, 2 and 3 are done. The rules are in `src/engine/feedTimo.ts`.
- Three rounds with three different finished numbers from 1 to 10. More cogs would be too small for a finger, so it stays at 10 when 11 to 20 are finished too.
- "Daj mi 5 zupčanika!" and the big number. In the box are always 3 more cogs than needed. Each tapped one flies into his mouth and he says the next number; a new number cuts off the one before. Every finger works at once.
- A cog counts from the tap on, so nothing is lost or counted twice while it flies. The box takes no taps in the first half second of a round.
- "Gotovo" comes with the first cog. Too few: "Još sam gladan!", he keeps the cogs, and the button comes back with the next one, so a double tap is one miss. It works while other fingers are on the box: `src/feeding/FinishButton.tsx`.
- Too many: "Ha-ha! Ne mogu više! Brojimo opet!" The extra ones fly back, and he counts the others, at least 1 second for each. Then the amount is right, and the round is over without another tap.
- Right: the big number lights up, "Njam, njam! Bravo!", and the next round comes by itself. After the last one: "Još jednom" and the house.
- After the 2nd miss in a round as many cogs glow as are still needed.
- The small circles below the number fill with the cogs. They are gone after 3 rounds without a miss, over all games together, and come back only while he counts again. Saved are that it was played and `Progress.feedingRight`, up to 3. A broken one starts again from 0.
- Without a tap for 8 seconds he says once more what he wants, or "Kad završiš, dodirni Gotovo!" when he has got something.
- After the background he asks again, and the given cogs stay given. He does not laugh again, but goes on with counting, and a round that was over does not come back. With reduced motion the cogs are at each place at once.

### Spoji točke

- Open when 1-5 are done. The child draws from dot to dot, and a picture appears. There are no misses.
- A picture has as many dots as numbers are finished from 1 on without a gap: 5 to 20. The points are in `src/dots/pictures.ts`, each with the numbers of dots it is used for.
- One picture per game, in a fixed order: house, fish, star, boat, rocket, then the house again. These have 5 to 10 dots.
- From 11 on they take turns with five pictures of 11 to 20 dots, and keep ten themselves: house, butterfly, fish, cat, star, castle, boat, tree, rocket, crown. So after any old picture the next one is a new one. In the new ones any two dots are more than 81 units apart, so no point touches two.
- The one finished last is saved in `Progress.lastDots`, so "Još jednom" and the next visit go on with the next one.
- The next dot is yellow. A line reaches it when it touches the yellow circle as drawn: within 40.5 units, on the 1280 x 800 screen. Within the same distance of the dot reached last (at first: of dot 1) a line may start. Where two dots are close, a start belongs to the one reached last, and the line must first be drawn on towards the next. In between it may be crooked, and it stays as it was drawn; only its ends are led to the centres of the two dots, so the finished picture has no gaps. One line may go on through several dots. Dots count only in their order.
- Timo says each number as soon as the line is there, before the finger lifts. A new number cuts off the one before. The bubble also names the next one.
- A lift or a cancelled touch keeps the reached dots and their lines. The open line after the last dot waits to be joined, as on the writing card, and then goes away without a word, and the next dot pulses. After three lifted lines in a row that reached nothing Timo says once "Kreni od broja 5!", with the dot reached last, and not again before the next dot. A cancelled touch does not count for that, nor do taps. A touch at a wrong place draws nothing, and the next dot pulses too.
- A hand that rests does not reach a dot, and one that rests away from the right dot does not block the finger. While a pen is in use, touches are ignored, as on the writing card: `src/dots/DotsCanvas.tsx` uses `src/canvas/ink.ts`.
- At the end the picture gets its colours and moves together with the lines of the child: "Pet! Bravo! To je kuća!". No confetti. With reduced motion it stands still.

### Vlak do 20

- The row of numbers, and writing them. Open when 1-10 are done. The rules are in `src/engine/numberTrain.ts`.
- Six numbers in a row on the wagons, one is missing. Only finished numbers from 1 on without a gap, so the game grows up to 20 by itself. "Koji nedostaje?" stays at 0 to 9.
- Four trains, never with the same number missing twice. In the first two the gap is the last wagon or the one before, then it may be any wagon. The last train runs backwards: 20, 19, 18.
- The train comes from the left and Timo asks "Koji broj nedostaje? Napiši ga!". The card opens when the train stands. Without a line for 8 seconds he asks once more, once for each train. The speaker asks again as often as the child likes, but not while Timo speaks.
- The writing is that of the sums, also for two digits: `src/count/result.ts` and `src/count/ResultGame.tsx`. The written number moves into its wagon, and drives with it.
- Then Timo reads the train and each wagon lights up, "Četrnaest! Bravo!", and the train whistles, "Tu-tuu!", and drives on. A tap on the train while he reads or praises goes on to the whistle at once.
- After any miss Timo reads the wagons up to the gap, or the others when the gap is in front. Then comes the help of Writing alone.
- The next train comes by itself. After the last one there are only "Još jednom" and the house. The card is hidden then, but stays mounted.
- Only that it was played is saved. With reduced motion a train is there, or away, at once. After the background it goes on where it was.

### Tko ima više?

- Comparing amounts. Open when 1-5 are done. The rules are in `src/engine/whoHasMore.ts`.
- Two robot friends, Garaža and Selo kapa, each with 1 to 10 balls, only finished numbers. All balls have the same size and lie equally close, in rows of three, so a group is never bigger only because it is spread wider.
- Five rounds, never the same two amounts twice. In the first three one group has at least 3 more. In the last two it has 1 more, or both are equal: at most one round of a game, and some games have none.
- "Dodirni gdje ima VIŠE!" Every third round asks "Dodirni gdje ima MANJE!".
- The third button, "= Isto", is there only in the last two rounds, equal or not, so it does not give the answer away. Then Timo adds "Ako ih je isto, dodirni ISTO!", and the button pops once when he says its name.
- The groups take taps when the question was heard, or after 3 seconds without speech. The speaker asks again, but not while Timo speaks. Without a tap for 8 seconds he asks once more, once in a round.
- After a tap, right or wrong, Timo counts both groups aloud, first the left one. The balls glow one by one, and the number of each group comes below it with its last ball. More taps do nothing until then, but after a right answer a tap on a group or on Timo ends the counting: both numbers are there at once, and "Bravo!" follows. That works from the second ball on, so a double tap on the answer does not end it, and only in this round.
- Right: "Bravo!", and the robot that was found raises an arm. The next round comes by itself. After the last one: "Još jednom" and the house.
- Wrong: "Skoro! Probaj još jednom." and the question, and the bubble shows what he says. The numbers stay, so a right tap after a miss is praised without counting again. After the 2nd miss the answer glows, also "Isto".
- Only that it was played is saved. With reduced motion nothing shakes or pops, and the arm is up at once. After the background Timo asks again, or counts on from the ball he was at.

### Timo's machine

Ten cogs start Timo's rocket. Its card is on the numbers map as soon as 10 is done, and stays. Only that it was played is saved.

1. "Stavi deset kotačića!" The cogs lie below the machine. A finger that lands on a peg places one, as on the counting screen; on a cog in the row it puts that cog on the first free peg. Every finger works at once. Timo counts each one, the next of the six lamps glows and the gears turn.
2. All ten are in: the red button appears, "Pritisni gumb!". It works as soon as a finger lands on it, also while others rest on the board.
3. The countdown from "deset" to "nula": one more yellow cog per number, more smoke, more shaking. Every word gets at least 0.7 s, so a missing word is a pause.
4. "Polijećemo!" The big confetti falls behind everything and the rocket flies out of the screen, is away for 2 s and comes down.
5. "Juhu! Bravo!", then Dalje (to the map) and a round arrow (again, with empty pegs).

With reduced motion nothing shakes, and the rocket fades out and in. After the background the current step starts again.

## Confetti

- Small, 2 seconds and 40 pieces: a finished letter, a number that is written and counted, or a popped balloon.
- Big, 4 seconds and 120 pieces: a magic word, or the letter or number that completes its world or stage for the first time, the take-off of Timo's rocket, or the dance of a robot that wakes up. It plays instead of the small one, never with it.
- None after a stroke, a step or a digit that still has to be counted.
- It is behind everything that matters, takes no taps, makes no sound and delays nothing. It plays once and ends when the child goes on.
- With reduced motion: a few still stars around the picture for 2 seconds.

`confettiFor` in `src/engine/confetti.ts` chooses the size from the progress before the lesson.

## Structure

```
app/            screens: start, letters map, numbers map, lesson, word, words (the album), workshop, robot, letter-games and number-games (the pages Igre), number, how-many, which-missing, connect-dots, machine, listen-write, catch-letter, adding, taking, number-train, bus, feed-timo, who-has-more, bridge, hungry-robot, build-word, magic-door, jigsaw
src/engine/     lesson steps, next-glyph rule
src/lesson/     lesson screen and the flow that joins the other parts
src/strokes/    stroke checker and its tests
src/games/      the list of the games and the page Igre
src/adding/     Stroj za zbrajanje
src/taking/     the game Miš i sir
src/train/      the game Vlak do 20
src/bus/        the game Autobus
src/feeding/    the game Nahrani Timu
src/more/       the game Tko ima više?
src/bridge/     the game Most za Timu
src/dots/       the game "Spoji točke": its canvas and pictures
src/hungry/     the game Gladni robot
src/build/      the game Složi riječ
src/door/       the game Čarobna vrata
src/jigsaw/     the game Slagalica
src/machine/    Timo's machine, the game after 10
src/catch/      the game "Ulovi slovo!"
src/timo/       robot drawing and moods
src/canvas/     ink, guides
src/robot/      the robot friends: parts, drawings, workshop, the card on the map
src/reward/     the picture a finished letter turns into
src/confetti/   the confetti, one component for all screens
src/wake/       a robot wakes up, and the robots on the start screen
src/word/       magic words: writing, sounding out, scenes
src/voice/      line lookup and playback
src/storage/    saved progress
content/        letters, numbers, words, voice lines
assets/         pictures; assets/voice/ is git-ignored
docs/           this file and the designs
```

`src/engine` and `src/strokes` are plain TypeScript. They must not import React, React Native or Skia.

Flow: canvas -> stroke checker -> lesson engine -> one reaction carried out by Timo, voice and world.

## Contracts

```ts
export type Point = { x: number; y: number };   // 0-100 inside the writing box, y down
export type Stroke = { path: string };          // SVG path in the same units
export type Glyph = {
  id: string;                         // 'M' or '3'
  kind: 'letter' | 'digit';
  sound: string;                      // voice line ID
  strokes: Stroke[];
  otherWays?: Stroke[][];             // also right, but only when writing alone
  words: string[];                    // picture words, the first one is the reward; empty for digits
};
export type Word = {
  id: string;                         // 'KONJ', also what Progress.words stores
  glyphs: string[];                   // ['K', 'O', 'NJ']
  sound: string;                      // voice line ID
};
export type NumberLesson = {
  value: number;                      // 0-20
  glyphs: string[];                   // ['3'], or ['1', '0'] for ten
  sound: string;                      // voice line ID
};

export type Step = 'watch' | 'trace' | 'help' | 'alone';
export type Mood = 'idle' | 'watch' | 'show' | 'cheer' | 'think' | 'encourage' | 'sleepy';

export type StrokeResult =
  | { ok: true }
  | { ok: false; why: 'start' | 'direction' | 'shape' | 'coverage' };

export type LessonState = {
  glyph: string;
  step: Step;
  stroke: number;                     // index of the expected stroke
  misses: number;                     // on this stroke, in this step
  missesPerStroke: number[];          // one entry per stroke, highest count in this lesson
  done: boolean;
};
export type LessonEvent = { type: 'DEMO_DONE' } | { type: 'STROKE'; result: StrokeResult };
export type Reaction = {
  mood: Mood;
  say?: string[];                     // voice line IDs, played in order
  effect?: 'sparks' | 'comeAlive';
  replayStroke?: boolean;             // after 2 misses, or 3 when writing alone
  drawTogether?: boolean;             // after 4 misses, then the lesson moves on
};

// next(state, event) => { state, reaction }
// checkStroke(pen, stroke, tolerance) => StrokeResult

// `at` is how many letters or numbers were finished then, `game` an ID as in Progress.games
export type Offer = { at: number; game: string };

export type Progress = {
  version: 1;
  // lastSeen: full ISO timestamp, UTC
  glyphs: Record<string, { done: boolean; missesPerStroke: number[]; lastSeen: string }>;
  words: string[];                    // Word IDs, the one made last at the end
  numbers: number[];                  // values counted correctly
  numberSeen?: Record<string, string>; // when each was finished last, as lastSeen; from the first writing of 11 to 20 on
  games?: string[];                   // IDs of the games played to the end: 'how-many', 'which-missing', 'machine', 'listen-write', 'catch-letter', 'adding', 'taking', 'number-train', 'bus', 'feed-timo', 'who-has-more', 'bridge-letters', 'bridge-numbers', 'connect-dots', 'hungry-robot', 'build-word', 'magic-door', 'jigsaw', and 'words' once opened
  lastOffer?: { letters?: Offer; numbers?: Offer }; // the last game Timo offered on each map
  robotParts?: string[];              // letters whose part is on its robot; the part of any other finished letter waits
  robotsAwake?: string[];             // names of the worlds whose robot is awake
  addingRight?: number;               // right sums that counted for the steps of 'adding'
  takingRight?: number;               // the same for 'taking'
  feedingRight?: number;              // rounds of 'feed-timo' without a miss, up to 3
  jigsawsDone?: number;               // finished puzzles of 'jigsaw'
  lastDots?: string;                  // the picture finished last in "Spoji točke"
  hand: 'left' | 'right';
};
```

The start state has `missesPerStroke` filled with one 0 per stroke, so its length is the stroke count. A glyph with an entry of 4 or more is hard: see "What a session contains".

In `say`, the reserved ID `glyph-sound` stands for the sound of the current glyph; the lesson screen replaces it with `Glyph.sound`.

0-100 is a square centred in the writing card. Points may fall outside it. The top writing line is y = 0 and the bottom one is y = 100, so the side of the square is the distance between them. x and y use one scale.

## Stroke checker rules

- Resample the pen line to 32 evenly spaced points and compare with the expected stroke.
- Check start, direction, shape and coverage. Order is implicit: only the next stroke is expected.
- Writing alone (Sam, magic words, games) has its own rules: see below.
- In Prati and Pomozi, after 2 misses Timo shows the stroke again. After 4 they draw it together and move on; the glyph is then hard: see "What a session contains".
- A U is a miss (`shape`) if less than 45 % of its width at the top is left at 75 % of its depth: that is a V. Measured with a wobble of 1.5 units: a V has up to 43 %, a round or narrow U 52 % or more. A U that is almost pointed is in between and may be a miss.
- One pointer draws. While a pen is in use, touches are ignored. A short lift mid-stroke is joined.

### Writing alone

Without the dot, in Sam, the magic words and the games, the result should look like the letter. Where it is, how big it is and which way each line runs do not matter. The order of the lines stays. Prati and Pomozi compare with the fixed place on the lines. See `src/strokes/free.ts`.

**Place and size**

- The first line is moved and scaled back to the model, box to box, and then checked by the rules above. It is moved by the middle of the box. The size is the longer side of the drawn box / the longer side of the model box, and must be 0.6 to 1.4.
- It may be anywhere, if the whole letter is on the card there: the line as the child drew it, and the model for the strokes that are still missing. The letter may stick out by up to 10 units on each side. The limits come from the real card of the screen (`cardBox`): it goes from -42 to 142 in a lesson, a word and "Most za Timu", from -66 to 166 below one row of cogs or numbers, from -88 to 188 below two rows of cogs, and from -75 to 175 on the adding machine and in "Miš i sir".
- A good line where the letter does not fit is not a miss: the line goes away, Timo says "Skoro! Probaj još jednom.", and nothing is counted. From the second one in a row on it counts as a miss, so the dot comes in the end. A good line or another miss ends the row.
- The 0 of a 10 stands to the right of the finished 1. Its ink may touch the ink of the 1; only its centre line must not reach the centre line of the 1. If it does, it is like a letter that does not fit on the card.
- A box that is too thin is a miss: at the size of the model, its shorter side is less than half of the model's and more than the tolerance too small. So an L needs about half of its foot.
- A closed stroke (O, 0, 8) may start anywhere: the model is turned to begin at its point nearest to the pen. Where the 8 crosses itself the child may go on along either part.
- The first line finds up to three places (`Place`, a move and a size) where the letter may be: the one of its own box; the same middle in the normal size, because a child often makes one line too short or too long; and the normal place. The last two count only if the first line fits them too, so the normal place is never more than 40 units away. What is right at the normal place is never refused, as long as the line fits on the card: a J written 20 units lower does not.
- Every later line is good if it fits any of these places, each line by itself. Each letter of a word and each digit has its own places.

**Direction and lines in one go**

- Each line is checked as drawn, and then from its end to its start.
- One line may cover the expected stroke and the ones after it, if their ends touch (a gap of up to 10 units): V, N, M, 4, 5, P, D and B, or a part, such as the legs of A. Each part may run in either direction. The joined path is made from the letter data and checked like any other. All covered strokes are done.
- Where two strokes meet the pen must turn at least three quarters as sharply as the model, measured over 20 units before and after. Without this an O passes for a D and an S for a 5. A D with very round corners is refused too, but its lines one by one are fine.
- The ink keeps one line for every stroke. After a line that covers more there are empty ones, so a mark still finds its own place in the reward picture.

**Other ways to write a letter**

- `Glyph.otherWays` lists other strokes that are right too. Only U has them: the two lines of the school books, the same with the second line going on up from the first (the pen was lifted), and one line that goes back down at the end.
- If a line does not fit, the other ways that begin with the lines written so far are tried in turn, and the letter stays with the one that fits. Its number of lines, the help and the saved misses are then those of that way. See `checkAlone` in `src/lesson/scene.ts`.

**Help**

The misses are counted for each line, and a good line sets them back to 0. A touch smaller than 5 units is ignored.

| Miss | Help |
| --- | --- |
| 1st | "Skoro! Probaj još jednom.", no dot and no arrow |
| 2nd | The dot and the arrow, "Kreni od žute točke!" |
| 3rd | Timo also shows the line |
| 4th | They draw it together, and it counts as written |

- In the games Timo first counts the cogs or reads the row, after every miss.
- The dot, the arrow, the replay and "draw together" are at the place that the last good line fitted. The strokes after the first one and their dots must be seen there, so the help is moved back onto the card, and made smaller if needed (`helpPlace`). While the dot is there the child may follow it or write on where the letter really is: both are right. A line that fits there, or that they drew together there, makes it a place of the letter, and the old place stays one too.
- Before the first good line the help is at the normal place, but the check stays free. A first line drawn together sets the normal place.
- For a hard letter the 1st miss of a line does not count: 2 and 3 misses are saved as 1 and 2. A line drawn together is saved as 4, so it makes the letter hard.

**The ink**

- The check and the ink on the card stay as the child wrote them. Only where the ink is shown again it is brought to the normal place and size of the letter: see `src/strokes/home.ts`.
- The box around all the ink is compared with the box of the whole letter: middle to middle, and one scale for width and height, by the longer side. So a thin I is not blown up. The ink moves as a whole, is not straightened or turned, and its line stays as thick as always.
- On the reward the ink starts with the place and size it had in the writing box, but in the units of the picture, and moves to its place in 400 ms. Only then the picture appears as always: first the letter alone, then the picture around it. A tap plays the picture again, not the way of the ink. With reduced motion the ink is in place at once.
- The small cards of a word and the finished word show the ink in place, without a movement. In "Koji nedostaje?" the digit moves from the card to the middle of its gap and gets its normal size on the way.
- The finished 1 beside the 0 of a 10 gets its normal size and height too, but stands to the left. A 1 with a strong slant is still too wide for the card there, so it alone is made smaller (`leftOf`).

**Known and accepted**

- J, LJ and NJ, in all steps: a hook that curls back until it ends less than 4 units left of the stem is a miss, because only the end of the line counts. A line without a hook passes if it bows to the right by about 2 units or more, or sometimes if it is shaky. Being stricter would refuse good letters.
- A slanted I passes, up to about 20 degrees. A J passes for an I too, because its box is thinner than that of a slanted I.
- A D in one go passes for an O, and a 5 in one go for an S. The corners are checked only where strokes are joined.
- A P in one go is also the first two lines of a B or an R: then the other lines are still missing. The first three lines of an M can pass for an N.
- A U whose right side stops at three quarters passes when it is drawn more than 1.2 times as big, because it is then nearly as high as a U of the normal size. It also passes at the normal size when it is written 5 to 15 units higher, because its right side then ends near the top line.
- A shaky or slanted L can pass for the first of the two lines of U, and an LJ then for both, as when U had only these two lines. A V that goes back down on its right side can pass for the U that does.
- A U that goes only a part of the way back down is a miss. So is one whose pen is lifted at half of the right side or higher: up to there it is a U that stops too early.
- The right line of an H or an N, written first, counts as the left one, because a letter may start anywhere and the order stays. The left line is then a miss, and the help stands to the right.
- The box of the reward picture is not where the writing box was, and has its own size. So when the reward opens, the ink jumps to another spot of the screen and changes its size, together with the whole screen, and only then slides. A letter written at the normal place jumps too.
- For about two frames after the reward opens, its drawings are missing: no letter, no Timo and no ground.
- An L or another wide letter that was written far to the right or high up starts partly outside the screen on the reward, and slides in.

## Voice

Line IDs map to a text and one or more recordings; never play the same version twice in a row. A build script (later) trims, levels and slightly pitches the recordings and saves a loudness curve that drives Timo's mouth.

Lines without a recording are spoken by the tablet (`expo-speech`):

- `hr-hr-x-hra-local` first, then `hr-hr-x-hrb-local`, then any other offline Croatian voice. All at normal pitch, without a robot effect: the owner found a deeper, slower voice too robotic. See `src/voice/tabletVoice.ts`.
- Speeds are set in `content/voice-lines.ts`: 1 for all other lines (`RATE`) and a slower one for the single vowels (`VOWEL_RATE`), so they are longer and clearer. The vowel speed, 0.75, is a start value, to be judged in the first real test. Pitch and speed are passed with every line, so a slow sound never slows the next line.
- Why this voice: it is free, already on the tablet and works offline. The Samsung engine has no Croatian voice.
- Only voices ending in `-local` are used. Others, such as `hr-HR-language`, may go online. Without an offline Croatian voice Timo stays silent.
- Recordings are played as they are. The app never adds effects.
- The tablet never says a letter name. For a vowel it reads the long form ("Aaa", "Eee", "Iii", "Ooo", "Uuu"), as the owner decided: a single letter is too short.
- The sentence of a letter has two short pauses, the same for vowels and consonants: "O ... kao ... oko!". The parts are said one by one, as one line. `PAUSE_MS` in `src/voice/index.ts` sets their length for all letters. The screen shows the sentence without them.
- Bare consonants are silent until there is a recording in `assets/voice/`; until then the child hears only the word ("Torta!"). With the recording the child hears it and then "kao torta!" by the tablet voice, as one sentence. If the recording fails, only the word is said. On the tablet every spelling the owner tried came out as a letter name ("te", "el"), and a wrong sound is worse than none.

A button that goes on after Timo's words comes when he has said them, or after 3 seconds without speech, so a missing voice never stops the child. See `src/voice/afterSpeech.ts`. If the tablet voice does not report its end, a line, or a part of it, ends when the voice has gone quiet.

Lines avoid forms that only fit a boy or a girl.

## Stroke order

Stroke order and direction must follow the Croatian school standard (Bežen, Reberski, 2014). The app offers a new letter or number only when its stroke order is confirmed by a school source or is a written design decision. The list, with the source of each, is `content/stroke-order.ts`. To confirm one, add it there; nothing else changes.

All 30 letters and 10 digits are in the list now. Where the source shows only the direction of each line, the order is a design decision: the stem first, small bars and marks last. 4 is the slanted line with the bar, then the upright line; 5 is down and the belly, then the roof. The right side of N goes down, in N and in NJ, as in the Alfa workbook; "Nina i Tino 1" has it going up. U is one line, down, round and up, by decision of the owner; both school books show two lines.

The rule stays, for a letter or number that is not in the list:

- Letters: an unchecked one is passed over.
- Numbers: new ones stop before the first unchecked one. 10 needs both 1 and 0.
- Anything already finished stays finished and comes back for practice, also when it is not checked.
- On the map an unchecked one looks like any other that is not open yet.

Do not commit scans or pages of the handbook or any other school book.

## Designs

`docs/design/*.dc.html` are mock sources, for reading: colours, sizes, robot shapes, copy. They are not runnable on their own and not code to import. `Pocetak` = start, `Main` = lesson, `Home` = letters map, `BrojeviKarta` = numbers map, `Brojevi` = counting, `Nagrada` = reward, `Rijec` = magic word, `Timo` + `Moods` = robot. Font: Baloo 2.

## Build order

1. Project foundation
2. Stroke checker
3. Writing canvas
4. Lesson engine
5. Timo
6. Voice
7. Lesson screen with I, T, O; in parallel the start screen, both maps, number data and the counting screen
8. Test on the tablet, then tune
9. Letters A and M, then numbers 1-5 joined up, then the rest
