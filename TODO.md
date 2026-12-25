# TODO und Ideen

Hier sammeln Simon und Claude, was noch zu tun ist, auch spontane Ideen.

- **Neue Idee:** einfach unter „Eingang“ schreiben, ein Stichwort reicht. Oder Claude im Chat sagen, dann trägt Claude sie ein.
- **Offen:** hat Simon sich gewünscht. Was weiter oben steht, ist eher dran.
- **Lose Ideen:** spontane Sammlung, noch nichts davon ist entschieden.
- **Vorschläge:** Ideen von Claude, die Simon noch nicht bestätigt hat. Sagt Simon ja, wandern sie nach „Offen“, sagt er nein, fliegen sie raus.
- **Erledigt:** Haken setzen und mit Datum nach unten verschieben.

Ein Punkt auf dieser Liste ist noch kein Auftrag. Gebaut wird er erst, wenn Simon es sagt.

## Eingang

- Bei einem Fenster von 1024 × 768 sind in den Settings die Auswahlfelder für Grafik und Bildrate abgeschnitten (`test/layout.mjs 1024x768`). War schon vor Paket 2 so.

## Offen

**Updates** dürfen jederzeit live gehen, auch während Simon mit Freunden spielt.

**Regel fürs Testen:** Einzelne Features werden mit automatischen Tests geprüft, also mit Skripten und Testcode. Von Hand und mit Bildern wird erst einmal nach jedem großen Paket getestet. Keine doppelten Tests, das spart Tokens.

