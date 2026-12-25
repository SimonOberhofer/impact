# TODO und Ideen

Hier sammeln Simon und Claude, was noch zu tun ist, auch spontane Ideen.

- **Neue Idee:** einfach unter „Eingang“ schreiben, ein Stichwort reicht. Oder Claude im Chat sagen, dann trägt Claude sie ein.
- **Offen:** hat Simon sich gewünscht. Was weiter oben steht, ist eher dran.
- **Lose Ideen:** spontane Sammlung, noch nichts davon ist entschieden.
- **Vorschläge:** Ideen von Claude, die Simon noch nicht bestätigt hat. Sagt Simon ja, wandern sie nach „Offen“, sagt er nein, fliegen sie raus.
- **Erledigt:** Haken setzen und mit Datum nach unten verschieben.

Ein Punkt auf dieser Liste ist noch kein Auftrag. Gebaut wird er erst, wenn Simon es sagt.

## Eingang

Gerade leer.

## Offen

**Updates** dürfen jederzeit live gehen, auch während Simon mit Freunden spielt.

**Regel fürs Testen:** Einzelne Features werden mit automatischen Tests geprüft, also mit Skripten und Testcode. Von Hand und mit Bildern wird erst einmal nach jedem großen Paket getestet. Keine doppelten Tests, das spart Tokens.

