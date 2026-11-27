# Ist-Stand Hot Pot Go: Greifen, Tragen, Ablegen, Werfen

Geprüft: Repository `clipstv64-cyber/HotPotGo`, Commit `a3f32c6` (27.11.2026), per Codelesung und automatisierten Laufzeittests.
Die Tests liefen im echten Spiel: Electron 45, headless mit Xvfb und SwiftShader (`tests/carry/run.js`).

Technik: Electron + Three.js r128 + cannon-es 0.20, reines JavaScript ohne Build-Schritt.
Die Spielregeln liegen in `restaurant.js`. Zustand (`state`) und Aktionen (`act(type,arg)`) sind von der Darstellung getrennt. Laut FAHRPLAN ist diese Trennung als spätere Grundlage für Mehrspieler gedacht.

## 1. Was existiert (mit Nachweis)

| Bereich | Ist-Verhalten | Nachweis |
|---|---|---|
| Steuerung kleine Dinge | Linke Maustaste halten = Gegenstand schwebt vor dem Blick. Loslassen = an den anvisierten Platz legen (Brett, Kiste, Theke, Gast …), sonst fällt er mit Physik. Mausrad dreht in 15°-Schritten. | FAHRPLAN „Tasten (25.11.2026)", `restaurant.js:3305 letGo`, `:3301` (PI/12) |
| Steuerung große Dinge | Linke Maustaste halten, bis der Ring voll ist (0,45–0,6 s). Das Objekt folgt dem Blick am Boden mit grünem bzw. rotem Umriss. Loslassen stellt es hin, ohne Platz geht es zurück. Mausrad/F dreht. | `restaurant.js:2641/2644/2655`, `stepMoving`, `showRoom` |
| Werkzeuge | Mit E nehmen und in einer Hand führen (Messer, Krug, Streuer, Rolle, Hammer, Tuch, Besen) | FAHRPLAN, `KINDS` |
| Haltedistanz | Fest 0,95 m + Objektradius vor der Kamera. Das Objekt stoppt vor dem ersten Hindernis-Quader (Strahltest gegen AABBs, Boden, Decke). | `FLOAT` `:3112`, `sightHit` `:3115`, `floatAt` `:3131` |
| Positionierung/Ablage | Ablageplätze über das Fokus-System (Taste „F" als Ziel beim Loslassen). Landet ein Gegenstand im Topf bzw. vor einem wartenden Gast, gilt das als hineingegeben bzw. serviert. | `landed` `:3257` |
| Physik | Ein cannon-es-Körper pro fallendem Gegenstand (Box in Modellgröße). Statische Körper nur aus Möbel-/Wand-AABBs mit `top>0.02` plus Bodenebene. Reibung 0,45, Restitution 0,12. Liegt ein Gegenstand still (oder nach 5 s, oder bei y<−2), wird der Körper entfernt und der Gegenstand gilt als abgelegt. | `physics()` `:2867`, `letFall` `:2900`, `stepFalling` `:3240` |
| Gewicht | **Keins**: Alle Körper haben `mass: 1`. Keine Verlangsamung beim Tragen. | `:2912`, `:2941`. Laufgeschwindigkeit in `index.html` ohne Tragebezug (grep) |
| Umkippen | Schüsseln, Eimer, Pakete und Dielen fallen mit `fixedRotation` immer aufrecht. Die Umkipp-Prüfung in `landed()` (Neigung) greift für Schüsseln deshalb praktisch nie. Laut Kommentar ist das beabsichtigt. | `UPRIGHT` `:2865`, `landed` |
| Folgen eines Sturzes | Saubere Schüssel auf dem Boden → schmutzig. Volle Schüssel auf dem Boden → verschüttet, Fleck zum Kehren, Plätschergeräusch. | `landed`. **Test B-1: bestanden** (Schüssel aus Handhöhe landet nach 1,0 s und wird schmutzig) |
| Werfen | **Keins.** Einziger Impuls: 0,8 m/s horizontal, wenn der Koch beim Loslassen läuft. | `:2925` |
| Andere Spieler | **Kein Mehrspieler** (FAHRPLAN Phase 3 Nr. 2: „offen"). Gäste, Kellner und Putzhilfe sind keine Physikkörper, fallende Gegenstände gehen durch sie hindurch. | Codelesung |
| Feedback | Dünne Umrandung des anvisierten Objekts, Hinweiszeile mit Taste, Ladering für große Dinge, Rot-Tönung bei fehlendem Platz, Textmeldungen (`say`), Plätschern beim Verschütten. **Kein** Geräusch beim Aufheben, Fallen oder Landen. | `gameplay.js:69-75`, `:1195-1215`, `splashSound` |
| Speichern | Gegenstände im Flug werden mit Merker `refall` gespeichert und fallen nach dem Laden von dort weiter | `refall()` |
| Testbarkeit | Self-Test-Modus mit Schritten, eingefrorener Uhr und vielen `debug*`-Hooks | `main.js:147-205`, `restaurant.js:4510ff` |

## 2. Gemessene Schwächen (Laufzeittests, Baseline)

| ID | Befund | Messung |
|---|---|---|
| B-2 | **Kein Stapeln:** Gelandete Gegenstände werden aus der Physik entfernt. Ein zweiter Gegenstand an derselben Stelle steckt im ersten. | Zwei Schüsseln an derselben Stelle: beide enden auf y = 0,10 an identischer Position (Test-Log `B-STACK`) |
| B-3 | **Vorderwand ohne Kollisionskörper** (Kommentar `:3117`). Heute folgenlos, weil nichts seitlich fliegt. Mit Werfen würde der Gegenstand aus dem Raum fliegen. | Codelesung. Abnahmetest AK-4.1.1 deckt es ab |
| B-4 | Kein Gewicht, keine Verlangsamung: ein Dielenpaket trägt sich wie eine Kartoffel | `mass:1` überall |
| B-5 | Kein akustisches Feedback für Aufheben und Landen | grep `sound` |
| B-6 | Keine Kollision mit Figuren | Codelesung |
| B-7 | Kein CCD in cannon-es, Schrittweite 1/60 s. Bei Wurfgeschwindigkeiten ab etwa 6 m/s bewegt sich ein Körper 10 cm pro Schritt; dünne Hindernisse könnten durchtunnelt werden. | Ableitung. AK-4.3 prüft es |

## 3. Abgleich mit dem R.E.P.O.-Funktionsumfang

| R.E.P.O.-Funktion | Hot Pot Go | Bewertung |
|---|---|---|
| Halten mit Maus, Loslassen fällt | vorhanden | gut, bleibt |
| Rotation (RMB frei) | Mausrad in Schritten | passt besser zum Restaurant, bleibt |
| Distanz per Mausrad | fester Abstand | bleibt fest (Mausrad ist belegt), **keine Änderung** |
| Physik-Feder-Halten | kinematisch, stoppt vor Hindernissen | robuster, bleibt |
| Gewicht/Stärke | fehlt | **ergänzen** (Masse + Tragegeschwindigkeit, ohne Stärke-Upgrades) |
| Werfen | fehlt | **ergänzen** (mit Ladung, Vorschau, begrenzt auf unempfindliche Dinge) |
| Stapeln | fehlt (Durchdringung) | **verbessern** (liegende Gegenstände sind Kollisionskörper) |
| Wertverlust bei Stoß | als „schmutzig/verschüttet" vorhanden | passt, bleibt |
| Mitspieler greifen, gemeinsames Tragen, Fangen | fehlt, Mehrspieler fehlt ganz | **zurückgestellt** bis Mehrspieler existiert |
| Akustisches Feedback | nur Plätschern | **ergänzen** |