**Regel für alle neuen Sounds:** zuerst öffentliche, frei nutzbare echte Aufnahmen suchen (am besten CC0). Findet sich nichts Gutes, bleibt der Sound offen und kommt mit fertigem Prompt in den Abschnitt [Sounds für ChatGPT](#sounds-für-chatgpt), Simon erzeugt ihn dann. Lieber offen lassen als ein schlechter Sound.

**Nicht geplant:** weiterer Aufwand für Controller, Tutorials oder Einstiegshinweise. Gespielt wird mit Tastatur und Maus.

### Übergabe an das nächste Paket

Stand nach Paket 2 (25.12.2026), als Nächstes kommt Paket 3 (Medaillen und Kill-Anzeige, Collaterals, Granaten-Killcam):

- **Schießstand:** eigene Map `range`, startet über `bRange` im Menü und steht nicht in `MAPS`. Regeln in `src/game/range.js`. Gut für Tests: `test/hits.mjs`, `test/gunplay.mjs`, `test/marks.mjs` laufen alle dort und malen mit `out.jpg` einen Bilderbogen.
- **Gefühl als Tabellen** in `src/weapons/feel.js`: `FEEL` je Waffe, `FLASH` Mündungsfeuer, `FALLS` Zerfallen, `BOOMS` Sprengsätze, `IMPACTS` je Boden. Eine neue Waffe braucht dort eine Zeile, sonst meckert `test/gunplay.mjs`.
- **Trefferstelle:** `hit`, `dmg` und `kill` tragen jetzt `p`, die Stelle ab den Füßen des Getroffenen (`spotOf` und `onBody` in `src/game/player.js`). Medaillen können damit arbeiten, zum Beispiel für Beintreffer.
- **Farben der Treffer:** `SHIELD`, `WHITE`, `AMBER` und `RED` für den Kill in `src/ui/dom.js`. Die Abzeichen sollten dazu passen.
- **Collaterals:** Schüsse enden noch am ersten Gegner, siehe `scan` in `src/game/combat.js`.
- **Granaten-Killcam:** Der Film kennt die Flugbahnen schon, siehe `flights` und `fly` in `src/replay.js`. `boomLook` zeigt den Knall auch im Film, aber ohne Beben und ohne dumpfe Ohren.
- **Molotow später:** `fx.decals.burn` legt eine Brandspur auf jeden Boden, auch an Kanten.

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

### Lobby

- [ ] **Lobby-Seite von Grund auf neu gestalten.** Dabei mit beheben: Fährt man über „Copy code“, ändert die Link-Zeile ihre Breite.
- [ ] **Bessere Optionen in der Lobby**, aber schlank und nicht überladen
  - [ ] Der Host hat die volle Kontrolle: Es taucht nie ein Bot auf, den niemand wollte
  - [ ] Alle Kombinationen aus Map und Modus ergeben Sinn, auch bei Zufall
  - [ ] Team-Modi bleiben bei ungerader Spielerzahl fair, zum Beispiel wenn bei 5 Spielern der Zufall von Free for All auf einen Team-Modus wechselt

### Im Match

- [ ] **Medaillen beim Kill schöner umsetzen**, angelehnt an Modern Warfare 3
  - [ ] Oben mittig zeigen statt alles in der Zeile unter dem Fadenkreuz
  - [ ] Die vielen Medaillen bleiben, auch mehrere pro Kill, zum Beispiel Headshot, Airborne und Afterlife. Es darf ruhig etwas Eye Candy sein.
  - [ ] Namen wie „Nemesis“ verständlich machen
  - [ ] Schön gestaltete Abzeichen, passend zum Stil des Spiels, ruhig etwas größer und schön animiert, zum Beispiel mit einem kleinen Glänzen, der Name in schöner Schrift daneben. Beispiel: ein rotes Abzeichen mit Headshot-Symbol, daneben „Headshot Kill“.
  - Design: gut gestaltet und von Call of Duty inspiriert, es soll sich natürlich und spaßig anfühlen. Die Embleme zeichnen wir selbst, Grafiken und Sounds aus Call of Duty übernehmen wir nicht.
- [ ] **Minimap verbessern**
  - [ ] Umrisse der Umgebung zeigen, damit man Wände und Gebäude erkennt
  - [ ] Größe in den Einstellungen anpassbar
- [ ] **Ping-System:** mit einer Taste Gegner oder Orte für das eigene Team markieren
- [ ] **Übersicht im Kampf prüfen:** Es muss auch dann gut passen, wenn alle Anzeigen gleichzeitig erscheinen
- [ ] **Bots verbessern**, zum Beispiel mit Charakter: einer campt, einer rusht, einer wirft ständig Granaten
- [ ] **Dynamische Musik:** wird es am Ende knapp, zieht die Musik an

### Balancing

- [ ] **Balancing**, wichtig. Simon meldet sich dafür selbst, vorher nichts ändern. Insgesamt ist es schon recht gut.
  - [ ] Bots auf Normal töten manchmal mit einem Schuss. Noch zu prüfen: womit, zum Beispiel AWM, Granaten, M79 oder RPG. Passt zum Punkt „Weniger Explosionen“ aus der Spielkritik.
    - Nur aus `src/weapons/data.js` gelesen, nicht im Spiel geprüft: Bei 100 Leben und 100 Schild reicht ein Treffer mit AWM in den Kopf (300), RPG (290), Fusion Rifle mit allen sieben Bolzen (252), Messerstich in den Rücken (250), M79-Volltreffer (80 + 130) oder naher Splittergranate (205).


### Killcam

- [ ] **Genauer bei Bots:** Was die Killcam zeigt, stimmt bei Bots teilweise nicht, zumindest sichtbar
- [ ] **Granate verfolgen:** tötet eine Granate, folgt die Kamera in der Killcam der Granate

### Match-Ende

Gehört zusammen und wird am besten in einem Zug gebaut.

- [ ] **Final Kill:** endet ein Match mit einem Kill, läuft er kurz in Zeitlupe, bevor das Podium kommt
- [ ] **Podium** mit den besten drei, dort, wo jetzt nur Timer und Scoreboard stehen. Ohne Siegerpose: Sie stehen nur lässig mit Aura da.
  - Das Podium steht auf der gespielten Map vor ihrem Wahrzeichen, die Kamera fährt langsam. Bei Team-Modi stehen dort die besten drei des Siegerteams.
- [ ] **Guter Ablauf:** Direkt danach kann man für die nächste Map stimmen, und das Podium bleibt dabei sichtbar
  - Reihenfolge: Final Kill, Play of the Game, dann das Podium als Hintergrund bis zum nächsten Match. Nach etwa 3 Sekunden schieben sich Awards und Map-Voting an den Rand, das Scoreboard kommt auf Tastendruck.
- [ ] **Awards am Podium:** kleine Titel wie „Meiste Headshots“, „Weitester Kill“ oder „Am öftesten runtergefallen“, damit jeder etwas abbekommt
  - Jeder Spieler bekommt genau einen, und zwar den, bei dem er am meisten heraussticht. Bots nur, wenn Plätze frei sind.
- [ ] **Play of the Game epischer machen**, aber nicht kitschig oder überladen

### Animationen

- [ ] **Animationen verbessern**
- [ ] **Eigene Animation für jeden Streak-Einsatz**, inspiriert von Call of Duty. Jede Streak soll sich gut anfühlen. Shockwave und Overdrive hält man schon in der Hand.
  - [ ] UAV: ein Handy, mit dem man es ruft
  - [ ] Attack Drone: ein kleines Handy, mit dem man sie ruft
  - [ ] Airstrike: ein Laserpointer
  - [ ] Supply Drop: eine Rauchfackel

### Code und Engine

- [ ] **Allgemeine Code-Verbesserungen**
- [ ] **Leistung im Blick behalten**, vor allem bei neuen Effekten, ohne die Qualität zu senken. Zuerst suchen, was ohne sichtbaren Unterschied schneller geht.

### Später

- [ ] **Relay-Server für den Multiplayer:** Bei strengen Netzen kann der Beitritt scheitern, ein Relay würde das lösen. Kann laut Simon warten.
- [ ] **Skins für Waffen und Messer.** Problem: Das Spiel speichert alles nur im Browser, Freigeschaltetes wäre also schnell wieder weg. Mögliche Lösung: Standard-Skins, die von Anfang an für alle frei sind.

## Sounds für ChatGPT

Sounds, für die es keine gute freie Aufnahme gibt. Jeder bekommt eine Zeile mit Zweck, Länge und fertigem englischen Prompt. Simon erzeugt sie, Claude baut sie ein.

| Wofür | Länge | Prompt |
| ----- | ----- | ------ |
| Teile eines zerfallenen Soldaten fallen auf den Boden. Bisher klirrt nur seine Waffe. | 0,7 s | Several pieces of hard plastic and ceramic body armour dropping onto a concrete floor one after another within half a second, dull heavy knocks with short plastic clatter, close microphone, dry, no reverb, no voice, no music |
| Schrothülse fällt auf den Boden. Bisher eine tiefer gestellte Messinghülse. | 0,5 s | A single empty plastic shotgun shell with a brass base dropping onto concrete, bouncing two or three times, hollow light plastic taps with a faint brass click, close microphone, dry, no reverb, no music |
| Trümmer prasseln nach einer Explosion herunter. Bisher einzelne Einschläge von Kugeln. | 1,5 s | Small rocks, gravel and dirt raining down on concrete after an explosion, dense at first and then thinning out to a few last pebbles, no explosion itself, no rumble, close microphone, dry, no music |

Der Sturz ins Wasser klingt jetzt wie das Gehen im Wasser.

## Lose Ideen

Spontan gesammelt, noch nichts davon ist entschieden.

- **Collateral** wie in Call of Duty: zwei oder mehr Gegner mit einer Kugel töten (von Simon).
  - Vorschlag von Claude: Starke Waffen wie AWM, FAL und Revolver durchschlagen Gegner, und es gibt eine eigene Medaille.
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

- **Animationen für die übrigen Streaks:** ein Tablet für das Counter-UAV, die Sentry Gun als Koffer, den man hinstellt und aufklappt, Resupply als Munitionstasche.
- **Gunplay Waffe für Waffe:** Rückstoß, Kamerawackeln, Mündungsfeuer, Hülsen, Rauch, Trefferanzeige und Sound als ein Ganzes durchgehen, damit sich jede Waffe eigen anfühlt.
- **Kamera folgt auch anderen Geschossen:** in der Killcam dasselbe wie bei der Granate für M79, RPG und später das Wurfmesser, auch im Play of the Game.

### Plan für die Grafik

Aus dem Code gelesen (`src/render.js`, `bake.mjs`), noch nichts gemessen.

- **Schon da:** Kantenglättung (MSAA 4x auf High), Bloom, filmische Farben (ACES), PBR-Materialien mit Normal Maps, vorberechnetes Himmels- und Lampenlicht pro Eckpunkt und Sonnenschatten.
- **Zuerst, fast kostenlos:** ein gemeinsamer Lichtstandard für alle Maps (Belichtung, Sonne gegen Schatten, Dunst, Farbstimmung), feineres Licht beim Backen und mitgebackene Kontaktschatten in Ecken.
- **Danach, nur wenn die Messung passt:** SMAA oder eine ähnliche Nachglättung gegen Flimmern, Umgebungsverdeckung (SSAO) für Figuren und Objekte, Lichtstrahlen auf einzelnen Maps und vorberechnete lokale Spiegelungen.
- **Nicht:** Raytracing, Bewegungsunschärfe, starke Tiefenunschärfe und TAA, weil es Gegner beim Bewegen unscharf macht.
- **Ablauf:** erst eine Muster-Map mit Vorher-Nachher-Bildern und FPS, dann die anderen beim Overhaul.

### Medaillen beim Kill

Im Code: `src/game/medals.js`, `kill` und `died` in `src/ui/hud.js`.

- **Punkte und Reihenfolge:** Neben dem Namen stehen die Punkte. Mehrere Medaillen erscheinen kurz nacheinander.
- **Drei Stufen:** normal, selten und episch, jeweils mit eigener Farbe, Größe und eigenem Ton.
- **Unter dem Fadenkreuz** bleiben nur Gegnername und Punkte.
- **Unklare Namen** wie Nemesis bekommen eine kurze Erklärung darunter, zum Beispiel „3 kills on Alex in a row“.
- **Todesbildschirm:** Klartext wie „Killed you 3 times in a row“ statt „Nemesis“.

### Lobby und große Maps

- **Passende Modi pro Map:** Jede Map hat eine Liste passender Modi. Zufall zieht zuerst den Modus, dann eine passende Map.
- **Bots mit drei Stufen:** Aus, feste Anzahl oder Teams auffüllen. Nur bei „Teams auffüllen“ kommt ein Bot dazu.
- **Ungerade Zahl ohne Bots:** Der zufällige Modus zieht dann nur Modi ohne Teams. Wählt der Host selbst einen Team-Modus, wird er auch gespielt, mit einem kurzen Hinweis wie „3 gegen 2“ in der Lobby.
- **Vorschau:** Die Lobby zeigt vor dem Start, was herauskommt.
- Schon im Code vorhanden: Teams werden beim Start ausgeglichen (`balance` in `src/game/host.js`), und zufällige Maps richten sich nach der Spielerzahl (`fitting` in `src/game/vote.js`).
- **Schlanke Lobby:** Sichtbar sind nur Modus, Map, Bots und Bot-Stärke, der Rest liegt unter „Mehr“.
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
3. Medaillen und Kill-Anzeige, Collaterals, Granaten-Killcam
4. Streak-Animationen
5. Lobby und Match-Ende
6. Erste große Map mit Minimap, dann neue Modi, Throwables und Gadgets
7. Ganz am Schluss, nach allen anderen Paketen: das komplette Spiel auf Konsistenz prüfen, Bugs beheben, Code und Logik verbessern, unnötige Redundanz entfernen (Simon, 25.12.2026)

Der Map-Overhaul läuft in kleinen Runden nebenher.

## Erledigt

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