**Regel für alle neuen Sounds:** zuerst öffentliche, frei nutzbare echte Aufnahmen suchen (am besten CC0). Findet sich nichts Gutes, bleibt der Sound offen und kommt mit fertigem Prompt in den Abschnitt [Sounds für ChatGPT](#sounds-für-chatgpt), Simon erzeugt ihn dann. Lieber offen lassen als ein schlechter Sound.

**Nicht geplant:** weiterer Aufwand für Controller, Tutorials oder Einstiegshinweise. Gespielt wird mit Tastatur und Maus.

### Übergabe an das nächste Paket

Stand nach dem letzten Paket der Reihe, dem Durchgang durch das ganze Spiel (25.12.2026). Alle acht Pakete aus der [Reihenfolge](#reihenfolge) sind fertig. Es gibt 9 Modi, 6 Granaten, 9 Streaks, 17 Waffen und 20 Maps. Nicht gebaut sind die Gadgets auf Taste X, der Relay-Server und die Skins, die wollte Simon noch nicht.

**Was sich beim Durchgang geändert hat und was man wissen muss**

- **Schatten (`src/shade.js`):** Der Schatten der Map wird einmal gezeichnet und behalten, danach nur noch dort neu, wo sich etwas bewegt. Darum gehört alles, was fest steht, in `World.group`, und alles, was sich bewegt und Schatten wirft, direkt in die Szene.
- **Sounds in der Release:** `build.mjs` packt jede `*.bake.js` in `src/audio` von selbst ein und bricht ab, wenn eine fehlt. Vorher fehlte die mit Molotow, Feuer, Rauch und Blendgranate, sie klangen live kaputt und nur in der Testversion richtig. Nach neuen Sounds darum immer auch `npm run build` und `test/release.mjs`.
- **Sounds aus freien Aufnahmen (`src/audio/found.js`):** Die Aufnahmen, ihre Herkunft und `mix.py`, das daraus die fertigen Sounds macht, liegen im Projektordner unter `sounds/aufnahmen-cc0/found`. Danach `node recordings.mjs <…/aufnahmen-cc0> found`. Von OpenGameArt und BigSoundBank lädt Claude nichts, beide möchten das nicht. Freie Sounds kommen aus npm- und Ubuntu-Paketen mit Lizenz pro Datei.
- **Feuer (`src/blaze.js`):** Alle Flammen haben dieselben Farben (`GLOW`) und dasselbe Rauschbild. Etwas, das in der Hand oder an einem Modell brennt, bekommt `flameMesh(Höhe, Farbe)`, ein Feuerball ist `fx.fire()`, verspritztes Benzin und Scherben sind `drops` und `shards` in `BOOMS`. Was in `AREAS` liegt, zeichnet nur noch `showAreas()`, auch in der Killcam.
- **Tasten (`src/keys.js`):** Die Standardbelegung folgt Call of Duty am PC, Taste X bleibt für die Gadgets frei. Wer eine Standardtaste ändert, erhöht `KEYSET` und trägt die alte Taste in `BEFORE` ein, dann ziehen gespeicherte Belegungen von selbst um.
- **Acht Plätze** stehen als `SEATS` in `src/game/player.js`, das schnelle Nachladen nach einem Kopfschuss als `QUICK` in `src/weapons/data.js`.

**Einen neuen Modus bauen**

- **Zahlen:** ein Eintrag in `MODES` (`src/game/player.js`). `point: true` heißt, jeder Kill oder jedes Einsammeln ist ein Punkt (für „Match point“), `sides` Seiten statt Teams mit eigenen `names`, `rounds` Runden ohne Respawn.
- **Regeln:** eine Datei in `src/game/rules/`, eingetragen in `src/game/rules.js`. Dort steht oben, welche Haken es gibt. Kein anderer Code fragt nach dem Namen des Modus.
- **Zustand:** `this.ms`, geändert nur mit `say({ … })` beim Host. Er kommt von selbst bei allen an, auch bei Nachzüglern und beim nächsten Host. Was nur der Host weiß, setzt `resume()` nach einem Hostwechsel neu.
- **Besondere Spieler:** eine Zeile in `ROLES` (`src/game/roles.js`) mit Tempo, Größe, Ausrüstung und Zähigkeit.
- **Zufall:** `from` ist die kleinste Zahl von Köpfen, `room` die Größe, die eine Map haben muss (`src/game/vote.js`).
- **Match-Ende:** `checkEnd(byKill)` in `src/game/host.js`. `byKill` nur setzen, wenn wirklich ein Kill das Match beendet, dann gibt es einen Final Kill.

**Eine neue Granate bauen**

- Eine Zeile in `THROWS`, eine in `BLAST` und, wenn etwas liegen bleibt, eine in `AREAS` (`src/weapons/data.js`), dazu das Modell in `src/weapons/throwables.js`, ein Symbol in `src/ui/icons.js`, Aussehen und Ton in `BOOMS` (`src/weapons/feel.js`). Bots werfen sie dann von selbst (`src/botarm.js`). Wie oft sie überhaupt an etwas denken, das fliegt, egal ob geworfen oder abgefeuert, steht dort als `KEEN`, wie weit sie danebenliegen als `MISS`. Beides gilt auch für jede neue Waffe mit `shot`.
- **Abprallen:** Was `bounce` hat, prallt auch von Spielern ab und geht erst nach `fuse` hoch.
- **Sehen:** Ob jemand einen anderen sieht, sagt nur noch `inSight(a, b)` (`src/game/areas.js`), Rauch zählt dort mit. Nicht `col.los` nehmen, außer es geht wirklich nur um Wände.
- **Awards:** ein neuer Titel ist eine Zeile in `AWARDS` (`src/game/awards.js`), gezählt wird in `COUNT` darunter.

**Etwas Neues in die Hand geben**

- **Einmal beschreiben:** Eine Zeile in `CARRY` (`src/weapons/carry.js`): wo die Faust zugreift, wohin der Daumen zeigt, auf welcher Seite die Handfläche liegt, bei Bedarf der Knopf für den Daumen. Dann `node grips.mjs <Name>`, das legt Handfläche und Finger an das Modell. `node test/carry.mjs` prüft es, `node test/carry.mjs bild.jpg <Name>` zeigt es von allen Seiten. Nach einer Änderung am Modell genügt der Lauf von `grips.mjs`.
- **Clips sagen nur, was das Ding tut:** `cam` in `COMMON` bewegt den Gegenstand, nicht die Hand. Lauter Nullen heißt aufrecht und den Augen zugewandt. Hand, Handgelenk und Ellbogen folgen von selbst.
- **Tippen:** `press` in `CARRY` ist eine Liste von Stellen, `tap` im Clip sagt, wann der Daumen auf welcher ist: `[Zeit, gedrückt, Stelle]`. Der Bildschirm (`src/weapons/screens.js`) zeichnet seine Tasten genau dort und bekommt mit `touch`, wie oft schon getippt wurde. Die letzte Berührung ist der Ruf, `on` und `release` gehören auf dieselbe Zeit.
- **Gelenke:** `JOINTS` in `src/rig.js` sagt, wie weit Handgelenk, Unterarm, Ellbogen, Schulter, Hals und Rücken gehen. Das gilt für die eigene Sicht und für die Figur von außen, auch bei Bots und in der Killcam. Eine Waffe an der Hüfte gibt nach, wenn das Handgelenk nicht weiter kann, beim Zielen nicht.
- **Figur von außen:** Sie nimmt denselben Clip wie die eigene Sicht. Eine Zeile in `ARM` (`src/avatar/action.js`) braucht nur, was den ganzen Körper bewegt, wie Werfen und Schlagen.
- **Tests:** `test/hands.mjs` meldet Clips, die kein Arm kann, `test/avatar.mjs` jedes Gelenk der Figur, das zu weit geht.

**Mit Freunden ausprobieren (nur mit Bots und Skripten geprüft)**

- **Balance der neuen Sachen:** Bei Bots gewinnen die Überlebenden in Infection etwa 2 von 7 Runden. Stellschrauben sind `speed` und `tough` in `ROLES`, beim Colossus `tough` und `prize`.
- **Zurückwerfen:** Taste G innerhalb von knapp drei Metern (`CATCH`), alles mit `back: true` in `BLAST`, also Splitter-, Blend- und Rauchgranaten. Zu leicht oder zu schwer?
- **Bomb Squad:** 3,5 s legen, 5 s entschärfen, 35 s bis zur Explosion (oben in `src/game/rules/bomb.js`).
- **Leistung:** In Software gemessen kostet Rauch 1 %, mitten im Rauch 11 %, Feuer nichts Messbares.

**Neu für alle Maps**

- **Spawns in Zones:** Neben einem Punkt startet niemand mehr, die Regel steht als `ZONE` in `src/game/spawns.js`. Der eigene Punkt zählt weniger. Ein Modus mit wandernder Zone bekommt das von selbst, wenn seine Punkte in `zones` stehen.
- **Zufall:** `room: 8` in `MODES.zones` heißt, dass der Zufall Zones nur auf Maps für acht Spieler zieht. Von Hand geht jede Map.
- **Map laden:** `World.parts()`, `Nav.parts()` und `spots()` rechnen eine Map in kleinen Stücken aus (Generatoren mit `yield`), erst `enter()` tauscht sie aus. In Menüs macht `game.work()` pro Bild ein Stück, `setMap(id, true)`. Ein Match lädt weiter am Stück. Neue Rechenarbeit beim Laden braucht also auch ein `yield`.
- **Minimap:** `src/ui/radar.js` zeichnet den Grundriss des Stockwerks, auf dem man steht, in kleinen Stücken während der ersten Sekunden.

**Eine neue Map bauen**

- **Vorlage:** Am schnellsten geht es, eine ähnliche Map zu übernehmen: draußen Mill oder Highvale, in der Stadt Funfair, drinnen Foundry oder Library. Bausteine stehen in [docs/map-overhaul.md](docs/map-overhaul.md), Partikel sind eine Zeile `drift`.
- **Zwei Hälften:** Alles wird einmal gebaut und um 180 Grad gedreht wiederholt. `twin: { paint: 'paint2' }` gibt der zweiten Hälfte andere Farben, `only: 0` oder `only: 1` lässt ein Teil nur auf einer Seite stehen.
- **Größe:** höchstens 130000 Punkte, das prüft `test/nav.mjs`. `detail` über 1 spart Punkte, dünne Teile brauchen keine Fase (siehe `box` am Anfang von `build` in Mill).
- **Dächer:** Mit Doppelsprung kommt man 3 m hoch, vom Geländer im ersten Stock also auf fast jedes Dach. Der Rand der Map muss darüber liegen, `test/climb.mjs` muss „falls 0“ sagen.
- **Tiefer als der Boden:** Eine Grube braucht `low` in der Map, sonst finden Bots nicht hinein (Foundry).
- **Ton:** `sounds: 'suburb'` leiht den Hintergrund einer anderen Map. Liegt der eigene in `sound/<map>.mp3`, fällt die Zeile weg.
- **Menü und Podium:** Den Platz der Figuren sucht `src/spot.js` selbst, `podium` legt den fürs Podium fest (Highvale). `test/spot.mjs` prüft, dass dort nichts vor der Kamera hängt.
- **Gras:** Unter allem, was sichtbar auf der Wiese liegt, wächst von selbst nichts (`lids` in `src/flora.js`), auch wenn es nicht fest ist wie ein Weg. Das prüft `test/grass.mjs`.
- **Rinde und Stroh:** `bark` läuft bei liegenden Stämmen von selbst längs (`grain` in `MATERIALS`), für Ballen und Säcke gibt es `straw`.
- **Licht zuletzt berechnen:** `node bake.mjs <map> 160`, dauert knapp zwei Minuten.
- **Leistung:** Nur in Software gemessen, ohne echte Grafikkarte. Ein Bild dauert auf Mill 828 ms, auf Overgrowth 778, auf Citadel 632 und auf Northwatch 617, das sind 20 bis 27 % weniger als vor dem Durchgang. Der größte Rest auf Mill sind Flächen und Pflanzen. Auf echten Rechnern noch zu prüfen.

**Offene Randfälle**

- Wer erst während des Podiums beitritt, sieht bis zum nächsten Match nur die Map.
- Bild und Ablauf sind mit Skripten und Bildern geprüft, aber noch nicht von echten Spielern in einer Runde mit Freunden.
- Medaillen in Gold und Episch, der Vorspann vom Play of the Game, das Podium und fünf Maps haben noch keine eigenen Sounds, siehe [Sounds für ChatGPT](#sounds-für-chatgpt).

**Tests, die passen:** `test/finish.mjs` (Match-Ende, `pics` für Bilder), `test/lobby.mjs`, `test/layout.mjs`, `test/replay.mjs end`, `test/modes.mjs`, `test/goals.mjs` (Regeln der neuen Modi), `test/throws.mjs`, `test/pings.mjs`, `test/nav.mjs`, `test/spawns.mjs`, mit mehreren Browsern `test/mp.mjs`, `test/mpmodes.mjs`, `test/mpgoals.mjs`, `test/mpmaps.mjs` und `test/invite.mjs`.

**Aus Paket 4 für später**

- **Neue Streak:** Ein Clip in `COMMON` (`src/weapons/clips.js`) mit dem Namen der Streak und derselbe Name in `ACTS` (`src/game/acts.js`, 20 von 32 Plätzen belegt, nur anhängen). Bei `release` geht sie raus. Was sie vor Ort tut, steht in `PLACE`, `NOWHERE` und `OUT` (`src/local/streaks.js`), Geräte in `src/weapons/devices.js`. Wie die Hand das Gerät hält, ist eine Zeile in `CARRY`, siehe „Etwas Neues in die Hand geben“.
- **Minimap:** `planOf` in `src/weapons/screens.js` zeichnet schon jede Map von oben, aus den Wegen der Bots. Das Handy des UAV benutzt es.
- **Zweites Bild im Bild:** `R.inset` (`src/render.js`) rendert die Sicht einer anderen Kamera, bisher für die Drone. Dabei wird etwa halb so viel gezeichnet wie im normalen Bild, darum nur 15-mal pro Sekunde und nur kurz.
- **Schießstand** zum Ausprobieren: Map `range`, Regeln in `src/game/range.js`.

### Größere Maps

- [ ] **Noch mehr große Maps wie Highvale.** Die erste steht. Bevor eine zweite kommt, sollten Simon und seine Freunde auf Highvale gespielt haben: Sind die Wege zu lang, fehlt irgendwo Deckung?

Punkte mit 🗺️ brauchen größere Maps. Die kleinen Maps bleiben für Duelle und schnelle Runden sinnvoll (Ergänzung von Claude).

### Maps

- [ ] **Mehr Maps** (bisher 20), kleine bis mittelgroße, eher mittelgroß: verschachtelter, mit mehr Deckung und gutem Leveldesign
- [ ] **Mehr Leben auf den Maps:** zum Beispiel ein fahrender Zug auf Terminal, zerbrechendes Glas oder explosive Fässer
- [ ] **Map-Ereignisse:** einmal pro Match passiert etwas, zum Beispiel fällt auf Terminal der Strom aus oder auf Ferry kommt Seegang auf
  - Für diesen Punkt und „Mehr Leben auf den Maps“ gilt: nur einfach Umsetzbares wie der fahrende Zug, nicht übertreiben und nicht zu viel Arbeit hineinstecken.

### Waffen und Ausrüstung

- [ ] **Mehr Waffen** (bisher 17 mit RPG-7 und Messer)
- [ ] 🗺️ **Mehr Streaks** (bisher 9)
  - Die Stufen mit 3, 6 und 9 Kills bleiben, Menschen schaffen auch die großen.

### Modi

- [ ] **1-gegen-1-Turnier:** alle in der Lobby spielen kurze Duelle, die anderen schauen zu, bis einer übrig ist
- [ ] **Verrückte Runden:** optionale Modifikatoren in der Lobby, zum Beispiel wenig Schwerkraft, nur Kopfschüsse, alle mit Revolver oder doppeltes Tempo

### Im Match

- [ ] **Bots verbessern**, zum Beispiel mit Charakter: einer campt, einer rusht, einer wirft ständig Granaten
- [ ] **Dynamische Musik:** wird es am Ende knapp, zieht die Musik an

### Balancing

- [ ] **Balancing**, wichtig. Simon meldet sich dafür selbst, vorher nichts ändern. Insgesamt ist es schon recht gut.
  - [ ] Bots auf Normal töten manchmal mit einem Schuss. Noch zu prüfen: womit, zum Beispiel AWM, Granaten, M79 oder RPG. Bots werfen und schießen seit dem 25.12. viel seltener mit Explosivem, der Schaden ist gleich geblieben.
    - Nur aus `src/weapons/data.js` gelesen, nicht im Spiel geprüft: Bei 100 Leben und 100 Schild reicht ein Treffer mit AWM in den Kopf (300), RPG (290), Fusion Rifle mit allen sieben Bolzen (252), Messerstich in den Rücken (250), M79-Volltreffer (80 + 130) oder naher Splittergranate (205).

### Code und Engine

- [ ] **Leistung im Blick behalten**, vor allem bei neuen Effekten, ohne die Qualität zu senken. Zuerst suchen, was ohne sichtbaren Unterschied schneller geht.

### Später

- [ ] **Relay-Server für den Multiplayer:** Bei strengen Netzen kann der Beitritt scheitern, ein Relay würde das lösen. Kann laut Simon warten.
- [ ] **Skins für Waffen und Messer.** Problem: Das Spiel speichert alles nur im Browser, Freigeschaltetes wäre also schnell wieder weg. Mögliche Lösung: Standard-Skins, die von Anfang an für alle frei sind.

## Sounds für ChatGPT

Sounds, für die es keine gute freie Aufnahme gibt. Jeder bekommt eine Zeile mit Zweck, Länge und fertigem englischen Prompt. Simon erzeugt sie, Claude baut sie ein.

**Für die fünf Hintergründe gibt es echte Aufnahmen auf BigSoundBank**, alle CC0. Die Seite möchte nicht, dass eine KI die Dateien lädt, darum holt Simon sie: kostenloses [Konto](https://bigsoundbank.com/account/), die Sounds unten mit dem Herz merken, dann „Download favorites“ als WAV und das Zip in den Chat. Claude mischt daraus die Hintergründe. Wer lieber ChatGPT nimmt, nimmt den Prompt.

- **Highvale:** [Gebirgsbach](https://bigsoundbank.com/s2754.html), [Glocken einer Herde](https://bigsoundbank.com/s3220.html)
- **Mill:** [Wassermühle](https://bigsoundbank.com/s2768.html), [Wind in Bäumen](https://bigsoundbank.com/s0904.html), [Krähen](https://bigsoundbank.com/s3464.html)
- **Foundry:** [Metallfabrik](https://bigsoundbank.com/s0749.html), [Feuer in einem Kessel](https://bigsoundbank.com/s1127.html)
- **Library:** [Standuhr](https://bigsoundbank.com/s1567.html), [Waldrand mit Vögeln](https://bigsoundbank.com/s0905.html)
- **Funfair:** [Fahne im Wind](https://bigsoundbank.com/s1632.html), [Brummen von Neonröhren](https://bigsoundbank.com/s2118.html), [quietschende Schaukel](https://bigsoundbank.com/s1817.html) als Riesenrad weit weg

| Wofür                                                                                                                          | Länge              | Prompt                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seltene Medaille (Gold) rastet ein, zum Beispiel Triple Kill. Bisher der normale Medaillenton, höher gestellt.                 | 0,6 s              | A heavy polished metal badge snapping into place with a crisp solid click, followed at once by a short bright golden shimmer with two rising bell-like notes, confident and rewarding, game interface sound, clean, very short tail, no voice, no music                                                                                                                           |
| Epische Medaille rastet ein, zum Beispiel Collateral oder Penta Kill. Bisher der normale Medaillenton, noch höher gestellt.    | 1,0 s              | A massive metal emblem slamming into place with a deep punchy impact, then a bright metallic ring and a rising sparkling shimmer of three notes, powerful and triumphant, game interface sound, clean, short tail, no voice, no music                                                                                                                                             |
| Vorspann vom Play of the Game, der Spieler steht im Bild. Bisher ein tiefer Wusch.                                             | 2,0 s              | A short epic sports broadcast sting, one heavy low drum hit with a tight brass and synth stab, then a rising airy swell that ends in a clean cut, powerful and confident, modern shooter game, no voice, no melody, no long tail                                                                                                                                                  |
| Podium: Die besten drei stehen da, läuft im Hintergrund bis zum nächsten Match. Bisher nur die Musik für Sieg oder Niederlage. | 16 s, als Schleife | Calm confident electronic hip hop beat for a winners podium, 90 bpm, deep warm bass, sparse crisp drums, a dark simple synth motif, cool and relaxed swagger, no build-up, loops without a seam, instrumental, no voice                                                                                                                                                           |
| Hintergrund für Highvale: Bergdorf. Bisher der Hintergrund von Suburb.                                                         | 30 s, als Schleife | Background ambience of an alpine mountain village on a clear summer morning. A fast shallow brook, light wind in spruce trees, a few mountain birds, very rarely cowbells far away in the valley, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam                           |
| Hintergrund für Funfair: Jahrmarkt ohne Besucher. Bisher der Hintergrund von Bazaar.                                           | 30 s, als Schleife | Background ambience of an empty fairground in the evening. Light wind in striped canvas and bunting, a faint electric hum of many light bulbs, a big wheel creaking softly far away, evening birds, no organ and no melody, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam |
| Hintergrund für Foundry: Stahlwerk. Bisher der Hintergrund von Depot.                                                          | 30 s, als Schleife | Background ambience of a large steelworks hall. Deep steady furnace roar in the distance, low hum of machines, soft hiss of hot metal, wide reverberant room, very rarely a chain moving far away, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam                          |
| Hintergrund für Library: Bibliothek. Bisher der Hintergrund von Gallery.                                                       | 30 s, als Schleife | Background ambience of a large old library with a glass roof. Warm quiet room tone, a slow wall clock very far away, old wood settling now and then, faint garden birds through the windows, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam                                |
| Hintergrund für Mill: Wassermühle. Bisher der Hintergrund von Overgrowth.                                                      | 30 s, als Schleife | Background ambience of a watermill in an autumn forest. A steady brook, water dripping from a slow wooden wheel, wind in dry leaves, a few crows far away, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam                                                                  |

Der Sturz ins Wasser klingt jetzt wie das Gehen im Wasser.

## Lose Ideen

Spontan gesammelt, noch nichts davon ist entschieden.

- 🗺️ **Spezial-Gadgets auf Taste X**, wie in Call of Duty: ein Platz im Loadout für ein Gadget, das sich nach einiger Zeit wieder auflädt, so wie die Granate.
  - Von Simon:
    - Mine: an Türen oder auf den Boden, piept kurz, bevor sie hochgeht
  - Von Claude:
    - C4: werfen und selbst zünden, auch an Wänden
    - Mobile Deckung: kleine Schildwand, die ein paar Sekunden hält
    - Trophy System: fängt anfliegende Granaten und Raketen ab
    - Greifhaken: zieht dich schnell an Kanten und Dächer (macht viel Spaß, ist aber am schwersten fair zu bekommen)
    - Herzschlagsensor: zeigt kurz Gegner in deiner Nähe
    - Köder: macht Schussgeräusche und taucht auf dem Radar auf
    - Stim: heilt dich sofort ein Stück
    - Tragbares Jumppad: hinstellen, und das ganze Team kann springen

## Vorschläge von Claude

### Grafik, nächste Schritte

- **Auf echten Rechnern prüfen:** Bildrate auf Overgrowth, Citadel, Northwatch, Highvale und Library bei Simon und seinen Freunden (Zähler in den Settings). Ist eine Map zu langsam, zuerst weniger Blätter.
- **Gemessen auf Simons Rechner (RTX 3090, 2560 × 1440, High, 25.12.2026):** Ein Bild der leeren Map dauert 1,0 bis 1,4 ms, dünne Zierteile kosten nichts Messbares, alle Pflanzen zusammen höchstens 13 % (Mill). Simon will alle Details behalten. Falls es bei Freunden hakt: halb so viele Pflanzen auf Medium und Low, das bringt grob ein Zehntel.
- **Noch offen:** lokale Spiegelungen auf Metall und Wasser, sie spiegeln bisher nur den Himmel.
- **Bewusst nicht:** Raytracing, Bewegungsunschärfe, starke Tiefenunschärfe und TAA, weil es Gegner beim Bewegen unscharf macht. SSAO auch nicht, die Kontaktschatten aus `src/space.js` sehen ähnlich aus und kosten weniger.

### Aus der Spielkritik vom 24.12.2026

Das Wichtigste zuerst.

- **Handy:** Das Menü überlappt, und es gibt keine Touch-Steuerung.
- **Grund für „noch ein Match“:** Es fehlt einer, persönliche Rekorde könnten helfen.

### Rund ums Spiel

- **Leistung:** automatische Grafikeinstellung beim ersten Start für schwächere Rechner, besonders für die großen Maps.
- **Ladezeit:** Maps erst laden, wenn man sie spielt.
- **Einstellungen für alle:** Farben für Farbenblinde, eigenes Fadenkreuz. Weniger Kamerawackeln gibt es schon in den Settings.

### Reihenfolge

1. ~~Reparaturen: durchsichtige Wände mit Materialregeln, Spawns, stumm im Hintergrund, „Bug melden“~~ (erledigt)
2. ~~Schießstand, Gunplay, Explosionen und Spuren, Zerfallen, Schritte~~ (erledigt)
3. ~~Medaillen und Kill-Anzeige, Collaterals, Granaten-Killcam~~ (erledigt)
4. ~~Streak-Animationen~~ (erledigt)
5. ~~Lobby und Match-Ende~~ (erledigt)
6. ~~Erste große Map mit Minimap, vier mittelgroße Maps~~ (erledigt)
7. ~~Neue Modi, Ping und Granaten~~ (erledigt)
8. ~~Ganz am Schluss: das komplette Spiel auf Konsistenz prüfen, Bugs beheben, Code und Logik verbessern, unnötige Redundanz entfernen~~ (erledigt)

## Erledigt

- [x] Streaks nach Simons Test (25.12.2026)
  - [x] Airstrike: Die Streak-Taste holt nur den Laserpointer heraus, er bleibt oben und man schaut frei herum. Die Schusstaste legt das Ziel fest, der Laserpunkt zieht einen Kreis so breit wie der Einschlag, dann geht der Ruf raus. Streak-Taste oder Waffenwechsel steckt ihn wieder weg.
  - [x] Loadout: Jede Streak steht neben dem Gerät, mit dem man sie ruft, mit laufendem Bildschirm
  - [x] Pro Seite höchstens ein UAV und ein Counter-UAV gleichzeitig, sonst kommt „Airspace occupied“ und die Streak bleibt. Eine neue Streak bekommt die Regel mit `air` in `STREAKS`.
  - [x] Im Loadout hängt keine Patronenhülse mehr vor dem Modell, wenn man ein Match mitten im Schießen verlässt
- [x] Sticky Bomb neu (25.12.2026): die Splittergranate, dick mit Klebepaste beschmiert, mit eigenem Symbol. An einem Gegner klebt sie jetzt sichtbar außen und dreht sich mit, vorher steckte sie unsichtbar im Körper.
- [x] Bots und Explosivwaffen (25.12.2026)
  - [x] Bots denken nur noch in einem Teil der Kämpfe an Granaten, M79 oder RPG und dann höchstens einmal, danach zählt wieder die Waffe. Eine Regel für alles, was fliegt, auch für neue Waffen.
  - [x] Sie zielen damit ungenauer, der Schaden ist gleich geblieben
  - [x] In Bot-Matches auf Normal kommen noch 5 statt 15 % der Kills davon. Es fliegen halb so viele Granaten, und M79 und RPG schießen etwa fünfmal seltener.
  - [x] Splitter-, Blend- und Rauchgranaten explodieren nicht mehr beim direkten Treffer, sondern prallen ab und zünden kurz danach, für alle gleich
  - [x] Fehler behoben: Eine Explosion im Wasser hielt das Match an
- [x] 16 offene Sounds aus freien Aufnahmen (25.12.2026)
  - [x] Rüstung fällt zu Boden, Schrothülse, Trümmer nach Explosionen, brennende Rauchfackel
  - [x] UAV-Handy, Störsender, Zeitlupe beim letzten Kill, Awards am Podium
  - [x] Pings auf Orte und Gegner, Marken in Tag Rush, Infizierte und Colossus, Sticky Bomb
  - [x] Bombe: eigenes Piepen, Legen und Entschärfen hört man auch bei anderen
- [x] Molotow und alle Flammen neu (25.12.2026)
  - [x] Molotow als schlichte grüne Flasche mit langem Hals, aus der ein brennender Lappen hängt
  - [x] Beim Aufprall spritzen Benzin und Scherben, das Feuer läuft von der Mitte nach außen, flackert, wirft Licht und hinterlässt Ruß und Glut
  - [x] Wer im Feuer steht, brennt sichtbar und noch einen Moment weiter (nur Aussehen, der Schaden ist gleich)
  - [x] Explosionen, Raketen und die Signalfackel haben dasselbe neue Feuer, Feuerbälle werden zu Rauch
  - [x] Feuer und Rauch sind jetzt auch in der Killcam zu sehen
- [x] Tastenbelegung nach dem Vorbild von Call of Duty (25.12.2026)
  - [x] Tödliche Granate auf E, taktische auf Q, Streaks auf 3, 4 und 5
  - [x] Messer bleibt auf F, Zurückwerfen und Bombe legen auf G, schwere Waffe auf 6
  - [x] Selbst gewählte Tasten bleiben, alles andere zieht um, und keine Aktion verliert dabei ihre Taste
- [x] Paket 8: das ganze Spiel geprüft und aufgeräumt (25.12.2026)
  - [x] Sounds von Molotow, Feuer, Rauch und Blendgranate waren in der Live-Version kaputt
  - [x] Bomb Squad: Die schwere Waffe kommt in jeder Runde, nicht nur in der ersten
  - [x] Colossus: Nach einem Wechsel ist nur noch der lebende markiert, seine Teile fallen dort hin, wo er stand
  - [x] Eine Sticky Bomb klebt nicht mehr am nächsten Leben von jemandem, der gerade gestorben ist
  - [x] Eine schwache Blendgranate verkürzt keine stärkere mehr, und das Feuer eines Mitspielers schützt nicht mehr vor dem eines Gegners
  - [x] Der Host prüft Treffer, Schüsse und Schläge strenger, bevor er sie glaubt
  - [x] Bilder brauchen auf den schweren Maps 20 bis 27 % weniger Zeit, ohne sichtbaren Unterschied
  - [x] Doppelter und toter Code entfernt, Tests hängen nicht mehr vom Zufall ab
- [x] Paket 7: neue Modi, Ping und Granaten (25.12.2026)
  - [x] Zwei Plätze im Loadout: tödlich (Splittergranate, Sticky Bomb, Molotow, Wurfmesser) auf Q und taktisch (Blendgranate, Rauch) auf G
  - [x] Durch Rauch sieht niemand, auch keine Bots und keine Sentry. Namen und Fadenkreuz verraten nichts.
  - [x] Granaten zurückwerfen mit E: Splitter- und Blendgranaten, die vor einem liegen, mit eigener Medaille
  - [x] Ping: markiert Gegner, Orte und Gegenstände für das eigene Team, auch auf der Minimap. Bots pingen Gegner und reagieren darauf.
  - [x] Fünf neue Modi, mit eigenen Namen: Hot Zone (wandernde Zone), Tag Rush (Marken einsammeln), Bomb Squad (Bombe, Runden ohne Respawn), Infection und Colossus (einer ist riesig, alle jagen ihn)
  - [x] Fünf neue Medaillen: No Thanks, Bullseye, Attached, Well Done, Lights Out
  - [x] Bots nutzen alles davon nach allgemeinen Regeln aus den Daten, ohne Ausnahmen für einzelne Waffen
  - [x] Große Überschriften und kurze Meldungen liegen nicht mehr übereinander
- [x] Paket 6: große und mittelgroße Maps (25.12.2026)
  - [x] Highvale, die erste große Map (6 bis 8 Spieler): Bergdorf mit Uhrturm, zwei Bächen, Sägewerk, Seilbahn und Häusern mit zwei Stockwerken
  - [x] Vier mittelgroße Maps (4 bis 8 Spieler): Funfair (Jahrmarkt im Abendlicht), Foundry (Stahlwerk mit Gießgrube und Laufstegen), Library (zwei Stockwerke voller Regale), Mill (Wassermühle im Herbstwald)
  - [x] Zones: Auf allen Maps startet niemand mehr neben einem Punkt. Der Weg bis zum nächsten war bisher bei jedem zehnten Start unter 6 bis 18 m, jetzt 9 bis 32 m, auf den neuen Maps 27 bis 31 m.
  - [x] Minimap: Wände, Gebäude und Deckung sind zu sehen, die Größe steht in den Settings
  - [x] Konfetti als neue Partikel, Buchregale als neues Muster

- [x] Grafik und Map-Overhaul (25.12.2026)
  - [x] Licht auf allen 15 Maps nach einem Standard: warme Sonne, kühle Schatten, Dunst, Wolken und eine Farbstimmung pro Map
  - [x] Weiche Kontaktschatten in Ecken, unter Kanten und unter den Füßen der Figuren, feinere Kanten (FXAA nach MSAA), ruhigere Oberflächen in der Ferne
  - [x] Wasser mit Wellen, klarem Rand und Schaum am Ufer, echtes Gras und einzelne Blätter
  - [x] Partikel auf allen Maps: Staub, Sand, Pollen, Blätter, Blüten, Schnee, Gischt, Funken und Eis, dazu Laub am Boden
  - [x] Overgrowth: Der Fluss läuft durch die ganze Map und entspringt einem Wasserfall
  - [x] Suburb: Wasserturm und Stromleitungen. Blossom: großes Tor in den Wolken, Seerosen
  - [x] Bazaar: türkise Kuppeln, Palmen, Wimpel. Canals: Glockenturm, Lichterketten, Wäscheleinen
  - [x] Ferry: Leuchtturm, bewaldete Inseln, Flaggen. Terminal: große Uhr unter dem Glasdach, Zuganzeige, helle Fenster
  - [x] Moonwell: Wasser und Kristalle im Schacht. Gallery: Mobile unter der Decke, neue Bilder mit Lampen
  - [x] Skyline: hoher Turm, Lichterketten, neue Leuchtreklame. Northwatch: Eiszapfen, Tannen, warme Lampen
  - [x] Citadel, Depot, Quarry und Orbit im neuen Licht
  - [x] Layout, Deckungen und Wege sind gleich geblieben. Neu im Weg stehen nur die dünnen Strommasten auf Suburb und zwei dünne Lichtmasten auf Skyline.
- [x] Paket 5 (25.12.2026)
  - [x] Lobby von Grund auf neu: Oben steht, was als Nächstes gespielt wird, darunter Modus, Map, Bots und Bot-Stärke, unten die Plätze. „Copy code“ verschiebt nichts mehr.
  - [x] Der Host hat die volle Kontrolle: Bots aus, eine feste Zahl oder „Even teams“, jeder Bot lässt sich einzeln wegklicken oder dazuholen
  - [x] Zufall zieht erst den Modus, dann eine passende Map, und die Lobby zeigt beides vor dem Start. Team-Modi erst ab vier Köpfen und nur, wenn die Teams aufgehen. Wählt der Host selbst einen, steht dort zum Beispiel „3 against 2“.
  - [x] Final Kill in Zeitlupe, wenn ein Kill das Match beendet. Ist er zugleich der beste, läuft er nur einmal, als Play of the Game.
  - [x] Play of the Game beginnt mit einem Blick auf den Spieler, während die Zeit fast steht. Danach zählt eine Leiste die Kills mit, und nur die Schüsse laufen langsamer.
  - [x] Podium auf allen 15 Maps vor einem passenden Hintergrund, mit langsamer Kamera und der meistbenutzten Waffe in der Hand. In Team-Modi die besten drei des Siegerteams.
  - [x] Nach drei Sekunden kommen links die Awards und rechts das nächste Match mit Voting dazu, das Scoreboard liegt auf Tab. Der Chat steht unter den Awards.
  - [x] 28 Awards, jeder Spieler bekommt genau einen, Bots nur auf freie Plätze (`AWARDS` in `src/game/awards.js`)
  - [x] Settings bei 1024 × 768 nicht mehr abgeschnitten
- [x] Paket 4 (25.12.2026)
  - [x] Jede Streak hat eine eigene Bewegung von etwa einer Sekunde. Ein Waffenwechsel bricht sie ab, dann behält man die Streak.
    - [x] UAV: Handy raus, tippen, die Karte leuchtet auf und zeigt die Gegner
    - [x] Counter-UAV: Störsender mit zwei Antennen, Finger drauf, er zittert
    - [x] Attack Drone: Fernbedienung mit dem echten Kamerabild der Drone
    - [x] Airstrike: Laserpointer mit rotem Punkt
    - [x] Supply Drop: Fackel anzünden und werfen, sie brennt mit rotem Rauch, bis die Kiste kommt
    - [x] Sentry Gun: Koffer hinstellen, er klappt auf und die Sentry fährt aus
    - [x] Resupply: Munitionstasche über der Waffe ausschütten. Leben und Munition kommen erst am Ende der Bewegung, nach etwa 0,6 Sekunden.
    - [x] Shockwave zittert und schlägt schwerer ein, Overdrive sitzt spürbar im Bein
  - [x] Andere sehen Gerät, Laserpunkt und Fackel auch, ebenso die Killcam. Bots rufen genauso, UAV und Counter-UAV nur, wenn kein Gegner in Sicht ist.
  - [x] Der Körper der Figur geht bei Würfen und Streaks mit
- [x] Paket 3 (25.12.2026)
  - [x] Medaillen: 30 selbst gezeichnete Abzeichen oben in der Mitte, mehrere pro Kill nacheinander, in drei Stufen, mit Einrasten und Glanz (`src/ui/emblems.js`, `src/ui/medals.js`)
    - Ruhiger nacheinander: die erste eine halbe Sekunde nach dem Kill, dann etwa jede Sekunde eine. Höchstens vier warten, weitere normale stehen gleich klein darunter.
  - [x] Unter dem Fadenkreuz stehen nur noch Gegnername und Punkte. Die Totenköpfe dort sind weg, sie stecken jetzt in den Abzeichen.
  - [x] Unklare Namen wie Nemesis haben eine kurze Erklärung, der Todesbildschirm sagt zum Beispiel „Killed you 3 times in a row“
  - [x] Collaterals: AWM, FAL, Colt Python und Model 1894 durchschlagen Gegner, dahinter mit weniger Schaden, mit eigener Medaille
  - [x] Killcam folgt Granate, M79 und RPG bis zur Explosion, auch im Play of the Game. Flüge unter einer Drittelsekunde bleiben beim Schützen.
  - [x] Killcam bei Bots: Das Fadenkreuz liegt auf dem Getroffenen. Gemessen bei 98 von 100 Treffern höchstens 0,22 m daneben, vorher rund 0,45 m.
  - [x] Übersicht im Kampf geprüft: Alle Anzeigen gleichzeitig passen in Free for All, Zones und Gun Game
- [x] Paket 2 (25.12.2026)
  - [x] Schießstand: im Hauptmenü unter „Play against bots“, Ziele von 8 bis 70 m, die sagen, wie viele Treffer und wie lange es gedauert hat
  - [x] Gunplay: jede Waffe mit eigenem Rückstoß, Mündungsfeuer, Rauch und Hall, Hülsen fallen in die Welt und klirren (`src/weapons/feel.js`)
  - [x] Trefferfeedback: Schild blau, Körper weiß, Kopf gelb, im Bild wie bei Markierung und Zahlen. Figuren zucken dort, wo sie getroffen werden, Schildbruch fällt auf. Am Schaden hat sich nichts geändert.
  - [x] Zerfallen: Die Teile fliegen passend zu Waffe und Trefferstelle, kommen flach zum Liegen und verglühen (`FALLS` in `src/weapons/feel.js`)
  - [x] Explosionen: Die Erde bebt, in der Nähe wird es dumpf und die Ohren piepen, Feuer, Staub und Trümmer je nach Boden und Sprengsatz (`BOOMS`)
  - [x] Einschusslöcher je Material und Brandspuren, etwa 50 Sekunden sichtbar (`src/decals.js`). Für Molotows ist `burn` schon da.
  - [x] Schritte: Lautstärke folgt fließend dem Tempo, dem Ducken und dem Boden. Sprinten hört man bis 30 m, Gehen bis 19, Zielen im Gehen bis 12, Schleichen bis 7. Hinter Wänden dumpf, von oben schwerer, von unten mit Hall, das eigene Team leiser (`src/steps.js`)
- [x] Paket 1 (25.12.2026)
  - [x] Wände auf Gallery und Busse auf Suburb sind wieder undurchsichtig, Materialien klar getrennt, Test für alle Maps
  - [x] Spawns: Der Blick geht auf die Map statt ins Leere, und niemand startet in Sicht eines Gegners, solange es einen freien Platz gibt
  - [x] Stumm im Hintergrund, in den Settings abschaltbar
  - [x] Knopf „Bug melden“ auf der Startseite und im Pausemenü, mit Map, Modus, Version und Browser
  - [x] Gegner leuchten leicht in ihrer Farbe, im Team-Modus in der Teamfarbe
  - [x] Settings in Gruppen, die beiden Regler für Controller nur noch, wenn einer angeschlossen ist
  - [x] Bots treffen mit Granatwerfer und RPG weniger und zoomen nicht mehr nervös
  - [x] Der Sturz ins Wasser klingt wie das Gehen im Wasser
  - [x] `CLAUDE.md`
- [x] Map-Overhaul für Quarry, Citadel, Orbit und Depot (24.12.2026)
