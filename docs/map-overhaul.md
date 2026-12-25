# Eine Map nach Vorlage überarbeiten

So sind Quarry, Citadel, Orbit und Depot entstanden (Commit `e4c179c`), mit Vorlagen von ChatGPT. Die übrigen elf hat Claude am 25.12.2026
nach denselben Regeln ohne Vorlagen überarbeitet, dann fallen die Schritte 2 und 3 weg. Beides geht, auch bei neuen Maps.

Kurz: Screenshot aus dem Spiel, ChatGPT malt ihn über, die Ideen daraus werden in Code nachgebaut, am Ende Vergleichsbild.
Am besten drei oder vier Maps pro Runde. Simon schaut sich das Ergebnis an, bevor die nächste Runde beginnt.

## Tabu

- **Layout, Deckungen und Laufwege bleiben.** Weicht das Bild vom Spiel ab, gilt das Spiel. ChatGPT verschiebt immer etwas.
- **Keine neue Deckung.** Kisten, Kübel und Ähnliches aus dem Bild weglassen. Neue Teile sind nur sichtbar (`solid: false`) oder außer Reichweite.
  Was man im Weg stehen sieht, darf aber nie ohne Kollision sein, und unsichtbare Wände gibt es nicht.
- **Gegner bleiben gut sichtbar.** Große Flächen ruhig halten, keine dunkelgrauen Wände.
- **Wenig und geordnet.** Ein Wahrzeichen und eine Akzentfarbe pro Map. Nichts zufällig verteilen.
- **Planeten am Himmel bleiben**, wo es sie gibt.
- **Andere Maps ändern sich nicht nebenbei.** Vor Änderungen an gemeinsamen Teilen (`surfaces.js`, `parts.js`, `backdrop.js`) nachsehen, wer sie benutzt.

## 1. Screenshots machen

    npm run dev
    node test/world.mjs bazaar view

Das Bild (1280 × 720) liegt danach in `/tmp/w_bazaar_0.jpg`. `view` ist die Kamera des Map-Bildes aus `src/maps/bazaar.js`.
Zeigt sie zu wenig, eine eigene angeben: `"x,y,z/blickx,blicky,blickz"`. Gut ist ein Blick von schräg oben, auf dem Mitte, Rand und Himmel zu sehen sind.

**Kamera notieren und das Bild als „vorher“ aufheben.** Für das Vergleichsbild braucht es später genau dieselbe Kamera.
Bei Quarry war sie nicht notiert, deshalb zeigen Vorlage und Vergleichsbild dort verschiedene Ecken.

## 2. ChatGPT beauftragen

Die Screenshots anhängen und diesen Prompt schicken. Nur der erste Absatz wird angepasst: Anzahl, Namen und eine kurze Beschreibung je Map.

```text
You are the environment artist for a browser first-person shooter. The attached pictures are four real screenshots of maps that still look too empty and too plain: Quarry (white marble pit), Citadel (marble fortress in the clouds), Orbit (space station above a giant ringed planet) and Depot (container yard).

Create 4 separate images, one per map, 16:9: a paint-over of the screenshot that shows how the same place could look at its best.

Must stay exactly the same: camera, perspective, and the position and size of every wall, floor, stair, bridge and piece of cover. The layout is balanced for gameplay and will not change.

May change: materials and their pattern, colour accents, light and shadow, sky and distant background, trims and edges on walls, decoration on walls or outside the area where players walk, and small props that nobody could mistake for cover.

Goals: every map gets one clear landmark and one accent colour, large areas get some rhythm without becoming noisy, and enemies in dark grey stay easy to see in front of every wall.

Style: the clean, slightly stylized look of the screenshots. Everything gets rebuilt from simple 3D shapes and tiling materials in code. No people, no weapons, no text, no user interface.

After each image, list in at most 6 short bullet points what you changed.
```

Die Bilder als `1.png`, `2.png` … speichern, die Stichpunkte als `notes.txt`. Beides zusammen an Claude geben.

## 3. Bilder auswerten

Vorlage und Screenshot nebeneinander ansehen und pro Map aufschreiben:

1. **Wahrzeichen:** Was ist es, und wo passt es hin, ohne im Weg zu stehen?
2. **Akzentfarbe:** Welche, und an welchen Kanten taucht sie auf?
3. **Material:** Welche Fläche bekommt welches Muster, wie groß sind die Platten?
4. **Licht und Himmel:** Sonne, Farbe, Dunst, Horizont, Lampen.
5. **Weglassen:** Was wäre neue Deckung, was steht anders als im Spiel?

Was die ersten vier Maps bekommen haben:

| Map     | Wahrzeichen                     | Akzent                                | Dazu                                                                | Weggelassen            |
| ------- | ------------------------------- | ------------------------------------- | ------------------------------------------------------------------- | ---------------------- |
| Quarry  | Portalkran mit Marmorblock      | Türkis an Terrassen, Blöcken, Treppen | breitere Fugen, Wasser mit Lichtnetz, Lampen, schräge Streifen      | Kisten an der Rückwand |
| Citadel | leuchtender Ring                | Gold, dazu Rot                        | Marmor, Spitzbogen-Rahmen, Ranken, Inseln mit Wasserfällen          | Pflanzkübel            |
| Orbit   | Ringplanet vor dunklerem Himmel | Cyan als Lichtleisten                 | große Bodenplatten, warme Türlampen                                 | zusätzliche Monde      |
| Depot   | Hafenkräne hinter der Mauer     | Orange an Toren, Wänden, Boden        | Container mit Ecken und Rippen, Rohre, flache Lampen, wärmere Sonne | nichts                 |

## 4. Umsetzen

Von groß nach klein, dann stimmt das Bild früh:

1. **`theme` der Map** (`src/maps/<id>.js`): Sonne, Himmel, Dunst, `pal` (Farben), `tex` (Muster), `metal`, `albedo`. Das macht den größten Unterschied.
2. **Hintergrund:** `land` in `src/backdrop.js`. Einzelne Teile lassen sich mit `tint` färben. Eine neue Landschaft bekommt einen eigenen Namen
   (so entstanden `gardens` und `harbour`), damit andere Maps gleich bleiben.
   Zum Lichtstandard gehören bei jeder Map warme Sonne gegen kühlen Schatten, `sky.puffs` (Wolken), `fog.haze` (Dunst) und `grade` (Farbstimmung).
   `sunCol` liegt im Freien bei etwa 2,7 bis 3,1 im Rotwert, bei weißem Stein bei 2.
3. **Kanten und Streifen** im Material `accent`.
4. **Wahrzeichen**, dann erst Kleinteile.

Fertige Bausteine:

| Baustein                                 | Wofür                                                                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Material `accent`                        | gemalte Linien, Rahmen, Bänder                                                                                               |
| Material `lamp` (`lampCol`)              | warmes Licht über Türen und an Wänden                                                                                        |
| Material `glow` (`glowCol`)              | Leuchtfarbe der Map, Lichtleisten                                                                                            |
| `paint`                                  | gemalte Fläche auf Boden oder Wand                                                                                           |
| `slash`                                  | schräger Streifen auf einer Wand                                                                                             |
| `sconce`                                 | flache Wandlampe                                                                                                             |
| `creeper`, `bush`                        | Ranke und Busch, Farbe über `leaf`, mit `mat` über ein anderes Material                                                      |
| `palm`, `fir`, `spruce`, `tree`          | Palme, verschneite Tanne, leichte Fichte für ganze Wälder, Laubbaum (Krone über `mat`)                                       |
| `gable`                                  | Satteldach mit Giebeln, First in beide Richtungen                                                                            |
| `bluff`                                  | Felswand rund um die Map, an der niemand hochkommt                                                                           |
| `bars`                                   | Fenstergitter: Licht, Schüsse und Granaten gehen durch, Spieler nicht                                                        |
| `rope`, `bunting`                        | durchhängendes Seil, an dem etwas hängen kann (Lampen, Wäsche), und Wimpelkette                                              |
| `pool`, `fall`                           | Wasser zum Durchwaten und Wasserfall, Schaum am Ufer kommt von selbst                                                        |
| `drift` im `theme`                       | Partikel in der Luft, Arten in `DRIFT` (`src/drift.js`): Staub, Sand, Pollen, Blätter, Schnee, Gischt, Funken, Eis, Konfetti |
| `grows` in `MATERIALS`                   | Gras und Blätter wachsen von selbst auf `grass` und `leaves`, darunter liegt Laub                                            |
| `grade` im `theme`                       | Farbe der dunklen (`lo`) und hellen (`hi`) Bildteile                                                                         |
| `fog.haze`, `fog.shafts`                 | Dunst pro Meter und Sonnenstrahlen, Strahlen höchstens 0,01, sonst sieht man ihr Muster                                      |
| Muster `marble`, `deck`, `pool`, `books`, `straw` | Marmor, große Metallplatten, Wasser mit Lichtnetz, Bücherreihen (jede 0,5 m hoch, Bretter auf Vielfache davon legen), Stroh und Säcke |
| Material `paint4`                        | freier Platz für eine weitere Farbe                                                                                          |
| `twin` in der Map, `only` am Teil        | andere Farben oder Teile in der gedrehten Hälfte, damit man weiß, wo man ist                                                 |

