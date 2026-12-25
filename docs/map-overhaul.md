# Giving a map its look

How the 20 maps got theirs, and how to do it for a new one or redo an old one. Quarry, Citadel, Orbit and Depot came from paint-overs by ChatGPT
(commit `e4c179c`); the others were done by Claude after the same rules without them, then steps 2 and 3 fall away. Both work.
How a map is built and what its file contains: [guide.md](guide.md).

In short: a screenshot from the game, ChatGPT paints over it, the ideas are rebuilt in code, a comparison picture at the end.
Three or four maps per round at most. Simon looks at the result before the next round starts.

## Never

- **Layout, cover and ways stay.** Where the picture differs from the game, the game is right. ChatGPT always moves something.
- **No new cover.** Leave out crates, planters and the like from the picture. New parts are only visible (`solid: false`) or out of reach.
  But what one sees standing in the way must never be without collision, and there are no invisible walls.
- **Enemies stay easy to see.** Keep large areas calm, no dark grey walls.
- **Little and in order.** One landmark and one accent colour per map. Nothing scattered at random, see [Furnishing](guide.md#furnishing).
- **Planets in the sky stay** where there are some.
- **Other maps do not change along the way.** Before changing shared parts (`surfaces.js`, `parts.js`, `backdrop.js`), look up who uses them.

## 1. Take screenshots

    npm run dev
    node test/world.mjs bazaar view

The picture (1280 × 720) is then in `/tmp/w_bazaar_0.jpg`. `view` is the camera of the map card from `src/maps/bazaar.js`.
If it shows too little, give your own: `"x,y,z/lookx,looky,lookz"`. A view from above at a slant is good, with centre, edge and sky in it.

**Write the camera down and keep the picture as "before".** The comparison needs exactly the same camera.
For Quarry it was not written down, so paint-over and comparison show different corners there.

## 2. Ask ChatGPT

Attach the screenshots and send this prompt. Only the first paragraph changes: number, names and a short description per map.

```text
You are the environment artist for a browser first-person shooter. The attached pictures are four real screenshots of maps that still look too empty and too plain: Quarry (white marble pit), Citadel (marble fortress in the clouds), Orbit (space station above a giant ringed planet) and Depot (container yard).

Create 4 separate images, one per map, 16:9: a paint-over of the screenshot that shows how the same place could look at its best.

Must stay exactly the same: camera, perspective, and the position and size of every wall, floor, stair, bridge and piece of cover. The layout is balanced for gameplay and will not change.

May change: materials and their pattern, colour accents, light and shadow, sky and distant background, trims and edges on walls, decoration on walls or outside the area where players walk, and small props that nobody could mistake for cover.

Goals: every map gets one clear landmark and one accent colour, large areas get some rhythm without becoming noisy, and enemies in dark grey stay easy to see in front of every wall.

Style: the clean, slightly stylized look of the screenshots. Everything gets rebuilt from simple 3D shapes and tiling materials in code. No people, no weapons, no text, no user interface.

After each image, list in at most 6 short bullet points what you changed.
```

Save the pictures as `1.png`, `2.png` … and the bullet points as `notes.txt`. Give both to Claude.

## 3. Read the pictures

Look at paint-over and screenshot side by side and write down for each map:

1. **Landmark:** what is it, and where does it fit without being in the way?
2. **Accent colour:** which one, and on which edges does it appear?
3. **Material:** which area gets which pattern, how big are the slabs?
4. **Light and sky:** sun, colour, haze, horizon, lamps.
5. **Leave out:** what would be new cover, what stands elsewhere in the game?

What the first four maps got:

| Map     | Landmark                       | Accent                                | Also                                                            | Left out                |
| ------- | ------------------------------ | ------------------------------------- | --------------------------------------------------------------- | ----------------------- |
| Quarry  | gantry crane with marble block | turquoise on terraces, blocks, stairs | wider joints, water with a net of light, lamps, slanted stripes | crates at the back wall |
| Citadel | glowing ring                   | gold, with red                        | marble, pointed arches, creepers, islands with waterfalls       | planters                |
| Orbit   | ringed planet on a darker sky  | cyan as light strips                  | large floor plates, warm door lamps                             | additional moons        |
| Depot   | harbour cranes behind the wall | orange on gates, walls, ground        | containers with corners and ribs, pipes, flat lamps, warmer sun | nothing                 |

## 4. Build

From large to small, then the picture is right early:

1. **`theme` of the map** (`src/maps/<id>.js`): sun, sky, haze, `pal` (colours), `tex` (patterns), `metal`, `albedo`. This makes the biggest difference.
2. **Background:** `land` in `src/backdrop.js`. Single parts take a colour with `tint`. A new landscape gets a name of its own
   (that is how `gardens` and `harbour` came about), so that other maps stay the same.
   The light standard for every map is warm sun against cool shadow, `sky.puffs` (clouds), `fog.haze` and `grade` (colour mood).
   Outdoors the red value of `sunCol` is about 2.7 to 3.1, with white stone 2.
3. **Edges and stripes** in the material `accent`.
4. **Landmark**, and only then small parts.

Finished building blocks:

| Block                                               | For                                                                                                                                       |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Material `accent`                                   | painted lines, frames, bands                                                                                                              |
| Material `lamp` (`lampCol`)                         | warm light above doors and on walls                                                                                                       |
| Material `glow` (`glowCol`)                         | the glowing colour of the map, light strips                                                                                               |
| `paint`                                             | painted area on ground or wall                                                                                                            |
| `slash`                                             | slanted stripe on a wall                                                                                                                  |
| `sconce`                                            | flat wall lamp                                                                                                                            |
| `creeper`, `bush`                                   | creeper and bush, colour from `leaf`, or another material with `mat`                                                                      |
| `palm`, `fir`, `spruce`, `tree`                     | palm, snowy fir, light spruce for whole forests, broadleaf tree (crown with `mat`)                                                        |
| `gable`                                             | saddle roof with gables, ridge in either direction                                                                                        |
| `bluff`                                             | rock face around the map that nobody can climb                                                                                            |
| `bars`                                              | window bars: light, shots and grenades pass, players do not                                                                               |
| `rope`, `bunting`                                   | sagging rope that can carry things (lamps, washing), and bunting                                                                          |
| `pool`, `fall`                                      | water to wade through and a waterfall, foam at the bank comes by itself                                                                   |
| `drift` in the `theme`                              | particles in the air, kinds in `DRIFT` (`src/drift.js`): dust, sand, pollen, leaves, snow, spray, sparks, ice, confetti                   |
| `grows` in `MATERIALS`                              | grass and leaves grow by themselves on `grass` and `leaves`, with fallen leaves below                                                     |
| `grade` in the `theme`                              | colour of the dark (`lo`) and bright (`hi`) parts of the picture                                                                          |
| `fog.haze`, `fog.shafts`                            | haze per metre and sun shafts; shafts 0.01 at most, else their pattern shows                                                              |
| Patterns `marble`, `deck`, `pool`, `books`, `straw` | marble, large metal plates, water with a net of light, rows of books (each 0.5 m high, put shelves at multiples of that), straw and sacks |
| Material `paint4`                                   | free for one more colour                                                                                                                  |
| `twin` in the map, `only` on a part                 | other colours or parts in the turned half, so that one knows where one is                                                                 |

`paint`, `slash`, `sconce`, `creeper`, the plants and ropes are in `src/maps/parts.js`, the patterns in `src/surfaces.js`.
What two maps need belongs there and not in the map.

Learned along the way:

- Colours look much brighter in the game than their numbers. White stone is at about 0.5 to 0.6, else it burns out. Do not pick colours from the paint-over.
- Many light strips tint the whole map when it is baked. Then lower `lamps` (Orbit: 0.12).
- Less haze (`fog.density`), else the new background disappears.
- A bright landmark needs sky behind it. That is why the unreachable wall behind the crane on Quarry is lower.
- What stands within reach on a way needs collision. Ropes, bunting and chains of lamps hang at least three metres above the highest place one can stand on.
- The material `facade` only glows with the pattern `facade`, so it can be used for roofs or bark.
- Build foliage from single leaves (`creeper`). Deformed spheres look like cloth from close by.

## 5. Bake the light and check

    node bake.mjs bazaar 40      # quick, for trying things out
    node bake.mjs bazaar 160     # final, after the last change to shape, colour or light
    npm run dev

Screenshots with the camera from step 1, and at least three at eye level (ground + 1.7 m): landmark, a room or passage, a wall from close by.

    node test/world.mjs bazaar view "0,1.7,12/0,2,0"

Then the checks for every map that changed:

    node test/flights.mjs bazaar     # stairs can be walked freely
    node test/overlap.mjs bazaar     # no blocks inside each other
    node test/hanging.mjs bazaar     # no column that ends just below the roof
    node test/zfight.mjs bazaar      # no flickering faces
    node test/nav.mjs bazaar         # bots find all ways, "all good"
    node test/climb.mjs bazaar       # nobody gets stuck, "stuck 0"
    node test/bots.mjs ffa 3 1 bazaar
    npm test

Check the `view` of the map: the picture on the map card should show the landmark. If shared parts changed, also look at an unchanged map that uses them.

## 6. Comparison and going live

    node test/compare.mjs comparison.jpg 3 before.jpg 1.png /tmp/w_bazaar_0.jpg

One row per map: before, paint-over, now. Add further maps at the end, always three pictures.

Then push straight to `main`, that puts it live. Simon gets the comparison, one sentence per map and an honest list of what was left out or is still missing.

## Done when

- [ ] landmark and accent colour can be told at first glance
- [ ] layout, cover and ways are unchanged
- [ ] light baked with 160, all checks passed
- [ ] comparison shown and live
