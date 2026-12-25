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

Stand nach Paket 5 (25.12.2026), als Nächstes kommt Paket 6: die erste große Map mit Minimap, danach neue Modi, Throwables und Gadgets. Der Auftrag steht unter [Zuerst: größere Maps](#zuerst-größere-maps).

**Was eine neue Map jetzt noch braucht**

- **Podium und Lobby:** `src/spot.js` sucht den Platz der Figuren selbst, mit Blick auf das Ziel von `view`. Passt er nicht, legt `podium: [[x, y, z], [x, y, z]]` in der Map ihn fest: Platz der Figuren und was dahinter stehen soll. So machen es Blossom, Canals, Ferry, Northwatch und Skyline.
- **Suchzeit:** Die Suche läuft beim Laden der Map und dauerte auf dem Testrechner 0,1 bis 0,5 Sekunden. Eine große Map hat mehr Plätze, dort lieber gleich `podium` eintragen. Die Lobby sucht weiter selbst.
- **Zufall:** `players` in der Map ist die passende Spielerzahl, danach zieht `fitting` in `src/maps/index.js`.

**Was ein neuer Modus jetzt noch braucht**

- **Zufall:** `from` in `MODES` (`src/game/player.js`) ist die kleinste Zahl von Köpfen, ab der ihn der Zufall zieht, `room` die Größe, die seine Maps haben müssen. Alles Weitere dazu steht in `src/game/vote.js`.
- **Match-Ende:** `checkEnd(byKill)` in `src/game/host.js`. `byKill` nur setzen, wenn wirklich ein Kill das Match beendet, dann gibt es einen Final Kill.
- **Awards:** ein neuer Titel ist eine Zeile in `AWARDS` (`src/game/awards.js`), gezählt wird in `COUNT` darunter. Neue Granaten zählen bei „Demolition“ mit, wenn sie in `BLAST` stehen.

**Offene Randfälle**

- Wer erst während des Podiums beitritt, sieht bis zum nächsten Match nur die Map.
- Bild und Ablauf sind mit Skripten und Bildern geprüft, aber noch nicht von echten Spielern in einer Runde mit Freunden.
- Die neuen Momente haben noch keine eigenen Sounds, siehe [Sounds für ChatGPT](#sounds-für-chatgpt).

**Tests, die passen:** `test/finish.mjs` (Match-Ende, `pics` für Bilder), `test/lobby.mjs`, `test/layout.mjs`, `test/replay.mjs end`, `test/modes.mjs`, `test/nav.mjs`, `test/spawns.mjs`, mit mehreren Browsern `test/mp.mjs`, `test/mpmodes.mjs`, `test/mpmaps.mjs` und `test/invite.mjs`.

**Aus Paket 4 für später**

- **Neue Streak:** Ein Clip in `COMMON` (`src/weapons/clips.js`) mit dem Namen der Streak und derselbe Name in `ACTS` (`src/game/acts.js`, 20 von 32 Plätzen belegt, nur anhängen). Bei `release` geht sie raus. Was sie vor Ort tut, steht in `PLACE`, `NOWHERE` und `OUT` (`src/local/streaks.js`), Geräte in `src/weapons/devices.js`, die Haltung der Figur in `ARM` (`src/avatar/action.js`).
- **Minimap:** `planOf` in `src/weapons/screens.js` zeichnet schon jede Map von oben, aus den Wegen der Bots. Das Handy des UAV benutzt es.
- **Zweites Bild im Bild:** `R.inset` (`src/render.js`) rendert die Sicht einer anderen Kamera, bisher für die Drone. Dabei wird etwa halb so viel gezeichnet wie im normalen Bild, darum nur 15-mal pro Sekunde und nur kurz.
- **Granaten zurückwerfen:** Der Clip `throw` und die Wurffigur sind da, es fehlt nur das Aufheben.
- **Schießstand** zum Ausprobieren: Map `range`, Regeln in `src/game/range.js`.
- **Molotow:** `fx.decals.burn` legt eine Brandspur auf jeden Boden, auch an Kanten.

### Zuerst: größere Maps

- [ ] **Größere Maps wie in Call of Duty.** Sie sind die Voraussetzung für die neue Spieltiefe: Neue Modi, Throwables, Streaks und Gadgets brauchen Platz, damit sie funktionieren. Auch Capture the Point (im Spiel: Zones) spielt sich dort besser.
  - [ ] Wie in Call of Duty: längere Laufwege zwischen Spawn und Zonen und mehr Deckung, damit niemand direkt neben einem Punkt spawnt
  - [ ] Gadgets auf X erst mal noch nicht

Punkte mit 🗺️ brauchen größere Maps. Die kleinen Maps bleiben für Duelle und schnelle Runden sinnvoll (Ergänzung von Claude).

### Maps

- [ ] **Map-Overhaul für die übrigen elf Maps**, genau wie bei Quarry, Citadel, Orbit und Depot: erst Vorlagen mit ChatGPT, dann im Spiel umsetzen. Anleitung: [docs/map-overhaul.md](docs/map-overhaul.md)
  - [ ] Moonwell
  - [ ] Gallery
  - [ ] Suburb
  - [ ] Blossom
  - [ ] Bazaar
  - [ ] Overgrowth
    - Der Fluss hört plötzlich an einer grünen Fläche auf, er soll durchgehen (vermutlich ist diese Map gemeint: „die grüne Map“)
  - [ ] Ferry
  - [ ] Canals
  - [ ] Skyline
  - [ ] Northwatch
  - [ ] Terminal
- [ ] **Partikel auf den Maps** wie Staub oder Laub, wo es passt. Teil des Map-Overhauls.
- [ ] **Mehr Maps** (bisher 15), kleine bis mittelgroße, eher mittelgroß: verschachtelter, mit mehr Deckung und gutem Leveldesign
- [ ] **Mehr Leben auf den Maps:** zum Beispiel ein fahrender Zug auf Terminal, zerbrechendes Glas oder explosive Fässer
- [ ] **Map-Ereignisse:** einmal pro Match passiert etwas, zum Beispiel fällt auf Terminal der Strom aus oder auf Ferry kommt Seegang auf
  - Für diesen Punkt und „Mehr Leben auf den Maps“ gilt: nur einfach Umsetzbares wie der fahrende Zug, nicht übertreiben und nicht zu viel Arbeit hineinstecken.

### Grafik

- [ ] **Grafik verbessern**, Hand in Hand mit dem Map-Overhaul, vor allem das Licht. Der Grafikstil gefällt Simon schon und bleibt, er wird nur einheitlicher. Vorbild ist, warum große Spiele gut aussehen. Welche Techniken sich lohnen, entscheidet Claude. Erst einmal nur Planung, der Plan steht bei den Vorschlägen.

### Waffen und Ausrüstung

- [ ] 🗺️ **Mehr Throwables** neben der Splittergranate, der bisher einzigen
  - [ ] Rauchgranate (würde auf großen Maps am meisten verändern)
  - [ ] Blendgranate
  - [ ] Brandgranate oder Molotow
  - [ ] Klebende Granate
  - [ ] Wurfmesser: ein Treffer tötet, und man kann es wieder aufheben
  - [ ] Idee: zwei Plätze für Granaten wie in Call of Duty. Claude entscheidet, wenn neue Granaten dazukommen.
- [ ] **Granaten zurückwerfen:** liegt eine vor dir, hebst du sie auf und wirfst sie zurück. Darf nicht zu stark sein, Granaten sollen dadurch nicht zu sehr geschwächt werden.
  - Taste E, Simons Vorschlag. Sie ist in der Standardbelegung frei.
- [ ] **Mehr Waffen** (bisher 17 mit RPG-7 und Messer)
- [ ] 🗺️ **Mehr Streaks** (bisher 9)
  - Die Stufen mit 3, 6 und 9 Kills bleiben, Menschen schaffen auch die großen.

### Modi

- [ ] 🗺️ **Mehr Spielmodi** (bisher Free for All, Gun Game, Team Deathmatch und Zones)
  - [ ] Kill Confirmed
  - [ ] Wandernde Zone wie Hardpoint
  - [ ] Search and Destroy, ohne Respawn
  - [ ] Infected
  - [ ] Juggernaut: einer ist riesig und stark, alle anderen jagen ihn. Wer ihn erledigt, wird der nächste.
- [ ] **1-gegen-1-Turnier:** alle in der Lobby spielen kurze Duelle, die anderen schauen zu, bis einer übrig ist
- [ ] **Verrückte Runden:** optionale Modifikatoren in der Lobby, zum Beispiel wenig Schwerkraft, nur Kopfschüsse, alle mit Revolver oder doppeltes Tempo

### Im Match

- [ ] **Minimap verbessern**
  - [ ] Umrisse der Umgebung zeigen, damit man Wände und Gebäude erkennt
  - [ ] Größe in den Einstellungen anpassbar
- [ ] **Ping-System:** mit einer Taste Gegner oder Orte für das eigene Team markieren
- [ ] **Bots verbessern**, zum Beispiel mit Charakter: einer campt, einer rusht, einer wirft ständig Granaten
- [ ] **Dynamische Musik:** wird es am Ende knapp, zieht die Musik an

### Balancing

- [ ] **Balancing**, wichtig. Simon meldet sich dafür selbst, vorher nichts ändern. Insgesamt ist es schon recht gut.
  - [ ] Bots auf Normal töten manchmal mit einem Schuss. Noch zu prüfen: womit, zum Beispiel AWM, Granaten, M79 oder RPG. Passt zum Punkt „Weniger Explosionen“ aus der Spielkritik.
    - Nur aus `src/weapons/data.js` gelesen, nicht im Spiel geprüft: Bei 100 Leben und 100 Schild reicht ein Treffer mit AWM in den Kopf (300), RPG (290), Fusion Rifle mit allen sieben Bolzen (252), Messerstich in den Rücken (250), M79-Volltreffer (80 + 130) oder naher Splittergranate (205).

### Code und Engine

- [ ] **Allgemeine Code-Verbesserungen**
- [ ] **Leistung im Blick behalten**, vor allem bei neuen Effekten, ohne die Qualität zu senken. Zuerst suchen, was ohne sichtbaren Unterschied schneller geht.

### Später

- [ ] **Relay-Server für den Multiplayer:** Bei strengen Netzen kann der Beitritt scheitern, ein Relay würde das lösen. Kann laut Simon warten.
- [ ] **Skins für Waffen und Messer.** Problem: Das Spiel speichert alles nur im Browser, Freigeschaltetes wäre also schnell wieder weg. Mögliche Lösung: Standard-Skins, die von Anfang an für alle frei sind.

## Sounds für ChatGPT

Sounds, für die es keine gute freie Aufnahme gibt. Jeder bekommt eine Zeile mit Zweck, Länge und fertigem englischen Prompt. Simon erzeugt sie, Claude baut sie ein.

| Wofür                                                                                                                          | Länge              | Prompt                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teile eines zerfallenen Soldaten fallen auf den Boden. Bisher klirrt nur seine Waffe.                                          | 0,7 s              | Several pieces of hard plastic and ceramic body armour dropping onto a concrete floor one after another within half a second, dull heavy knocks with short plastic clatter, close microphone, dry, no reverb, no voice, no music                        |
| Schrothülse fällt auf den Boden. Bisher eine tiefer gestellte Messinghülse.                                                    | 0,5 s              | A single empty plastic shotgun shell with a brass base dropping onto concrete, bouncing two or three times, hollow light plastic taps with a faint brass click, close microphone, dry, no reverb, no music                                              |
| Trümmer prasseln nach einer Explosion herunter. Bisher einzelne Einschläge von Kugeln.                                         | 1,5 s              | Small rocks, gravel and dirt raining down on concrete after an explosion, dense at first and then thinning out to a few last pebbles, no explosion itself, no rumble, close microphone, dry, no music                                                   |
| Seltene Medaille (Gold) rastet ein, zum Beispiel Triple Kill. Bisher der normale Medaillenton, höher gestellt.                 | 0,6 s              | A heavy polished metal badge snapping into place with a crisp solid click, followed at once by a short bright golden shimmer with two rising bell-like notes, confident and rewarding, game interface sound, clean, very short tail, no voice, no music |
| Epische Medaille rastet ein, zum Beispiel Collateral oder Penta Kill. Bisher der normale Medaillenton, noch höher gestellt.    | 1,0 s              | A massive metal emblem slamming into place with a deep punchy impact, then a bright metallic ring and a rising sparkling shimmer of three notes, powerful and triumphant, game interface sound, clean, short tail, no voice, no music                   |
| Rauchfackel brennt am Boden, bis die Kiste landet. Bisher hört man nur das Anzünden.                                           | 3 s, als Schleife  | A burning red signal flare lying on concrete, steady strong hissing with fine crackling sparks, constant volume from start to end so that it loops without a seam, close microphone, dry, no ignition, no wind, no music                                |
| UAV-Handy: Verbindung steht, die Karte leuchtet auf. Bisher der normale Menüklick.                                             | 0,5 s              | A rugged military handheld device confirming a connection, one short soft key click followed by two quick clean rising electronic beeps and a faint radio chirp, small speaker, dry, no voice, no music                                                 |
| Störsender des Counter-UAV springt an. Bisher ein Klick.                                                                       | 0,7 s              | A handheld signal jammer switching on, a firm switch click, then a rising electrical buzz that breaks into short digital static, slightly menacing, small device, dry, no voice, no music                                                               |
| Final Kill: Die Zeit bleibt beim letzten Schuss des Matches fast stehen. Bisher nur der normale Treffer.                       | 1,5 s              | Time slowing down to a near stop, a deep cinematic sub drop that falls in pitch, soft and round with a low airy whoosh sucked backwards at the start, no gunshot, no metallic ring, no voice, no music                                                  |
| Vorspann vom Play of the Game, der Spieler steht im Bild. Bisher ein tiefer Wusch.                                             | 2,0 s              | A short epic sports broadcast sting, one heavy low drum hit with a tight brass and synth stab, then a rising airy swell that ends in a clean cut, powerful and confident, modern shooter game, no voice, no melody, no long tail                        |
| Podium: Die besten drei stehen da, läuft im Hintergrund bis zum nächsten Match. Bisher nur die Musik für Sieg oder Niederlage. | 16 s, als Schleife | Calm confident electronic hip hop beat for a winners podium, 90 bpm, deep warm bass, sparse crisp drums, a dark simple synth motif, cool and relaxed swagger, no build-up, loops without a seam, instrumental, no voice                                 |
| Awards schieben sich am Podium einer nach dem anderen herein, einmal pro Award. Bisher kein Ton.                               | 0,3 s              | A small flat metal plate sliding in quickly and locking with one soft precise click, light and dry, game interface sound, very short, no ring, no reverb, no voice, no music                                                                            |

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

### Plan für die Grafik

Aus dem Code gelesen (`src/render.js`, `bake.mjs`), noch nichts gemessen.

- **Schon da:** Kantenglättung (MSAA 4x auf High), Bloom, filmische Farben (ACES), PBR-Materialien mit Normal Maps, vorberechnetes Himmels- und Lampenlicht pro Eckpunkt und Sonnenschatten.
- **Zuerst, fast kostenlos:** ein gemeinsamer Lichtstandard für alle Maps (Belichtung, Sonne gegen Schatten, Dunst, Farbstimmung), feineres Licht beim Backen und mitgebackene Kontaktschatten in Ecken.
- **Danach, nur wenn die Messung passt:** SMAA oder eine ähnliche Nachglättung gegen Flimmern, Umgebungsverdeckung (SSAO) für Figuren und Objekte, Lichtstrahlen auf einzelnen Maps und vorberechnete lokale Spiegelungen.
- **Nicht:** Raytracing, Bewegungsunschärfe, starke Tiefenunschärfe und TAA, weil es Gegner beim Bewegen unscharf macht.
- **Ablauf:** erst eine Muster-Map mit Vorher-Nachher-Bildern und FPS, dann die anderen beim Overhaul.

### Große Maps

- **Neue große Maps statt gestreckter alter:** Die bestehenden Maps bleiben, wie sie sind. Zuerst wird eine einzige große Map gebaut.

### Aus der Spielkritik vom 24.12.2026

Das Wichtigste zuerst.

- **Weniger Explosionen:** In Bot-Spielen kam etwa jeder dritte Kill von Granaten, M79 oder RPG.
- **Handy:** Das Menü überlappt, und es gibt keine Touch-Steuerung.
- **Grund für „noch ein Match“:** Es fehlt einer, persönliche Rekorde könnten helfen.

### Rund ums Spiel

- **Leistung:** automatische Grafikeinstellung beim ersten Start für schwächere Rechner, besonders vor den großen Maps.
- **Ladezeit:** Maps erst laden, wenn man sie spielt.
- **Einstellungen für alle:** Farben für Farbenblinde, eigenes Fadenkreuz und weniger Kamerawackeln.

### Reihenfolge

1. ~~Reparaturen: durchsichtige Wände mit Materialregeln, Spawns, stumm im Hintergrund, „Bug melden“~~ (erledigt)
2. ~~Schießstand, Gunplay, Explosionen und Spuren, Zerfallen, Schritte~~ (erledigt)
3. ~~Medaillen und Kill-Anzeige, Collaterals, Granaten-Killcam~~ (erledigt)
4. ~~Streak-Animationen~~ (erledigt)
5. ~~Lobby und Match-Ende~~ (erledigt)
6. Erste große Map mit Minimap, dann neue Modi, Throwables und Gadgets
7. Ganz am Schluss, nach allen anderen Paketen: das komplette Spiel auf Konsistenz prüfen, Bugs beheben, Code und Logik verbessern, unnötige Redundanz entfernen (Simon, 25.12.2026)

Der Map-Overhaul läuft in kleinen Runden nebenher.

## Erledigt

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
    - [x] Airstrike: Laserpointer mit rotem Punkt, solange die Taste gedrückt ist. Beim Loslassen geht der Ruf raus.
    - [x] Supply Drop: Fackel anzünden und werfen, sie brennt mit rotem Rauch, bis die Kiste kommt
    - [x] Sentry Gun: Koffer hinstellen, er klappt auf und die Sentry fährt aus
    - [x] Resupply: Munitionstasche über der Waffe ausschütten. Leben und Munition kommen erst am Ende der Bewegung, nach etwa 0,6 Sekunden.
    - [x] Shockwave zittert und schlägt schwerer ein, Overdrive sitzt spürbar im Bein
  - [x] Andere sehen Gerät, Laserpunkt und Fackel auch, ebenso die Killcam. Bots rufen genauso, UAV und Counter-UAV nur, wenn kein Gegner in Sicht ist.
  - [x] Der Körper der Figur geht bei Würfen und Streaks mit
- [x] Paket 3 (25.12.2026)
  - [x] Medaillen: 30 selbst gezeichnete Abzeichen oben in der Mitte, mehrere pro Kill nacheinander, in drei Stufen, mit Einrasten und Glanz (`src/ui/emblems.js`, `src/ui/medals.js`)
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
