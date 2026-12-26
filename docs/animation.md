# Animation: how things move, and why

For whoever adds or changes a movement. How the parts of the system are built is in [guide.md](guide.md), chapter 9; this is what makes a movement look good and what the system does by itself.

## What makes it look alive

A picture shown exactly as it was drawn is stiff. Each of these is taken care of once, for every clip:

| What one should see                                         | What does it                                                                            |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Nothing stops dead or all at the same moment                | `Follow`: everything has weight, runs over a little and settles                         |
| One clip turns into another without a jerk                  | `Blend`: starts from where something is **and how fast it moves**                       |
| Hands never jump, also when a weapon is changed in between  | the same `Blend` for every hand, whatever it goes by                                    |
| A phone comes from somewhere and goes somewhere             | it is fetched from below the picture and put away there                                 |
| What is broken off is put away first                        | `putBy()`: down with it, then the hand is free                                          |
| What is held moves along while one looks around             | the free hand hangs on the same body as the weapon                                      |
| Nobody who stands still is a statue                         | `sway()`, breath, weight that goes from one leg to the other                            |
| Soldiers push off, brake and turn with their weight         | the trunk tips over and comes back, the weapon comes later                              |
| Arms are never twisted across the belly                     | the supporting hand moves around the barrel (`lay`, `steep`), elbows stay on their side |
| Taking aim takes the whole body                             | `AIM`: knees, stock, muzzle and head one after the other, each with its weight          |
| Wrists are nearly straight                                  | the grip is turned to the forearm, not the wrist to the grip                            |
| The neck stays calm behind the sight                        | the weapon comes up to the eye, the head only leans over a little                       |
| A thumb goes from button to button and the hand works along | one turn of the thumb for all buttons, a bow in between, all fingers press against it   |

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
  | A plate for the vest                 | `PLATES.time`, sticks halfway, clicks at 80 %           |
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
