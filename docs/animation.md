# Animation: how things move, and why

For whoever adds or changes a movement. How the parts of the system are built is in [guide.md](guide.md), chapter 9; this is what makes a movement look good, what the system does by itself, and the plan.

## What was wrong

Every clip was well drawn, but the pictures were shown exactly as drawn, and that is stiff:

| What one saw                                                       | Why                                                                                      | What does it now                                                             |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Everything stops at the same moment, like a machine                | weapon, hand and thing went exactly to their keys, and the keys share their times        | `Follow`: everything has weight, runs over a little, settles                 |
| A clip that breaks into another one jerks                          | a mix of the old and the new picture over a tenth of a second forgets how fast it moved  | `Blend`: starts from where it is **and how fast it moves**                   |
| Hands jump by half a metre when a weapon is changed in the middle  | the hand changed what it goes by, and nothing took care of the difference                | the same `Blend` for every hand, whatever it goes by                         |
| A phone appears on the weapon and vanishes there                   | the thing was there from the first to the last moment of the clip                        | it is fetched from below the picture and put away there                      |
| What is broken off is gone at once                                 | nobody put it away                                                                       | `putBy()`: down with it first, then the hand is free                         |
| Phone and grenade are glued to the picture while one looks around  | only the weapon swayed                                                                   | the free hand hangs on the same body as the weapon                           |
| Statues: soldiers and hands that hold something do not move at all | no breath, no weight on one leg                                                          | `sway()`, breath, weight that goes from one leg to the other                 |
| Soldiers start, stop and turn as if on rails                       | the lean followed the speed directly                                                     | the trunk tips over and comes back, the weapon comes later                   |
| Arms twisted across the belly while a weapon hangs in front of it  | the supporting hand kept the turn it has behind the sight, and the elbow had to serve it | the hand moves around the barrel (`lay`, `steep`), elbows stay on their side |
| The head slides off the neck behind the sight                      | it was moved to the sight by up to 7 cm                                                  | the neck bends down to it, the weapon comes to meet the eye                  |
| A thumb that twists from button to button, fingers like plaster    | every button had its own turn of the thumb, only the thumb moved                         | one turn for all buttons, a bow in between, all fingers work                 |

## The layers

From the drawing to the picture, the same for the first person and for soldiers (also bots and the killcam, they are the same code):

1. **Clip** (`src/weapons/clips.js`): where things should be, and when. Data, no code. It is the clock of the game.
2. **Weight** (`Follow` in `src/motion.js`): a spring that is pulled along by its target at the speed of the target. It is only late where the target speeds up or slows down, so timing stays, and a hard stop becomes a small swing. Weapon: how heavy it is comes from `push` in `src/weapons/feel.js`, the same number as its recoil. The thing in the hand has its own, and its turn hangs a little behind the wrist.
3. **Answer:** the weapon gives way when the other hand swings, the chest goes on after the arm has stopped.
4. **Body:** walking, looking around, landing, breath. Everything that is held gets it.
5. **Transition** (`Blend`): whenever a hand goes by something else (`cut()`), the difference to where it was is carried over with its speed and dies away. A long way takes longer, because an arm only pulls so hard (`PULL`).
6. **Joints** (`src/rig.js`): last word. A hand that asks too much gives way, gradually.

Contacts are safe: a hand on the weapon is worked out from where the weapon is after all this, a thumb from where the phone is. So layers 2 to 4 may move weapon and phone as they like, nothing slips.

## Rules for a movement

- **Three parts:** getting ready (a little against the direction, slow), the thing itself (fast, `i`), following through (past the end, `o`). A throw without the first and the last part is a twitch.
- **Not everything at once.** The big moves first: hips, chest, arm, hand, fingers. Between the key of the weapon and that of the hand at least 3 % of the clip.
- **No key twice in a row with the same place** unless something presses against something. Even who reads a phone moves it; the test calls 0.3 s without any movement frozen.
- **Lengths:** what one needs in a fight is short, what one is shown takes its time.

  | What                                 | Seconds                                                 |
  | ------------------------------------ | ------------------------------------------------------- |
  | A blow                               | 0.45, hits at a third                                   |
  | A throw after letting go of the key  | 0.15 until it flies, 0.5 in all                         |
  | Getting a grenade ready              | 0.85                                                    |
  | Calling a streak with a device       | 2 to 2.5, the call at 60 %                              |
  | Something put down, thrown or poured | 1.4 to 1.6                                              |
  | From the pocket into the picture     | 0.3 to 0.4, first key at the belt, second with ease `s` |
  | Putting away                         | 0.2                                                     |

- **First and last key of what is held are at the belt** (`y` at -0.5 or lower, big things -0.6), the last one exactly at `back`. From there the hand goes home by itself; do not draw that.
- **The moment of contact is a key**, and its sound, knock (`k`) and event have the same time.
- **Never fix a jump by hand.** If something jumps, something changes what it goes by without `cut()`.

## Adding something

1. The thing in the hand: one line in `CARRY`, then `node grips.mjs <name>`.
2. The clip: `cam` moves the thing; keys as above; `gun` is lowered and turned a little out of the way.
3. Only if the whole body takes part: a line in `ARM` (`src/avatar/action.js`).
4. `node test/motion.mjs` (jumps, frozen things, things that pop up), `node test/hands.mjs`, `node test/avatar.mjs`, then one look: `node test/hands.mjs out.jpg <clip> m4`.

Weight, transitions, breath, putting away and the soldier come by themselves.

## Plan

- [x] One description of how a thing is held, joints that hold for everybody (`CARRY`, `src/rig.js`)
- [x] Weight, transitions and life for first person and soldiers (`src/motion.js`)
- [x] Things are fetched and put away, also when they are broken off
- [x] Throwing: ready, whip, follow through; the soldier throws with hips and chest
- [x] A test for everything that jumps, freezes or pops up (`test/motion.mjs`)
- [x] Ground slam with the stick grenade: up over the head, down with the whole body
- [x] Reloads: the weapon gives way under the hand that works on it, whatever the clip says (`weigh()`)
- [x] No twisted arms in any pose that is held, a head that stays on its neck, fingers that work a phone (`EASY` in `test/_avatar-page.js`)
- [x] Soldiers push off with the feet behind the body, brake with the feet in front of it and give at the knees (`tip` in `src/avatar.js`)