`paint`, `slash`, `sconce`, `creeper` und die Pflanzen und Seile stehen in `src/maps/parts.js`, die Muster in `src/surfaces.js`.
Was zwei Maps brauchen, gehört dorthin und nicht in die Map.

Dabei gelernt:

- Farben wirken im Spiel viel heller als ihre Zahlen. Weißer Stein liegt bei etwa 0,5 bis 0,6, sonst überstrahlt er. Die Vorlage nicht mit der Pipette übernehmen.
- Viele Lichtleisten färben beim Berechnen die ganze Map ein. Dann `lamps` senken (Orbit: 0,12).
- Weniger Dunst (`fog.density`), sonst verschwindet der neue Hintergrund.
- Ein helles Wahrzeichen braucht Himmel hinter sich. In Quarry ist deshalb die unerreichbare Wand hinter dem Kran niedriger.
- Was in Reichweite auf dem Weg steht, braucht Kollision. Seile, Wimpel und Lampenketten hängen mindestens drei Meter über dem höchsten Platz, auf dem man stehen kann.
- Das Material `facade` leuchtet nur mit dem Muster `facade`, für Dächer oder Rinde darf man es also nehmen.
- Laub aus einzelnen Blättern bauen (`creeper`). Verformte Kugeln sehen aus der Nähe wie Stoff aus.

## 5. Licht berechnen und prüfen

    node bake.mjs bazaar 40      # schnell, zum Ausprobieren
    node bake.mjs bazaar 160     # endgültig, nach der letzten Änderung an Form, Farbe oder Licht
    npm run dev

Screenshots mit der Kamera aus Schritt 1, dazu mindestens drei auf Augenhöhe (Boden + 1,7 m): Wahrzeichen, ein Innenraum oder Durchgang, eine Wand aus der Nähe.

    node test/world.mjs bazaar view "0,1.7,12/0,2,0"

Danach die Prüfungen für jede geänderte Map:

    node test/flights.mjs bazaar     # Treppen laufen sich frei
    node test/overlap.mjs bazaar     # keine Blöcke ineinander
    node test/hanging.mjs bazaar     # keine Säule, die kurz vor dem Dach endet
    node test/zfight.mjs bazaar      # keine flackernden Flächen
    node test/nav.mjs bazaar         # Bots finden alle Wege, "all good"
    node test/climb.mjs bazaar       # niemand bleibt stecken, "stuck 0"
    node test/bots.mjs ffa 3 1 bazaar
    npm test

`view` der Map prüfen: Das Bild auf der Map-Karte soll das Wahrzeichen zeigen. Wurden gemeinsame Teile geändert, auch eine unveränderte Map ansehen, die sie benutzt.

## 6. Vergleichsbild und veröffentlichen

    node test/compare.mjs vergleich.jpg 3 vorher.jpg 1.png /tmp/w_bazaar_0.jpg

Eine Zeile pro Map: vorher, Vorlage, jetzt. Weitere Maps einfach hinten anhängen, immer drei Bilder.

Dann direkt auf `main` pushen, das stellt die Seite live. Simon bekommt das Vergleichsbild, pro Map einen Satz und eine ehrliche Liste, was weggelassen wurde oder noch fehlt.

## Fertig, wenn

- [ ] Wahrzeichen und Akzentfarbe sind auf den ersten Blick zu erkennen
- [ ] Layout, Deckungen und Laufwege sind unverändert
- [ ] Licht mit 160 berechnet, alle Prüfungen bestanden
- [ ] Vergleichsbild gezeigt und live
